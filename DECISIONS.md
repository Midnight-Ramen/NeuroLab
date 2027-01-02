Classroom reassessment supersedes EMG-02D priority. Defer authorization
infrastructure and fixed pairing; no change to acceptance gates. See
CLASSROOM_PRIVACY.md. Blockly 12 pins jsdom 26 and affected parse5;
use Blockly 13.5.1 with supported jsdom 31.3.0 and parse5 8.1.1 instead
of forcing a parser override or reducing the audit threshold.

EMG-02D: evaluate RFC 9203 first, not a custom protocol. No design approval.
Require trusted per-session checkout; a board press alone cannot select a peer.
Board fit and supported browser transport remain open. Preserve game gates.

Shared laptops supersede fixed stations as the design target. Adopt no robot
transport or firmware. Review payload protection, independent authorization
and physical intent first; see EMG02C_SHARED_DEVICES.md. No new design approved.

End the inconclusive confirmation experiment. Do not repeat or substitute OPEN.
No student or second-host permission. One spare and one managed staff PC only.

# EMG-02B | Staff bench only

Exclude the busy retry. Authentication failed is a browser symptom; the
appended UART advice is generic, not proof of the rejected GATT operation.

Prefer a process-only feature argument in a separate Chrome user-data directory
over persistent flags. Never use it for provisioning. OS bonds are shared state.
Do not infer student profile assignment or access controls from staff success.

# Discovery diagnostic

EMG-02: [investigation](EMG02_SECURE_CONNECTIVITY.md). Prefer testing staff
provisioning on fixed stations over unfiltered JustWorks. No experimental
browser flags for daily use. Legacy pairing needs IT review before student EMG.

EMG-02: distinguish picker visibility from authenticated access; investigate
the pinned stack and operation boundaries before another firmware change.

Isolate whitelist removal from UART security. Counters only, no game access.
The previously unsuccessful JustWorks build is not being relabeled or reused.

# GAME-03 instructor bench

Explicit opt-in loopback build only. Authenticated EMG uses provider thresholds
and requires 100 ms sampled release before a jump. No raw fallback, game
recording, physical outputs or new BLE connection. OPEN remains excluded.
Code Studio display smoothing is downstream of execution and safety.

# GAME-03 preparation

Leave the host and private game unchanged. Test a read-only preflight separately:
authenticated hardware, current calibration and sample identity, provider hysteresis,
manual resume and a new release before jumping. Only normalized controls may leave it.
OPEN is rejected even on loopback for games. No private assets or hardware commands.

# CODE-01 | 2026-12-15

GAME-03 remains blocked. [Antigravity review](https://github.com/Midnight-Ramen/NeuroLab/blob/2585a078b8340d84fd73a3e706bfa962df11ec1d/GAME_STUDIO_FINAL_ACCEPTANCE.md)
excludes OPEN firmware and requires authenticated hardware validation. Obtain explicit
review alignment on an isolated instructor exception or use validated authenticated
firmware. Do not weaken the standard host gate. After physical CODE-01 validation,
use a separate branch, existing SignalRuntime calibration and game protocol only.
Only normalized controls, never samples, calibration or identifiers; no second BLE
connection. Preserve explicit resume, STOP, freshness, leases and synthetic/keyboard modes.

Retain per-starter drafts in memory, not persistent storage. Only continue a running synthetic preview into an unedited starter. Never start live input automatically. Alpha motor adjusts synthetic alpha gain and restores the previous setting on exit.

Use the official Blockly editor and an allowlisted, cooperative interpreter, not generated JavaScript. Keep the existing local project key with a versioned JSON payload. Read SignalRuntime only for program input; virtual output state never dispatches hardware commands. [Details and limits](docs/code01/README.md).

# Instructor EMG bench | 2026-12-14

Open instructor view: use the existing calibrated threshold latch, then require 160 ms sustained ON / 240 ms OFF on incoming samples to suppress rapid visible toggles. STOP, stale, disconnect and missing calibration blank the live display without waiting. The servo uses normalized activation times 180 with a visual transition only. Manual Testing replaces the preview while open; no hardware commands. No changes to SignalRuntime, BLE, thresholds or firmware. The isolated CI build is loopback-only, outside dist.

Instructor-only matrix and gauge mirror fresh threshold and normalized activation in React, never through the command adapter. Manual preview is separate. No firmware, safety, calibration or dependency changes.

Preserve the tested binary unchanged and verify SHA256SUMS on branch CI pushes. Connectivity evidence applies only to this open read-only build. Keep host and board STOP resets separate. No student security, acquisition or actuator approval follows from successful transport.

Separate protocol validation from local instructor access. The compiled HEX and CODAL output match H,1,emg,1.0.0,NL-SB-EMG-OPEN,emg-env,none. Envelope E,seq,power,ms and status K,streaming,0,stopped,0 use existing framing. No physical capability or student enablement.

Open BLE permitted only for a separate instructor self-test. No pairing, encryption requirement or actuator implementation. Normal builds reject this identity. No change to student security requirements. [Procedure](firmware/spikerbit/emg-open-readonly/README.md)

# School RC1 verification | 2026-12-14

Preserve the two upstream checkpoints and test suites unchanged. Use standard bonded Bluetooth for EMG; approved open firmware is diagnostic only. Keep physical measurements out of public verification artifacts.

# UI-02 | integration/student-experience-rc1 | 2026-12-13

Retain the 4617197 hardware foundation and use 6a63315 for Game Studio. One SignalRuntime, shared Signal Lab simulations, synthetic-only game mappings, four classroom kits and no output enablement changes. [Conflict resolutions and boundaries](STUDENT_EXPERIENCE_RC1.md).

## Earlier checkpoints (historical)

# Student interface | feat/student-devices | 2026-12-13

Prioritize two synthetic signal tiles, then group the five workspaces. Keep simulated devices first, reveal guides on demand and keep STOP and reset reachable during setup. Separate PRs preserve the two existing baselines. No runtime, firmware or dependency changes. [Visual comparison](docs/ui/README.md).

## Historical checkpoints

# Stage 3-R | 2026-12-13

Use a single complete UART command per ATT write so no partial output can absorb STOP. Revalidate session, manual permission and age at actual dispatch. Preserve independent board and delivery clocks, existing SafetyManager and firmware safeguards. Render provider state and use system fonts. [Tradeoffs and verification](STAGE3_REMEDIATION.md).

## Earlier checkpoints (historical)

# NeuroLab Architectural Decision Log

Stage 3 (2026-12-12) retains the authenticated firmware, standard bonding and remembered picker flow. SignalRuntime suspends synthetic acquisition for real EMG. Hardware calibration and waveform buffers are independent of synthetic display, storage and export. Explicit stream start, manual firmware arm confirmation and separate P0 bench opt-in are required. Capability-specific wizard tests keep the unsupported button disabled and focus guidance. No new packages or provisioning. See [bench plan](EMG_STAGE3_PLAN.md).

EMG-01B: preserve OPEN for non-sensitive counters only. For Stage 3, recommend staff-provisioned authenticated BLE bonds on managed station laptops, with explicit browser selection every new session and no automatic arming. No public or JustWorks EMG fallback. [Rationale and verification gates](EMG_STAGE3_PLAN.md).

Records significant technical and coordination decisions and their rationale. Deep technical details live in [ARCHITECTURE.md](ARCHITECTURE.md), [HARDWARE.md](HARDWARE.md), and [SAFETY.md](SAFETY.md).

---

## ADR-001 — Modular Feature-First Rebuild & Permanent Safety Singleton
- **Status:** Accepted (Phase 1)
- **Context:** Original prototype (`171a5c5`) kept all logic in a 1,179-line `App.tsx` and depended on `@neurosity/sdk`. Sight2Motion (`v0.6.0`, private) had no public redistribution license.
- **Decision:** Rebuild cleanly from scratch under `app/`, `common/`, `features/`, `services/` (`AGENTS.md` Rules 13–19), implement singleton `SafetyManager` bridged via `useSyncExternalStore`, enforce downward-only dependencies, permanently remove `@neurosity/sdk`, and copy zero private Sight2Motion source files (`THIRD_PARTY_NOTICES.md`).

## ADR-002 — Primary EMG Hardware Switch to Backyard Brains Spiker:bit
- **Status:** Accepted (Hardware Amendment, Dec 2026)
- **Context:** Primary EMG hardware changed from SparkFun MyoWare to Backyard Brains Spiker:bit; 3 BrainBit Headband Pro units shipped. Schematic (`SpikerBit_V421.kicad_sch`) shows no galvanic isolation, and stock `pxt-spikerbit` (`v1.0.6`) exposes envelope values (`musclePowerSignal()`) over USB serial without BLE.
- **Decision:** Retain hardware-independent `EMGSignalProvider` and 4-layer `EMGSample` (`raw | null`, `musclePower`, `normalizedActivation`, `thresholdActive`), enforce **2× AA battery-only isolation** while skin electrodes are attached, use direct micro:bit BLE (`SpikerBitProvider`) + onboard Pin `P0` servo in Phase 6 with zero BlueBird dependency, and keep BlueBird Connector isolated to BirdBrain robotics in Phase 4 (`HARDWARE.md`).

## ADR-003 — Vercel Deployment Guard & Holding `main`
- **Status:** Active Blocker
- **Context:** `Midnight-Ramen/NeuroLab` has Vercel GitHub App (`125970627`) linked to `https://neuro-lab-chi.vercel.app`. `main` (`171a5c5`) currently has no `vercel.json`.
- **Decision:** Retain `"git": { "deploymentEnabled": false }` in `vercel.json` and leave `main` untouched (PR #1 open, PR #2 stacked on `feat/phase-01-foundation`) until project `Settings -> Git` / `Ignored Build Step` is verified directly in Vercel Dashboard (`HANDOFF.md`).

## ADR-004 — Zero-GC Typed Ring Buffers, Welch FFT DSP & Canvas Visualization
- **Status:** Implemented (Phase 2)
- **Context:** Phase 1 SVG `<polyline>` DOM string reconstruction and 25 Hz undersampled preview points could not represent 0.5–100 Hz EEG spectra or 500 Hz EMG cleanly without aliasing or GC churn.
- **Decision:** Back real-time acquisition with pre-allocated `Float64RingBuffer` + `Float64Array` display windows rendered via `requestAnimationFrame` `<canvas>` (`WaveformDisplay`, `SpectrumChart`), paired with in-place Radix-2 FFT, periodic Hann Welch PSD, 60 Hz IIR biquad notch filter, and objective spectral band reporting (no proprietary focus/relaxation claims).

## ADR-005 — UI-Independent Telemetry Hub & Playback Provider for Phase 2A / Phase 3
- **Status:** Implemented (Phase 2 -> Phase 2A readiness)
- **Context:** Upcoming Phase 2A (**Game Studio / NeuroJump** external Phaser controller) and Phase 3 (**Blockly**) need calibrated EMG activation, EMG threshold triggers, calculated EEG band power, signal quality/freshness, calibration state, synthetic/playback providers, and `SafetyManager` STOP state without importing Signal Lab React components.
- **Decision:** Extract `PlaybackSignalProvider` (`PlaybackProvider.ts`), define `EEGSignalProvider` alongside `EMGSignalProvider`, expose `SignalTelemetrySnapshot` (`getTelemetry()`, `subscribeTelemetry()`) from `SignalSessionService`, and re-export the complete headless API via `src/services/signals/index.ts`.

## ADR-006 — Multi-Agent Continuous Development Protocol (Antigravity & Codex)
- **Status:** Accepted
- **Context:** Google Antigravity and OpenAI Codex alternate development across usage windows using GitHub as the sole state record.
- **Decision:** Enforce single active owner per branch, mandatory checkpoint commits/pushes (`TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, `HANDOFF.md`), explicit ownership handoff, and mandatory independent test reproduction by incoming agents (`AGENTS.md` Rules 38–46).

## ADR-007 — Independent Audit Is a Gate, Not Remediation Authorization
- **Status:** Historical audit boundary; superseded for implementation only by ADR-008.
- **Context:** Codex reproduced both PR baselines but additional Phase 2 acceptance probes failed; see [PHASE2_AUDIT.md](PHASE2_AUDIT.md).
- **Decision:** Record RED acceptance and preserve code unchanged. Remediation, main merges and deployments require separate authorization. GAME-01 is separately authorized in private `Midnight-Ramen/NeuroLab-Games`; it does not authorize Phase 2A integration into this application. Implementation ownership remains released.

## ADR-008 — Authorized Phase 2 Remediation, Separate Review Required
- **Status:** Implemented/self-verified; ownership released under ADR-013 (2026-12-07)
- **Decision:** Implement A01–A15 in the user's requested order on `fix/phase-02-acceptance`. Codex held exclusive ownership through verification and then released it. Preserve validated DSP and visuals; move acquisition/session ownership to services and keep future providers replaceable. No private game source/assets or integration are included. Record the finding-by-finding evidence in `PHASE2_REMEDIATION.md`; final independent acceptance requires another reviewer.

## ADR-009 — Application-Lifetime Acquisition and Fail-Closed Streams
- **Status:** Implemented, self-verified (Group A)
- **Decision:** One registry connection per stream prevents duplicate acquisition owners; `SignalRuntime` owns providers and recording batches across routes. React only configures/subscribes. The telemetry hub independently expires each stream and checks age again at output authorization. Pause/idle/invalid/missing input disarms; recovery never rearms. Persist only the STOP marker in local browser storage, never armed state. Storage denial retains in-memory STOP but cannot guarantee reload persistence.

## ADR-010 — Calibration and Threshold Integrity
- **Status:** Implemented, self-verified (Group B)
- **Decision:** Reject invalid/bounded/non-separated calibration rather than fabricate activation. Capture current metrics for one target/source and invalidate on loss/unmount. Configure rising/release thresholds through provider/profile contracts; identify each rising edge by session ID and count, and clear transient edge flags on non-signal notifications.

## ADR-011 — Shared Recording Clock and Strict Local Imports
- **Status:** Implemented, self-verified (Group C)
- **Decision:** Share epoch milliseconds and an exclusive end across streams; preserve gaps, derive duration/counts, compact using one cutoff. Snapshot calibration at capture start and clone input. Reject invalid samples/rates/provenance as a complete file; v1 advisory counts/duration normalize to sample truth. Playback remaps delivery timestamps while retaining original epochs, honors rates/elapsed time and clears seek history. Local storage failure is visible and memory export remains available.

## ADR-012 — Reproducible Remediation Verification
- **Status:** Implemented/self-verified; Linux CI pass; independent acceptance pending (Group D)
- **Decision:** Force TypeScript project traversal, upgrade compatible development tools to remove advisories, preserve production versions and immutable original audit assertions. Portable runners copy probe sources verbatim with SHA-256 inventory and Linux CI verifies unit/numerical/browser/security checks. Quality is per stream; timed acquisition advances on the sample clock with bounded catch-up and gaps after long stalls, preventing overlapping recordings.

## ADR-013 — Remediation Handoff and Review Separation
- **Status:** Implementation ownership released (2026-12-07)
- **Decision:** All 15 fixes and preserved original audit cases pass local/Linux self-verification. Codex releases the branch for a separate reviewer; readiness remains YELLOW until independent acceptance. Preserve historical RED evidence. No merge, deployment, Phase 2A or private game transfer follows from this checkpoint.

## ADR-014 — EMG-01 Direct Web Bluetooth UART (`NL-SB1`), Enforced Pin `P0`, & Privacy Gate
- **Status:** Implemented (`feat/emg-01-spikerbit-ble`), stopped at physical hardware validation gate (2026-12-10)
- **Context:** Backyard Brains Spiker:bit (`SpikerBit_V421.kicad_sch` + `pxt-spikerbit` `v1.0.6`) requires wireless browser communication over micro:bit V2 without BlueBird Connector. `@microbit/microbit-connection` (`v1.0.3`) adds Capacitor peer dependencies (`@capacitor/core`, `@capacitor-community/bluetooth-le`, DFU/universal-hex stack) and patches global `navigator.bluetooth.requestDevice`. Furthermore, public BYB docs contain a prose `P8` servo discrepancy while hardware schematic and extension source confirm `P1` analog EMG, `P8/P9` MUX, and `P0` onboard servo (`J1`), and `pxt-spikerbit` exposes processed EMG envelope only (`raw: null`).
- **Decision:** Implement a dependency-free Web Bluetooth UART transport (`SpikerBitBleTransport.ts`, CODAL UART `6e400001-b5a3-f393-e0a9-e50e24dcca9e`, TX `0002` indicate, RX `0003` write, 20-byte chunks) with newline protocol `NL-SB1` (`EMG01_PROTOCOL.md`); maintain MakeCode `ble-diagnostic` and `emg-streaming` firmware with authenticated Passkey pairing (`SECURITY_MODE_ENCRYPTION_WITH_MITM`), non-blocking LED updates, and a `1200 ms` output watchdog; enforce `raw: null` (`supportsRawSamples = false`), `P0`-only servo clamping, explicit manual arming, STOP forwarding (`X\n`), and zero hardware biosignal persistence/export during EMG-01 (`EMG01_HARDWARE.md`, `EMG01_CHECKLIST.md`).
