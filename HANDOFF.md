# NeuroLab Handoff Document

**Last updated:** 2026-12-07  
**Active Phase:** Phase 2 remediation A01–A15 — explicitly authorized, WIP. Historical audit RED; independent acceptance remains pending after remediation.
**Active Branch:** `fix/phase-02-acceptance`, based on audited checkpoint `93376a0458a92486d0d9d15c4aa519eca7024240`.
**Implementation Ownership Status:** **Codex — exclusive implementation owner** for this remediation milestone.
**Verified Code Commit SHA:** `84110547b934835eb8ac417c77a58b4ce8887446` *(protocol/coordination docs commit stacked cleanly at branch tip; confirm tip via `git rev-parse HEAD`)*  
**PR #1 (`feat/phase-01-foundation` -> `main`):** https://github.com/Midnight-Ramen/NeuroLab/pull/1 (Open — held for Vercel guard check)  
**PR #2 (`feat/phase-02-signal-lab` -> `feat/phase-01-foundation`):** https://github.com/Midnight-Ramen/NeuroLab/pull/2 (Open; independent audit RED)
**Base Prototype Commit:** `171a5c528c723089584ca3f4e36487b7572aa7ed` (untouched on `main`, tagged `v0-prototype`)  

## Codex Independent Audit Checkpoint (2026-12-07)

**Subsequent authorization:** The user authorized all 15 fixes on the dedicated remediation branch, in Groups A (A01/A02/A12), B (A03–A05), C (A06–A11), D (A13–A15). GAME-01 ownership was released at private checkpoint `ee97fc0`; its implementation/assets must remain separate. This section below records the historical audit, not the current authorization boundary. Exact next action is Group A implementation and focused regression checks; see [PHASE2_REMEDIATION.md](PHASE2_REMEDIATION.md).

- Audited incoming remote tip: `ab5b6fb4365f6b78b46f9babfddf7023ae5b9d23`; code SHA above remains unchanged. This documentation-only checkpoint is a descendant; obtain its exact SHA with `git rev-parse HEAD` / `git ls-remote origin`.
- **Verdict: RED.** [PHASE2_AUDIT.md](PHASE2_AUDIT.md) records A01–A15 with severity, affected files, reproductions, verified results and recommended fixes. Versioned probe sources/results are in `docs/audits/phase-02/`.
- PR #1 baseline independently reproduced at `30a52a9`: lint/build pass, 20/20 unit, 12/12 browser. PR #2: lint/build pass, 33/33 unit/DSP/workflow, 24/24 browser.
- Standalone `type-check` is ineffective (root references are not traversed); build does check TS. Additional probes: 10/36 service/UI pass, 26 fail; 2/6 browser pass, 4 fail. Core valid-input DSP controls pass. Full details and harness correction notes are in the audit.
- Unfixed blockers: A01 freshness/idle safety, A02 headless session orchestration, A06 aligned recording timeline, A14 critical/high development-tool advisories. Other calibration, event, validation, playback and documentation defects are listed in the audit.
- No application source, accepted tests, dependency, CI or deployment configuration changed. All test processes completed; no local preview server remains running. Audit scratch artifacts were preserved outside the repository; reproduction sources remain versioned as text artifacts.
- No ownership conflict or pre-existing uncommitted work was found. Implementation ownership remains **Released (`None`)**.
- Vercel connector could list the accessible team but no NeuroLab project; dashboard auto-deploy guard remains unverified. PRs remain open, no merge or deployment performed.
- **Exact next NeuroLab action:** seek explicit Phase 2 remediation authorization; start A01/A02, then calibration/event and recording defects, and rerun all acceptance probes. Do not start Phase 2A.
- **Separate assignment:** user authorized GAME-01 in new private `Midnight-Ramen/NeuroLab-Games` after this audit checkpoint. Keep workspaces/repositories separate and do not integrate it into NeuroLab.

---

## Agent Handoff Checklist

- **Uncommitted changes:** None (clean working tree expected after pushing checkpoint commit; verify via `git status -sb`).
- **All recoverable work pushed to GitHub:** Yes (`origin/feat/phase-02-signal-lab`).
- **Unfinished repository tasks / tests:** Independent audit complete with RED verdict; A01–A15 remain unfixed pending authorization. Vercel `main` guard confirmation remains open. No unfinished audit tests.
- **Note on local preview server:** No audit test/preview process remains running at this checkpoint.
- **Incoming agent required steps (see `AGENTS.md` Rules 38–46):**
  1. Read `AGENTS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `SAFETY.md`, `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, and this `HANDOFF.md`.
  2. Run `git fetch --all --tags`, `git status -sb`, `git log -n 5 --oneline`, and `git ls-remote origin` to inspect the exact remote commit before trusting prior summaries.
  3. Reproduce relevant checks (`npm run type-check`, `npm run lint`, `npm test`, `npm run build`, `npx playwright test`) before modifying code.
  4. Claim ownership in `TASKS.md` and `HANDOFF.md` only after explicit phase authorization (do **not** merge `main`, deploy to Vercel, or start **Phase 2A** without explicit approval).

---

## Delivered Functionality (Antigravity Checkpoint — Audit Qualifications Above)

- **Zero-GC Circular Buffers (`src/services/signals/RingBuffer.ts`):** `Float64RingBuffer` & `ObjectRingBuffer<T>` backing 250 Hz EEG and 500 Hz EMG streams.
- **Synthetic Acquisition (`src/services/signals/SyntheticProviders.ts`):** `SyntheticEEGProvider` (8-ch `F3..T4` @ 250 Hz, wave presets, artifact injection `mains-60hz` / `eye-blink` / `loose-contact` / `dropout`) and `SyntheticEMGProvider` (500 Hz, contraction presets, 100 ms RMS, `0..1023` muscle power, calibrated `[0, 1]` activation, threshold triggers).
- **Client-Side DSP & Calibration (`src/services/signals/SignalProcessing.ts`, `CalibrationModal.tsx`):** Radix-2 Cooley-Tukey FFT, cached periodic Hann Welch PSD, 5 EEG bands (`Delta`–`Gamma`), 60 Hz IIR biquad notch filter, artifact scoring, and local `localStorage` resting/active calibration (`neurolab:calibration:eeg`, `neurolab:calibration:emg`).
- **Recording & Reusable Playback (`src/services/signals/SignalRecorder.ts`, `PlaybackProvider.ts`, `PlaybackBar.tsx`):** Local session capture, validated JSON export/import, `0.5x`/`1x`/`2x` scrubbing, and hardware-independent `PlaybackSignalProvider` implementing both `EEGSignalProvider` and `EMGSignalProvider`.
- **Headless Telemetry & Safety Watchdog (`src/services/signals/SignalSessionService.ts`, `src/services/signals/index.ts`, `SafetyManager.ts`, `Header.tsx`):** Publishes `SignalTelemetrySnapshot` (`calibratedActivation`, EMG `thresholdJustTriggered` / count, EEG bands, `quality` / `SIGNAL_MAX_AGE_MS = 750` freshness, calibration snapshot, and `SafetyManager` STOP state) cleanly without Signal Lab UI dependencies for future Phase 2A (`NeuroJump`) and Phase 3 (`Blockly`).
- **Canvas Rendering (`WaveformDisplay.tsx`, `SpectrumChart.tsx`):** `requestAnimationFrame` canvas waveforms and 0.5–65 Hz Welch PSD spectrum views.
- **Coordination Docs Added:** `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, and multi-agent rules (`AGENTS.md` Rules 38–46).

---

## Current Limitations & Blockers

1. **Vercel Auto-Deployment Blocker on `main`:** `vercel.json` specifies `"git": { "deploymentEnabled": false }`, but `main` (`171a5c5`) currently has no `vercel.json` and Vercel Dashboard (`Settings -> Git` / `Ignored Build Step` for App `125970627`) could not be inspected from GitHub/CLI tooling. `main` must not be merged without explicit confirmation/authorization.
2. **Physical hardware remains disconnected (Phases 4–6, 12):** BrainBit Headband Pro (3 units shipped), Backyard Brains Spiker:bit (strictly 2× AA isolated), micro:bit V2, Hummingbird Bit, Finch 2, ESP32, and AiHand remain planned.
3. **Phase boundaries preserved:** No Game Studio, universal game adapter, Phaser, Google Pillowfort assets, Blockly engine, proprietary EEG mental-state algorithms, or 3D Three.js views are installed.
4. **Windows Rollup override:** `package.json` uses `rollup` -> `npm:@rollup/wasm-node@4.68.9` due to Windows Smart App Control (Linux CI passes cleanly with `npm ci`).

---

## Files Added / Updated Across Phase 2 & Coordination Setup

- **Signals & Safety:** `src/common/types/signal.types.ts`, `src/services/signals/index.ts`, `RingBuffer.ts`, `SignalProvider.ts`, `SignalProcessing.ts`, `SyntheticProviders.ts`, `PlaybackProvider.ts`, `SignalRecorder.ts`, `SignalSessionService.ts`, `src/services/safety/SafetyManager.ts`, `src/app/providers/SafetyContext.ts`, `SafetyProvider.tsx`
- **UI Features:** `src/features/signal-lab/SignalLabPage.tsx`, `SignalLabPage.module.css`, `components/{WaveformDisplay,SpectrumChart,FrequencyBands,ElectrodeContactPanel,SignalQualityPanel,CalibrationModal,PlaybackBar}.tsx`, `components/SignalLabComponents.module.css`, `src/features/shell/Header.tsx`, `src/features/code-studio/CodeStudioPage.tsx`, `CodeStudioPage.module.css`, `src/features/help/HelpPage.tsx`
- **Tests:** `src/tests/unit/signal-processing-dsp.test.ts`, `src/tests/unit/signal-lab-workflow.test.ts`, `src/tests/e2e/signal-lab.spec.ts`
- **Docs & Coordination:** `AGENTS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `SAFETY.md`, `CHANGELOG.md`, `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, `HANDOFF.md`

---

## Historical Antigravity Verification Summary

Full matrix recorded in [ACCEPTANCE.md](ACCEPTANCE.md) (against code SHA `84110547b934835eb8ac417c77a58b4ce8887446`):
- `npm run type-check`: ✅ Pass (0 errors)
- `npm run lint`: ✅ Pass (0 errors, 0 warnings)
- `npm test`: ✅ Pass — 6 files, 33 tests
- `npm run build`: ✅ Pass — `dist/` built cleanly
- `npx playwright test`: ✅ Pass — 24 / 24 Chrome E2E tests (`1366×768`, `1600×900`, `1920×1080`)
- DSP CPU / Chrome Perf: ✅ `74.72 ms` for 250 ticks (`0.2989 ms`/tick); `318.06 ms` Chrome script duration / 4s (`9.39 MB` heap, `0` console errors)
- Clean Linux CI (`.github/workflows/ci.yml`): ✅ Pass (`47981285526` on `8411054`; docs checkpoint run verified on PR #2)

---

## Exact Continuation Action for Next Session

1. Read [PHASE2_AUDIT.md](PHASE2_AUDIT.md). Obtain explicit Phase 2 remediation authorization before editing the implementation; prioritize A01 freshness and A02 headless lifecycle, then calibration/events and recording integrity.
2. Reproduce failing audit cases and all original checks after authorized fixes; do not mark Phase 2 accepted until blockers are resolved.
3. Preserve the Vercel dashboard guard and explicit merge/deployment gates. Phase 2A integration still needs separate authorization/specification. GAME-01 work belongs in its separate private repository.

---

## Local Development Instructions

```bash
git clone https://github.com/Midnight-Ramen/NeuroLab.git
cd NeuroLab
npm install
npm run dev         # http://localhost:5173
npm run type-check  # tsc --noEmit
npm run lint        # eslint with --max-warnings 0
npm test            # vitest run
npm run build       # tsc -b && vite build
npm run test:e2e    # Playwright tests across 1366x768, 1600x900, 1920x1080
```
