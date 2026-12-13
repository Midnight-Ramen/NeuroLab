# Stage 3-R software remediation

[Draft PR 8](https://github.com/Midnight-Ramen/NeuroLab/pull/8) targets codex/stage-3-live-emg at 25c9f1fe54b7f967ef3f6ebc1b1f8dab378c7c41. The [original findings](https://github.com/Midnight-Ramen/NeuroLab/blob/cf64fa45d0ee5a60c68bb7ddc8d0741e11a9382f/STAGE3_SOFTWARE_ACCEPTANCE.md) and [bench checklist](https://github.com/Midnight-Ramen/NeuroLab/blob/cf64fa45d0ee5a60c68bb7ddc8d0741e11a9382f/STAGE3_PHYSICAL_CHECKLIST.md) remain at the review checkpoint. Code under test is 99ae6ddb05de5b048ad63053465d28b6e2c7e796.

## High | Delayed physical output

A pending ping previously let queued LED or servo writes run after STOP. SpikerBitBleTransport now serializes complete commands, cancels pending work on STOP and removes queued output, arm and ping requests on disarm. STOP goes first, followed by disarm. A cancelled adapter request returns false. SpikerBitOutputAdapter carries the original issue time through to SpikerBitProvider. Immediately before submission the provider checks the connection, session, output generation, command age (0 to 1000 ms), STOP, firmware compatibility and, for EMG outputs, clock freshness, manual authorization and firmware arm status. Diagnostic firmware retains its LED-only bench path.

Every standard command fits in one 20-byte write including newline. The queue rejects oversized lines before submitting any bytes, including long custom pings. This avoids an interrupted UART prefix being executed or swallowing STOP. The fragmentation regression attempts an oversized LED command and STOP together and requires only STOP to reach the mock. Incoming split and batched notifications remain supported.

Hold Ping UART on the mock board, queue Heart, latch STOP and release ping. The browser test requires X and no L. Unit cases queue both L and M behind a held ping, then exercise STOP, explicit disarm, stale input, watchdog acknowledgement, frozen board time, expiry and connection replacement. The recovery case rearms manually and checks no replay.

## Medium | Frozen acquisition

SpikerBitProtocol bounds the board timestamp to unsigned 32-bit milliseconds. The provider uses the first reading as a reference. A progressing sequence alone cannot authorize output. Repeated or backward time, malformed EMG and reordered sequences invalidate freshness. Forward modular differences allow rollover. A restarted low sequence (0 or 1) with lower board time, a repeat handshake or a new stream establishes a new reference. A gap disarms even if a later frame restores freshness.

Relative lag grows by elapsed host time minus elapsed board time, floored at zero. Batched samples can pay down lag. Age plus lag above 750 ms inhibits output. If timing does not recover, stop and restart the stream or reconnect, check live progress and explicitly rearm only when authorized. A restart without a recognizable reset may need this manual recovery. Unsynchronized clocks cannot establish absolute one-way delay or detect a constant pre-existing backlog.

The Devices panel separates BLE arrival rate from the reciprocal of the latest valid board timestamp interval. These describe delivered envelope frames, not raw ADC sampling or physiological quality. The 30-packet frozen-clock replay shows 25 Hz delivery with no acquisition rate and no permission. Tests also exercise rollover, restart, invalid time, delay, fragmentation and coalescing.

## Low | Header and offline fonts

Header reads the existing SignalRuntime provider snapshot and checks age while streaming. Browser assertions cover connected idle, live EMG, stale, recovered, stopped and disconnected. Diagnostic counters have a separate label. Removing the Google links from index.html retains the existing local Inter, Segoe UI and system fallback stack. The browser test observes requests from initial navigation through disconnect and requires zero external HTTP requests.

## Reproduction

The three unmodified local probes are archived under [docs/audits/stage3](docs/audits/stage3) as inert text. Some assertions deliberately expect the old defects. Use the active regressions in src/tests/unit/spikerbit-ble.test.ts and src/tests/e2e/queued-output.spec.ts for the corrected behavior.

With Node 24 and Chrome, run npm ci, npm run type-check, npm run lint, npm test, npm run build, npm run test:audit:unit, npm run test:e2e and npm run test:audit:e2e in sequence. Keep port 4173 free. Windows baseline was 59 passing tests and a successful build. The new requirement for two timestamps exposed a single-frame calibration fixture which now verifies the initial inhibition before clock progress.

## Results at 99ae6dd

Windows Node 24.15.0 with Chrome passed clean installation, type-check, lint, build, 69/69 unit tests, 36/36 original Phase 2 service/UI/numerical checks, 46 browser workflows and 18/18 original browser audit executions. Playwright skips two duplicate sustained-performance cases by design. The sustained test runs at 1366x768. Functional checks including the new held-write, status and offline checks ran at 1366x768, 1600x900 and 1920x1080. The pre-existing jsdom canvas warning remains in the unit environment. Real Chrome exercises the graph.

[Clean Linux CI on Node 24](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49137036742) passed all steps including the dependency audit. The firmware tree matches the base with git diff --exit-code 25c9f1f HEAD -- firmware. No lockfile changes.

## Physical limits

Software self-verification only. No physical testing, firmware, dependency or servo enablement changes. A write already submitted to Bluetooth cannot be recalled. A hung write can delay priority commands indefinitely. Neither STOP nor disarm guarantees physical stopping over a failed link. The board watchdog and STOP latch remain unchanged. Keep physical outputs on hold for independent review. Follow the battery-only checklist for separately authorized bench work, starting read-only. Keep servo testing separate and disabled.
