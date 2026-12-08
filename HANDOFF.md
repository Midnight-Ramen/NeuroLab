# NeuroLab Handoff Document

**Last updated:** 2026-12-07  
**Active Branch:** `feat/phase-02-signal-lab` (branched from validated `feat/phase-01-foundation` @ `30a52a9`)  
**PR #1 (`feat/phase-01-foundation` -> `main`):** Held open (not merged due to Vercel deployment guard blocker noted below)  
**Base Prototype Commit:** `171a5c5` (untouched on `main` and preserved with tag `v0-prototype`)  

---

## Deployment Guard & `main` Integration Status

- **Blocker preventing automated `main` merge:** `https://github.com/Midnight-Ramen/NeuroLab` has the `Vercel` GitHub App (`125970627`) installed, which historically auto-deployed every push on `main` to `https://neuro-lab-chi.vercel.app/` (5 production deployments on `2026-08-07`, last on `171a5c5`).
- Although `vercel.json` on `feat/phase-01-foundation` and `feat/phase-02-signal-lab` contains `"git": { "deploymentEnabled": false }`:
  1. `main` (`171a5c5`) currently has **no `vercel.json`**, and per Vercel's documentation a push/merge that first introduces `vercel.json` on a target branch is not guaranteed to suppress the incoming build unless the project's Vercel Dashboard settings independently prevent it.
  2. There is no authenticated `vercel` CLI session or Vercel Dashboard API access from this workspace to verify `Settings -> Git` (`Ignored Build Step`, branch pause, or active Git hook behavior) for the NeuroLab project.
- Following the Phase 1/2 safety rule ("If the deployment guard cannot be established, report the specific blocker and continue Phase 2 from the validated foundation branch without changing main"), `main` and PR #1 were left untouched and Phase 2 was implemented on `feat/phase-02-signal-lab`.

---

## Completed Functionality (Phase 2 — Functional Signal Lab)

- **Ring-Buffered Synthetic Acquisition (`RingBuffer.ts`, `SyntheticProviders.ts`):**
  - `SyntheticEEGProvider`: 8-channel (`F3`, `F4`, `C3`, `C4`, `O1`, `O2`, `T3`, `T4`) synthetic 250 Hz synthesis backed by pre-allocated `Float64RingBuffer` instances, presets (`alpha-relaxed`, `beta-focused`, `theta-slow`, `delta-deep`, `mixed`), alpha gain, noise control, and realistic artifact modes (`none`, `mains-60hz`, `eye-blink`, `loose-contact`, `dropout`).
  - `SyntheticEMGProvider`: single-channel 500 Hz synthetic motor-unit synthesis backed by `Float64RingBuffer`, sliding 100 ms RMS, `musclePower` (`0..1023`), calibrated `normalizedActivation` (`0..1`), threshold trigger events (`EMGSample`), and preset effort patterns (`idle`, `moderate`, `strong`, `intermittent`).
- **Real Client-Side DSP (`SignalProcessing.ts`):**
  - In-place Radix-2 Cooley-Tukey FFT (`fftInPlace`), cached periodic Hann windowing, DC mean removal, overlapping **Welch Power Spectral Density** (`computeWelchPSD`), and band integration (`Delta` 0.5–4 Hz, `Theta` 4–8 Hz, `Alpha` 8–12 Hz, `Beta` 12–30 Hz, `Gamma` 30–100 Hz) in relative `%`, `dB`, and `µV²`.
  - Second-order **60 Hz IIR Biquad Notch Filter** (`BiquadNotchFilter`) and normalized artifact estimation (`computeArtifactScore`).
  - Quantitative unit tests verify Parseval energy conservation (<4% error), >85% band dominance across all 5 bands, 4:1 composite amplitude-squared ratio, and >88% alpha retention with >80% artifact reduction under 60 Hz notch filtering.
- **Local Baseline Calibration (`CalibrationModal.tsx`, `calibrationStore`):**
  - Interactive resting-baseline vs. active-target capture modal for both EEG (alpha %) and EMG (muscle power), persisting `CalibrationProfile` entries strictly to `localStorage` (`neurolab:calibration:eeg`, `neurolab:calibration:emg`) and reflected in Code Studio's Baseline Calibration dialog.
- **Recording & Playback (`SignalRecorder.ts`, `PlaybackBar.tsx`):**
  - Continuous local session recording, compact `localStorage` persistence (`neurolab:recordings`, max 5 sessions), schema-validated JSON export/import (`validateRecordingJson`), and `0.5x` / `1x` / `2x` scrub playback driving live waveforms and Welch PSD analysis.
- **Freshness Watchdog & Safety Integration (`SignalSessionService.ts`, `SafetyManager.ts`, `Header.tsx`):**
  - Monitors stream timestamp freshness against `SIGNAL_MAX_AGE_MS = 750`.
  - Simulating signal dropout automatically marks signals stale, updates the global Header pill (`Signal Stale (>750ms)`), displays an alert banner, disarms armed outputs via `SafetyManager.setSignalFreshness(false)`, blocks re-arming until fresh frames resume, and never auto-rearms on recovery.
- **Canvas Visualization (`WaveformDisplay.tsx`, `SpectrumChart.tsx`):**
  - `requestAnimationFrame` `<canvas>` waveform and 0.5–65 Hz Welch PSD rendering using zero-GC `Float64Array` display windows; zero horizontal overflow across `1366×768`, `1600×900`, and `1920×1080`.

---

## Current Limitations

1. **No physical hardware connectivity (Phases 4–6, 12):** BrainBit Headband Pro (3 units shipped), Backyard Brains Spiker:bit (`SpikerBitProvider`), micro:bit V2, Hummingbird Bit, Finch 2, ESP32, and AiHand remain disconnected/planned.
2. **No proprietary EEG mental-state metrics:** Spectral calculations expose objective band powers and peak frequencies only; BrainBit focus/relaxation indices remain deferred to Phase 5 (experimental-only labeling).
3. **Google Blockly execution is not installed (Phase 3):** Code Studio prepares the workspace shell and reads saved local calibration thresholds without running Blockly yet.
4. **3D prosthetic hand simulator is not installed (Phase 8A):** Three.js / React Three Fiber remains deferred until Phase 8A, prior to Phase 12 physical robotic hand integration.
5. **Vercel deployment guard unverified on `main`:** Cannot inspect or modify NeuroLab Vercel Dashboard settings from local GitHub/CLI tooling.
6. **Windows Smart App Control Rollup workaround:** `package.json` retains `rollup` override to `npm:@rollup/wasm-node@4.68.9`.

---

## Important Architectural Decisions

1. **Typed zero-GC ring buffers & in-place display windows:** High-frequency 250 Hz EEG and 500 Hz EMG streams write into fixed `Float64RingBuffer` storage and copy into reusable `Float64Array` windows for `<canvas>` rendering, avoiding per-tick React state array copies and SVG DOM churn.
2. **Feature isolation preserved:** `SignalSessionService` bridges signal freshness cleanly into singleton `SafetyManager`, allowing `Header` and `SignalLabPage` to reflect staleness without cross-feature imports.
3. **Hardware-independent synthetic contract:** All new DSP, calibration, recording, and safety watchdog logic operates purely on `SignalProvider` / `EMGSignalProvider` / `EEGSample` / `EMGSample` interfaces cleanly shared with upcoming Phase 5 (`BrainBit`) and Phase 6 (`Spiker:bit`) adapters.

---

## Files Added / Modified in Phase 2

- `src/common/types/signal.types.ts`
- `src/services/signals/RingBuffer.ts` (new)
- `src/services/signals/SignalProcessing.ts`
- `src/services/signals/SyntheticProviders.ts` (new)
- `src/services/signals/SignalProvider.ts`
- `src/services/signals/SignalRecorder.ts` (new)
- `src/services/signals/SignalSessionService.ts` (new)
- `src/services/safety/SafetyManager.ts`, `src/app/providers/SafetyContext.ts`, `src/app/providers/SafetyProvider.tsx`
- `src/features/signal-lab/SignalLabPage.tsx`, `src/features/signal-lab/SignalLabPage.module.css`
- `src/features/signal-lab/components/WaveformDisplay.tsx`, `SpectrumChart.tsx` (new), `FrequencyBands.tsx`, `ElectrodeContactPanel.tsx`, `SignalQualityPanel.tsx`, `CalibrationModal.tsx` (new), `PlaybackBar.tsx` (new), `SignalLabComponents.module.css`
- `src/features/shell/Header.tsx`, `src/features/code-studio/CodeStudioPage.tsx`, `src/features/code-studio/CodeStudioPage.module.css`, `src/features/help/HelpPage.tsx`
- `src/tests/unit/signal-processing-dsp.test.ts` (new), `src/tests/unit/signal-lab-workflow.test.ts` (new), `src/tests/e2e/signal-lab.spec.ts` (new)
- `ROADMAP.md`, `ARCHITECTURE.md`, `SAFETY.md`, `CHANGELOG.md`, `HANDOFF.md`

---

## Latest Verification Results

| Check | Scope / Command | Result |
|---|---|---|
| TypeScript | `npm run type-check` (`tsc --noEmit`) | ✅ Pass (0 errors) |
| ESLint | `npm run lint` (`--max-warnings 0`) | ✅ Pass (0 errors, 0 warnings) |
| Unit & DSP Tests | `npm test` (`vitest run`) | ✅ Pass — 6 files, 32 tests passed |
| Production Build | `npm run build` (`tsc -b && vite build`) | ✅ Pass (`dist/` built cleanly in 4.35s) |
| Browser E2E | `npx playwright test` (`1366×768`, `1600×900`, `1920×1080`) | ✅ Pass — 24 / 24 Chrome tests passed |
| DSP CPU Benchmark | 250 ticks (10s @ 250 Hz EEG + Welch PSD + 500 Hz EMG) | ✅ `46.75 ms` total (`0.187 ms` / 40 ms tick) |
| Chrome Runtime Perf | 4.0s live Combined stream via CDP on `vite preview` | ✅ `298.32 ms` script time over 4s (`6.77 MB` JS heap, `-0.24 MB` delta, 0 console errors) |
| Clean Linux CI | `.github/workflows/ci.yml` (`ubuntu-latest`, Node 24) | Verify URL from Phase 2 PR below |

---

## Exact Next Milestone — Phase 3

**Branch:** `feat/phase-03-blockly` (after Phase 2 PR review/approval and Vercel `main` guard confirmation)  
**Scope:**
1. Integrate Google Blockly into Code Studio (`BlocklyBridge`, `RuleEngine`, `ActionEngine`)
2. Bind hardware-independent synthetic/calibrated EEG & EMG streams into live rule evaluation
3. Control interactive Virtual LED and Virtual Servo outputs gated strictly by `SafetyManager`
