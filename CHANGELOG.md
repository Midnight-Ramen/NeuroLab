# Changelog

All notable changes to NeuroLab are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)

---

## [Unreleased] — Phase 0 & 1 (`feat/phase-01-foundation`)

### Changed (Hardware Requirements Amendment — Dec 2026)
- Replaced SparkFun MyoWare references with **Backyard Brains Spiker:bit** across device catalog, UI, types, services, safety rules, roadmap, and documentation; recorded shipment of the 3 **BrainBit Headband Pro** units.
- Updated Phase 6 target to `SpikerBitProvider` + compatible micro:bit BLE firmware + onboard `P0` servo output capability (`spikerbit-servo`), preserving hardware-independent EMG interfaces (`EMGSignalProvider`, `EMGSample` distinguishing raw samples, muscle power, normalized activation, and threshold events).
- Preserved BirdBrain BlueBird Connector support for Hummingbird Bit and Finch 2 (Phase 4) while requiring zero BlueBird dependency for Spiker:bit.
- Documented `pxt-spikerbit` (`v1.0.6`, MIT) and `SpikerBit_V421.kicad_sch` hardware audit findings (no galvanic isolation -> battery-powered only while electrodes attached; stock firmware uses USB serial and envelope-only `musclePowerSignal()`, so BLE UART/custom GATT concurrency requires Phase 6 testing).
- Added Vercel readiness & deployment guard configuration (`engines.node: "24.x"`, `.nvmrc` `24`, cross-platform `playwright.config.ts`, `vercel.json` with `framework: "vite"`, `outputDirectory: "dist"`, SPA rewrites, and `"git": { "deploymentEnabled": false }` guard against automatic Git deployments until explicitly approved), added `.github/workflows/ci.yml` for clean Linux (`ubuntu-latest`) `npm ci` + build verification, updated `AGENTS.md` permanent GitHub synchronization workflow, and clarified `micro:bit V2` across device catalog and documentation.

### Added
- Rebuilt application architecture on React 19, TypeScript (strict mode), Vite 6, React Router 7, Lucide icons, and CSS Modules (`src/app`, `src/common`, `src/features`, `src/services`, `src/tests`).
- Design token system (`src/app/styles/tokens.css`) with Deep Indigo (`#28204D`), Neural Violet (`#7656D8`), Signal Teal (`#119D91`), `#F5F6FA` background, `#FFFFFF` surface, Safety Red (`#DC3545`), and Inter typography.
- Collapsible sidebar navigation across 6 primary workspaces (`Home`, `Signal Lab`, `Code Studio`, `Simulator`, `Devices`, `Experiments`) and 2 secondary workspaces (`Settings`, `Help & Docs`).
- Persistent header showing active workspace, active project breadcrumb, input/output status pills, and persistent Emergency `STOP` control with alert banner.
- Singleton `SafetyManager` + `SafetyProvider` implementing a one-way STOP latch, default disabled physical outputs, freshness check, and disconnect disarming.
- Versioned `ProjectStorage` service (`localStorage`) with schema sanitization, JSON import/export, and active project restoration across page reloads.
- `Home` workspace: branding, New Project modal, Open Project modal (with JSON import), Recent Projects list, Quick Start navigation (`Explore EEG`, `Explore EMG`, `Start Virtual Lab`, `Experiments`), and Featured Experiments.
- `Signal Lab` workspace: EEG, EMG, and Combined tabs with 8-channel synthetic EEG preview waveforms, EMG RMS preview, frequency band power bars, 10-20 electrode contact preview, calibration boundary modal, and synthetic snapshot export.
- `Code Studio` workspace: collapsible and resizable 3-panel layout (`Inputs`, `Programming`, `Outputs`), editable project title, honest Phase 3 Blockly workspace boundary, controlled synthetic preview sliders, and execution feedback.
- `Simulator` workspace: 8 environment entries (`Virtual LED` Phase 1 preview + 7 planned environments), working Reset, Cycle Preview, Fullscreen toggle, Output Configuration panel, and STOP latch inhibition.
- `Devices` workspace: local Classroom Station Identification bar, Input/Output device cards with accurate connection states, Setup & Troubleshooting modal per device, and safety disclaimers.
- `Experiments` workspace: 8 activities with signal/availability filters, learning objectives, required sensor/output chips, and Start action for Phase 1 available activities.
- Architectural boundary services in `src/services/` (`SafetyManager`, `SignalProvider`, `SignalProcessing`, `DeviceAdapter`, `BlocklyBridge`, `SimulationEnvironment`, `DiagnosticsService`, `ProjectStorage`).
- Vitest unit test suite (4 files, 20 tests) and Playwright Chrome E2E suite across `1366×768`, `1600×900`, and `1920×1080` (12 tests).
- Vercel SPA routing config (`vercel.json`).
- Full documentation suite (`README.md`, `AGENTS.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `ROADMAP.md`, `SAFETY.md`, `HARDWARE.md`, `HANDOFF.md`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`).

### Removed
- `@neurosity/sdk` dependency and `src/neurosity/NeurosityClient.ts` (Neurosity Crown login workflow permanently removed).
- Prototype monolithic `src/App.tsx`, `src/styles.css`, and prototype `src/finch/FinchClient.ts` (preserved in `main` / tag `v0-prototype`).

---

## [0.0.1] — 2026-08-07 (Original Prototype — tagged `v0-prototype` at `171a5c5`)

### Added
- Initial BlueBird Connector (`127.0.0.1:30061`) Finch 2 test console.
- Multi-Finch classroom station identification wizard.
- Focus simulator (`Manual` / `Sweep`) and emergency STOP button.
- Neurosity Crown beta integration (subsequently removed in Phase 0/1).
