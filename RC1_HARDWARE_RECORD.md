# Instructor EMG bench | 2026-12-14

**UI follow-up:** Owner reported rapid LED toggling on the initial large display (5185). Threshold crossings are a possible cause, not proven. Retest the revised display on 5187: verify a steady rest and sustained flex, release, proportional angle, manual preview closure, then use the same tab's Signal Lab link and vary flex without restarting or recalibrating. Confirm STOP and disconnect clear the indicators. No physical confirmation of the revised UI or Signal Lab yet. Use only two AA cells, no USB, mains or servo, private instructor only.

**Physical milestone passed (owner, 2026-12-14):** actual wireless muscle acquisition, successful rest and flex calibration, responsive normalized activation, muscle-controlled virtual LED and proportional virtual servo. Tested on cc485fe with unchanged NL-SB-EMG-OPEN v1.0.0 (unencrypted instructor self-test only). No physical actuator, student use, Signal Lab hardware continuity or revised UI acceptance implied.

## Earlier notes

Follow-up on cc485fe: owner observed muscle activity, completed session calibration and confirmed the small virtual LED and servo responded. No traces retained. Large live matrix and dial tested with mocked BLE only; physical confirmation and Signal Lab pending. Unencrypted instructor self-test only.

## Earlier transport test

**Connectivity passed, not physiological acceptance.** Hardware owner on Windows Chrome, board pizag, instructor preview localhost:5184, host 0327684, NL-SB-EMG-OPEN v1.0.0. [Exact firmware, checksum and procedure](firmware/spikerbit/emg-open-readonly/README.md). The earlier identity rejection was resolved on the instructor preview.

| Physical bench check | Observation |
| --- | --- |
| Direct picker | Ready in 3.2 s without Windows pairing or PIN. |
| Explicit start | Up arrow, 24.2 Hz BLE during streaming. Picker-to-first-packet 42.5 s includes operator wait before Start, not start latency. |
| Final counters | 1,491 received; zero reported lost, duplicate or malformed packets. These counters do not establish signal quality. |
| Emergency STOP | Matrix X, stream idle, 0.0 Hz, Start disabled. Host reset alone left X. Reset Board STOP changed X to O (idle). |
| Disconnect during streaming | Arrow to O then advertising (+); reconnect returned to O without automatic streaming. |
| Outputs | Physical controls disabled, P0 disabled. Board glyphs indicate status only. No actuator test. |

Next: private instructor-only muscle response, rest/flex calibration, normalized activation, virtual outputs and Signal Lab. No student use: unencrypted, unauthenticated BLE. Physical watchdog timeout and authenticated security gates remain unverified by this run. No recording or uploading traces. The separate authenticated baseline below is unchanged.

# RC1 school bench | 2026-12-14

Host f5d2cf9609fb99788f4a819143fcf374bea5cc9f. Operator: hardware owner. No student identifiers, biosignal traces or screenshots of real measurements in this record. Enter pass/fail, timings, packet statistics and exceptions only.

| School station gate | Result / evidence |
| --- | --- |
| Image integrity | All five Desktop HEX files matched Git blobs; hashes below. |
| USB flash, unplug USB, boot on two AA batteries | Awaiting operator. Electrodes detached; no servo. |
| Authenticated Windows Chrome link and daily bond reuse | Pending. Check board name and NL-SB-EMG; outputs disarmed. Disconnect, power-cycle, reconnect; note repeated PIN or unexpected board. |
| Unauthorized host | Pending. Disconnect authorized host; from a second previously unbonded host, decline any pairing prompt. Protected UART must not allow reads/notifications or control. An absent advertisement alone is inconclusive. No person, servo or physical output. |
| Read-only envelope and calibration | Pending both preceding security checks. Battery only, USB unplugged, no mains or servo; follow hardware kit instructions. Explicit Start; observe about 25 Hz, envelope only, then capture rest and comfortable flex. Check thresholds and release, Signal Lab continuity and virtual controls. Keep outputs disarmed. |
| Physical LED | Not authorized yet. Separate electrode-free, servo-free bench after acquisition and explicit instructor approval. |
| Physical unloaded servo | Not authorized yet. Separate approval after LED/watchdog/disconnect checks. No automatic rearm. |
| BrainBit | Three headsets reported available; Bluetooth and SDK not verified. Connection-only planning follows completion of Spiker:bit testing. |

**Stop conditions:** Wrong board or firmware, unexpected motion/arming, usable protected UART without authorization, USB or external power with body contact, unexplained signal freshness, or board resets. STOP cannot guarantee a physical stop across a dropped link. See [Stage 3 checklist](EMG_STAGE3_PLAN.md) and [isolation rules](SAFETY.md).

**Canonical SHA-256** (binary Git blob, not a Windows text checkout):

| HEX | SHA-256 |
| --- | --- |
| neurolab-emg-streaming.hex | 61f0a07891628cac7cd0b22c927c6c24ec0dbf6885bdd0f81f7b4410af68c837 |
| neurolab-ble-diagnostic.hex | b115b52c8be8dcc6ef7d865aa288331d80301653b6a3c2e16fa1df4ad3793f6a |
| neurolab-ble-justworks.hex | 1976fc8ad1b8f56f64a4da7dcb0dbc9dbe719a585c8c6341a335d8cf4e2adb44 |
| neurolab-ble-no-pairing.hex | bd0fb466733acdcf5e7368ad5bd23696767a0e4f7b7a4b1c2811492c9a7ca976 |
| neurolab-battery-power-check.hex | 1d785936dec02d9774e3df464137fae98e017a122d0d4a8ea026c530f21420e8 |

Historical instructor evidence: MakeCode USB acquisition and servo operation, authenticated diagnostic BLE and open counters-only BLE including 24.2 Hz, no reported loss, reconnects, power cycling and device selection. These are not RC1 live EMG or actuator acceptance.
