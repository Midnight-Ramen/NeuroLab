# NeuroLab Development Roadmap

## Current classroom priorities (supersedes earlier sequencing below)

Introductory K-12 robotics, not clinical assessment. Target: **Power on >
Connect > Select device > Calibrate > Explore**. No new accounts, fixed PC,
PIN, flags, desktop helper or school infrastructure in the student path.

1. Restore dependency audit and regression checks. Coordinate adoption of
   the tested manifest/lockfile with the other branches; no automatic merges.
2. Keep simulation available without hardware. Continue labeled synthetic
   NeuroJump jump/release and Code Studio dual-output, save/open and STOP
   tests ([game](https://github.com/Midnight-Ramen/NeuroLab/pull/18),
   [code](https://github.com/Midnight-Ramen/NeuroLab/pull/17)).
   Authorized private instructor checks only within existing permissions.
3. Resolve [classroom privacy questions](CLASSROOM_PRIVACY.md). Use simulation
   for students until explicit review and independent acceptance. No live
   game expansion, firmware experiments or new data path authorized.

Defer ACE-OSCORE, custom authorization services, account integration,
allocation infrastructure and fixed-station provisioning. EMG-02D remains
research history, not a prerequisite. Phase gates still apply.

## Historical phase plan

| Phase | Branch | Deliverable | Status |
|---|---|---|---|
| 0 | `feat/phase-01-foundation` | Architecture audit and repository foundation | ✅ Complete |
| 1 | `feat/phase-01-foundation` | Modern application shell and design system | ✅ Complete |
| 2 | `feat/phase-02-signal-lab` | Functional synthetic EEG/EMG Signal Lab and calibration | 🔴 Implementation delivered; independent acceptance RED ([audit](PHASE2_AUDIT.md)) |
| 2-R | `fix/phase-02-acceptance` | Remediate independent audit A01–A15 | Implementation and Linux CI self-verified; ownership released; independent acceptance pending |
| 2A | `feat/phase-02a-game-studio` | Game Studio & external game integration (`NeuroJump` via Pillowfort/Phaser + universal game adapter) | Planned — requires independent Phase 2 acceptance and separate authorization |
| 3 | `feat/phase-03-blockly` | Blockly runtime and basic virtual LED/servo outputs | 📅 Planned |
| 4 | `feat/phase-04-hardware` | Hummingbird, Finch (via BlueBird), and micro:bit V2 integration | 📅 Planned |
| 5 | `feat/phase-05-brainbit` | BrainBit Headband Pro Web Bluetooth integration (3 units shipped) | 📅 Planned |
| 6 (`EMG-01`) | `feat/emg-01-spikerbit-ble` | Backyard Brains Spiker:bit EMG (`SpikerBitProvider`, `NL-SB1` BLE UART firmware, device testing UI, onboard `P0` servo) | 🚧 Software implemented; stopped at physical Windows Chrome hardware validation gate (`EMG01_CHECKLIST.md`) |
| 7 | `feat/phase-07-classroom` | Three-station classroom hardware validation | 📅 Planned |
| 8A | `feat/phase-08a-3d-hand` | 3D prosthetic hand simulator | 📅 Planned |
| 8B | `feat/phase-08b-environments` | Additional 3D simulation environments | 📅 Planned |
| 9 | `feat/phase-09-curriculum` | Guided experiments and curriculum | 📅 Planned |
| 10 | `feat/phase-10-classifiers` | Student-trained biosignal classifiers and hybrid control | 📅 Planned |
| 11 | `feat/phase-11-interop` | Sight2Motion and SightBot interoperability | 📅 Planned |
| 12 | `feat/phase-12-aihand` | Physical Hiwonder AiHand integration | 📅 Planned |

## Critical Sequencing Requirements

- **Phase 8A before Phase 12:** The 3D prosthetic hand simulator must be developed and validated before implementing the physical Hiwonder AiHand adapter.
- **Phase 5 & Phase 6 before Phase 7:** BrainBit Pro and Spiker:bit BLE concurrency/streaming must be verified empirically before three-station classroom validation.
- **No BlueBird for Spiker:bit:** Phase 6 uses direct micro:bit BLE (UART or custom GATT) via `SpikerBitProvider`, while Phase 4 preserves BlueBird Connector for Hummingbird and Finch hardware.
- **No phase merges without approval.**

## Phase 2A Scope (Next After Phase 2 Acceptance, Before Phase 3)

- Separate authorization and detailed specification forthcoming.
- Integrate the Google Pillowfort-generated TypeScript/Phaser game **NeuroJump** via its external JavaScript controller (`jump`, `speed`, `difficulty`, `pause`, `reset`, level selection, gameplay events).
- Introduce a universal hardware-independent game adapter interface consuming NeuroLab's Phase 2 signal telemetry (`@services/signals`: calibrated EMG activation, EMG threshold events, EEG band power, quality/freshness, calibration state, synthetic/playback providers) and global `SafetyManager` STOP state without importing Signal Lab UI modules.

## Phase 3 Scope (After Phase 2A)

- Google Blockly workspace integration (`BlocklyBridge`) inside Code Studio
- RuleEngine & ActionEngine runtime consuming hardware-independent EEG/EMG streams & calibrations
- Interactive Virtual LED and Virtual Servo output control gated by `SafetyManager`
- Local project XML save/load & example starter templates
