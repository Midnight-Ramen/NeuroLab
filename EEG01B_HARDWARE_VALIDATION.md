# EEG-01B: BrainBit Headband Pro Hardware Preparation & Browser SDK Audit

**Date:** 2026-12-15  
**Base Checkpoint:** `2d515c563415b8526bec672a42f25584a37b58bf` (`EEG01A_COMPATIBILITY.md`)  
**Scope:** Physical preparation guide for ONE instructor-only BrainBit Headband Pro unit + independent audit of `@neurosdk2/websdk@1.0.1` and official BrainBit documentation.  
**Verdict:** **YELLOW / Vendor-Confirmation Blocker Maintained** for NeuroLab Web SDK integration (software SDK audit complete; physical headset checks unexecuted until instructor tests Unit 1). Zero NeuroLab runtime drivers installed.

---

## 1. Official Software & Resources Identified (BrainBit Headband Pro, 8-Ch)

Sources checked: `brainbit.com/getting-started/`, `brainbit.com/hardware-solutions/hardware-solutions-brainbit-headband-pro/`, `sdk.brainbit.com` (indexed documentation; direct retrieval of `sdk.brainbit.com` timed out from this host, consistent with `EEG01A_COMPATIBILITY.md`), and the unpacked npm tarball `@neurosdk2/websdk@1.0.1`.

### Free Manufacturer Diagnostic Software (Temporary Diagnostic Only — Not a NeuroLab Runtime Dependency)
1. **EEG Waves App (Free — Windows, Android, iOS)**
   - **Purpose:** Official BrainBit visualizer supporting **Headband Pro (8-channel)**, showing live raw EEG traces, Alpha/Beta/Theta band metrics, channel connection/quality, and battery status without custom code.
   - **Rule:** Use temporarily on an instructor machine/phone ONLY for physical baseline checks below. Do **not** record/export or upload physiological files (`AGENTS.md` Rule 9).
2. **NeuroREC (Windows Desktop diagnostic/research tool, when available from BrainBit)**
   - **Purpose:** Displays all 8 channels, contact impedance/resistance quality, battery, and firmware/device properties. Do not save student recordings or treat as a NeuroLab dependency.

> **Important Manufacturer Pairing Rule (`brainbit.com/getting-started/`):**  
> BrainBit headsets **do NOT pair as standard accessories in Windows Settings → Bluetooth & devices**. Keep all BrainBit apps closed first, turn on ONLY the target app, and scan/connect **from inside the BrainBit application**.

---

## 2. Instructor-Only Physical Testing Checklist (Test ONE Unit First)

**Isolation Rule:** Power **OFF** two of your three units (`BRAINBIT-02`, `BRAINBIT-03`). Test ONLY **`BRAINBIT-01`** first. Instructor-only; do **not** record or upload any EEG/resistance session data.

### Step 1 — Physical Condition & Accessories
- [ ] Inspect headband strap, electronics/battery module, charging cable/dock, and modular gold-plated pogo-pin dry electrodes (`Fp1`, `Fp2`, `T3/C3`, `T4/C4`, `T5`, `T6`, `O1`, `O2`).
- [ ] Verify pin-length tips match hair contact cleanly and check electrode tips for bent pins or shipping debris.

### Step 2 — Charging & Power-On / Battery Behavior
- [ ] Plug into a standard `5 V` (`>= 100 mA`) USB charger/block; charge cleanly (full charge up to ~4 h per vendor guide; up to ~12 h continuous spec).
- [ ] Insert/verify battery block and observe LED pattern on electronics module:
  - Battery inserted / standby: brief ~2 s light, then **short blink every ~2 s** (if device has a physical button on your Pro revision, hold ~6 s if wake/pairing toggle is needed).
  - Unexplained no-LED / unresponsive battery block → stop and record unit defect before Bluetooth steps.

### Step 3 — Official App Discovery, Identity & Battery Check
- [ ] Ensure `BRAINBIT-02` and `BRAINBIT-03` are powered OFF / battery removed.
- [ ] Open BrainBit **EEG Waves** (or official desktop utility) on Windows/Android/iOS and scan **inside the app** (NOT Windows Bluetooth Settings).
- [ ] Record observed:
  - Device Bluetooth name / ID: `____________________`
  - Model / Hardware identifier shown (if shown): `____________________`
  - Firmware version shown (if shown): `____________________`
  - Initial battery `%` reported: `____________________`
  - LED changes to **constantly lit** when connected.

### Step 4 — Connection, 8-Channel EEG & Electrode Contact Quality
- [ ] Seat headband on instructor's head cleanly; verify dry pogo-pin contact at frontal (`Fp1`/`Fp2` flat skin) and temporal/occipital (`T3`/`T4` or `C3`/`C4`, `T5`/`T6`, `O1`/`O2`).
- [ ] Verify **all 8 channels** appear active in live view (not 4 channels!).
- [ ] Check electrode contact/resistance indicator across all 8 channels (watch response when gently pressing/seating one sensor).
- [ ] Observe **LED long blink every ~2 s** during active registration; test blinking/jaw clench/eyes-closed (`~10 Hz` alpha visual reactivity only) **without clicking Record or Cloud Sync**.

### Step 5 — Disconnect, Power-Cycle & Reconnection Behavior
- [ ] Disconnect cleanly inside the vendor app → confirm LED returns to standby short blink (`~2 s`).
- [ ] Reconnect inside the app cleanly.
- [ ] Remove battery (or power-cycle via button) → re-power → confirm clean rediscovery and reconnect without lingering OS Bluetooth errors.
- [ ] Only **after** Unit 1 (`BRAINBIT-01`) passes Steps 1–5 cleanly, power OFF Unit 1 and repeat Steps 1–5 individually for `BRAINBIT-02` and `BRAINBIT-03` to record each station sticker/ID.

---

## 3. Independent Browser SDK Verification (`@neurosdk2/websdk@1.0.1`)

Independently unpacked and verified `@neurosdk2/websdk@1.0.1` (`47.8 kB`, sha512 verified by npm against registry metadata) in an isolated temporary directory without installing it into NeuroLab.

### Verified Package Facts
1. **Family / Model Gate (`dist/index.js`):**
   - `requestSensor(["BrainBit2"])` filters `navigator.bluetooth.requestDevice` by `companyIdentifier: 65535` or primary GATT service UUID `7e400001-b534-f393-68a9-e50e24dcca97`.
   - Connects GATT → reads standard BLE Device Information Service (`0000180a-...`) characteristic `model_number_string` (`0x2a24`), expecting `<family>.<model>` regex `/^(\d+)\.(\d+)$/`.
   - **Crucial Branch in Class `X` (`BrainBit2`):**
     - When `family === 48` and `model === 3` (`"48.3"`): `channelCount = 8`, `channelInfo = ["O2","T4","T6","Fp2","T5","T3","O1","Fp1"]`.
     - For any other `family === 48` with `model >= 2`: `channelCount = 4`, `channelInfo = ["O2","T3","T4","O1"]`.
   - Note: `firmware_revision_string` (`0x2a26`) falls back silently to `{ major: 0, minor: 0, patch: 0 }` if absent/unparseable.
2. **Safe Pre-Driver Read-Only Browser Check (Without Undocumented Commands or Package Install):**
   - Standard Chrome Web Bluetooth inspection (`chrome://bluetooth-internals` or a future read-only Device Information check reading ONLY standard SIG UUID `0000180a-...` `model_number_string` & `firmware_revision_string`, zero vendor writes) can safely establish whether our school headsets advertise `7e400001-b534-f393-68a9-e50e24dcca97` and report `"48.3"`.
   - Conversely, calling `@neurosdk2/websdk`'s `requestSensor()` immediately invokes `protocol.init()`, which subscribes notifications and writes vendor init/config packets (`ht()`, `ut()`, stop-if-active) — so **do not** add `@neurosdk2/websdk` to NeuroLab until model `"48.3"` and vendor permission are confirmed.
3. **API Lifecycle & Licensing Blockers Maintained:**
   - **No public `disconnect()` method** exists on `Sensor<T>` in `dist/index.d.ts` (`goIdle()` puts the amplifier in standby; clean BLE GATT disconnect relies on private `service.device.gatt.disconnect()` not exposed cleanly in public types).
   - **Licensing ambiguity:** `package.json` declares `"license": "ISC"`, while the npm tarball contains **zero `LICENSE` text/copyright file** and `README.md` omits `BrainBit2` / `BrainBit Headband Pro` in Prerequisites (`Headband`, `BrainBit`, `BrainBit Flex` only).
   - **No band/focus/relaxation API:** Only raw signal, 250 Hz timing, resistance, and 4 basic IIR filters (`hp4_250`, `lp4_250`, `hp30_250`, `lp30_250`, `bs4555_250`, `bs5565_250`) are exported.

### Verdict & Next Gate
- **Vendor-Confirmation Blocker: MAINTAINED (`YELLOW`).**
- **Next Gate:** Run Section 2 (`BRAINBIT-01` physical check via official free software) and record the headset's reported model string (`48.3` vs other), firmware version, LED behavior, and whether Windows Chrome sees standard GATT Device Information without OS pairing conflicts.
