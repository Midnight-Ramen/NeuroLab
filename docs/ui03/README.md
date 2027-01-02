# UI-03 | Student experience

Compare RC2 e2c4136 with the UI branch at 1366 x 768. Chrome, synthetic inputs or disconnected instructor panels only. Game Studio shows the public Signal Relay demo.

| Workspace | RC2 | UI-03 |
|---|---|---|
| Launchpad | ![Before Launchpad](before-home.png) | ![After Launchpad](after-home.png) |
| Device catalog | ![Before Device catalog](before-devices.png) | ![After Device catalog](after-devices.png) |
| BrainBit | ![Before BrainBit](before-brain.png) | ![After BrainBit](after-brain.png) |
| Spiker:bit | ![Before Spiker:bit](before-muscle.png) | ![After Spiker:bit](after-muscle.png) |
| Signal Lab | ![Before Signal Lab](before-lab.png) | ![After Signal Lab](after-lab.png) |
| Code Studio | ![Before Code Studio](before-code.png) | ![After Code Studio](after-code.png) |
| Game Studio | ![Before Game Studio](before-game.png) | ![After Game Studio](after-game.png) |
| Simulator | ![Before Simulator](before-simulator.png) | ![After Simulator](after-simulator.png) |
| Experiments | ![Before Experiments](before-experiments.png) | ![After Experiments](after-experiments.png) |

## Review

- Try the two launchpad signals and the four-device catalog. Check electrode selection, large traces, band labels and expandable diagnostics.
- Run LED + servo in Code Studio. Change simulated activation, save and reopen. Check virtual motor speed and STOP in Simulator.
- Select a game card, choose input and Play. Return to Simulation changes the shared source explicitly, without starting gameplay or running code.
- Ready experiments appear first. Upcoming activities remain unavailable. See coordination on #24.
- Browser checks cover 1366 x 768, 1600 x 900 and 1920 x 1080. NeuroJump needs the separate private server; no game assets are bundled.

RC2 physical confirmation is not UI-03 hardware acceptance. Retest integrated Spiker:bit on Monday, instructor only. No change to SDK terms, live input eligibility, electrical precautions, STOP or watchdog.
