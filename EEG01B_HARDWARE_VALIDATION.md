# EEG-01B / EEG-01B-R: BrainBit Headband Pro Physical Validation & SDK Audit

**Date:** 2026-12-15  
**Base Checkpoint:** `2d515c563415b8526bec672a42f25584a37b58bf` (`EEG01A_COMPATIBILITY.md`)  
**Scope:** Supported zero-cost diagnostic routes for BrainBit Headband Pro (8-channel), isolated `pyneurosdk2` native Windows verification tool, instructor-only physical test steps for ONE headset (`BRAINBIT-01`), and browser SDK (`@neurosdk2/websdk@1.0.1`) readiness gate.  
**Verdict:** **YELLOW / Vendor-Confirmation Blocker Maintained** (zero NeuroLab runtime drivers added; standalone native diagnostic route prepared and smoke-tested locally; physical hardware confirmation of model `48.3`, 8 channels, contact, and battery pending owner run).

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

**Record Observed Values (`BRAINBIT-01`):**
- Advertisement Name & Family (`SensFamily` + `SensModel`): `____________________`
- Firmware Version (`FwMajor.FwMinor.FwPatch`) & Hardware Version: `____________________`
- Battery `%` (initial & on reconnect): `____________________`
- `Channels Count` (expect `8`) & `Supported Channels` names: `____________________`
- Electrode Contact (`Resist` finite `OK/finite` across all 8 channels when seated on head): `____________________`
- Live Acquisition (`Signal` ~`250 Hz` packet rate, width `[8]`, `0` non-finite values): `____________________`
- Clean `disconnect()` -> `connect()` reconnection result: `____________________`

*(Optional alternative mobile cross-check if Android device is available: free **NeuroDemo** app from Google Play.)*

### Step C — Read-Only Browser Check for Exact DIS Model `"48.3"` (After Python Utility Exits)
1. Confirm `headband_pro_diag.py` has exited (`disconnect()` complete, module LED blinking standby).
2. In Windows Google Chrome, open `chrome://bluetooth-internals/#devices` -> **Start Scan** -> click **Inspect** on the BrainBit device -> **Connect**.
3. Expand **Device Information (`0000180a-0000-1000-8000-00805f9b34fb`)** -> read **Model Number String (`00002a24-...`)** and **Firmware Revision String (`00002a26-...`)** (zero vendor writes), plus verify whether `7e400001-b534-f393-68a9-e50e24dcca97` service UUID is present.
4. Confirm whether Device Information reports **`48.3`** -> **Disconnect** in `chrome://bluetooth-internals`.

---

## 3. Task 3 — Browser SDK (`@neurosdk2/websdk@1.0.1`) Compatibility Audit

Audited offline tarball `@neurosdk2/websdk@1.0.1` (`47.8 kB`, sha512 verified; NOT added to `NeuroLab`):

1. **Channel Selection Depends Strictly on `"48.3"` (`dist/index.js`):**
   - `requestSensor(["BrainBit2"])` filters for service `7e400001-b534-f393-68a9-e50e24dcca97` or manufacturer ID `65535`, reads `0000180a/00002a24` (`/^(\d+)\.(\d+)$/`), and selects `8` channels (`["O2","T4","T6","Fp2","T5","T3","O1","Fp1"]`) **only when `family === 48 && model === 3`** (`"48.3"`). Otherwise (`model >= 2`), it instantiates `4` channels.
2. **Remaining Blockers Even If `"48.3"` Is Confirmed:**
   - **No public `disconnect()` method** on `Sensor<T>` (`dist/index.d.ts` only exposes `goIdle()`; underlying `device.gatt.disconnect()` is private).
   - **Licensing ambiguity:** `package.json` declares `"license": "ISC"`, but the tarball includes **zero `LICENSE` text file**, and `README.md` does not list Headband Pro / BrainBit2.
   - **Vendor writes on connect:** `requestSensor()` immediately executes `protocol.init()` vendor GATT commands upon connect (`ht()`, `ut()`).
   - **Decision:** Keep `@neurosdk2/websdk` uninstalled until (a) Step C physically confirms DIS `"48.3"` on Windows Chrome and (b) explicit lifecycle disconnect + licensing/vendor confirmation are resolved.
