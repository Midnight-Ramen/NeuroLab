# EEG-02: BrainBit Headband Pro NeuroLab Integration

**Date:** 2027-01-01  
**Branch:** `feat/eeg-02-brainbit-integration` (branched from preserved `feat/eeg-01c-browser-diagnostic` @ [`392314c80555cda7a9213272ddd5d88e34d09ec3`](https://github.com/Midnight-Ramen/NeuroLab/commit/392314c80555cda7a9213272ddd5d88e34d09ec3))  
**Hardware Reference:** `BRAINBIT-01` (`BB Pro`, DIS `"48.3"`, `FW 1.11.0`, 8 channels at `250 Hz`: `O2, T4, T6, Fp2, T5, T3, O1, Fp1`)

---

## 1. Prior Physical Diagnostic Gate Passed (`BRAINBIT-01` Round 2)
- Firmware: `1.11.0`, 8-channel EEG acquisition
- Configured rate: `250 Hz` | Measured rate: **`258.8 Hz`**
- Sustained stream: **`24,344` samples** across **`6,086` BLE callbacks** (`0` sequence gaps, `0` non-finite samples)
- Round 1 dry resistance: **`Fp2 = 195 kΩ`**, **`Fp1 = 190 kΩ`**
- Explicit **STOP**, **Disconnect**, **Reconnect**, and manual restart all physically verified.

---

## 2. Architecture & Implementation Summary

- **`BrainBitProvider` (`src/services/signals/BrainBitProvider.ts`):**
  - Implements hardware-independent `EEGSignalProvider` (`kind = 'eeg'`, `isSimulated = false`, `sampleRateHz = 250`, channel order `O2, T4, T6, Fp2, T5, T3, O1, Fp1`).
  - Direct Web Bluetooth via `@neurosdk2/websdk@1.0.1` + localized Vite frame-size transform (`src/services/signals/brainbit/websdkFrameSizePatch.ts`, `vite.websdkPlugin.ts`, `optimizeDeps.exclude: ['@neurosdk2/websdk']`) — zero Python/desktop dependencies and zero `node_modules` mutation.
  - Boots non-streaming (`idle`), halts on `SafetyManager` `STOP` latch, rejects non-finite/wrong-length batches, detects stale streams (`SIGNAL_MAX_AGE_MS = 750 ms`), never auto-reconnects or auto-rearms on link drop, and tears down explicitly via `stopSignal()`/`stopResist()` -> `sensor.goIdle()` -> callback detach -> `navigator.bluetooth.getDevices()` `gatt.disconnect()`.
- **Signal Quality Investigation & Diagnostics (`src/services/signals/brainbit/eegQualityDiagnostics.ts`):**
  - Dry-pin contact classification calibrated for BrainBit (`<= 800 kΩ` `good`, `<= 2.0 MΩ` `fair`, `< 4.0 MΩ` `poor`, `>= 4.0 MΩ` / `Open` `no-contact`).
  - Evaluates every active channel before marking quality validated:
    - **Flatline / open input** (`< 1.0 µVpp` or `< 0.35 µV` RMS)
    - **Clipping / rail saturation** (`|v| >= 100 mV` or `>= 120 mVpp`)
    - **Baseline drift / electrode offset** (`|mean| >= 25 mV` or `>= 500 µV` window half-shift)
    - **Periodic mains interference** (`48–52 Hz` 50 Hz or `58–62 Hz` 60 Hz narrowband share `>= 35%` via `computeWelchPSD`)
- **Interactive Electrode Mapping & Flexible Montages (`src/services/signals/brainbit/brainbitMontages.ts`, `HeadbandMontageDiagram.tsx`):**
  - Supports **Standard** (`Fp1, Fp2, T3, T4, T5, T6, O1, O2`) and **Central Strap** (`Fp1, Fp2, C3, C4, T5, T6, O1, O2`).
  - Verified SDK-to-physical index map (`DIS "48.3"`): `T3 -> ch[5]` becomes `C3` and `T4 -> ch[1]` becomes `C4` when Central Strap is manually selected (the SDK does not auto-detect physical straps).
  - Minimalistic overhead diagram with clickable electrode buttons, live contact quality & dry resistance, required forehead `REF / GND` indicators, quick 6-channel subset preset, exclusion of inactive or invalid (`flat`, `clipping`, `no-contact`) channels from Welch PSD and telemetry output, concise assembly guide with manufacturer links, and collapsed-by-default advanced diagnostics.
- **Shared `SignalRuntime`, Devices & Signal Lab UI:**
  - `SignalRuntime.brainBit` persists seamlessly between `/devices?device=brainbit` (`BrainBitPanel.tsx`) and `/signal-lab?mode=eeg` (`SignalLabPage.tsx`) without reconnection.
  - Includes channel visibility toggles (`O2..Fp1`), primary band-power channel selection, `±75..±1000 µV` scaling, display DC centering, optional `60 Hz` notch filter, battery & rate stats, and local Welch PSD band powers (`FrequencyBands.tsx`).
  - Recording & JSON export remain disabled for live hardware biosignals (`SignalSessionRecorder` and `SignalLabPage`); zero cloud uploads and zero unvalidated attention or relaxation metrics.

---

## 3. SDK Redistribution & Merge Gate

- `@neurosdk2/websdk@1.0.1` declares `"license": "ISC"` without a bundled `LICENSE` file and requires the localized 8-channel `104`-byte frame-size transform in `vite.websdkPlugin.ts`.
- **Gate Maintained:** Do **not** merge to `main` or deploy publicly until vendor licensing/redistribution terms and upstream SDK `1.0.2+` availability are confirmed. Local/instructor preview only.

---

## 4. EEG-03 Signal Integrity & Validation Remediation (`2027-01-01`)

- **DSP Conditioning ([`brainbitDsp.ts`](src/services/signals/brainbit/brainbitDsp.ts)):** Added zero-transient DC-pre-seeded `2nd-order Butterworth 1.0 Hz` high-pass filter before optional `60 Hz` notch and `linearDetrend`, keeping NeuroLab's audited D01–D04 `SignalProcessing.ts` functions unmodified.
- **Channel Quality & ADC Separation ([`eegQualityDiagnostics.ts`](src/services/signals/brainbit/eegQualityDiagnostics.ts)):** Separated dry-electrode DC offsets from the true Gain6 `±400,000 µV` ADC rail (`±380,000 µV` threshold), separated display scaling (`displayClipped`) from ADC saturation, tracked measurement age (`resistAgeSec`) + post-seating `contactStaleHint` (`Live (re-check)`), and suppressed Welch PSD (`psdStatus = 'suppressed'`) under `>= 35%` `50/60 Hz` hum or invalid waveforms while keeping traces visible.
- **Timing, Identity & Header Integrity:** Fixed burst callback rate spikes (`RATE_WINDOW_MS = 2000`), removed silent `Band Channel` substitution (`effectiveAnalysisChannelIndex`), updated global `Header.tsx` and `SignalQualityPanel.tsx` to distinguish fresh packet arrival from channel quality degradation, and added a deferred `Eyes Open vs Eyes Closed` card in `ExperimentsPage.tsx`.
- **See:** [EEG03_SIGNAL_INTEGRITY_REPORT.md](EEG03_SIGNAL_INTEGRITY_REPORT.md) and [EEG03_PHYSICAL_ACCEPTANCE_PROTOCOL.md](EEG03_PHYSICAL_ACCEPTANCE_PROTOCOL.md).
