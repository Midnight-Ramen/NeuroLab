# NeuroLab Handoff Document

**Last updated:** 2026-12-07  
**Active Branch:** `feat/phase-02-signal-lab` (branched from validated `feat/phase-01-foundation` @ `30a52a9`)  
**PR #1 (`feat/phase-01-foundation` -> `main`):** Open (not merged due to Vercel deployment guard blocker noted below)  
**PR #2 (`feat/phase-02-signal-lab` -> `feat/phase-01-foundation`):** https://github.com/Midnight-Ramen/NeuroLab/pull/2  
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
- **Recording & Playback (`SignalRecorder.ts`, `PlaybackProvider.ts`, `PlaybackBar.tsx`):**
  - Continuous local session recording, compact `localStorage` persistence (`neurolab:recordings`, max 5 sessions), schema-validated JSON export/import (`validateRecordingJson`), and `PlaybackSignalProvider` (`EEGSignalProvider` & `EMGSignalProvider`) driving `0.5x` / `1x` / `2x` scrub playback, Welch PSD, and calibrated EMG activation.
- **Headless Telemetry, Freshness Watchdog & Safety (`SignalSessionService.ts`, `src/services/signals/index.ts`, `SafetyManager.ts`, `Header.tsx`):**
  - Publishes hardware-independent `SignalTelemetrySnapshot` (`getTelemetry()`, `subscribeTelemetry()`) giving future consumers (such as Phase 2A Game Studio and Phase 3 Blockly) direct UI-independent access to calibrated EMG activation, EMG threshold triggers/counters, EEG band powers, quality/freshness, calibration state, synthetic/playback providers, and `SafetyManager` STOP state.
  - Monitors stream timestamp freshness against `SIGNAL_MAX_AGE_MS = 750`, updates the global Header pill (`Signal Stale (>750ms)`), disarms armed outputs via `SafetyManager.setSignalFreshness(false)`, blocks re-arming until fresh frames resume, and never auto-rearms on recovery.
- **Canvas Visualization (`WaveformDisplay.tsx`, `SpectrumChart.tsx`):**
  - `requestAnimationFrame` `<canvas>` waveform and 0.5–65 Hz Welch PSD rendering using zero-GC `Float64Array` display windows; zero horizontal overflow across `1366×768`, `1600×900`, and `1920×1080`.

---

## Current Limitations

1. **No physical hardware connectivity (Phases 4–6, 12):** BrainBit Headband Pro (3 units shipped), Backyard Brains Spiker:bit (`SpikerBitProvider`), micro:bit V2, Hummingbird Bit, Finch 2, ESP32, and AiHand remain disconnected/planned.
2. **No Game Studio / NeuroJump integration yet (Phase 2A):** Game Studio navigation, universal game adapter, Phaser, and Pillowfort game dependencies are intentionally deferred until separate Phase 2A authorization.
3. **No proprietary EEG mental-state metrics:** Spectral calculations expose objective band powers and peak frequencies only; BrainBit focus/relaxation indices remain deferred to Phase 5 (experimental-only labeling).
4. **Google Blockly execution is not installed (Phase 3):** Code Studio prepares the workspace shell and reads saved local calibration thresholds without running Blockly yet.
5. **3D prosthetic hand simulator is not installed (Phase 8A):** Three.js / React Three Fiber remains deferred until Phase 8A, prior to Phase 12 physical robotic hand integration.
6. **Vercel deployment guard unverified on `main`:** Cannot inspect or modify NeuroLab Vercel Dashboard settings from local GitHub/CLI tooling.
7. **Windows Smart App Control Rollup workaround:** `package.json` retains `rollup` override to `npm:@rollup/wasm-node@4.68.9`.

---

## Important Architectural Decisions

1. **Typed zero-GC ring buffers & in-place display windows:** High-frequency 250 Hz EEG and 500 Hz EMG streams write into fixed `Float64RingBuffer` storage and copy into reusable `Float64Array` windows for `<canvas>` rendering, avoiding per-tick React state array copies and SVG DOM churn.
2. **Feature isolation preserved:** `SignalSessionService` bridges signal freshness cleanly into singleton `SafetyManager`, allowing `Header` and `SignalLabPage` to reflect staleness without cross-feature imports.
3. **Hardware-independent synthetic contract:** All new DSP, calibration, recording, and safety watchdog logic operates purely on `SignalProvider` / `EMGSignalProvider` / `EEGSample` / `EMGSample` interfaces cleanly shared with upcoming Phase 5 (`BrainBit`) and Phase 6 (`Spiker:bit`) adapters.

---

## Files Added / Modified in Phase 2

- `src/common/types/signal.types.ts`
- `src/services/signals/RingBuffer.ts` (new), `SignalProvider.ts`, `SignalProcessing.ts`, `SyntheticProviders.ts` (new), `PlaybackProvider.ts` (new), `SignalRecorder.ts` (new), `SignalSessionService.ts` (new), `src/services/signals/index.ts` (new)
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
| Unit & DSP Tests | `npm test` (`vitest run`) | ✅ Pass — 6 files, 33 tests passed |
| Production Build | `npm run build` (`tsc -b && vite build`) | ✅ Pass — built cleanly into `dist/` |
| Browser E2E | `npx playwright test` (`1366×768`, `1600×900`, `1920×1080`) | ✅ Pass — 24 / 24 Chrome tests passed |
| DSP CPU Benchmark | 250 ticks (10s @ 250 Hz EEG + Welch PSD + 500 Hz EMG) | ✅ `74.72 ms` total (`0.2989 ms` / 40 ms tick) |
| Chrome Runtime Perf | 4.0s live Combined stream via CDP on `vite preview` | ✅ `318.06 ms` script time over 4s (`9.39 MB` JS heap end, `0` console errors) |
| Clean Linux CI | `.github/workflows/ci.yml` (`ubuntu-latest`, Node 24) | Verify on PR #2 (`https://github.com/Midnight-Ramen/NeuroLab/pull/2`) |

---

## Exact Next Milestone — Phase 2A (Before Phase 3)

**Branch:** `feat/phase-02a-game-studio` (after Phase 2 independent acceptance & separate Phase 2A specification)  
**Scope:**
1. Integrate the Google Pillowfort-generated TypeScript/Phaser game **NeuroJump** via its external JavaScript controller (`jump`, `speed`, `difficulty`, `pause`, `reset`, level selection, gameplay events).
2. Implement a universal hardware-independent game adapter consuming `@/services/signals` (`SignalSessionService` calibrated EMG activation, EMG threshold events, EEG band powers, quality/freshness, calibration state, synthetic/playback providers) and `SafetyManager` STOP state with zero direct Signal Lab UI coupling.
3. Subsequent milestone after Phase 2A: **Phase 3** (`feat/phase-03-blockly` — Blockly runtime + Virtual LED/Servo).
