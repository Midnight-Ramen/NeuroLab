# Instructor bench only: NL-SB-EMG-OPEN 1.0.0

Flash **[neurolab-emg-open-readonly.hex](neurolab-emg-open-readonly.hex)** for this workflow only. No reflash if already running this image. Verify in this directory with `sha256sum -c SHA256SUMS` or compare PowerShell `Get-FileHash .\neurolab-emg-open-readonly.hex` with [SHA256SUMS](SHA256SUMS). [Bench results](../../../RC1_HARDWARE_RECORD.md).

[Source](main.ts) and [MakeCode manifest](pxt.json): targetId microbit, manifest target 8.0.16 (distinct from the actual compiler below); core, microphone and bluetooth are target-bundled (`*`), spikerbit is `github:BackyardBrains/pxt-spikerbit#v1.0.6`. Bluetooth configuration under yotta.config.microbit-dal.bluetooth: open=1, whitelist=0, security_level=null; dfu_service, partial_flashing, event_service, eddystone_url and eddystone_uid all 0. Use the hashed binary for exact recovery, not a rebuild with floating packages.

UART identity: `H,1,emg,1.0.0,NL-SB-EMG-OPEN,emg-env,none`. Frames: `E,seq,power,ms` at a nominal 40 ms interval, 0..1023 envelope only. After emergency STOP (X), use Reset to safe state first (still X), then Reset Board STOP (O). Start Stream is a separate action.

This is not the student EMG image. No pairing, whitelist or required encryption (same Bluetooth settings as ble-diagnostic-open). Treat traffic as public. Nearby parties could observe data, connect, request a stream, reset STOP or interfere. A label, chooser grant, host flag or handshake cannot authenticate a board or operator. Use only your own signal in a controlled private bench environment. Never use students. Power down after testing; restore authenticated firmware before returning to classroom use.

Compiled with pxt-microbit 9.1.2, pxt-core 13.2.17 and pxt-spikerbit 1.0.6 using pxt build --cloud (firmware compilation only). Generated CODAL open=1, whitelist=0. Universal HEX SHA-256: 6a7e8f92f426f98f46515f0671668aea6383d07ee5623494ce3c534a846b527f.

Build the host locally with VITE_INSTRUCTOR_EMG=1 and run npm run preview -- --host localhost --port 5184 --strictPort. Default builds reject this identity. The instructor build requires emg-env alone, pin none. W,0 is a harmless no-op; W,1, L and M have no handlers. Status glyphs only. No servo. STOP latches, explicit reset does not start, disconnect stops, lost host pings stop acquisition after 1200 ms plus polling delay (200 ms). No guarantee of Bluetooth STOP delivery.

1. Disconnect electrodes and servo. Flash via USB, unplug USB, switch on with two AA batteries only. Look for R then pulsing +. In Chrome open http://localhost:5184/devices#station-connect and choose the labeled device. Verify the instructor warning and physical buttons disabled. No PIN expected.
2. With electrodes still detached, Start Stream and check advancing timestamps and roughly 25 Hz. Verify STOP, explicit reset and disconnect/reconnect leave the stream idle. Verify no automatic restart. Do not proceed on unexpected behavior.
3. Only after those checks, in private with no USB, mains or external circuits, follow the kit instructions for your own electrodes. Explicitly start, capture rest then comfortable flex, check percentage, graph, thresholds, virtual outputs and Signal Lab. Local session only. Stop, power off and detach electrodes before USB. Record only non-identifying pass/fail and timing, not measurements.
