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

## 2. Priority 2 Standalone Browser Diagnostic (`tools/brainbit-web-diag/`)

Run on Windows Google Chrome against `BRAINBIT-01`:

1. Keep `BRAINBIT-02` and `BRAINBIT-03` powered **OFF**; close Chrome `bluetooth-internals` and any Python script first.
2. Start isolated diagnostic server (`http://localhost:5189`):
   ```powershell
   cd tools/brainbit-web-diag
   npm run dev
   ```
3. Open Chrome to `http://localhost:5189` and verify:
   - **Connect BrainBit** -> choose `BB Pro` -> check `InRange`, device ID, `FW 1.11.0`, battery `%`, `250 Hz`, channel order `O2, T4, T6, Fp2, T5, T3, O1, Fp1`, `Idle` default.
   - **Start Resistance** (seat headset fully on scalp if testing all 8 contacts, or hold forehead pins for `Fp1`/`Fp2`) -> confirm live `Ω` values update -> **Stop Resistance**.
   - **Start EEG** -> confirm 8 live traces animate cleanly (`~250 Hz`, sequential `packNum`, `0` non-finite, eye-blink/eyes-closed modulation on `Fp1`/`Fp2`/`O1`/`O2`) -> **Stop EEG**.
   - **Disconnect** -> check teardown log confirms `Idle + notifications stopped + GATT disconnected` and headset LED returns to standby blink -> test **Connect BrainBit** reconnect cleanly.
