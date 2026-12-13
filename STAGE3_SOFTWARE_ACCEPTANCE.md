# Stage 3 software self-verification

**RED for physical output readiness. Read-only acquisition and virtual mapping passed software verification.** A delayed GATT write can dispatch a queued physical command after the operator latches STOP. Hold physical LED and P0 acceptance pending remediation and regression testing. Antigravity owns the subsequent independent assessment.

Reviewed code 25c9f1fe54b7f967ef3f6ebc1b1f8dab378c7c41 in an isolated Windows checkout, Node 24.15.0, Chrome and a simulated UART board. Codex implemented the reviewed code and performed this review. The physical bench remains pending. [Implementation PR](https://github.com/Midnight-Ramen/NeuroLab/pull/6) and [Linux CI for the exact commit](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49055107903).

## Findings

| Severity | Evidence and reproduction | Recommended change and acceptance criterion |
|---|---|---|
| High, physical outputs blocked | SpikerBitBleTransport.ts lines 373-383 serialize writes on writeChain. SpikerBitOutputAdapter checks permission before enqueue. In the mock authenticated workflow arm manually, hold the promise for Ping UART, select Heart, send LED, latch emergency STOP, confirm STOP Latched, then release Ping. At all three widths the mock received L after the latch, then X. The servo command shares the queue. Only LED was exercised. A previously submitted radio write also cannot be recalled. | Cancel pending output commands when safety state or session changes. Recheck permission, command age and session immediately before dispatch. Prioritize STOP/disarm over pending output writes. Add delayed-write tests for both L and M, including watchdog, stale, stop and disconnect. |
| Medium, acquisition age | SpikerBitProtocol.ts parses sampleMs but SpikerBitProvider.ts stamps EMG and computes Hz using receipt time. On the mock transport send 30 increasing sequences with power 300 and the identical board timestamp 1000 at 40 ms intervals. Observed 30 accepted, fresh, 25 Hz. This measures packet arrival. | Detect non-advancing and backward board time, handle restart/wrap explicitly, and test delayed and coalesced notifications. Inhibit physical dispatch when acquisition freshness is uncertain. |
| Low, contradictory connection status | Header.tsx lines 31-32 hard-code the Spiker:bit input as disconnected. At each width the header showed disconnected while the Devices graph or Signal Lab displayed valid mock EMG. | Derive the header from the provider snapshot. Test attached, idle, live, stale and disconnected labels. |
| Low, local privacy dependency | index.html loads Google Fonts. Browser request observation during connection, calibration and navigation recorded external font CSS/font downloads. This exposes normal web request metadata. No physiological payload was observed. | Bundle Inter locally or use a system font for a fully offline classroom. Add an offline network assertion on first load. |

## Verification record

- Clean npm ci, type-check, lint and production build passed. npm audit reported zero known vulnerabilities.
- 59/59 unit tests, 36/36 original service/UI/DSP audit tests, 43 browser workflow runs passed with two intentional duplicate performance skips, and 18/18 original browser audit runs passed. Original Phase 2 probe sources matched remediation commit 37ae83b.
- BLE checks covered newline reassembly, multiple frames per notification, 20-byte writes, incompatible identities, counter-only variants, duplicate/gapped sequences, malformed data and late notifications after replacement. Remembered-board tests exercised getDevices, exact device and sticker matching and refusal of a different board. Supported Connect received focus. Unsupported Connect stayed disabled and guidance received focus.
- Calibration is (power - rest mean) / (flex mean - rest mean), clamped to [0,1]. Rest 100, flex 500, power 300 yielded 50%, virtual LED on and virtual servo 90 degrees. Hysteresis held across intermediate activation and released below the configured release threshold. Flat baselines and clipped captures were rejected. A visual probe at 1366 timed out awaiting a completed capture during concurrent regression testing. Its isolated rerun passed.
- The real provider path emitted a processed envelope, raw null and no invented RMS. Switching to Signal Lab kept one stream and the same 50% reading. Diagnostic counter packets stayed outside the EMG path. Recording and export controls inhibited live hardware. Calibration was session-only. Recording service tests excluded hardware samples. The station preference contains device ID and sticker. Browser observation and source inspection covered the exercised paths.
- Manual board arming acknowledgement, blocked offline servo, fresh-signal LED dispatch, disarm after stale input, disconnect, firmware watchdog status and STOP persistence passed the shipped tests. The delayed-write case above limits those results. Firmware watchdog timing and radio security still need a board.
- Screenshots of Devices and Signal Lab inspected at 1366x768, 1600x900 and 1920x1080. Envelope, activation, calibration controls and virtual outputs were legible. The contradictory header was visible. [Review contact sheet](docs/audits/stage3-software/mock-views.jpg). All displayed values are fixtures.
- Firmware tree matched 7836c5c. All nonblank Intel HEX records in all five Git blobs passed length and checksum checks. Physical board identity, battery power, electrodes, radio pairing, real rate and actuator response remain bench requirements.

| Compiled variant | Git blob content SHA-256 |
|---|---|
| Battery check | 1d785936dec02d9774e3df464137fae98e017a122d0d4a8ea026c530f21420e8 |
| Authenticated diagnostic | b115b52c8be8dcc6ef7d865aa288331d80301653b6a3c2e16fa1df4ad3793f6a |
| JustWorks diagnostic | 1976fc8ad1b8f56f64a4da7dcb0dbc9dbe719a585c8c6341a335d8cf4e2adb44 |
| Open diagnostic | 17952 records, bd0fb466733acdcf5e7368ad5bd23696767a0e4f7b7a4b1c2811492c9a7ca976 |
| Authenticated EMG | 61f0a07891628cac7cd0b22c927c6c24ec0dbf6885bdd0f81f7b4410af68c837 |

## Handoff

Review documentation is on review/stage-3-codex-verification. Next, Antigravity should reproduce the held-write and frozen-clock cases against the exact implementation commit. Remediation requires separate implementation authorization. Monday's owner can proceed with the read-only checklist.
