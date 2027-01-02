RC3 | feat/rc3-student-learning from RC2 e2c4136, UI-03 f29ef9b, EXP-01 35a04e2. Codex releases integration for independent review, not deployment. See docs/rc3 for changed workspaces, preview commands and limits. Local type/lint/build, 109 unit, 36 audit, 9 initial guided and 12 game checks passed, npm audit clean. Verify final Linux push check on draft including sustained browser and mock instructor coverage. Monday Spiker:bit physical regression pending.


UI-03 | Codex implementation complete on feat/ui-03-student-experience; released for independent review. Check Linux CI and Monday Spiker:bit acceptance. Experiments layout only; curriculum remains with Antigravity.

# EXP-01 | Guided Neuroscience Experiments (`feat/exp-01-guided-experiments`) | 2027-01-02

- **`EXP-01` (`Antigravity`, Status: `Complete / Software GREEN`, Released for PR/Coordination):** Implemented the 3 self-contained guided K–12 experiments (`AlphaWavesExperiment`, `BlinksArtifactsExperiment`, `BrainVsMuscleExperiment`) inside `src/features/experiments/` without touching shared shell/layout files owned by Codex (`EXP01_VERIFICATION.md`). Next: open Draft PR targeting `feat/rc2-unified` (or `main` coordination gate after RC2).

RC2 | Antigravity independent review next after combined checks. See
RC2_INTEGRATION.md. No live student, main or deployment permission.

RC2 WIP | Codex owns feat/rc2-unified. EEG-03 accepted; SEC-01 #21 green. Historical notes below.

# EEG-03 Complete & Ownership Released for RC2 | 2027-01-01

- **`EEG-03` (`feat/eeg-02-brainbit-integration`, code `74238a4`, Active Owner: `Released / None`):** Functional & qualitative physical acceptance **COMPLETE** (`8/8` contacts `72–675 kΩ`, `254 Hz` stream, `BrainBit (Live EEG)` header, `O2` spectral identity match, Signal Lab continuity, disabled Record/Export, **latest-build `STOP`, `Disconnect`, and `Reconnect` confirmed**, qualitative Eyes-Open vs. Eyes-Closed signal reaction). Further quantitative alpha/spectral validation deferred to future educational experiments (`EEG03_FINAL_PHYSICAL_ACCEPTANCE.md`).
- **`SEC-01` / PR #21 (`feat/sec-01-eeg-review` @ `a96c53b`):** Antigravity review **APPROVED** (`PR21_INTEGRATION_READINESS_REVIEW.md`, Linux CI `53244310545` green). **Notice to Codex:** RC2 integration may proceed combining `feat/eeg-02-brainbit-integration` with PR #21 (`a96c53b`), preserving SDK licensing, classroom privacy, and hardware safety gates.

# EEG-03 Final Physical Acceptance & RC2 Readiness | 2027-01-01

- **`EEG-03` Round 3 Acquisition Check (`Antigravity` / `feat/eeg-02-brainbit-integration`):** 8/8 dry contact (`72–675 kΩ`), `254 Hz` live acquisition, global header `BrainBit (Live EEG)`, `O2` spectral match, Signal Lab continuity, and disabled recording/export verified on `http://localhost:5190/`; official BrainBit foam part behavior documented (`EEG03_FINAL_PHYSICAL_ACCEPTANCE.md`).
- **Remaining Physical Gate (`Instructor HITL` on `http://localhost:5190/`):** Complete blink test, Eyes-Open vs. Eyes-Closed `O1`/`O2` comparison, physical `60 Hz` notch toggle, and STOP/Disconnect/Reconnect wrap-up (do not rebuild/restart port `5190` during active testing).
- **`SEC-01` / PR #21 (`Codex` `feat/sec-01-eeg-review` @ `a96c53b`):** Antigravity independent compatibility review **COMPLETE (`APPROVED`)** in disposable checkout (`PR21_INTEGRATION_READINESS_REVIEW.md`). Hold adoption until port `5190` physical wrap-up completes and Codex coordinates RC2 integration.
- **Educational Readiness Proposal (`Antigravity`):** Drafted specification for first 3 guided student experiments in `EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md` (deferred — zero implementation changes).

Codex released feat/sec-01-eeg-review. Antigravity review requested after
physical testing. Do not switch the active bench or replace its lockfile.

# EEG-01A | 2026-12-14

EEG-01A investigation complete; EEG-01B blocked. Codex released ownership on feat/eeg-01-brainbit-integration from be2f38f12715a7cfa4840e54f96a2272bc9e1189. [Report and vendor request](EEG01A_COMPATIBILITY.md). Await official product mapping, browser lifecycle and terms before diagnostic work. No SDK, firmware, dependencies, UI or dev server changes. See ACCEPTANCE.md for checks. No hardware test, merge or deploy.

Codex released feat/rc2-readiness documentation. #21 and #22 Linux green.
Await Antigravity's EEG-03 physical acceptance and independent review. No assembly.

Codex released feat/sim-studio-practice. Pending independent review and CI.

Codex released feat/game-acceptance follow-up. Synthetic only: 93 unit, 6 public browser, 3 private bench and 1 mock disconnect passed. No live acceptance.

# GAME-03 instructor test

Codex implementation released for independent review. Owner: verify Windows
bond and authenticated physical jumps, STOP/disconnect and recovery. Antigravity
retains BrainBit. No classroom release. See GAME03_BENCH.md.

# GAME-03 preparation | 2026-12-15

Codex preparation checkpoint available for review; live game integration remains blocked.
Hardware owner: complete CODE-01 physical checklist. Antigravity: independent review
of timeout evidence and authenticated-device gate when available; BrainBit ownership unchanged.

# CODE-01 | 2026-12-15

Codex released CODE-01 bench preparation on feat/code-01-blockly-studio. Physical checklist pending.
After validation, reconcile Antigravity's 2585a07 exclusions before branching for GAME-03.

Starter switching fix complete on `feat/code-01-blockly-studio` from 8df6c12. Codex ownership released.
Editor, local projects, bounded runtime, synthetic starters and virtual preview implemented.
Linux CI passed for fc0ba2f. Draft review and instructor validation pending.
BrainBit investigation preserved at 2d515c5; no SDK or physical output work.

# Instructor EMG bench | 2026-12-14

Instructor refinement and mocked continuity complete, codex/instructor-emg-readonly. Codex ownership released. Owner retest on 5187: stability, release, Signal Lab continuity. Physical watchdog verification separate. BrainBit discovery checklist in HANDOFF.md, planning only pending authorization.

## Earlier notes

Live virtual output UI implemented on codex/instructor-emg-readonly; ownership released. Next: instructor check of large indicators and Signal Lab, separate watchdog verification. No physical outputs or student testing.

## Connectivity checkpoint (historical)

codex/instructor-emg-readonly: connectivity checkpoint complete, Codex ownership released. [Physical record](RC1_HARDWARE_RECORD.md). Next owner action: private battery-only instructor muscle response and rest/flex calibration, then virtual outputs and Signal Lab. Watchdog bench test separate. No student use, actuator testing or release.

## Prior checkpoints (historical)

Codex completed instructor-only read-only bench preparation; ownership released. Physical verification pending. [Procedure](firmware/spikerbit/emg-open-readonly/README.md)

# School RC1 verification | 2026-12-14

School RC1 software reproduction complete; hardware owner next for electrode-free Bluetooth checks. No live EEG implementation authorized. See [verification](RC1_CODEX_VERIFICATION.md).

# UI-02 | integration/student-experience-rc1 | 2026-12-13

Codex released UI-02 ownership after Windows verification and clean Linux CI. All four cards, device modes, public host integration and [screenshots](docs/ui02/README.md) are ready for independent review. Live BrainBit, Hummingbird and Finch control remain unavailable.

## Earlier checkpoints (historical)

# Student interface | feat/student-devices | 2026-12-13

Codex released ownership after the student interface redesign and regression verification in draft PR 10. Independent UI review is next. Mock Bluetooth only. No bench acceptance. Game Studio remains unavailable on this hardware baseline.

## Historical checkpoints

# Stage 3-R | 2026-12-13

Codex released fix/stage-3-output-safety after implementing all four findings at 99ae6dd. Windows regression and clean Linux CI passed. [Evidence](STAGE3_REMEDIATION.md). Antigravity independent software review is next. Physical verification remains separate and pending.

## Earlier checkpoints (historical)

# NeuroLab Task Ledger & Ownership

Stage 3 WIP - codex/stage-3-live-emg from 7836c5c. Codex released ownership. Software checkpoint and simulated verification complete. Pending [physical security, live rate, calibration, LED and watchdog checks](EMG_STAGE3_PLAN.md). Keep servo testing separate. No merge or deploy. Earlier entries below are historical.

EMG-01B diagnostic connectivity closed: hardware-owner usability approval. Stage 3 design prepared; secure enrollment and bench validation are next, pending authorization. No active implementation owner.

**Last Updated:** 2026-12-10  
**Authoritative Remote:** `https://github.com/Midnight-Ramen/NeuroLab`  
**Active Implementation Owner (`feat/emg-01-spikerbit-ble`):** **Stopped at Hardware Validation Gate** (`Antigravity` software/firmware/tests complete & pushed 2026-12-10; physical Windows Chrome hardware testing pending user execution of `EMG01_CHECKLIST.md`).  
**Other Branches:** `fix/phase-02-acceptance` historical audit/remediation released; `feat/phase-02a-game-studio` remains separately tracked on its own branch without coupling.

---

## Active Branch & Ownership Registry

| Branch | Phase | Active Owner | Lock State | PR / CI Link |
|---|---|---|---|---|
| `main` | Prototype (`v0-prototype` @ `171a5c5`) | Protected | 🔒 Frozen pending Vercel guard confirmation | https://neuro-lab-chi.vercel.app (Aug 7 build) |
| `feat/phase-01-foundation` | Phase 0 & 1 | Released | ✅ PR #1 open (`30a52a9`) | https://github.com/Midnight-Ramen/NeuroLab/pull/1 |
| `feat/phase-02-signal-lab` | Phase 2 | Released (`None`) | 🔴 Audit RED; remediation authorized on dedicated fix branch (PR #2 open) | https://github.com/Midnight-Ramen/NeuroLab/pull/2 |
| `fix/phase-02-acceptance` | Phase 2 remediation | Released (`None`) | Self-verified; independent review pending | [PR #3](https://github.com/Midnight-Ramen/NeuroLab/pull/3), code `37ae83b`, Linux CI pass |
| `feat/phase-02a-game-studio` | Phase 2A | Tracked independently | ⏸️ Separate branch (do not depend on for `EMG-01`) | — |
| `feat/emg-01-spikerbit-ble` | EMG-01 (Spiker:bit BLE) | User (HITL HW Gate) / Antigravity | ⏸️ **At Physical Hardware Validation Gate** (`EMG01_CHECKLIST.md`) | Branched from `8f6c813` |

---

## Milestone Tasks

| ID | Task | Phase | Dependencies | Owner | Status |
|---|---|---|---|---|---|
| `T-01` | Architecture audit (`v0-prototype` + read-only Sight2Motion eval) | 0 | — | Antigravity | ✅ Done |
| `T-02` | React 19 / Vite / CSS Modules shell, SafetyManager, ProjectStorage, 8 workspaces | 1 | `T-01` | Antigravity | ✅ Done |
| `T-03` | Hardware amendment (`BrainBit Pro` ×3, `Spiker:bit` replacing MyoWare) & Linux CI | 1 | `T-02` | Antigravity | ✅ Done |
| `T-04` | Verify Vercel `Settings -> Git` auto-deploy guard before merging PR #1 to `main` | Gate | Human / Vercel Dashboard | User / Owner | ⏸️ Blocked (no Vercel Dashboard access) |
| `T-05` | Ring-buffered 250 Hz EEG & 500 Hz EMG providers + Radix-2 Welch PSD + 60 Hz notch | 2 | `T-02` | Antigravity | ✅ Done |
| `T-06` | Local baseline calibration, JSON recording/playback, & `SIGNAL_MAX_AGE_MS=750` watchdog | 2 | `T-05` | Antigravity | ✅ Done |
| `T-07` | Extract `PlaybackSignalProvider` & `SignalSessionService` headless telemetry hub for Phase 2A | 2 | `T-06` | Antigravity | ✅ Done |
| `T-08` | Multi-agent protocol setup (`AGENTS.md`, `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, `HANDOFF.md`) | 2 | `T-07` | Antigravity | ✅ Done |
| `T-09` | Independent review of PR #1 and PR #2 | Review | `T-08` | Codex | ✅ Audit complete; 🔴 Phase 2 acceptance RED (A01–A15) |
| `T-10` | Game Studio & **NeuroJump** integration (TypeScript/Phaser + external JS controller + universal game adapter) | 2A | `T-09` + Phase 2A authorization | Unassigned | 📅 Planned |
| `T-11` | Google Blockly visual runtime (`BlocklyBridge`, `RuleEngine`, `ActionEngine`) + Virtual Servo | 3 | Phase 2A complete + auth | Unassigned | 📅 Planned |
| `T-12` | Group A: A01 per-stream freshness, A02 headless lifecycle, A12 persistent STOP | 2 | Explicit authorization received | Codex | Self-verified; independent review pending |
| `T-13` | Group B: A03–A05 calibration validation, capture lifecycle and threshold events | 2 | `T-12` | Codex | Self-verified; independent review pending |
| `T-14` | Group C: A06–A11 recording, playback and workflow integrity | 2 | `T-12` | Codex | Self-verified; independent review pending |
| `T-15` | Group D: A13–A15 type checking, dependency security, attribution/docs | 2 | `T-12..14` | Codex | Self-verified; Linux CI pass; independent review pending |
| `T-16` | All 42 audit cases, full regression/CI/performance, independent review handoff | 2 | `T-12..15` | Codex / future independent reviewer | Codex verification complete; independent review pending |
| `EMG-01` | Spiker:bit BLE UART firmware (`battery-power-check`, `ble-diagnostic`, `emg-streaming` + `.hex`), `SpikerBitProvider`, BLE UART Diagnostics/GATT UI, safety-gated LED/P0 servo, & HITL checklist | EMG-01 (Ph 6 HW Track) | `8f6c813` foundation | Antigravity -> User HW Gate | ⏸️ Software & mocked checks complete; physical hardware unverified |

GAME-01 is separately authorized in private `Midnight-Ramen/NeuroLab-Games` after this audit checkpoint. It does not authorize changes to NeuroLab or Phase 2A integration here.
