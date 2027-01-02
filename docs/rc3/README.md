# RC3 | Student learning experience

Integration for independent acceptance only. No deployment or student hardware approval.

| Input | Preserved checkpoint |
|---|---|
| RC2 | e2c4136af3c1d7b70561e24193dea9743b5044fe |
| UI-03 #26 | f29ef9ba9c0f61b0702119a283def809442ad5ab |
| EXP-01 #25 | 35a04e2696455ac8f8f5d046364dae4fa13de013 |

## Integration

The catalog keeps UI-03's ready/upcoming split with all three guided activities first and both Signal Lab introductions. Alpha replaces its deferred placeholder. Combined activities appear under either signal filter. Shared experiment styling is scoped to CSS modules.

Guided views use existing runtime sources. Paused, playback or incompatible selections require an explicit switch. A recording must finish first. Leaving restores presets, analysis selection or notch settings. The instructor EMG comparison uses only a local synthetic EEG reference (no second registered source), the existing calibrated read-only frame check and explicit instructor selection. No new acquisition service, SDK distribution, hardware authorization, firmware, DSP, watchdog or game protocol changes.

## Verification

Local Node 24: clean install, type-check, lint, production build (existing Blockly size advisory), 109 unit tests, 36 independent audit cases and npm audit (0 vulnerabilities). Chrome: 9 initial montage/guided workflow passes and 12 Game Studio checks including private NeuroJump with simulated rest, hold, release, repeat and manual restart. Final regression status including the additional STOP deadline case, sustained lifecycle tests, independent browser audits and mock BLE runs is tracked on the draft PR and Linux push check. These are software tests, not physical acceptance.

**Pending Monday:** instructor-only, battery-isolated Spiker:bit physical regression. Confirm calibration, continuity across navigation, loss of freshness, STOP and disconnect without physical outputs. RC2 BrainBit acceptance is historical, not new physical verification. Keep existing private SDK and game restrictions.

## Preview

From the RC3 worktree run npm ci, then in PowerShell with VITE_GAME03 unset:

    $env:VITE_INSTRUCTOR_EMG='1'
    npx vite build --outDir logs/rc3
    npx vite preview --host 127.0.0.1 --port 5293 --strictPort --outDir logs/rc3

Dedicated instructor preview: http://127.0.0.1:5293/experiments. For the complete app including games, serve that same directory on the existing trusted origin with a second terminal:

    npx vite preview --host localhost --port 4173 --strictPort --outDir logs/rc3

Use http://localhost:4173/ from the start of a game session. On this bench localhost binds IPv6; numeric IPv4 port 4173 remains RC2. Ports 4174 (reference) and 4175 (private game) required per RC2_INTEGRATION.md. Browser sessions do not transfer across origins. No widening of the game allowlist.

## Screenshots

Synthetic Chrome sessions only.

| Workspace | 1366 x 768 | 1600 x 900 | 1920 x 1080 |
|---|---|---|---|
| Catalog | [1366](catalog-1366.png) | [1600](catalog-1600.png) | [1920](catalog-1920.png) |
| Exploring Alpha Waves | [1366](alpha-1366.png) | [1600](alpha-1600.png) | [1920](alpha-1920.png) |
| Blinks and Electrical Artifacts | [1366](blinks-1366.png) | [1600](blinks-1600.png) | [1920](blinks-1920.png) |
| Brain vs. Muscle | [1366](muscle-1366.png) | [1600](muscle-1600.png) | [1920](muscle-1920.png) |
