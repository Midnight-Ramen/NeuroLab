# EEG-01C: BrainBit Headband Pro Browser SDK Feasibility Assessment

**Date:** 2026-12-15  
**Base Evidence:** `EEG01A_COMPATIBILITY.md` (`2d515c56`), `EEG01B_HARDWARE_VALIDATION.md` (`BRAINBIT-01` physical validation), and offline inspection of `@neurosdk2/websdk@1.0.1` (`dist/index.js`, `dist/index.d.ts`, `package.json`).  
**Scope:** Engineering feasibility, gap analysis, and risk gates for integrating 8-channel **BrainBit Headband Pro** into NeuroLab over Windows Chrome Web Bluetooth. **No NeuroLab runtime driver or package installation is performed in this milestone.**  
**Feasibility Verdict:** **CONDITIONALLY FEASIBLE (`YELLOW`)** — Hardware + Windows Chrome Web Bluetooth transport are physically proven viable (`"48.3"`, `7e400001-...`, no OS pairing lock); three software/licensing blockers on `@neurosdk2/websdk@1.0.1` plus three NeuroLab signal-pipeline mismatches must be resolved explicitly before implementation.

---

## 1. Physically Verified Facts Carrying Into EEG-01C

From `BRAINBIT-01` physical testing (`EEG01B_HARDWARE_VALIDATION.md`):
- **Device Identity & GATT Services:** Advertises as `'BB Pro'` (`pair = False`, no Windows OS pairing needed), exposes primary GATT service **`7e400001-b534-f393-68a9-e50e24dcca97`** and Device Information (`0000180a`) **`00002a24`** = **`"48.3"`** (`0x34382e33`) in Chrome.
- **Native Capabilities (`FW 1.11.0 / HW 2.0.0`):** `250 Hz` (`FrequencyHz250`), `['Signal', 'Resist']`, commands `['StartSignal', 'StopSignal', 'StartResist', 'StopResist', 'Idle', 'PowerDown']`. Note: **`StartSignalAndResist` is NOT supported** — live EEG and resistance measurement are mutually exclusive modes.
- **Confirmed 8-Channel Map:** `[0: O2, 1: T4, 2: T6, 3: Fp2, 4: T5, 5: T3, 6: O1, 7: Fp1]` (`Fp1`/`Fp2` verified directly against forehead impedance `694 kOhm` / `460 kOhm`; full 8-electrode scalp contact check scheduled during subsequent live EEG test).
- **Single-Client BLE Rule:** Windows WinRT raises `AccessDenied` on `7e400001-...` if another browser tab or process holds the GATT link open.

---

## 2. Static Feasibility Audit of `@neurosdk2/websdk@1.0.1`

| Dimension | Finding in `@neurosdk2/websdk@1.0.1` | Impact on EEG-01C |
|---|---|---|
| **Hardware Match (`"48.3"`)** | `BrainBit2` selects 8 channels `["O2","T4","T6","Fp2","T5","T3","O1","Fp1"]` strictly when `family === 48 && model === 3`. | **Compatible** (exact 1:1 match with physical `BB Pro`). |
| **Bundle & Dependencies** | `47.8 kB` ESM (`sideEffects: false`), **0** runtime dependencies, **0** Node built-ins (`require`/`Buffer`/`fs`/`process` absent). | **Compatible** with Vite + TypeScript React build. |
| **Browser Feature Floor** | `dist/index.js` uses **`Promise.try(...)`** (ES2025, Chrome `128+`). Verified Chrome `158` locally; older school Chromebooks `< 128` fail without polyfill/check. | **Low risk** (document Chrome `>= 128` or guard/ponyfill if needed). |
| **Explicit Disconnect** | **Missing from `Sensor<T>` public API.** Only `goIdle()` (standby) is public; `this.service.device.gatt.disconnect()` is private/undocumented on `X`. | **Blocker (`High`)** under `AGENTS.md` Rule 12 (no undocumented private SDK calls). |
| **License & Notices** | `package.json` sets `"license": "ISC"`, but tarball contains **no `LICENSE` file**, no copyright notice, and no `repository` URL; `README.md` omits `Headband Pro`/`BrainBit2`. | **Blocker (`High`)** before third-party notice compliance & classroom redistribution. |
| **Connect Initialization** | `requestSensor(["BrainBit2"])` immediately invokes `protocol.init()` (reads config, writes defaults, stops active streams) without a read-only discovery step. | **Blocker (`Medium`)** — lifecycle & reconnect behavior must be explicit and tested. |
| **ADC Units (`G()` decoder)** | `channels[a] = (Vref / ((2^(bits-1) - 1) * gain)) * raw` with `Vref = 2.4 V`, `bits = 24`, `gain = 6` → outputs **Volts**, not microvolts (`µV`). | **Requires `× 1e6` scaling** to satisfy `EEGSample.channels` (`µV`) + live unit cross-check vs `pyneurosdk2`. |
| **Resistance Scale (`R()` decoder)** | Returns **Ohms** cleanly up to `4e6` (`4 MOhm`); `< 0` or `> 4e6` returns `Infinity`. Uses separate `startResist()` / `stopResist()`. | **Compatible**, but exceeds NeuroLab's current synthetic threshold table. |
| **Derived Metrics** | Zero vendor alpha/beta/focus/relaxation APIs in `websdk` (IIR filters `hp4_250`, `lp30_250`, `bs4555_250`, `bs5565_250` only). | **Compatible** — reuse NeuroLab's local Welch PSD (`SignalProcessing.ts`), labeled experimental. |

---

## 3. NeuroLab Architecture Gaps Required Before Live Integration

1. **Montage Label Mismatch (`SignalProvider.ts:14`):**
   - Current NeuroLab constant `EEG_CHANNEL_LABELS` is `['F3', 'F4', 'C3', 'C4', 'O1', 'O2', 'T3', 'T4']` (`index 4` = `O1`).
   - Physical Headband Pro emits `['O2', 'T4', 'T6', 'Fp2', 'T5', 'T3', 'O1', 'Fp1']` (`index 6` = `O1`, `index 3` = `Fp2`, `index 7` = `Fp1`).
   - **Design requirement:** `BrainBitProvider` must expose hardware montage labels (`channelLabels` metadata or remapped canonical indices cleanly) instead of mislabeling `Fp1/Fp2/T5/T6` as `F3/F4/C3/C4`.
2. **Dry-Electrode Impedance Thresholds (`SignalProvider.ts:151`):**
   - Current `classifyImpedanceQuality()` returns `'no-contact'` for `>= 200 kOhm` (wet-gel thresholds). Real dry pogo pins on bare forehead skin (`BRAINBIT-01`) read `460–694 kOhm`, and BrainBit's own SDK treats up to `4 MOhm` as finite.
   - **Design requirement:** Add dry-electrode quality classification (separate from synthetic wet-cap defaults) AND recognize that during `StartSignal`, per-packet resistance telemetry is unavailable (because `StartSignalAndResist` is unsupported), so connection quality must combine `StartResist` pre-check + packet freshness (`750 ms` `SIGNAL_MAX_AGE_MS`) rather than marking active `StartSignal` streams as `no-contact`.
3. **Sample Rate, Clock Continuity & Safety Isolation:**
   - BLE notifications unpack `R = 8` samples per packet (~`31.25` packets/sec nominal `250 Hz`). Provider must use monotonic `packNum` tracking + host delivery timestamps, enforce `750 ms` `SIGNAL_MAX_AGE_MS` watchdog, disable physical outputs (`SafetyManager` read-only by default, zero re-arm on reconnect), and block cloud/local physiological export in initial hardware validation (`AGENTS.md` Rule 9).
   - `SignalRuntime` owns the single BrainBit BLE provider instance (`setEegSource` symmetry with `setEmgSource('spikerbit')`), never allowing a second connection from Signal Lab or Game Studio.

---

## 4. Implementation Route Options & Recommendation

| Option | Summary | Assessment |
|---|---|---|
| **A. `@neurosdk2/websdk@1.0.1` + Vendor Confirmation (Preferred)** | Contact BrainBit / inspect official repo for explicit `disconnect()` release (or documented cleanup), complete `ISC` copyright/LICENSE notice text, and official approval of `BrainBit2` `48.3` Web usage. | **Recommended** if vendor confirms license/teardown cleanly (~`48 kB`, zero external student helper app, Chromebook/Windows Web Bluetooth). |
| **B. Clean Direct Web Bluetooth Adapter (MIT / Official Spec)** | If BrainBit grants/documents the `7e400001..05` GATT packet format (matching BrainBit's MIT C/Python SDK license) without `websdk`'s missing `disconnect()` wrapper, implement a slim NeuroLab adapter with full GATT `device.gatt.disconnect()` ownership, `deviceInfo` `"48.3"` verification before init, and zero ES2025 `Promise.try` requirement. | **Strong Engineering Alternative** ONLY with explicit vendor protocol/permission clearance (never guess undocumented commands per `AGENTS.md` Rule 12). |
| **C. Local `pyneurosdk2` WebSocket Helper** | Wrap already-working `pyneurosdk2==1.0.15` (`MIT`, full `disconnect()`). | **Fallback Bench Tool Only** — violates NeuroLab's zero-install browser classroom model (like `BlueBird` exclusion for Spiker:bit). |

### Recommended Staged Progression for `EEG-01C`
1. **Gate 1 (Vendor / Lifecycle Clearance):** Obtain written confirmation from BrainBit on (a) `@neurosdk2/websdk` `ISC` license/copyright text + `Headband Pro` support, and (b) supported explicit `disconnect()` lifecycle (or updated npm version).
2. **Gate 2 (`EEG-01C` Stage 1 — Connection & Pre-Stream Diagnostic Only):** Implement `BrainBitProvider` behind `EEG` device controls strictly for Chromium picker discovery → `0x2a24` `"48.3"` check → battery/FW readout → `StartResist` 8-electrode scalp check (full 8-pin wear test) → explicit disconnect/reconnect (zero recording, zero exports, no physical outputs).
3. **Gate 3 (`EEG-01C` Stage 2 — Live 250 Hz EEG + Local Welch Bands):** Verify µV scale against `pyneurosdk2`, integrate montage labels and dry-electrode quality thresholds into `SignalLabPage` (reproducing eyes-closed ~`10 Hz` alpha reactivity live), keeping Game Studio & cloud uploads gated off until separately reviewed.
