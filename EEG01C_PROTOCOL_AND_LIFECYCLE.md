# EEG-01C Priority 1: Web SDK Resolution & Standalone Browser Diagnostic Lifecycle

**Date:** 2026-12-15  
**Branch:** `feat/eeg-01c-browser-diagnostic` (branched from `744ab474307818e1ca5b4d82594931ddb79b6961`)  
**Hardware Reference:** `BRAINBIT-01` (`BB Pro`, BLE DIS `"48.3"`, native `LEBrainBitPro (19)` model `3`, `FW 1.11.0`, `HW 2.0.0`, 8 channels at `250 Hz`).

---

## 1. Priority 1 Findings (Official Public Resources Audited)

### A. Newer Official Browser SDK Releases
Audited npm registry metadata & packages published by BrainBit (`was-dev@brainbit.com` / `brainbit-inc`):
- **`@neurosdk2/websdk@1.0.1`** (published `2026-06-04`, maintained by `was-dev@brainbit.com`): **`latest = 1.0.1`** — no newer release exists. Only package targeting `BrainBit2` DIS `"48.3"` (`["O2","T4","T6","Fp2","T5","T3","O1","Fp1"]`).
- **`js-neurosdk2@1.0.30`** (`2025-12-22`, MIT) & **`web-neurosdk2@1.0.29`** (`2025-02-03`, ISC): Rejected for `BB Pro` — filter `{ name: "BrainbitPro" }` (misses `'BB Pro'`) and decode 4 channels with broken 3-byte `Float64`.
- **`web-neurosdk-brainbit@2.1.0`** (`2022-10-23`): Legacy 4-channel BrainBit only.

### B. Supported Explicit Disconnect & Resource Disposal
- `@neurosdk2/websdk@1.0.1` `Sensor<T>` omits a public `.disconnect()` method (`goIdle()` sends command `[2]` standby AND stops Signal/Resist GATT notifications cleanly via `stopNotifications()`, leaving GATT link connected until `gatt.disconnect()`).
- **Supported W3C Web Bluetooth Resolution (Zero Undocumented SDK Calls):**
  1. Stop active measurement (`stopSignal()` / `stopResist()`).
  2. Call `await sensor.goIdle()` (official API: sends `Idle` command `[2]` and awaits characteristic `stopNotifications()`).
  3. Detach SDK callbacks (`signalCallback`, `resistCallback`, `batteryLevelCallback`, `ampStatusCallback`, `disconnectedCallback`).
  4. Resolve the granted standard `BluetoothDevice` via **`await navigator.bluetooth.getDevices()`** matching public **`sensor.id`**, and invoke standard **`device.gatt?.disconnect()`** cleanly (triggers `gattserverdisconnected` -> `state === 'OutOfRange'`). Surface explicit teardown status if browser `getDevices()` does not expose the device handle.

### C. SDK Licensing & Redistribution Boundary
- `@neurosdk2/websdk@1.0.1` (`was-dev@brainbit.com`) declares `"license": "ISC"` in npm registry metadata and `package.json` (consistent with BrainBit's permissive OSS ecosystem — e.g., `pyneurosdk2==1.0.15` ships `MIT License Copyright (c) 2023 BrainBit LLC`, and `js-neurosdk2@1.0.30` declares `MIT`). However, the `@neurosdk2/websdk@1.0.1` tarball omits a standalone `LICENSE` text file.
- **Boundary enforced:** Keep `@neurosdk2/websdk@1.0.1` strictly inside the isolated standalone diagnostic (`tools/brainbit-web-diag/`) during Priority 2 physical browser testing. Do **not** merge into NeuroLab's main app (`src/` / root `package.json`) until physical validation succeeds and BrainBit licensing/copyright notice confirmation for classroom redistribution is finalized in Priority 3 (`THIRD_PARTY_NOTICES.md`).

### D. Automatic Protocol Initialization Behavior (`protocol.init()`)
Verified in `@neurosdk2/websdk@1.0.1` `dist/index.js`:
1. `requestSensor(["BrainBit2"])` filters on `7e400001-b534-f393-68a9-e50e24dcca97` / `companyIdentifier: 65535`, connects GATT, reads `0x180A/0x2A24` (`"48.3"`) & `0x2A26` firmware revision.
2. Subscribes status notifications (`7e400002-...`), writes default `amplifierConfig` (`Normal`, `Gain6`, `Curr6nA`, `ChResistUse = true`), sends `[11, 4]` (`samplesPerPack = 4` for 8 channels), reads status/battery, and **stops any pre-existing measurement (`[1]` PowerDown/stop)** — guaranteeing the headset enters an **inactive non-streaming default state** on connect.

### E. Units, Scaling, Order & Packet Timing
- **Channel Order:** `O2, T4, T6, Fp2, T5, T3, O1, Fp1` (`indices 0..7`).
- **Signal Scaling:** `G()` scales raw 24-bit ADC by `2.4 / ((2^23 - 1) * gain)` -> **Volts (`V`)**. Diagnostic converts to **microvolts (`µV = V × 1_000_000`)**.
- **Packet Timing:** Configured `250 Hz`; for 8-channel `BrainBit2`, `ut()` sets **`4` samples per BLE GATT notification** (`~62.5` notifications/sec, sequential `packNum`).
- **Resistance Units:** **Ohms (`Ω`)** (`0..4 MΩ`; `Infinity` = `Open > 4 MΩ`). Mutually exclusive with `Signal` mode on `BB Pro` (`FW 1.11.0` lacks `StartSignalAndResist`).
- **Runtime Floor:** Uses ES2025 `Promise.try(...)`; standalone diagnostic installs a small spec shim only when missing (`< Chrome 128`).

---

## 2. Physical Round 1 Findings & Upstream `@neurosdk2/websdk@1.0.1` Blocker

### Observed Physical Results (2026-12-15, `BRAINBIT-01` `'BB Pro'`, Windows Chrome @ `http://localhost:5189`)
- **Connect & Identity (PASS):** `InRange`, `BB Pro (BrainBit2)`, `FW 1.11.0`, battery `88% -> 87% -> 85%`, channel order `O2, T4, T6, Fp2, T5, T3, O1, Fp1`, initial non-streaming `PowerDown` state, `250 Hz` configured.
- **Resistance Mode (PASS, forehead-only hold):** `Start Resistance` displayed live impedance values **`3: Fp2 = 195 kΩ`**, **`7: Fp1 = 190 kΩ`**, and `Open (>4 MΩ)` on the 6 unseated scalp positions.
- **Live EEG Mode (`0` packets before fix — UPSTREAM SDK BUG):** Switching to `Start EEG` set `Sensor Mode: Signal` on hardware, but Chrome received **`0` samples / `0` callbacks** (`Stale / waiting`).

### Root Cause Inspected in `@neurosdk2/websdk@1.0.1` (`dist/index.js`)
1. `class V` constructs `this.V = new C(t.m.u("Signal"), t.tt, G, x, t.signalCallback, i)` with `i.R = 8` (`samplesPerPack = 8`).
2. `class C`'s constructor evaluates `this.S(this.config)` (`x(i) = 4 + 8 * (1 + 8 * 3) = 204` bytes) **once** and passes the literal number `204` into `function b(t, e, i, a, s)`.
3. Immediately afterward, `protocol.init()` calls `ut() -> kt(4)` (since `channelCount !== 4`), sending BLE command `[11, 4]` and mutating `this.V.config.R = 4` (now **`104` bytes** per 4-sample 8-channel notification).
4. Because `b()` retained `204`, `104 % 204 !== 0` silently rejected 100% of 8-channel EEG frames with `"incomplete message received"`. (`Resist` uses a fixed 36-byte frame `B(a)` and was unaffected.)

### Narrowest Diagnostic Resolution & Priority 3 Gate
- **Isolated Diagnostic Workaround (`tools/brainbit-web-diag/`):** `vite.config.ts` (`websdkFrameSizeWorkaroundPlugin` + `optimizeDeps.exclude: ['@neurosdk2/websdk']`) transforms `node_modules/@neurosdk2/websdk/dist/index.js` cleanly via `src/websdkFrameSizePatch.ts` so `class C` passes a size getter `() => this.S(this.config)` and `b()` evaluates `"function"==typeof i?i():i` per notification. No files inside `node_modules` are altered on disk, and zero undocumented BLE commands are added.
- **Priority 3 Integration Gate Maintained:** Unmodified `@neurosdk2/websdk@1.0.1` drops 100% of 8-channel EEG packets AND lacks a public `disconnect()` method and tarball `LICENSE` file. Main NeuroLab (`src/` / root `package.json`) remains untouched until physical Round 2 validates EEG + Disconnect/Reconnect cleanly AND either an upstream `@neurosdk2/websdk` fix (`1.0.2+`) or explicit licensing/adapter approval is recorded.

### Observed Physical Results (Round 2 — 2027-01-01, `BRAINBIT-01`, Chrome @ `http://localhost:5189` with frame-size workaround)
- **Physical Browser Gate PASSED:**
  - Firmware `1.11.0`, eight-channel acquisition (`O2, T4, T6, Fp2, T5, T3, O1, Fp1`).
  - Configured rate: `250 Hz`; measured rate: **`258.8 Hz`**.
  - Sustained stream metrics: **`24,344` samples** across **`6,086` BLE callbacks** (`4.0` samples/callback), **`0` sequence gaps**, **`0` non-finite samples**.
  - Explicit **STOP** (`Stop EEG`), **Disconnect**, **Reconnect**, and manual acquisition restart all passed physically.
- **Preserved Gate:** `@neurosdk2/websdk@1.0.1` + localized frame-size transform remain strictly local/instructor-gated pending vendor licensing & upstream patch/redistribution confirmation before merging/deploying.

---

## 3. Priority 2 Standalone Browser Diagnostic (`tools/brainbit-web-diag/`)

Run on Windows Google Chrome against `BRAINBIT-01`:

1. Keep `BRAINBIT-02` and `BRAINBIT-03` powered **OFF**; close Chrome `bluetooth-internals` and any Python script first.
2. Start isolated diagnostic server (`http://localhost:5189`):
   ```powershell
   cd tools/brainbit-web-diag
   npm run dev
   ```
3. Open Chrome to `http://localhost:5189` (use **Ctrl+Shift+R** after pulling updates) and verify:
   - **Connect BrainBit** -> choose `BB Pro` -> check `InRange`, device ID, `FW 1.11.0`, battery `%`, `250 Hz`, channel order `O2, T4, T6, Fp2, T5, T3, O1, Fp1`, `PowerDown`/`Idle` default.
   - **Start Resistance** (seat headset fully on scalp if testing all 8 contacts, or hold forehead pins for `Fp1`/`Fp2`) -> confirm live `Ω` values update -> **Stop Resistance**.
   - **Start EEG** -> confirm 8 live traces animate cleanly (`~250 Hz`, sequential `packNum`, `0` non-finite, eye-blink/eyes-closed modulation on `Fp1`/`Fp2`/`O1`/`O2`) -> **Stop EEG**.
   - **Disconnect** -> check teardown log confirms `Idle + notifications stopped + GATT disconnected` and headset LED returns to standby blink -> test **Connect BrainBit** reconnect cleanly.
