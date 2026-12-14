# Spiker:bit micro:bit V2 Firmware (`NL-SB1`)

**Current RC1 instructor bench only:** [neurolab-emg-open-readonly.hex](emg-open-readonly/neurolab-emg-open-readonly.hex) ([instructions and checksum](emg-open-readonly/README.md)). NL-SB-EMG-OPEN v1.0.0 sends an unencrypted envelope, no physical commands. No student use. The guide below describes the earlier authenticated path.

| Preserved alternative | Purpose |
| --- | --- |
| battery-power-check | Battery boot only, no BLE |
| ble-diagnostic / ble-diagnostic-justworks / ble-diagnostic-open | Passkey / JustWorks / open transport checks with counters, not muscle data |
| emg-streaming | NL-SB-EMG, authenticated passkey and whitelist, separate physical output gates |

Reproducible Microsoft MakeCode projects and precompiled Universal `.hex` binaries (`mbdal` V1 + `mbcodal` V2) for **NeuroLab EMG-01** wireless Bluetooth LE UART communication with **BBC micro:bit V2** and **Backyard Brains Spiker:bit (V4.21)**.

> **Diagnostic-First Rule:** Do **not** assume working USB serial acquisition establishes wireless BLE compatibility. Always run Stage 0 (`battery-power-check`) and Stage 1 (`ble-diagnostic`) cleanly before progressing to physical EMG streaming (`emg-streaming`).

## Variants & Precompiled Universal HEX Binaries

1. [`battery-power-check/`](battery-power-check/README.md) — **Stage 0: Standalone Battery-Power Boot Check (`neurolab-battery-power-check.hex`)**
   - Zero Bluetooth, zero Spiker:bit electrodes, zero motors.
   - Verifies that micro:bit V2 boots reliably from Spiker:bit `2× AA` batteries when USB is unplugged (immediate 25-LED burst -> checkmark + corner heartbeat).
2. [`ble-diagnostic/`](ble-diagnostic/README.md) — **Stage 1: Standalone BLE UART Diagnostic (`neurolab-ble-diagnostic.hex`)**
   - No body-connected bio-signal acquisition and **zero motor/servo commands**. `"core"` + `"bluetooth"` only.
   - Explicit LED state indicators: Startup `B` -> Pulsing `+` Advertising -> Connected `O` -> Streaming `↑` -> Disconnect diamond -> STOP `X`.
   - Supports Button A packet test (`A,BTN,A\n`), GATT enumeration, ping/pong RTT, `25 Hz` counter stream, and custom LED matrix commands.
3. [`emg-streaming/`](emg-streaming/README.md) — **Stage 2–4: EMG Streaming & Watchdog-Gated Actuator Firmware (`neurolab-emg-streaming.hex`)**
   - Uses `BackyardBrains/pxt-spikerbit` (`startMuscleRecording()`, `musclePowerSignal()`, `stopRecord()`) for `25 Hz` (`40 ms`) processed EMG envelope notifications (`E,...`, range `0..1023`, `raw = null`).
   - Same immediate startup `E` -> Pulsing `+` Advertising -> Connected LED indicators, `1200 ms` firmware output watchdog, STOP latch (`X` / `R`), and bounded onboard servo (`AnalogPin.P0`, `0..180°`).

## Flashing Instructions

Drag and drop the desired `.hex` file directly onto the `MICROBIT` USB drive while **all skin electrodes are detached**:
- `firmware/spikerbit/battery-power-check/neurolab-battery-power-check.hex` (SHA-256: `1D785936DEC02D9774E3DF464137FAE98E017A122D0D4A8EA026C530F21420E8`)
- `firmware/spikerbit/ble-diagnostic/neurolab-ble-diagnostic.hex` (SHA-256: `B115B52C8BE8DCC6EF7D865AA288331D80301653B6A3C2E16FA1DF4AD3793F6A`)
- `firmware/spikerbit/emg-streaming/neurolab-emg-streaming.hex` (SHA-256: `61F0A07891628CAC7CD0B22C927C6C24EC0DBF6885BDD0F81F7B4410AF68C837`)

## Electrical Safety Requirements

- **Never attach skin electrodes while USB is connected or while any mains-powered external circuit is attached.**
- Use **2× AA batteries ONLY** (`SW3` ON) whenever EMG electrodes contact a human participant.
- Bench-test Variant A and detach electrodes before bench-testing actuators (servo on `J1` / `P0`).

## Building `.hex` Files from Source

Compiled locally using MakeCode PXT CLI (`pxt-core` `v13.2.17` + `pxt-microbit` `v9.1.2`). You can also modify and export from [https://makecode.microbit.org/](https://makecode.microbit.org/) (`Import` or create a New Project -> `pxt.json` + `main.ts`).
