# NeuroLab Architecture & Phase 0 Audit

## 1. Overview

NeuroLab is a Vercel-compatible static single-page application built with React 19, TypeScript (strict mode), and Vite 6. All signal visualization, project persistence, and virtual simulations execute locally in the browser with no required backend or login.

---

## 2. Phase 0 — Architecture Audit

### 2.1 Existing NeuroLab Prototype Evaluation (`v0-prototype`, commit `171a5c5`)

Inspected from `https://github.com/Midnight-Ramen/NeuroLab` (5 commits from Aug 7, 2026: `146fb5e` through `171a5c5`):

| Prototype Concept | Decision | Rationale |
|---|---|---|
| Classroom station identification (`Station ID`, `Finch label`, `Bluetooth sticker`) | **Reused (adapted)** | Preserved in `DiagnosticsService` (`neurolab:station`) and Devices/Settings UI so multiple laptops and robots in one room pair reliably. |
| Device pairing & Finch `Identify` flow (purple LEDs, micro:bit text, two notes) | **Retained for Phase 4** | Documented in `HARDWARE.md` and `DevicesPage` setup guides; hardware calls deferred until Phase 4. |
| BlueBird Connector HTTP probe (`http://127.0.0.1:30061/hummingbird`) | **Retained for Phase 4** | Validated browser-to-BlueBird architecture; adapted to clean adapter boundary in `DeviceAdapter.ts`. |
| Simulated biosignal inputs (`Manual` / `Sweep` focus) | **Replaced & expanded** | Upgraded to independent synthetic 8-channel EEG + EMG preview generators in `SignalProvider.ts`. |
| Emergency STOP button & `pagehide` stop | **Replaced & hardened** | Upgraded to singleton `SafetyManager` one-way latch with explicit Reset and persistent header STOP bar. |
| Hardware diagnostics (`Activity` log + raw JSON request inspector) | **Adapted** | Replaced by bounded FIFO `DiagnosticsService` tracking monotonic timestamps and `physicalConfirmation: 'not-observed'`. |
| `@neurosity/sdk` & Neurosity Crown login (`NeurosityClient.ts`) | **Permanently removed** | Eliminates cloud credentials, login workflow, and unsupported hardware dependency. |
| Monolithic `src/App.tsx` (1,179 lines) | **Replaced** | Replaced by modular `app/`, `common/`, `features/`, and `services/` boundaries (`App.tsx` is 14 lines). |

---

### 2.2 Sight2Motion Component Evaluation (`Midnight-Ramen/Sight2Motion`, v0.6.0)

Inspected in read-only mode via GitHub without modifying Sight2Motion or copying private code into public NeuroLab (`NO` `LICENSE` file exists in Sight2Motion; redistribution authorization required before copying source files):

| Sight2Motion Component | Decision | Architectural Evaluation & NeuroLab Mapping |
|---|---|---|
| `RobotAdapter` & `RobotCapabilities` & `RobotRouter` | **Reuse pattern (independent impl)** | Clean hardware-agnostic interface (`connect`, `disconnect`, `stop`, `stopOutput`, `executeCommand(AbortSignal)`), per-output ownership keys (`wheels`, `servo:<port>`), and stable proxy router (`DeviceRouter`) so UI/engines never hold stale device references. Boundary defined in `src/services/devices/DeviceAdapter.ts`. |
| `BirdBrainTransport` | **Adapt in Phase 4** | Single `127.0.0.1:30061` HTTP client with path allowlisting (`/hummingbird/`), injectable `fetcher` for unit tests, request cancellation (`cancelPending()`), and `keepalive` on emergency stops. Deferred to Phase 4 (`FinchAdapter`/`HummingbirdAdapter`). |
| `HummingbirdAdapter` & `FinchAdapter` | **Adapt in Phase 4** | Generation/motion-generation tokens preventing stale actions from canceling newer commands, 1s identity heartbeat, `rotationPorts` tracking, and off-main-thread `FinchWatchdog` Web Worker deadline safety. Deferred to Phase 4. |
| `Sensors` & `SensorProvider` | **Reuse pattern (independent impl)** | Pure descriptor registry, `SENSOR_MAX_AGE = 750ms` staleness cutoff (`SIGNAL_MAX_AGE_MS` in `SignalProvider.ts`), range validation, single serial polling loop (`inFlight` drain), and graceful `null` degradation on read errors. Adapted for biosignals in Phases 2/5/6. |
| `RuleEngine` | **Adapt in Phase 3** | Pure monotonic evaluator (`now` injected, zero timers inside engine), waiting/true/false readiness states, `minDuration`, `cooldown`, `appearance`/`disappearance`/`continuous` modes. Boundary in `src/services/programming/BlocklyBridge.ts`. |
| `ActionEngine` | **Adapt in Phase 3** | Non-queueing busy-drop execution, per-output ownership arbitration, `sensorBraking` dominance, revision tokens invalidating stale continuations. Boundary in `src/services/programming/BlocklyBridge.ts`. |
| `BlocklyBridge` | **Adapt in Phase 3** | Bidirectional domain-rule <-> Blockly workspace JSON translation, `block.data` metadata persistence, bounded repeat flattening, dynamic dropdown injection. Blockly intentionally NOT installed in Phase 1. |
| `ProjectStorage` | **Reused pattern (re-implemented)** | Implemented independently in `src/services/project/ProjectStorage.ts` with `version: 1`, 1 MB import limit, strict field sanitization, and deterministic sort order. |
| `ExecutionDiagnostics` | **Reused pattern (re-implemented)** | Implemented independently in `src/services/diagnostics/DiagnosticsService.ts`: bounded 64-entry ring buffer, monotonic `performance.now()` timestamps, and explicit `physicalConfirmation: 'not-observed'`. |
| Safety, cancellation & output ownership | **Reused pattern (re-implemented)** | Adapted into `SafetyManager` (`STOP` latch + `HardwareRequestGate` revision tokens + freshness check + never auto-rearm on reconnect). |
| Unit & browser integration tests | **Reused test pattern** | Adopted Vitest (`jsdom` + deterministic fake timers + mock services) and Playwright multi-viewport Chrome E2E tests (`1366×768`, `1600×900`, `1920×1080`). |
| Computer vision / ONNX / TFJS / SightBot | **Excluded** | Excluded per AGENTS.md Rule 20 until Phase 11 interop design. |

---

## 3. Module Boundaries & Dependency Rules

```
src/app/        ──▶ providers, router, global styles/tokens
src/features/   ──▶ UI workspaces (home, signal-lab, code-studio, simulator, devices, experiments, settings, help, shell)
src/services/   ──▶ safety, signals, devices, programming, simulation, project, diagnostics
src/common/     ──▶ reusable UI primitives, hooks, shared types
```

- **Strict dependency direction:** `features/*` import only from `common/` and `services/` (never from sibling `features/*`).
- **`App.tsx`:** Only wraps `BrowserRouter`, `AppProviders`, and `AppRouter` (zero business logic).
- **Input/Output independence:** `services/signals/` has zero dependency on `services/devices/`.

---

## Signal Architecture (Phase 2 / 2A / 3 / 5 / 6)

Remediation adds an application-lifetime `SignalRuntime` and a single-owner `ProviderRegistry` between acquisition and `SignalSessionService`. Routes only configure and subscribe; they never acquire or tear down the application session. The hub independently tracks each stream's quality/validity/age, expires stale frames without a render, and gates the selected streams through SafetyManager. See [the versioned telemetry and recording contract](docs/SIGNAL_TELEMETRY.md). Phase 2A consumers and hardware providers below remain future boundaries.

```
SignalProvider / EEGSignalProvider / EMGSignalProvider (hardware-independent interfaces via src/services/signals/index.ts)
  ├── SyntheticEEGProvider (Phase 2: ring-buffered 250 Hz EEG + Welch PSD)
  ├── SyntheticEMGProvider (Phase 2: ring-buffered 500 Hz EMG + RMS/calibrated activation)
  ├── PlaybackSignalProvider (Phase 2: combined EEG/EMG local recording playback)
  ├── BrainBitProvider (Phase 5: Web Bluetooth, 3 shipped units)
  └── SpikerBitProvider (Phase 6: direct micro:bit BLE UART/custom GATT; no BlueBird)

SignalSessionService (src/services/signals/SignalSessionService.ts — headless telemetry hub)
  ├── Exposes SignalTelemetrySnapshot (calibrated EMG activation, EMG threshold edge/count, EEG bands, quality/freshness, calibration snapshot, SafetyManager state)
  ├── consumed by SignalLabPage UI (Phase 2)
  ├── FUTURE: Phase 2A — Universal Game Adapter & NeuroJump external controller (no Signal Lab UI coupling)
  └── FUTURE: Phase 3 — Blockly RuleEngine
```

EMG measurements strictly distinguish four layers (`EMGSample` in `src/common/types/signal.types.ts`):
- **Raw samples** (`raw: number | null` — `null` on envelope-only stock `pxt-spikerbit` firmware)
- **Processed muscle power** (`musclePower`, e.g., Spiker:bit envelope `0..1023`)
- **Normalized activation** (`normalizedActivation` in `[0, 1]`)
- **Threshold events** (`thresholdActive: boolean`)

## Device Adapter Architecture (Phase 4 / 6 / 12)

```
OutputDeviceAdapter + DeviceRouter (hardware-independent interfaces)
  ├── VirtualLEDAdapter / VirtualServoAdapter (Phase 3)
  ├── HummingbirdAdapter (Phase 4 — BlueBird HTTP preserved)
  ├── FinchAdapter (Phase 4 — BlueBird HTTP preserved)
  ├── MicroBitBLEAdapter (Phase 4 — direct Web Bluetooth)
  ├── SpikerBitServoAdapter (Phase 6 — onboard Pin P0 servo over BLE; no BlueBird)
  └── AiHandAdapter (Phase 12 — final milestone, after Phase 8A 3D simulator)
```

---

## 4. Service Layer Summary

| Service | File | Status |
|---|---|---|
| Safety Singleton | `src/services/safety/SafetyManager.ts` | Implemented (`safe` / `armed` / `stopped` latch, `disarm()`, freshness check) |
| Project Persistence | `src/services/project/ProjectStorage.ts` | Implemented (`localStorage`, JSON export/import, schema validation) |
| Diagnostics & Station | `src/services/diagnostics/DiagnosticsService.ts` | Implemented (64-entry bounded log + station config) |
| Signal Ring Buffers | `src/services/signals/RingBuffer.ts` | Implemented (`Float64RingBuffer`, `ObjectRingBuffer`) |
| Signal Acquisition | `src/services/signals/SyntheticProviders.ts`, `PlaybackProvider.ts` & `SignalProvider.ts` | Implemented Phase 2 ring-buffered 250 Hz EEG, 500 Hz EMG, & local playback providers + Phase 5/6 interfaces |
| Signal Processing | `src/services/signals/SignalProcessing.ts` | Implemented Radix-2 FFT, Welch PSD, 60 Hz IIR notch, EMG RMS, CalibrationStore (`// FUTURE: Phase 10`) |
| Recording & Playback | `src/services/signals/SignalRecorder.ts` & `PlaybackProvider.ts` | Implemented local recording, validated JSON export/import, reusable playback provider |
| Freshness & Telemetry Hub | `src/services/signals/SignalSessionService.ts` & `src/services/signals/index.ts` | Implemented `SIGNAL_MAX_AGE_MS = 750` watchdog, calibrated/spectral telemetry snapshot & EMG threshold events wired to `SafetyManager` (`// FUTURE: Phase 2A`, `// FUTURE: Phase 3`) |
| Device Adapters | `src/services/devices/DeviceAdapter.ts` | Boundary interfaces (`DeviceRouter`, `HardwareRequestGate`, `// FUTURE: Phase 4/12`) |
| Blockly Programming | `src/services/programming/BlocklyBridge.ts` | Boundary interfaces (`// FUTURE: Phase 3`) |
| Simulation Registry | `src/services/simulation/SimulationEnvironment.ts` | Boundary interfaces (`// FUTURE: Phase 3/8A/8B`) |

---

## 5. Project Storage Schema

```typescript
interface Project {
  version: 1
  id: string           // 'proj_<base36timestamp>_<random>'
  name: string
  createdAt: string    // ISO 8601
  updatedAt: string    // ISO 8601
  config: {
    signalSource: SignalSourceType
    outputDevice: OutputDeviceType
    stationId?: string
  }
  programXml: string   // Blockly XML (empty until Phase 3)
}
```

Storage keys:
- `neurolab:projects` — saved project list
- `neurolab:active-project-id` — active project ID restored across reload
- `neurolab:station` — classroom station ID / device label / Bluetooth sticker
- `neurolab:sidebar-collapsed` — sidebar collapse preference
- `neurolab:calibration:eeg` / `neurolab:calibration:emg` — local baseline calibration profiles (Phase 2)
- `neurolab:recordings` — saved synthetic session recordings (Phase 2)
- `neurolab:safety:stop:v1` — stopped marker only; never armed (Phase 2 remediation)
