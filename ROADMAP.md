# NeuroLab Development Roadmap

| Phase | Branch | Deliverable | Status |
|-------|--------|-------------|--------|
| 0 | feat/phase-01-foundation | Architecture audit and repository foundation | ✅ Complete |
| 1 | feat/phase-01-foundation | Modern application shell and design system | ✅ Complete |
| 2 | feat/phase-02-signal-lab | Functional synthetic EEG/EMG Signal Lab and calibration | 🔜 Next |
| 3 | feat/phase-03-blockly | Blockly runtime and basic virtual LED/servo outputs | 📅 Planned |
| 4 | feat/phase-04-hardware | Hummingbird, Finch, and micro:bit integration | 📅 Planned |
| 5 | feat/phase-05-brainbit | BrainBit Pro Web Bluetooth integration | 📅 Planned |
| 6 | feat/phase-06-myoware | Wireless MyoWare EMG integration | 📅 Planned |
| 7 | feat/phase-07-classroom | Three-station classroom hardware validation | 📅 Planned |
| 8A | feat/phase-08a-3d-hand | 3D prosthetic hand simulator | 📅 Planned |
| 8B | feat/phase-08b-environments | Additional 3D simulation environments | 📅 Planned |
| 9 | feat/phase-09-curriculum | Guided experiments and curriculum | 📅 Planned |
| 10 | feat/phase-10-classifiers | Student-trained biosignal classifiers and hybrid control | 📅 Planned |
| 11 | feat/phase-11-interop | Sight2Motion and SightBot interoperability | 📅 Planned |
| 12 | feat/phase-12-aihand | Physical Hiwonder AiHand integration | 📅 Planned |

## Critical Sequencing Requirements

- **Phase 8A before Phase 12:** The 3D prosthetic hand simulator must be developed and validated before implementing the physical AiHand adapter.
- **Phase 5 before Phase 7:** BrainBit must be verified in-browser before classroom hardware validation.
- **No phase merges without approval.**

## Phase 2 Scope (Recommended Next)

- Implement real `SyntheticEEGProvider` with configurable waveforms
- Implement real `SyntheticEMGProvider` with burst simulation
- Signal recording and playback (local file export)
- Electrode contact quality simulation
- Calibration workflow foundation
- Signal quality indicators (freshness, range validation)
- Full 8-channel EEG waveform display with time-domain zoom
- Frequency band power calculation from synthetic data
- Input source selection with hot-swap capability
