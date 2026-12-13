# Changelog

All notable changes to NeuroLab are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)

---

## [Unreleased] - UI-02 student experience RC1

### Changed

- Bring the local Game Studio host to the Stage 3-R student interface.
- Show four classroom kits and offer live and simulated signal workspaces.
- Keep device diagnostics on demand and reserve output selection for the editor.

## [Unreleased] - Student interface

### Changed

- Launch synthetic brain and muscle signals directly from Home.
- Group device choices by availability and reveal setup details on demand.
- Keep STOP accessible during dialogs and restore focus on close.

## [Unreleased] - Stage 3-R

### Fixed

- Recheck authorization at UART dispatch, prioritize STOP and disarm, and reject split commands.
- Require board clock progress for live EMG and distinguish board timing from BLE arrivals.
- Reflect provider state in the header and use the existing local system font stack.

## [Unreleased] — EMG-01 (`feat/emg-01-spikerbit-ble`)

### Added
- **Reproducible micro:bit V2 Firmware & Precompiled Universal `.hex` Binaries (`firmware/spikerbit/`):**
  - Stage 0 [`battery-power-check/`](firmware/spikerbit/battery-power-check/README.md) (`neurolab-battery-power-check.hex`): standalone zero-BLE 2× AA battery boot check with startup burst, corner heartbeat, and Button A/B load tests.
  - Stage 1 [`ble-diagnostic/`](firmware/spikerbit/ble-diagnostic/README.md) (`neurolab-ble-diagnostic.hex`): core + bluetooth-only UART diagnostic with independent startup `B` -> pulsing `+` Advertising -> Connected `O` -> Streaming `↑` -> Disconnect diamond indicators, Button A event (`A,BTN,A\n`), zero motor/electrode use, and authenticated MITM pairing config.
  - Stage 2+ [`emg-streaming/`](firmware/spikerbit/emg-streaming/README.md) (`neurolab-emg-streaming.hex`): `pxt-spikerbit` `v1.0.6` 25 Hz EMG envelope (`0..1023`), startup/advertising LEDs, STOP latch, and `1200 ms` `P0` servo watchdog.
- **Direct Web Bluetooth UART, GATT Enumeration & `SpikerBitProvider` (`SpikerBitProtocol.ts`, `SpikerBitBleTransport.ts`, `SpikerBitProvider.ts`):** Added injected/mockable Web Bluetooth transport, micro:bit/all-device discovery toggle, primary GATT service/characteristic enumeration, live RX/TX incoming packet trace console, fragmented/coalesced packet reassembly, strict `NL-SB1` v1 handshake validation, sequence/packet-loss/Hz/RTT diagnostics, configurable hysteresis thresholds, freshness enforcement, and honest `raw: null` envelope-only telemetry (`supportsRawSamples = false`).
- **Safety-Gated Actuator Adapter & Testing Interface (`SpikerBitOutputAdapter.ts`, `SpikerBitPanel.tsx`, `DevicesPage.tsx`, `SignalLabPage.tsx`):** Added live EMG envelope plot, normalized flex gauge, inline rest/active calibration, virtual 5×5 LED matrix & servo dial, and explicitly arm-gated physical LED & Pin `P0` servo controls; disabled local persistence/export of hardware biosignals.
- **Hardware Documentation & Checklist:** Added `EMG01_PROTOCOL.md`, `EMG01_HARDWARE.md`, `EMG01_CHECKLIST.md`, and updated `HARDWARE.md`, `ROADMAP.md`, `DECISIONS.md` (`ADR-014`).
- **Verification:** Added mocked BLE protocol/provider/safety Vitest suite (`spikerbit-ble.test.ts`) and Playwright UI suite (`spikerbit.spec.ts`). Physical hardware tests remain intentionally unexecuted pending human validation.

---

## [Unreleased] — Phase 2 (`feat/phase-02-signal-lab`)

### Fixed (Authorized Remediation — self-verified; independent acceptance pending)
- Group D: effective TypeScript project checking, compatible secure development tools, portable original audit runners and Linux browser/security CI; corrected Lucide attribution and documented versioned telemetry/recording contract. Added independent stream-quality and timer-jitter regressions.
- Group C: aligned immutable local recordings, preserved start calibration, strict synthetic JSON validation, elapsed timestamp/rate playback with gaps and seek invalidation, immediate import playback and Stop & Save during dropout.
- Group B: strict calibration inputs/profiles, current isolated capture with cancellation/cleanup, configurable threshold hysteresis and unique event IDs.
- Group A: app-lifetime headless acquisition, single-owner provider connections, independent per-stream freshness deadlines and authorization-time validity checks. Pause/idle/missing/poor contact fail closed and recovery requires manual rearm.
- Persist only STOP across reloads; explicit reset releases it. No armed state is stored. Added lifecycle regressions; see `PHASE2_REMEDIATION.md` for executed checks and remaining groups. Independent review remains pending. Final verification: 46 unit, 36 original service/UI/numerical audit, 18 original browser executions and 34 workflow browser passes (two duplicate-performance skips); type-check/lint/build, security audit 0 and clean Linux CI pass.

### Changed (Independent Acceptance Audit — 2026-12-07)
- Recorded **RED** independent acceptance in `PHASE2_AUDIT.md` and updated coordination/roadmap status. Both PRs' original checks reproduced, but isolated probes found freshness, headless lifecycle, calibration, event and recording defects. Preserved reproductions and results as audit artifacts under `docs/audits/phase-02/`.
- No implementation fixes, accepted test changes, dependency updates, merges or deployments. Phase 2 remediation and Phase 2A remain separate authorization gates; GAME-01 is authorized only in its own private repository.

### Added
- **Zero-GC Circular Buffers (`RingBuffer.ts`):** Pre-allocated `Float64RingBuffer` and `ObjectRingBuffer<T>` backing 250 Hz EEG and 500 Hz EMG streams without array-shift churn.
- **Synthetic Acquisition Providers (`SyntheticProviders.ts`):**
  - `SyntheticEEGProvider` (8 channels `F3..T4` @ 250 Hz) with wave presets (`alpha-relaxed`, `beta-focused`, `theta-slow`, `delta-deep`, `mixed`), alpha gain, noise floor, and artifact injection (`mains-60hz`, `eye-blink`, `loose-contact`, `dropout`).
  - `SyntheticEMGProvider` (500 Hz) with contraction presets, sliding 100 ms RMS, envelope/muscle power (`0..1023`), calibrated normalized activation (`0..1`), and threshold event triggers.
- **Client-Side DSP & Calibration (`SignalProcessing.ts`):**
  - In-place Radix-2 Cooley-Tukey FFT (`fftInPlace`), periodic Hann windowing, mean-subtracted overlapping **Welch PSD**, and EEG band power integration (`Delta`, `Theta`, `Alpha`, `Beta`, `Gamma` in relative `%`, `dB`, and `µV²`).
  - Second-order **60 Hz IIR Biquad Notch Filter** and artifact contamination estimation (`computeArtifactScore`).
  - Local `CalibrationStore` and guided **Local Baseline Calibration Wizard** (`CalibrationModal.tsx`) persisting resting vs. active thresholds to browser `localStorage` only.
- **Session Recording & Playback (`SignalRecorder.ts`, `PlaybackProvider.ts`, `PlaybackBar.tsx`):** Record live synthetic EEG/EMG streams locally, store up to 5 recent sessions in `localStorage`, scrub and replay sessions at `0.5x` / `1x` / `2x` through the reusable `PlaybackSignalProvider` (`EEGSignalProvider` & `EMGSignalProvider`), and export/import validated JSON files.
- **Headless Signal Telemetry & Freshness Watchdog (`SignalSessionService.ts`, `src/services/signals/index.ts`, `Header.tsx`, `SafetyManager.ts`):** Enforces `SIGNAL_MAX_AGE_MS = 750`, publishes unified calibrated EMG activation, EMG threshold rising-edge/count events, calculated EEG band powers, quality/freshness, calibration snapshots, and `SafetyManager` STOP state without Signal Lab UI coupling (`// FUTURE: Phase 2A`, `// FUTURE: Phase 3`), automatically disarms armed outputs on dropout, and never auto-rearms on recovery.
- **Roadmap Amendment (Phase 2A):** Scheduled **Phase 2A — Game Studio and External Game Integration** (`NeuroJump` / Google Pillowfort-generated TypeScript/Phaser game via universal game adapter) after Phase 2 acceptance and before Phase 3.
- **Multi-Agent Continuous Development Protocol:** Updated `AGENTS.md` (Rules 38–46) and created coordination suite (`TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, updated `HANDOFF.md`) governing alternating Antigravity and OpenAI Codex sessions, single-branch ownership, 30–45 minute checkpoints, handoffs, and incoming-agent test reproduction.
- **Canvas Waveforms & Welch PSD Spectrum UI (`WaveformDisplay.tsx`, `SpectrumChart.tsx`):** Smooth `requestAnimationFrame` canvas rendering across EEG channels, raw/threshold EMG overlay, and 0.5–65 Hz Welch spectrum view.
- **Verification:** Added quantitative DSP accuracy unit tests (Parseval consistency, 5-band isolation, 60 Hz notch attenuation, RMS & calibration mapping), workflow/watchdog unit tests, and Playwright E2E coverage across `1366×768`, `1600×900`, and `1920×1080`.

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
