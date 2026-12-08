# NeuroLab Handoff Document

**Last updated:** 2026-12-07  
**Branch:** `feat/phase-01-foundation`  
**Base Prototype Commit:** `171a5c5` (preserved on `main` and tagged `v0-prototype`)  
**Previous Phase 1 Commit:** `0031e9d` (amendment update pending commit below)

---

## Completed Functionality

### Phase 0 — Architecture Audit
- Audited `https://github.com/Midnight-Ramen/NeuroLab` (`146fb5e`..`171a5c5`, Aug 2026): preserved station ID workflow, BlueBird probe patterns, diagnostics, and STOP safety concepts; permanently removed `@neurosity/sdk` / Crown login (`NeurosityClient.ts`) and replaced monolithic `src/App.tsx`.
- Audited `https://github.com/Midnight-Ramen/Sight2Motion` (`v0.6.0`, read-only): documented reuse recommendations in `ARCHITECTURE.md`. Zero private Sight2Motion code copied.
- Preserved original prototype in Git history on `main` (`171a5c5`) with annotated tag `v0-prototype`.

### Phase 1 — Application Shell & Design System
- **App Shell:** Collapsible Indigo sidebar (`Home`, `Signal Lab`, `Code Studio`, `Simulator`, `Devices`, `Experiments`, `Settings`, `Help & Docs`), persistent header with workspace breadcrumb, active project badge, dynamic Input/Output status pills, and persistent Emergency `STOP` button with alert banner.
- **Safety System:** Singleton `SafetyManager` + `SafetyProvider` with default safe/inactive boot state, persistent one-way `STOP` latch, blocked arming while latched or stale, explicit manual reset, and disconnect disarming.
- **Hardware Requirements Amendment (Dec 2026):**
  - Recorded shipment of the **3 BrainBit Headband Pro units** (Phase 5 Web Bluetooth).
  - Replaced primary EMG hardware target with **Backyard Brains Spiker:bit** (**Phase 6**: `SpikerBitProvider`, compatible micro:bit BLE firmware, onboard `P0` servo capability `spikerbit-servo`, zero BlueBird dependency).
  - Preserved hardware-independent `EMGSignalProvider` & `EMGSample` contract distinguishing **raw samples**, **processed muscle power**, **normalized activation**, and **threshold events**.
  - Audited `BackyardBrains/pxt-spikerbit` (`v1.0.6`, MIT) and schematic `SpikerBit_V421.kicad_sch` (`2025-01-14`): documented lack of galvanic isolation (strictly **2× AA battery power only** when student electrodes are attached; no USB/mains connection) and verified that stock firmware uses USB serial / envelope-only `musclePowerSignal()` (so direct browser BLE UART/custom GATT concurrency requires empirical Phase 6 validation).
  - Preserved BirdBrain BlueBird Connector support for Hummingbird Bit and Finch 2 (Phase 4).
- **Workspaces:** All 6 primary workspaces (`Home`, `Signal Lab`, `Code Studio`, `Simulator`, `Devices`, `Experiments`) + 2 secondary workspaces (`Settings`, `Help & Docs`) functional without hardware, distinguishing simulated/synthetic previews, disconnected devices, and planned features.

---

## Current Limitations

1. **Google Blockly is not installed (Phase 3).** Code Studio renders the architectural boundary only; `Run (Phase 3)` is intentionally disabled.
2. **Signal Lab uses synthetic preview waveforms only (Phase 2).** Full signal processing (FFT/Welch bands), continuous recording/playback, and baseline calibration arrive in Phase 2.
3. **Physical hardware adapters are not connected (Phases 4–6, 12).** BrainBit (`web-neurosdk-brainbit`), Spiker:bit (`SpikerBitProvider` / BLE firmware), Hummingbird, Finch 2, micro:bit, ESP32, and Hiwonder AiHand remain disconnected/planned.
4. **Spiker:bit browser BLE streaming is unverified on stock firmware:** Existing `pxt-spikerbit` has no BLE service and exposes envelope values (`musclePowerSignal()`) rather than raw EMG samples; Phase 6 must test micro:bit v2 BLE UART/custom GATT concurrency vs. sample loss.
5. **Three.js / R3F is not installed (Phase 8A/8B).** Only the 2D Virtual LED simulator preview is active in Phase 1; 3D prosthetic hand simulation precedes physical AiHand integration.
6. **Windows Smart App Control Rollup workaround:** `package.json` overrides `rollup` to `npm:@rollup/wasm-node@4.68.9` because Windows Application Control blocked native `rollup.win32-x64-msvc.node`.

---

## Important Architectural Decisions

1. **Feature-first modular layout:** `src/app/`, `src/common/`, `src/features/`, `src/services/`, `src/tests/` with strict downward dependency direction and CSS Modules throughout.
2. **Singleton `SafetyManager` bridged via `useSyncExternalStore`:** Ensures React UI and future non-React device adapters share one authoritative safety state machine.
3. **Hardware-independent EMG contract:** `EMGSignalProvider` and `EMGSample` separate raw samples (`null` when envelope-only), processed muscle power (`0..1023`), normalized activation (`0..1`), and threshold events, decoupling student programs from Spiker:bit or future EMG sensors.
4. **BlueBird isolated to BirdBrain:** BlueBird Connector (`127.0.0.1:30061`) remains strictly for Hummingbird/Finch (Phase 4); Spiker:bit communicates via direct micro:bit BLE in Phase 6.
5. **Local-only browser persistence:** Projects (`neurolab:projects`), active project ID (`neurolab:active-project-id`), station pairing (`neurolab:station`), and sidebar collapse (`neurolab:sidebar-collapsed`) persist in `localStorage`.

---

## Files Changed (Amendment Update)

- `src/common/types/project.types.ts`, `src/common/types/signal.types.ts`
- `src/services/signals/SignalProvider.ts`, `src/services/devices/DeviceAdapter.ts`, `src/services/project/ProjectStorage.ts`
- `src/features/shell/Header.tsx`, `src/features/home/HomePage.tsx`, `src/features/signal-lab/SignalLabPage.tsx`, `src/features/signal-lab/SignalLabPage.module.css`, `src/features/code-studio/CodeStudioPage.tsx`, `src/features/devices/DevicesPage.tsx`, `src/features/experiments/ExperimentsPage.tsx`, `src/features/help/HelpPage.tsx`
- `src/tests/unit/app-shell.test.tsx`, `src/tests/unit/synthetic-signals.test.ts`, `src/tests/unit/project-storage.test.ts`
- `AGENTS.md`, `ARCHITECTURE.md`, `HARDWARE.md`, `ROADMAP.md`, `SAFETY.md`, `THIRD_PARTY_NOTICES.md`, `CHANGELOG.md`, `HANDOFF.md`

---

## Test Results

| Check | Command | Result |
|---|---|---|
| TypeScript check | `npm run type-check` | ✅ Pass (0 errors) |
| ESLint | `npm run lint` (`--max-warnings 0`) | ✅ Pass (0 errors, 0 warnings) |
| Unit & component tests | `npm test` (`vitest run`) | ✅ Pass — 4 files, 20 tests passed |
| Production build | `npm run build` (`tsc -b && vite build`) | ✅ Pass — built cleanly into `dist/` |
| Browser E2E tests | `npx playwright test` (Chrome `1366×768`, `1600×900`, `1920×1080`) | ✅ Pass — 12 / 12 passed |
| GitHub Actions CI | `.github/workflows/ci.yml` (`ubuntu-latest`, Node `24.x`, `npm ci`) | Verified on PR #1 |

---

## Pending Issues

1. **Vercel Auto-Deployment Guard / Blocker on `main`:** `https://github.com/Midnight-Ramen/NeuroLab` has the `Vercel` GitHub App (`125970627`) installed, which historically auto-deployed every push on `main` to `https://neuro-lab-chi.vercel.app/`. `vercel.json` sets `"git": { "deploymentEnabled": false }` as a repository-level guard; verify Vercel Dashboard (`Settings -> Git`) before merging to `main` or enabling production deployment.
2. Verify BrainBit Web SDK (`web-neurosdk-brainbit`) exact 8-channel Headband Pro API and classroom redistribution licensing before Phase 5 (3 physical units shipped).
3. Test micro:bit V2 concurrent ADC acquisition + BLE UART/custom GATT streaming for `SpikerBitProvider` before Phase 6 implementation.
4. Obtain explicit licensing/authorization before transferring any private code from Sight2Motion (currently zero code copied).

---

## Exact Next Milestone — Phase 2

**Branch:** `feat/phase-02-signal-lab` (after Phase 1 approval)  
**Scope:** Functional synthetic EEG/EMG Signal Lab and calibration:
1. Ring-buffered `SyntheticEEGProvider` & `SyntheticEMGProvider` with configurable waveforms, power/normalized/threshold distinction, and noise controls.
2. Client-side FFT / Welch band power calculation from synthetic streams.
3. Baseline calibration workflow (resting vs. active capture stored locally).
4. Signal freshness watchdog (`SIGNAL_MAX_AGE_MS = 750`) wired into `SafetyManager.setSignalFreshness()`.
5. Local session recording and playback (JSON export/replay) with simulated electrode contact checks.

---

## Local Development Instructions

```bash
git clone https://github.com/Midnight-Ramen/NeuroLab.git
cd NeuroLab
npm install
npm run dev         # http://localhost:5173
npm run type-check  # tsc --noEmit
npm run lint        # eslint with --max-warnings 0
npm test            # vitest run (unit tests)
npm run build       # tsc -b && vite build
npm run test:e2e    # Playwright tests across 1366x768, 1600x900, 1920x1080
```
