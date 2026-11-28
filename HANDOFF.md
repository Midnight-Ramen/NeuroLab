# NeuroLab Handoff Document

**Last updated:** 2026-11-28  
**Branch:** `feat/phase-01-foundation`  
**Base Prototype Commit:** `171a5c5` (preserved on `main` and tagged `v0-prototype`)

---

## Completed Functionality

### Phase 0 — Architecture Audit
- Audited `https://github.com/Midnight-Ramen/NeuroLab` (`146fb5e`..`171a5c5`, Aug 2026): preserved station ID workflow, BlueBird probe patterns, diagnostics, and STOP safety concepts; permanently removed `@neurosity/sdk` / Crown login (`NeurosityClient.ts`) and replaced monolithic `src/App.tsx`.
- Audited `https://github.com/Midnight-Ramen/Sight2Motion` (`v0.6.0`, read-only): documented reuse recommendations in `ARCHITECTURE.md` (`RobotAdapter`/`RobotRouter`/`RobotCapabilities`, `SensorProvider`, `RuleEngine`, `ActionEngine`, `BlocklyBridge`, `ProjectStorage`, `ExecutionDiagnostics`, `HardwareRequestGate`, safety cancellation, and Vitest/Playwright testing strategies). Zero private Sight2Motion code copied.
- Preserved original prototype in Git history on `main` (`171a5c5`) with annotated tag `v0-prototype`.

### Phase 1 — Application Shell & Design System
- **App Shell:** Collapsible Indigo sidebar (`Home`, `Signal Lab`, `Code Studio`, `Simulator`, `Devices`, `Experiments`, `Settings`, `Help & Docs`), persistent header with workspace breadcrumb, active project badge, dynamic Input/Output status pills, and persistent Emergency `STOP` button with alert banner.
- **Safety System:** Singleton `SafetyManager` + `SafetyProvider` with default safe/inactive boot state, persistent one-way `STOP` latch, blocked arming while latched or stale, explicit manual reset, and disconnect disarming.
- **Home Workspace:** Hero section, Quick Start shortcuts (`Explore EEG`, `Explore EMG`, `Start Virtual Lab`, `Experiments`), working New Project modal, working Open Project modal (with JSON file import), Recent Projects list with delete, and Featured Experiments.
- **Signal Lab:** EEG, EMG, and Combined tabs with 8-channel pre-seeded synthetic EEG preview waveforms, EMG waveform + RMS meter, 5-band frequency power bars, 10-20 electrode contact preview, calibration preview modal, and synthetic snapshot JSON export. All synthetic data clearly labeled.
- **Code Studio:** Resizable (drag + keyboard) and collapsible 3-panel layout (`Inputs`, `Programming`, `Outputs`), editable project title, honest Phase 3 Blockly workspace boundary (no fake blocks or fake execution), controlled synthetic sliders, Virtual LED preview, and live execution/safety diagnostics feed.
- **Simulator:** Environment picker for all 8 environments (`Virtual LED` Phase 1 preview + `Virtual Servo`, `NeuroProsthetics`, `NeuroFeedback`, `NeuroHome`, `NeuroRobotics`, `NeuroSpace`, `NeuroAccess` clearly marked Planned), working Reset, Cycle Preview, Fullscreen toggle, Output Configuration panel, and STOP latch inhibition.
- **Devices:** Local Classroom Station ID bar, categorized Input & Output device cards (`Simulated`, `Not connected`, `Planned`), Setup & Troubleshooting modal for every device, `"Use in Code Studio"` action on simulated devices, and safety disclaimers.
- **Experiments:** 8 activities with category/availability filters, learning objectives, required sensors/outputs, and working `"Start Experiment in Signal Lab"` launcher for Phase 1 available activities.
- **Secondary Workspaces:** Working `Settings` (Station config, safety latch test/reset, clear local projects) and `Help & Docs` (quick start, EEG/EMG glossary, STOP/EMG safety rules, roadmap).

---

## Current Limitations

1. **Google Blockly is not installed (Phase 3).** Code Studio renders the architectural boundary only; `Run (Phase 3)` is intentionally disabled.
2. **Signal Lab uses synthetic preview waveforms only (Phase 2).** Full signal processing (FFT/Welch bands), continuous recording/playback, and baseline calibration arrive in Phase 2.
3. **Physical hardware adapters are not connected (Phases 4–6, 12).** BrainBit (`web-neurosdk-brainbit`), MyoWare, Hummingbird, Finch 2, micro:bit, ESP32, and Hiwonder AiHand remain disconnected/planned.
4. **Three.js / R3F is not installed (Phase 8A/8B).** Only the 2D Virtual LED simulator preview is active in Phase 1; 3D prosthetic hand simulation precedes physical AiHand integration.
5. **Windows Smart App Control Rollup workaround:** `package.json` includes `"overrides": { "rollup": "npm:@rollup/wasm-node@4.68.9" }` because Windows Application Control blocked the native `rollup.win32-x64-msvc.node` addon on this workstation.

---

## Important Architectural Decisions

1. **Feature-first modular layout:** `src/app/`, `src/common/`, `src/features/`, `src/services/`, `src/tests/` with strict downward dependency direction and CSS Modules throughout.
2. **Singleton `SafetyManager` bridged via `useSyncExternalStore`:** Ensures React UI and future non-React device adapters share one authoritative safety state machine.
3. **Input-output independence:** `SignalProvider` (`services/signals/`) and `OutputDeviceAdapter` (`services/devices/`) have zero mutual coupling.
4. **Local-only browser persistence:** Projects (`neurolab:projects`), active project ID (`neurolab:active-project-id`), station pairing (`neurolab:station`), and sidebar collapse (`neurolab:sidebar-collapsed`) persist in `localStorage` with schema validation and zero cloud telemetry.

---

## Files Changed

- **Modified/Replaced from `v0-prototype`:** `.gitignore`, `README.md`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`
- **Removed from `v0-prototype`:** `src/styles.css`, `src/finch/FinchClient.ts`, `src/neurosity/NeurosityClient.ts`
- **Added:** `tsconfig.app.json`, `tsconfig.node.json`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`, `vercel.json`, `public/favicon.svg`, `src/vite-env.d.ts`, `src/app/**`, `src/common/**`, `src/features/**`, `src/services/**`, `src/tests/**`, `AGENTS.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `ROADMAP.md`, `SAFETY.md`, `HARDWARE.md`, `HANDOFF.md`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`

---

## Test Results (Verified After Final Source Edit)

| Check | Command | Result |
|---|---|---|
| TypeScript check | `npm run type-check` | ✅ Pass (0 errors) |
| ESLint | `npm run lint` | ✅ Pass (0 errors, 0 warnings) |
| Unit & component tests | `npm test` (`vitest run`) | ✅ Pass — 4 files, 20 tests passed |
| Production build | `npm run build` (`tsc -b && vite build`) | ✅ Pass — built in 10.49s |
| Browser E2E tests | `npx playwright test` (Chrome `1366×768`, `1600×900`, `1920×1080`) | ✅ Pass — 12 / 12 passed |

---

## Pending Issues

1. Feature branch `feat/phase-01-foundation` is committed locally only — do NOT merge to `main`, push, or deploy to Vercel without user approval.
2. Verify BrainBit Web SDK (`web-neurosdk-brainbit`) exact 8-channel Headband Pro API and classroom redistribution licensing before Phase 5.
3. Obtain explicit licensing/authorization before transferring any private code from Sight2Motion (currently zero code copied).

---

## Exact Next Milestone — Phase 2

**Branch:** `feat/phase-02-signal-lab` (after Phase 1 approval)  
**Scope:** Functional synthetic EEG/EMG Signal Lab and calibration:
1. Ring-buffered `SyntheticEEGProvider` & `SyntheticEMGProvider` with configurable rhythms, artifact bursts, and noise controls.
2. Real-time client-side FFT / Welch band power calculation from synthetic streams.
3. Baseline calibration workflow (resting vs. active capture stored locally).
4. Signal freshness watchdog (`SIGNAL_MAX_AGE_MS = 750`) and signal quality / electrode impedance simulation.
5. Local session recording and playback (JSON export/replay) with zero cloud uploads.

---

## Local Development Instructions

```bash
cd C:\\Users\\jonat\\Documents\\NeuroLab
npm install
npm run dev         # http://localhost:5173
npm run type-check  # tsc --noEmit
npm run lint        # eslint with --max-warnings 0
npm test            # vitest run (unit tests)
npm run build       # tsc -b && vite build
npm run test:e2e    # Playwright tests across 1366x768, 1600x900, 1920x1080
```
