# EMG-01B: classroom connection trial

## No-pairing counter trial (current)

Operator observed authentication failure on fresh board `pizag` with the JustWorks candidate. A connected LED does not confirm UART access. Do not ask students to pair in Windows. The encrypted JustWorks trial has not met acceptance.

New [open counter-only HEX](firmware/spikerbit/ble-diagnostic-open/neurolab-ble-no-pairing.hex): use a standalone board with no electrodes or actuator. On startup it scrolls its factory name. Label the board accordingly. Click Connect Spiker:bit, select its matching name in Chrome's permission chooser, then Start Stream. No typing or board button is required for the OPEN diagnostic. If replacing a previously assigned board, explicitly forget the station assignment first. Confirm the displayed firmware ID NL-SB-DIAG-OPEN; a PIN prompt is a failed trial. Physical confirmation pending.

This variant requests open BLE, not authenticated or confidential communication. Nearby clients can access diagnostic counters and LEDs. No electrode sampling or motor code. Do not use it for student EMG. Name selection prevents mistakes but is not authentication. Browser chooser consent (sometimes labeled Pair) is distinct from OS bonding and cannot be skipped on first use. Existing authenticated images are unchanged.

## Two diagnostic images, no physiological data

| Image | Use | Firmware ID |
|---|---|---|
| [Authenticated baseline](firmware/spikerbit/ble-diagnostic/neurolab-ble-diagnostic.hex) | Passkey, encrypted with MITM protection, bonded peers | NL-SB-DIAG |
| [JustWorks candidate](firmware/spikerbit/ble-diagnostic-justworks/neurolab-ble-justworks.hex) | Encrypted without MITM, no bonded-peer filter, counters and button/LED only | NL-SB-DIAG-JW |

Baseline: commit `062a7247cb32d2d933a48a5b8942e31dab6aeb2e`, diagnostic HEX Git blob `f1547ef11a6e2065446429b81949ed70082f7ea6`. The authenticated diagnostic and EMG trees are unchanged. Source-controlled LF diagnostic SHA-256: B115B52C8BE8DCC6EF7D865AA288331D80301653B6A3C2E16FA1DF4AD3793F6A. A Windows CRLF checkout has different file bytes but identical Intel HEX records. Candidate HEX SHA-256: 1976FC8AD1B8F56F64A4DA7DCB0DBC9DBE719A585C8C6341A335D8CF4E2ADB44.

Candidate compiled with pxt-microbit 9.1.2 / pxt-core 13.2.17, Universal V1/V2. In the candidate MakeCode project, run `pxt install`, `pxt build` and inspect generated built/codal.json and built/yotta.json before distributing built/binary.hex. Confirm OPEN=0, WHITELIST=0, SECURITY_MODE_ENCRYPTION_NO_MITM. A disabled whitelist is intentional for testing first-contact discovery; it is NOT permission to expose EMG. No Spiker:bit extension, electrode reads or motor code in either diagnostic. To roll back, flash the authenticated diagnostic HEX and pair again if necessary. Detach electrodes and actuators before USB flashing or testing.

## Connect

Label each board and its laptop with the five-letter Bluetooth name (e.g. popoz). Reject duplicate classroom stickers during inventory. On Devices, click Connect Spiker:bit and choose the matching name. Only the authenticated and JustWorks diagnostic enrollment paths request Button A. On returning visits use Reconnect if offered, otherwise use Connect. Neither reconnection nor permission automatically starts streaming or arms an output. Forget station assignment clears this site's mapping, not Windows bonds or Chrome permissions.

Use the SAME origin and Chrome profile throughout each trial. Different localhost ports are different sites. Browser-initiated pairing is a trial, not a guarantee: Chrome can request GATT but cannot force Windows to bond or suppress consent. If empty, use Windows Advanced Bluetooth discovery and pairing mode; record this as a fallback, not a direct-path success. If an old bond is suspected after reflashing, record failure first, then remove that board's bond, pair and retry. A missing UART service is not proof of a bad passkey; confirm normal firmware mode and the selected HEX. No insecure fallback.

## Security and library decision

JustWorks negotiates encryption without authenticating the pairing peer against an active impersonator. Classroom sticker checks, Button A and exact browser IDs mitigate accidental selection; they are not cryptographic identity. Only use the unchanged, staff-provisioned passkey/MITM image for physiological work, never the JustWorks configuration. Web Bluetooth does not attest firmware or expose the negotiated link security level; a handshake string alone is not authorization. Retain battery-only operation while electrodes are attached, STOP latch, firmware watchdog and manual arming. No student names, samples or timings are uploaded. Only a sticker and opaque origin-scoped board ID are stored locally.

The [official micro:bit library](https://microbit-foundation.github.io/microbit-connection/interfaces/_microbit_microbit-connection_bluetooth.MicrobitBluetoothConnection.html) exposes UART events/writes and connection state; it still uses Web Bluetooth in Chrome. It cannot remove Windows pairing policy. Retain the tested transport rather than adding a second connection owner. [getDevices](https://developer.mozilla.org/en-US/docs/Web/API/Bluetooth/getDevices) lists previously permitted devices, even offline; support varies. Feature-detect it, use it only on an explicit reconnect click, match the exact saved ID AND sticker, never choose the first entry. On failure the student explicitly reopens the chooser. [Factory-friendly names](https://support.microbit.org/support/solutions/articles/19000067679-how-to-find-the-name-of-your-micro-bit) are already recognizable. The firmware's protocol ID is not its advertising name. No custom GAP rename is assumed or required.

## Physical comparison worksheet

Authenticated baseline: operator verified on Windows Chrome after manual pairing: 483 packets, zero reported loss, 24.2 Hz, 26 ms UART RTT, manual start/stop. RTT is not setup time. No measured setup or reconnect time for either image yet.

Run each row with each image, battery only, no electrodes/servo. Record Chrome/Windows versions, sticker, image, trial number, prompts, ready seconds, first-packet seconds, fallback and pass/fail. Use three trials per condition; report median and worst, including failures. Use a stopwatch from power-on for end-to-end classroom time; the wizard separately measures click-to-ready and click-to-first-packet, including manual confirmation and Start.

| Condition | Required observation | Physical result |
|---|---|---|
| First contact, no site grant or Windows bond | Browser-first only; correct sticker; first packet under 30 s | Pending |
| Disconnect, then power-cycle board | Same ID, explicit reconnect/start, first packet under 10 s | Pending |
| Close all Chrome windows and restart same profile | Assignment survives, check actual bond/grant separately; under 10 s | Pending |
| Reflash identical image, then change image | Record whether bond survives EACH flash; verify ID before starting | Pending |
| Two or more nearby boards, alternate selections | Wrong board rejected; physical A only from assigned board; no neighbor acts | Pending |
| Assigned board off, grant revoked, getDevices unavailable | Actionable error or explicit picker; no silent substitution | Pending |

For a direct-path failure, note whether the board appeared, whether Windows requested consent/passkey, and the first GATT error. Do not promote this candidate to EMG on the strength of diagnostic results.
