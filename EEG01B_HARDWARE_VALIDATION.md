# EEG-01B / EEG-01B-R: BrainBit Headband Pro Physical Validation & SDK Audit

**Date:** 2026-12-15  
**Base Checkpoint:** `2d515c563415b8526bec672a42f25584a37b58bf` (`EEG01A_COMPATIBILITY.md`)  
**Scope:** Supported zero-cost diagnostic routes for BrainBit Headband Pro (8-channel), isolated `pyneurosdk2` native Windows verification tool, completed physical validation of `BRAINBIT-01` (including DIS `"48.3"`), and browser SDK (`@neurosdk2/websdk@1.0.1`) readiness gate.  
**Verdicts:**  
- **Task 1 (Free Diagnostic Route via `pyneurosdk2==1.0.15` MIT SDK):** **GREEN** (isolated temporary scratch utility; not a NeuroLab dependency).  
- **Task 2 (`BRAINBIT-01` Physical Validation):** **GREEN** (all checks passed physically: power/battery, BLE discovery, `FW 1.11.0 / HW 2.0.0`, 8 channels, live EEG acquisition, skin contact resistance on `Fp1`/`Fp2` held against forehead, clean disconnect/reconnect, and Chrome DIS `"48.3"` confirmation; zero waveforms recorded or uploaded; full 8-electrode scalp contact deferred to subsequent live EEG testing; `BRAINBIT-02`/`03` spot checks optional).  
- **Task 3 / EEG-01C Browser SDK Gate (`@neurosdk2/websdk@1.0.1`):** **YELLOW / Blocker Maintained** (see `EEG01C_BROWSER_SDK_FEASIBILITY.md` for full technical feasibility, unit/montage/impedance gaps, and remaining blockers before implementation).

---

## 1. Task 1 — Diagnostic Route Investigation (Ordered Resolution)

1. **Official Free BrainBit Diagnostic Applications Supporting Headband Pro:**
   - **Windows Desktop:** No completely free turnkey BrainBit GUI specifically confirmed for 8-channel **Headband Pro** telemetry:
     - *EEG Waves (Windows):* Paid consumer software whose compatibility listing targets BrainBit Headband / Flex / Callibri rather than Headband Pro.
     - *NeuroREC (Windows):* Research-grade desktop software supporting Headband Pro, sold separately (~$680–$800 on BrainBit store; demo requires a vendor demo/sales request).
   - **Mobile (Free):** BrainBit's free **NeuroDemo** app (Google Play, Brainbit Inc.) explicitly lists BrainBit / **Headband Pro** raw signal display, resistance/impedance check, spectrum, and channel mapping. (Mobile EEG Waves / BrainBit Demo apps are also free on mobile stores, though **NeuroDemo** is the diagnostic utility.)
2. **Hardware Bundle License / Demo Inclusion:**
   - BrainBit Headband Pro hardware packages do **not** automatically include a free `NeuroREC` desktop license (`NeuroREC` is priced separately; trial access requires requesting evaluation from BrainBit).
3. **Official Native SDK (`pyneurosdk2==1.0.15`, MIT License — Selected Free Desktop Route):**
   - Installed `pyneurosdk2==1.0.15` (official Python wrapper bundling `neurosdk2-x64.dll` from BrainBit's `brainbit-inc/brainbit-sdk`) into an **isolated scratch virtual environment** completely outside the NeuroLab repository (`scratch/brainbit-diag/.venv` on Windows 64-bit, Python `3.14.3`).
   - Verified `Scanner` supports `SensorFamily.LEBrainBit2` (18), `LEBrainBitPro` (19), `LEBrainBitFlex` (20), `LEHeadband` (11), `LEBrainBit` (3), and `LEBrainBitBlack` (4), and exposes `BrainBit2Sensor` (`channels_count`, `supported_channels`, `batt_power`, `version`, `firmware_mode`, `StartResist`/`StopResist`, `StartSignal`/`StopSignal`, `disconnect()`, `connect()`).
   - Smoke-tested isolated BLE scanner initialization (`headband_pro_diag.py --scan-only --scan-seconds 1` / `2`): initializes Windows `neurosdk2-x64.dll` cleanly with zero errors (`Discovered 0 device(s)` while hardware is off).
   - Compatibility note observed under Python `3.14.3`: upstream `neurosdk/brainbit_2_sensor.py` imports `POINTER` from private `_ctypes` (removed in Python 3.14); the scratch launcher aliases `_ctypes.POINTER = ctypes.POINTER` before import without modifying `site-packages` or NeuroLab.

> **Temporary Utility Rule:** `scratch/brainbit-diag/` lives strictly in temporary conversation scratch storage — **not** inside `Midnight-Ramen/NeuroLab` and **not** a NeuroLab runtime dependency.

---

## 2. Task 2 — Instructor Physical Verification Procedure (ONE Headset First)

**Isolation & Privacy Rules:** Keep `BRAINBIT-02` and `BRAINBIT-03` **powered OFF** (batteries removed). Never pair BrainBit headsets in Windows Settings → Bluetooth & devices, and close all other BrainBit apps/browser tabs before running checks. Do **not** record, save, or upload any EEG/resistance files.

### Step A — Physical Inspection & Power/Battery
1. Inspect headband strap, modular dry gold-plated pogo-pin electrodes (`Fp1`, `Fp2`, `T3/C3`, `T4/C4`, `T5`, `T6`, `O1`, `O2`), charging cable, and battery block.
2. Charge with a standard `5 V` USB source if depleted, insert/seat battery on **`BRAINBIT-01`**, and confirm **short standby blink (~every 2 s)** on the module LED.

### Step B — Native Windows Discovery, Metadata, 8-Ch EEG, Contact & Reconnect
Run the temporary isolated diagnostic utility (displays metadata, packet counts, finite-vs-open contact state, and reconnect status in console — **zero signal waveforms printed or stored**):

```powershell
& "C:\Users\jdelgado\.gemini\antigravity\brain\181ccc42-517b-4dac-80cf-dc25283a657d\scratch\brainbit-diag\.venv\Scripts\python.exe" "C:\Users\jdelgado\.gemini\antigravity\brain\181ccc42-517b-4dac-80cf-dc25283a657d\scratch\brainbit-diag\headband_pro_diag.py"
```

*Optional bench-only metadata check (before wearing headband):* add `--skip-stream`.

**Recorded Physical Observations (`BRAINBIT-01`, redacted MAC/serial):**
- **Discovery & Native Identity (`pyneurosdk2==1.0.15`):** `Name = 'BB Pro'`, `SensFamily = LEBrainBitPro (19)`, `SensModel = 3` (`pair = False`, `RSSI = -61` to `-62 dBm`), `Firmware Mode = Application`, **`FW 1.11.0 | HW 2.0.0 | Ext 0`**, `Sampling Frequency = FrequencyHz250`.
- **Battery:** `86%` -> `83%` -> `69%` across multi-run test sequence (`69%` retained cleanly on Run 3 reconnect).
- **Supported Features / Commands:** Features `['Signal', 'Resist']`; Commands `['StartSignal', 'StopSignal', 'StartResist', 'StopResist', 'Idle', 'PowerDown']`.
- **8-Channel Confirmation:** `Channels Count = 8`; channels `ch[0]=O2`, `ch[1]=T4`, `ch[2]=T6`, `ch[3]=Fp2`, `ch[4]=T5`, `ch[5]=T3`, `ch[6]=O1`, `ch[7]=Fp1` (`EEGChTypeRef`).
- **Live 8-Channel Acquisition (Zero Data Saved):**
  - Run 1: `1096` packets over `5.04 s` (`~217.3 Hz` delivered including start/stop overhead), `Active Channel Widths: [8]`, `Non-finite count: 0`, `PackNum 4 -> 1099`.
  - Run 2: `1036` packets over `4.74 s` (`~218.5 Hz` delivered), `Active Channel Widths: [8]`, `Non-finite count: 0`, `PackNum 1100 -> 1035` (11-bit counter wraps continuously).
  - Run 3 (worn on head, Chrome disconnected): `1028` packets over `4.66 s` (`~220.5 Hz` delivered), `Active Channel Widths: [8]`, `Non-finite count: 0`, `PackNum 0 -> 1027`.
- **Electrode Contact Reactivity & Channel Alignment (`StartResist`):**
  - Desk passes (Runs 1–2): `38` / `41` packets (`Open/High` / `Open/Inf` in air).
  - Forehead-only hold (Run 3): Instructor held only the forehead section against bare forehead skin without wearing the headband over the scalp (`O2, T4, T6, T5, T3, O1` intentionally off-skin). Result: `41` packets, **`ch[3] (Fp2) = 460 kOhm`** and **`ch[7] (Fp1) = 694 kOhm`** finite skin resistance, and expected `Open/Inf` on the six unseated channels (no hardware defect indicated). Physically confirms live impedance sensing AND exact 8-channel index alignment (`ch[3]=Fp2`, `ch[7]=Fp1`). Full 8-electrode scalp contact check is deferred cleanly to subsequent live EEG testing.
- **Disconnect / Reconnect:** Run 1 (`StateOutOfRange` -> `StateInRange`, `Battery 83%` -> `StateOutOfRange`) and Run 3 (`StateOutOfRange` -> `StateInRange`, `Battery 69%` -> `StateOutOfRange`) both passed cleanly. Run 2 demonstrated expected single-client Windows WinRT contention (`AccessDenied` on `7E400001-...`) while Chrome `bluetooth-internals` held GATT open.
- **Chrome `bluetooth-internals` DIS Model Confirmation (`0000180a` → `00002a24`):**
  - Read hex value **`0x34382e33`** (`'4' '8' '.' '3'`) = **`"48.3"`** — **CONFIRMED!**
  - Confirmed BrainBit2 primary GATT service **`7e400001-b534-f393-68a9-e50e24dcca97`** alongside `0000180a` (`Device Information`), `0000fe59` (DFU), `00001801`, and `00001800`.
  - Mapping reconciled: Native `pyneurosdk2` identifies the same headset as `LEBrainBitPro (19)`, `SensModel = 3`, while BLE Device Information Service `00002a24` reports ASCII `"48.3"`.

### Step C — Optional Classroom Inventory Check (`BRAINBIT-02` & `BRAINBIT-03`)
1. Power OFF `BRAINBIT-01` cleanly before powering on `BRAINBIT-02` and `BRAINBIT-03` one at a time.
2. With Chrome `bluetooth-internals` closed/disconnected, run `headband_pro_diag.py` individually to confirm battery, `FW 1.11.0 / HW 2.0.0`, 8-channel identity, and station labels before storage.

---

## 3. Task 3 — Browser SDK (`@neurosdk2/websdk@1.0.1`) Compatibility Audit

Audited offline tarball `@neurosdk2/websdk@1.0.1` (`47.8 kB`, sha512 verified; NOT added to `NeuroLab`):

1. **Hardware Identity Gate (`"48.3"`) — PHYSICALLY CONFIRMED:**
   - `BRAINBIT-01` advertises `7e400001-b534-f393-68a9-e50e24dcca97` and returns `00002a24` = `"48.3"` (`0x34382e33`).
   - Inside `@neurosdk2/websdk@1.0.1` (`dist/index.js`), `family === 48 && model === 3` instantiates `BrainBit2` with `channelCount = 8` and `channelInfo = ["O2","T4","T6","Fp2","T5","T3","O1","Fp1"]`, matching the exact 8-channel layout reported physically by `pyneurosdk2`.
2. **Remaining Blockers Kept Open (Do NOT Install / Do NOT Implement Browser Driver Yet):**
   - **No public `disconnect()` method** on `Sensor<T>` (`dist/index.d.ts` only exposes `goIdle()`; `service.device.gatt.disconnect()` is private). Explicit BLE teardown lifecycle must be resolved before NeuroLab integration.
   - **Licensing ambiguity:** `package.json` declares `"license": "ISC"`, while the npm tarball includes **zero `LICENSE` text file**, and `README.md` omits Headband Pro / BrainBit2.
   - **Supported initialization:** `requestSensor()` invokes `protocol.init()` immediately upon GATT connect (writing vendor config packets), so explicit vendor confirmation / lifecycle resolution remains required before incorporating `@neurosdk2/websdk` or building a browser driver in NeuroLab.
