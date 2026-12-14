# RC1 verification on the school Windows station

2026-12-14. Codex self-verification, not independent acceptance. Recovered from GitHub, not an older local server: host and [draft PR 11](https://github.com/Midnight-Ramen/NeuroLab/pull/11) at f5d2cf9609fb99788f4a819143fcf374bea5cc9f; separate private game at 6537199e653ad695e014b66ec77dedf969958daf. The [Linux CI run](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49146356483) finished successfully on the exact host SHA. Clean installs on the school machine, Node 24.15.0, Chrome 158.0.8127.109. No change to firmware, source, acceptance assertions or dependency locks.

## Safety: software checks passed; physical enforcement pending

77 host unit and 36 original audit assertions passed. The focused Playwright safety and Spiker:bit suites passed 12/12 across 1366x768, 1600x900 and 1920x1080. Covered blocked/queued writes, STOP priority, revalidation at dispatch, expiry, board-clock progression vs arrival frequency, watchdog reports, disposal and no rearm. The mocked station retained a single acquisition across workspace changes, separated counters from EMG and blocked hardware recording. This does not measure actual firmware watchdog latency, radio security or physiological signals. No actuator was commanded on physical hardware.

All five copied HEX files were compared byte-for-byte against blobs at RC1. No firmware changes relative to 7836c5c. [Physical record, hashes and test gates](RC1_HARDWARE_RECORD.md). The existing authenticated EMG image, not an open diagnostic, is the only image for live acquisition. First verify authorized access and unauthorized-host rejection on an electrode-free bench. Do not gather or commit student recordings.

## Game integration: software passed

Use separate checkouts and origins. The public host selects the game at loopback port 4175; no private game build, source or assets were copied into the host. The host and private build each enforce their own session deadline. The bridge tests include cold startup, restricted origin/source, keyboard and synthetic mapping, loss/explicit recovery, fullscreen and disposal; the public host tests also switch games. Established three laptop sizes, no changed thresholds.

Private type-check, lint, build, 36 unit, 30 standalone browser and 9 bridge tests passed; both dependency audits reported zero vulnerabilities. Standalone measured 59.9, 60.1 and 60.0 fps at the three widths, respectively. Bridge scenarios included both independent 750 ms leases and explicit recovery.

## Student interface: software passed

In school Chrome the Spiker:bit live workspace opened with the prominent battery-only warning, STOP visible, idle stream, null/no sample, physical controls disabled and diagnostics collapsed. The saved sticker is not a board identity check. The four-device catalog separates simulation from hardware; BrainBit live and Finch/Hummingbird control remain unavailable. At 1366x768 the Spiker:bit card moved up two pixels on hover and received a solid 3 px outline on keyboard focus. Clearer than color alone. No claim of independent accessibility acceptance.

Host type-check, lint, build, 58 browser workflows and 18 original browser audit runs passed. Two duplicate sustained measurements were skipped by the original suite; the sustained measurement ran at 1366. No assertion changes. No known software regression in these runs.

## Combined readiness: bench only

Reproduce with Node 24, npm ci and the host/private suite commands in [the RC1 runbook](STUDENT_EXPERIENCE_RC1.md). Use a separate loopback preview on localhost:5174 for the hardware station. Keep that origin stable for site permissions. The full Game Studio requires the runbook's three loopback origins (4173 host, 4174 reference, 4175 private).

Read-only, electrode-free connectivity testing may begin. No physical acceptance. Use [the hardware workstation](http://localhost:5174/devices#station-connect); the separate game-enabled profile uses the [documented origins](STUDENT_EXPERIENCE_RC1.md). In a clean headed Chrome context, secure context, requestDevice and Bluetooth availability were confirmed; getDevices was not exposed. Use the picker when remembered-device enumeration is unavailable. OS bond retention is a separate physical test. Do not alter Chrome flags to obtain a pass.

After live Spiker:bit gates, review the three Headband Pro units, vendor support and licensing against HARDWARE.md. Confirm the actual browser SDK, version, permitted distribution, exact model/channel support, access requirements and disconnect behavior before preparing a connection-only diagnostic in the existing workspace. No inferred EEG, new SDK, accounts, credentials or deployment.
