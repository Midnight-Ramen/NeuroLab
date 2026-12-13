# EMG01_PROTOCOL.md — NeuroLab Spiker:bit BLE UART v1 (`NL-SB1`)

**Protocol ID:** `NL-SB1`  
**Protocol Version:** `1`  
**Transport:** BBC micro:bit V2 Bluetooth Low Energy GATT UART Service (`MicroBitUARTService`)  
**Scope:** EMG-01 (`SpikerBitProvider`, `ble-diagnostic` firmware, `emg-streaming` firmware, gated LED matrix & `P0` servo testing)

---

## 1. GATT Service & Characteristics

Standard Lancaster/CODAL micro:bit UART Service (without `MICROBIT_BLE_NORDIC_STYLE_UART`):

| Role | UUID | Direction | Properties |
|---|---|---|---|
| **UART Service** | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` | Service | Primary GATT Service |
| **micro:bit TX** (Host RX) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` | micro:bit → Browser | `INDICATE` (`startNotifications()` in Web Bluetooth) |
| **micro:bit RX** (Host TX) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` | Browser → micro:bit | `WRITE` / `WRITE_WITHOUT_RESPONSE` |
| **Device Information** (optional) | `0000180a-0000-1000-8000-00805f9b34fb` | Read | Firmware/Hardware revision strings when present |

> **Important micro:bit vs. generic Nordic NUS distinction:**  
> Standard CODAL/MakeCode `MicroBitUARTService` assigns `0x0002` to peripheral **TX** (Indications read by the browser) and `0x0003` to peripheral **RX** (Writes sent by the browser), verified against `codal-microbit-v2/source/bluetooth/MicroBitUARTService.cpp` and `@microbit/microbit-connection`.

---

## 2. Pairing & Security Mode

- **Firmware pairing configuration:** Authenticated pairing enabled in MakeCode (`open: 0`, `whitelist: 1`):
  - **Passkey pairing (recommended default):** `SECURITY_MODE_ENCRYPTION_WITH_MITM` (6-digit PIN verification prevents unintended cross-student classroom connections).
  - **JustWorks pairing (school-IT fallback):** `SECURITY_MODE_ENCRYPTION_NO_MITM` (encrypted link + bonded whitelist when Windows PIN prompt is restricted).
- **Browser device selection:** Always initiated via explicit user gesture (`navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'BBC micro:bit' }], optionalServices: [MICROBIT_UART_SERVICE_UUID, DEVICE_INFORMATION_SERVICE_UUID] })`). Automatic background connection via `getDevices()` is prohibited.

---

## 3. Framing, Chunking & Line Discipline

- **Encoding:** US-ASCII / UTF-8 newline-delimited CSV frames ending with `\n` (MakeCode `uartWriteLine` emits `\r\n`; parsers strip trailing `\r`).
- **MTU / ATT Payload Limit:** `MICROBIT_UART_S_ATTRSIZE = 20` bytes per BLE packet.
  - The host reassembles fragmented notifications and parses coalesced lines.
  - Stage 3-R sends exactly one complete line per serialized write. Commands exceeding 20 encoded bytes including newline are rejected before sending any prefix. All standard outputs fit. This also bounds custom ping tokens.
  - STOP precedes pending disarm and ordinary writes. Neither priority command can preempt a write already submitted to the Bluetooth stack.
  - Primary 25 Hz telemetry frames (`E,<seq>,<power>,<ms>\n`) are structured to fit within ≤ 20 bytes during normal operation (`14–20` bytes).
  - Maximum inbound line buffer on host: `512` bytes (overflow drops the corrupt partial line and logs a malformed-frame warning).

---

## 4. Micro:bit → Browser Messages

### `H` — Firmware Identity & Capability Handshake
Sent automatically when BLE connects and on demand in response to `I\n`.

```text
H,<protocolVersion>,<variant>,<fwVersion>,<deviceId>,<capabilities>,<servoPin>\n
```

| Field | Type / Valid Values | Description |
|---|---|---|
| `protocolVersion` | `1` | Must equal `1` (otherwise NeuroLab flags firmware incompatible and blocks data). |
| `variant` | `diag` \| `emg` | `diag` = BLE Diagnostic firmware; `emg` = EMG Streaming firmware. |
| `fwVersion` | semver (`e.g. 1.0.0`) | Firmware semantic version. |
| `deviceId` | string (`NL-SB-DIAG`, `NL-SB-EMG`, etc.) | Declared firmware identity token. |
| `capabilities` | colon-separated tokens | e.g. `cnt:led` (`diag`) or `emg-env:led:servo-p0` (`emg`). |
| `servoPin` | `none` \| `P0` | Physical servo pin (`P0` on Spiker:bit V4.21 `J1`; rejected if invalid). |

### `D` — Diagnostic Counter Packet (`diag` firmware only)
```text
D,<seq>,<counter>,<deviceMs>\n
```
- `seq`: non-negative integer sequence counter (monotonic).
- `counter`: diagnostic counter integer (`0..999999`).
- `deviceMs`: micro:bit `control.millis()` timestamp in milliseconds.

### `E` — EMG Envelope Sample Packet (`emg` firmware only, target 25 Hz)
```text
E,<seq>,<musclePower>,<sampleMs>\n
```
- `seq`: non-negative integer packet sequence counter (monotonic).
  - **Duplicate packets** (`seq <= lastAcceptedSeq`, excluding small wrap if reset): ignored and counted in `duplicatePackets`.
  - **Skipped sequences** (`seq > lastAcceptedSeq + 1`): counted in `missedPackets` (`packetLossCount += seq - lastAcceptedSeq - 1`).
- `musclePower`: integer or finite decimal in `[0, 1023]` returned by `spikerbit.musclePowerSignal()`.
  - Represents **processed EMG envelope**, NOT raw µV waveform samples (`EMGSample.raw` MUST remain `null`).
- `sampleMs`: micro:bit `control.millis()` timestamp when envelope was sampled (monotonic integer >= 0).

### `K` — Actuator / Runtime State Packet
Sent on connect, arm/disarm/stop/watchdog state transitions, and in response to `I\n`.
```text
K,<streaming:0|1>,<armed:0|1>,<stopped:0|1>,<servoDeg:0..180>\n
```

### `A` — Command Acknowledgment / Bidirectional Echo
```text
A,<cmd>,<statusOrEcho>\n
```
Examples:
- `A,P,12345\n` (pong reply to `P,12345\n`)
- `A,S,1\n` / `A,S,0\n` (stream start/stop)
- `A,W,0,WATCHDOG\n` (firmware watchdog auto-disarmed actuator outputs)
- `A,ERR,<reason>\n` (firmware rejected malformed or disallowed command, e.g. `UNARMED`, `STOPPED`, `UNSUPPORTED_DIAG`)

---

## 5. Browser → Micro:bit Commands

| Command | Payload | Variant Support | Description & Safety Behavior |
|---|---|---|---|
| **Identity query** | `I\n` | `diag`, `emg` | Requests `H,...` handshake and `K,...` status frames. |
| **Stream toggle** | `S,1\n` / `S,0\n` | `diag`, `emg` | Starts (`1`) or stops (`0`) `D` or `E` notifications. Boot default is `0` or controlled cleanly on connect; disconnect forces `0`. |
| **Heartbeat / Ping** | `P,<token>\n` | `diag`, `emg` | Bidirectional UART health check & watchdog keepalive (`emg` firmware refreshes `lastHostActivityMs`). Host sends every `400 ms` while connected/armed. |
| **LED matrix bitmask** | `L,<r0>,<r1>,<r2>,<r3>,<r4>\n` | `diag` (diagnostic test), `emg` (only when explicitly armed & not stopped) | Each row is base-10 integer `0..31` representing bits `4..0` (col `0` = bit 4 = `16`, col `4` = bit 0 = `1`), e.g. `L,4,14,31,4,4\n` (`<= 17` bytes, fits in one 20-byte BLE UART packet). |
| **Clear LED matrix** | `L,0,0,0,0,0\n` | `diag`, `emg` | Safe LED clear command. |
| **Explicit arm / disarm** | `W,1\n` / `W,0\n` | `emg` (`diag` rejects with `UNSUPPORTED_DIAG`) | Must be explicitly issued by NeuroLab only when `SafetyManager.getSnapshot().isOutputPermitted === true` (user manually armed + fresh signal + STOP not latched). Boot default: `0`. |
| **Bounded servo (`P0`)** | `M,<deg>\n` | `emg` only | Integer degrees strictly validated and clamped to `[0, 180]`. Rejected by firmware if `!armed || stopped`. |
| **Emergency STOP** | `X\n` | `diag`, `emg` | Immediately disarms (`armed = 0`), sets `stopped = 1`, releases servo PWM on `P0` (`analogWritePin(P0, 0)`), clears/displays STOP indicator, and inhibits actuator commands until explicit `R\n` reset. |
| **Reset STOP latch** | `R\n` | `emg` | Clears `stopped` latch ONLY (`armed` stays `0` — NEVER auto-rearms). |

---

## 6. Timing, Watchdog & Safety Invariants

1. **Streaming cadence:** `emg-streaming` firmware samples at `spikerbit`'s ~250 Hz background loop and transmits one `E,...` frame every `40 ms` (`25 Hz` nominal).
2. **Host freshness** requires an advancing unsigned 32-bit board millisecond clock and sequence, with at most 750 ms of arrival age plus accumulated delivery lag. The first packet is a reference only for safety. A gap revokes arming even if timing catches up. See [Stage 3-R](STAGE3_REMEDIATION.md) for recovery and measurement limits.
3. **Firmware output watchdog (`1200 ms`):** While `armed === 1`, `emg-streaming` firmware tracks elapsed time since the last host `P`, `W,1`, `L`, or `M` command. If `> 1200 ms` elapses without host activity — or immediately on `onBluetoothDisconnected` — firmware disarms (`armed = 0`), stops servo PWM pulses on `P0` (`pins.analogWritePin(AnalogPin.P0, 0)`), and emits `A,W,0,WATCHDOG\n` + `K,...`.
4. **Device-specific actuator stop behavior:**
   - Standard hobby servos hold or relax differently depending on PWM presence: setting `pins.analogWritePin(AnalogPin.P0, 0)` stops 50 Hz servo control pulses (de-energizing servo torque cleanly so the prosthetic hand stops actively driving/stalling), while `X\n` also disarms before optionally returning/stopping pulses.
   - **Important limitation:** Software/Bluetooth STOP depends on radio delivery; packet loss, BLE disconnect latency, or interference can delay remote `X\n` delivery. Physical switch `SW3` on Spiker:bit and battery removal remain the primary electrical/mechanical disconnects.
