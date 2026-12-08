# NeuroLab Development Roadmap

| Phase | Branch | Deliverable | Status |
|---|---|---|---|
| 0 | `feat/phase-01-foundation` | Architecture audit and repository foundation | ✅ Complete |
| 1 | `feat/phase-01-foundation` | Modern application shell and design system | ✅ Complete |
| 2 | `feat/phase-02-signal-lab` | Functional synthetic EEG/EMG Signal Lab and calibration | ✅ Complete |
| 3 | `feat/phase-03-blockly` | Blockly runtime and basic virtual LED/servo outputs | 🔜 Next |
| 4 | `feat/phase-04-hardware` | Hummingbird, Finch (via BlueBird), and micro:bit V2 integration | 📅 Planned |
| 5 | `feat/phase-05-brainbit` | BrainBit Headband Pro Web Bluetooth integration (3 units shipped) | 📅 Planned |
| 6 | `feat/phase-06-spikerbit` | Backyard Brains Spiker:bit EMG (`SpikerBitProvider`, micro:bit BLE firmware, onboard `P0` servo) | 📅 Planned |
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

## Phase 3 Scope (Next After Phase 2 Approval)

- Google Blockly workspace integration (`BlocklyBridge`) inside Code Studio
- RuleEngine & ActionEngine runtime consuming hardware-independent EEG/EMG streams & calibrations
- Interactive Virtual LED and Virtual Servo output control gated by `SafetyManager`
- Local project XML save/load & example starter templates
