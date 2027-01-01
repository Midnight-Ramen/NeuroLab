# EEG-03: BrainBit Signal Integrity & Validation Report

**Date:** 2027-01-01  
**Branch:** `feat/eeg-02-brainbit-integration` (extending prior checkpoint `bbed6f8`)  
**Hardware Under Test:** `BRAINBIT-01` (`BB Pro`, DIS `"48.3"`, `FW 1.11.0`, `HW 2.0.0`, 8 channels @ `250 Hz`: `O2, T4, T6, Fp2, T5, T3, O1, Fp1`)  
**Acceptance Gate Status:** Software & DSP verification **PASSED** · Physical Round 3 (`EEG-03`) acceptance **PENDING INSTRUCTOR EXECUTION**

---

## 1. Empirical Root Causes & Remediations (Priority 1)

| Observed Hardware Symptom | Verified Root Cause | Implemented EEG-03 Fix |
| --- | --- | --- |
| Raw offsets in tens of thousands of µV triggered `"Clipping / saturation"` and polluted PSD (`97–100% Delta`) | `eegQualityDiagnostics.ts` flagged `|v| >= 100 mV` across raw microvolts while Gain6 BrainBit ADC rail is `±400,000 µV` (`2.4 V / 6`), and no 1.0 Hz high-pass filter preceded `60 Hz` notch / Welch PSD. Dry Ag/AgCl half-cell potentials (`±10..150 mV`) created massive step transients. | Added [`BiquadHighPassFilter`](src/services/signals/brainbit/brainbitDsp.ts#L15-L65) (`2nd-order Butterworth, 1.0 Hz @ 250 Hz`) with exact DC steady-state pre-seeding (`H(1) = 0`), followed by optional `60 Hz` notch and `linearDetrend`, feeding `computeConditionedBrainBitPSD` (preserving audited [`SignalProcessing.ts`](src/services/signals/SignalProcessing.ts) D01–D04 functions untouched). |
| Apparent display clipping mixed up with hardware rail saturation | UI display scaling (`±150 µV`) was conflated with ADC saturation. | Separated `BRAINBIT_ADC_SATURATION_THRESHOLD_UV = 380_000` (`adcSaturated`) from `displayClipped` (`> ±displayScaleUv`) and reported `rawDcOffsetUv` independently ([`eegQualityDiagnostics.ts`](src/services/signals/brainbit/eegQualityDiagnostics.ts#L17-L299)). |
| Strong `60 Hz` hum caused `94% Gamma` when Notch was off | `EEG_BAND_RANGES` defines `gamma` as `30–100 Hz`, so un-notched `60 Hz` mains energy sits squarely inside `gamma`. | Retained exact D03 `gamma = [30, 100]` band definition, and suppressed Welch PSD (`psdStatus = 'suppressed'`) whenever `50/60 Hz` narrowband interference reaches `>= 35%` while keeping waveforms visible for student observation. |
| `Band Channel` showed `O2` while PSD badge displayed `T4` or `T6` | `BrainBitProvider.recomputeSpectra()` silently fell back to `validIndices[0]` without updating `analysisChannelIndex`. | Removed `effectiveAnalysisChannelIndex` and silent fallback completely. PSD now evaluates **only** the selected `analysisChannelIndex`; if excluded or invalid, `psdStatus` enters `'suppressed'` with an explicit explanation and optional manual `"Switch Band Channel to <firstValidLabel>"` action. |
| Measured rate spiked to `418.9 Hz` instead of `250 Hz` | `BrainBitProvider` pushed `[nowMs, nowMs, nowMs, nowMs]` per 4-sample packet into a 32-sample array; coalesced BLE callbacks shrank time span. | Replaced with callback-arrival sliding window (`RATE_WINDOW_MS = 2000`, `RATE_MIN_SPAN_MS = 400`), holding steady near `~250 Hz` across bursty BLE delivery. |
| `O2` stayed locked `"Open"` even with visible EEG activity | `BB Pro` `FW 1.11.0` cannot stream `Resist` concurrently with `Signal`; an earlier pre-EEG `Open` reading permanently disqualified `O2` even after re-seating. | Added `resistAgeSec`, `liveSignalDetected`, and `contactStaleHint` (`Live (re-check)`), allowing re-seated channels with clean waveforms to participate (`validatedQuality` capped at `'fair'` until re-checked). |
| Global Header showed `"Signal Stale / Invalid"` / `"BrainBit (Disconnected)"` during live streaming | [`Header.tsx`](src/features/shell/Header.tsx) lacked a `brainbit` status formatter and fell back to disconnected/stale copy whenever `quality !== 'good'`. | Added explicit `brainBitMeta` states (`Live EEG`, `Signal Artifact`, `Contact check`, `Connected idle`, `Stale`, `Stopped`) and separated packet freshness (`<= 750 ms`) from channel quality in [`SignalQualityPanel.tsx`](src/features/signal-lab/components/SignalQualityPanel.tsx) and [`SignalLabPage.tsx`](src/features/signal-lab/SignalLabPage.tsx). |
| Clicking `localhost:5173` showed `"Live EEG is coming soon"` | An unrelated background Node process (`::1:5173`, `PID 14860`) occupied port `5173`. | Isolated instructor preview verified on `http://localhost:5190/devices?device=brainbit` (`127.0.0.1:5190`). |

---

## 2. Priority 2–4 & Preservation Gates

- **Audited Scientific Calculations (`D01–D04`):** `computeFFT`, `computeWelchPSD`, `computeBandPowersFromPSD`, `EEG_BAND_RANGES`, and `BiquadNotchFilter` in `src/services/signals/SignalProcessing.ts` remain unmodified and re-verified (`D01 max FFT error 3.31e-13`, `D02 max PSD error 1.33e-15`).
- **Flexible Montages & Partial-Channel Operation:** Preserves manual Standard (`Fp1, Fp2, T3, T4, T5, T6, O1, O2`) and Central Strap (`Fp1, Fp2, C3, C4, T5, T6, O1, O2`) mappings on verified SDK slots (`ch[5]` = `T3/C3`, `ch[1]` = `T4/C4`), 6-channel subsets, single/partial valid channel exploration (`summarizeChannelDiagnostics`), and non-persistent local-only handling.
- **Deferred Guided Experiment:** Added `Eyes Open vs Eyes Closed (Occipital Alpha)` (`exp-eyes-open-closed`) in [`ExperimentsPage.tsx`](src/features/experiments/ExperimentsPage.tsx) as **planned/deferred (`available: false`)** pending physical EEG-03 validation. No attention, relaxation, or alpha-detection claims are made.
- **Dependency Audit & Coordination:**
  - `npm audit --omit=dev --audit-level=moderate` -> **`0` production vulnerabilities**.
  - Full `npm audit` reports **`6` pre-existing `devDependencies` vulnerabilities** (`2` moderate, `4` high; e.g., tooling/test runner chain), left untouched here and documented for coordinated dependency remediation with Codex.
- **SDK Gate:** `@neurosdk2/websdk@1.0.1` (`ISC`) + `vite.websdkPlugin.ts` remains local/instructor-gated pending vendor licensing confirmation; zero merge or deployment performed.

---

## 3. Verification Results (Post-Final-Edit)

| Check | Command | Observed Result |
| --- | --- | --- |
| TypeScript | `npm.cmd run type-check` | **PASSED** (`0` errors) |
| ESLint | `npm.cmd run lint` | **PASSED** (`0` warnings) |
| Unit Tests | `npm.cmd test` | **PASSED** (`14` files, `89/89` tests, including `7/7` in `brainbit-ble.test.ts`) |
| Phase 2 Scientific & UI Audit (Unit) | `npm.cmd run test:audit:unit` | **PASSED** (`2` files, `36/36` tests, D01–D04 intact) |
| Production Build | `npm.cmd run build` | **PASSED** (`1696` modules transformed) |
| Playwright E2E (`1366`, `1600`, `1920`) | `npm.cmd run test:e2e` | **PASSED** (`64` passed, `2` pre-existing skipped perf cases, `0` failed) |
| Phase 2 Browser Audit (`1366`, `1600`, `1920`) | `npm.cmd run test:audit:e2e` | **PASSED** (`18/18` passed) |
| Production Dependency Audit | `npm.cmd audit --omit=dev --audit-level=moderate` | **PASSED** (`found 0 vulnerabilities`) |
