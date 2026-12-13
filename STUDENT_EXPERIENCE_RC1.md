# UI-02 | Student experience RC1

[Draft PR 11](https://github.com/Midnight-Ramen/NeuroLab/pull/11) targets feat/student-devices. The integration branch is integration/student-experience-rc1. This is an implementation self-check. Both original components and the combined candidate still need independent acceptance. Physical testing remains pending.

## Reproduce locally

Use Node 24. In the host and in an authorized separate private NeuroLab-Games checkout at 6537199e653ad695e014b66ec77dedf969958daf, run npm ci and npm run build. Run each of these commands in a separate terminal, using the indicated checkout.

| Checkout | Preview command | Role |
| --- | --- | --- |
| NeuroLab | npm run preview -- --host 127.0.0.1 --port 4173 --strictPort | Student interface |
| NeuroLab | npm run preview -- --host 127.0.0.1 --port 4174 --strictPort | Public reference games |
| NeuroLab-Games | npm run preview -- --host 127.0.0.1 --port 4175 --strictPort | Private NeuroJump |

Open [Devices](http://127.0.0.1:4173/devices) or [Game Studio](http://127.0.0.1:4173/game-studio). Choose NeuroJump in the game library. Never copy the private build into this repository. Run the original audits before starting preview servers. The Phase 2 browser audit needs 4173 free and the standalone game suite needs 4174 free.

## Integration decisions and conflicts

- **Branch history.** Started at 46171972d23902ebf565b115d1375edfc3e54f8d and imported selected public host files from 6a63315d487e7bdbec5d53b463a9e4f9b6b56d5c. No merge commits or changes to the original branches. Resolved overlapping files explicitly instead of replacing whole directories.
- **Shell and routes.** Kept provider-driven connection status, restored Game Studio navigation and the working Home tile, retained the hardware setup deep link and wired both Simulation views to the existing Signal Lab via AppRouter. One SignalRuntime owns all acquisition. No second sensor loop or game Bluetooth access.
- **Catalog.** Four full-card buttons separate input and output kits. BrainBit offers synthetic EEG and explicitly labels live support as upcoming. Spiker:bit contains the existing authenticated board workflow, calibration, LED matrix and servo controls. Simulation uses synthetic EMG. Switching from live acquisition to simulation stops the hardware stream, so the stream-local calibration ends. Disarm first. Hummingbird and Finch are information-only until their integrations ship. Editor execution and physical robot control remain unavailable. The simulator retains its virtual LED.
- **Signal processing.** Preserved the hardware branch's session-only calibration, recorder exclusion and clock-aware acquisition. Applied the game branch's per-stream dropout aggregation and calibration-target quality fix. The GameSession, InputMapper and protocol files match the game host checkpoint. Synthetic game inputs require matching provenance, freshness and quality. Keyboard is independent. No raw signals or calibration samples go to the game.
- **Safety.** Firmware, device services, safety services, SpikerBit provider, protocol, BLE transport and SignalRuntime match the hardware foundation. STOP, explicit arming, dispatch authorization, queue cancellation, timestamp validation and board watchdog behavior were retained. STOP cannot recall a submitted Bluetooth write or guarantee physical stopping. Use battery power only and disconnect USB and mains equipment before attaching electrodes. No physical tests were performed.
- **Build and verification.** Added the public reference entry and second Playwright origin. Kept firmware exclusions and the hardware CI workflow, extending its push filter to this branch. No new packages. Updated catalog assertions to require exactly four kits, preserved the service suites and original Phase 2 probes, and adapted the device wizard tests to open the card and expand diagnostics. Mock EMG now crosses Devices, Signal Lab, Game Studio and back with one acquisition start, no physical servo command, hardware recording blocked and signal-driven play disabled.

## Evidence at 97b19978d3c9ad471b9b6ca9605fec1f0c5f8a10

Windows Node 24.15.0 and Chrome at 1366x768, 1600x900 and 1920x1080. [Before and after, both input modes and every workspace](docs/ui02/README.md). A fresh profile on the three sizes produced 39 after images and three catalog baselines using the prior hardware build. The public preview capture observed only local HTTP GET requests and no horizontal overflow. This covers the tested paths. The private game suite stores its own screenshots in its ignored artifacts/integration directory.

| Suite | Result |
| --- | --- |
| Host build, type-check and lint | Passed |
| Host unit | 77 passed |
| Original Phase 2 audit unit | 36 passed |
| Host browser | 58 passed, two intentional duplicate long-run skips |
| Original browser audit | 18 passed after freeing the occupied preview port |
| Private build and unit | Passed, 36 tests. Existing engine chunk size warning |
| Private bridge against RC1 | 9 passed across all three widths, including independent heartbeat expiry, cold loads, fullscreen and STOP recovery |
| Standalone NeuroJump browser | 30 passed on Windows with Chrome and Intel Direct3D11 rendering |
| [Clean Linux CI](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49145866523) | Passed, including the host reference game and dependency audit. Private content was excluded. |

Run npm run type-check, npm run lint, npm test, npm run build, npm run test:audit:unit, npm run test:e2e and npm run test:audit:e2e on the host. Run npm test, npm run build, npm run test:e2e and npm run test:bridge in the private checkout. The bridge runner expects the host in ../NeuroLab or NEUROLAB_HOST.
