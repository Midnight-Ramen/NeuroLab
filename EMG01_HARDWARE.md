# EMG01_HARDWARE.md — Backyard Brains Spiker:bit Research, Pinout & Architecture Evaluation

**Milestone:** `EMG-01` — Spiker:bit Wireless BLE Integration  
**Last Verified Against Sources:** 2026-12-10  
**Hardware Target:** BBC micro:bit V2 + Backyard Brains Spiker:bit (`SpikerBit_V421.kicad_sch`) + `pxt-spikerbit` `v1.0.6`

> **Verification Boundary:** Code, protocol, schematic, and MakeCode extension inspection completed cleanly; automated tests run strictly with mock Web Bluetooth transports. Physical BLE streaming reliability, pairing persistence across classroom laptops, and servo actuator safety remain **unverified** until executed against physical boards using [`EMG01_CHECKLIST.md`](EMG01_CHECKLIST.md).

---

## 1. Web Bluetooth Transport Evaluation: `@microbit/microbit-connection` vs. Direct Web Bluetooth

Evaluated `@microbit/microbit-connection` (`v1.0.3`, MIT, Micro:bit Educational Foundation) against a lightweight direct Web Bluetooth UART transport (`SpikerBitBleTransport.ts`):

| Criterion | `@microbit/microbit-connection` (`v1.0.3`) | Direct Web Bluetooth UART (`SpikerBitBleTransport.ts`) |
|---|---|---|
| **License** | MIT | NeuroLab internal MIT (0 external runtime deps) |
| **Package / Dependencies** | ~1.18 MB unpacked + `@microbit/microbit-universal-hex`, `nrf-intel-hex`; peerDeps require `@capacitor/core@^8`, `@capacitor-community/bluetooth-le@^8`, `@capacitor/filesystem@^8`, `@microbit/capacitor-community-nordic-dfu@^8` | **0 new dependencies** (< 3 kB gzipped in bundle) |
| **Firmware & Flashing Coupling** | Built for MakeCode/MicroPython web flashing, DFU, Capacitor Android/iOS bonding workarounds; patches `navigator.bluetooth.requestDevice` globally around Capacitor's single-prefix limit | Targets standard Chrome Web Bluetooth `requestDevice` cleanly without patching browser globals |
| **UART Profile** | Uses Lancaster/CODAL UART (`6e400001-...`, TX notify `0002`, RX write `0003`) | Uses identical CODAL UART service/characteristic UUIDs directly |
| **Windows Chrome Pairing & Classroom Control** | Automatically exposes all 8 BLE services (`optionalServices`), adding extra discovery overhead | Scopes permissions strictly to UART (`6e400001-...`) + Device Info (`180a`), blocks silent `getDevices()` auto-connects |
| **Testability** | Coupled to `@capacitor-community/bluetooth-le` singleton `BleClient` | Dependency-injected `BleUartTransport` interface for deterministic Vitest + Playwright mocks |

**Decision (`ADR-014`):** Use the **lightweight direct Web Bluetooth UART transport** (`SpikerBitBleTransport.ts`). Zero Capacitor/DFU dependencies keep NeuroLab's attack surface and bundle small while remaining 100% compatible with standard micro:bit V2 BLE UART (`MicroBitUARTService`).

---

## 2. `BackyardBrains/pxt-spikerbit` (`v1.0.6`) Technical Audit

Source verified directly from `spikerbit.ts`, `pxt.json`, and `README.md`:

- **Internal Sampling Rate:** `SAMPLING_RATE = 250` Hz (`basic.pause(0)` background fiber loop in `startMuscleRecording()`).
- **Available EMG Measurement (`Signal.Emg`):**
  - Reads 10-bit ADC `pins.analogReadPin(AnalogPin.P1)` (`0..1023`).
  - Subtracts hardcoded `NOISE_FLOOR = 580`, rectifies positive values into `envelopeValue` (`ENVELOPE_DECAY = 2`), and pushes `envelopeValue` into a 250-sample `buffer`.
  - Exposes `spikerbit.musclePowerSignal(): number` (processed envelope) and `spikerbit.signalBlock()` (which for EMG also returns the envelope buffer, NOT raw waveform samples).
- **Raw EMG Availability:** **Not exposed.** Neither `musclePowerSignal()` nor `signalBlock()` exposes raw unfiltered biopotentials in `Signal.Emg`.
  - **Rule enforcement:** NeuroLab maps incoming values strictly to `EMGSample.musclePower` (`0..1023`) and sets `EMGSample.raw = null` (`supportsRawSamples = false`). Raw ADC samples are **never** fabricated from envelope values.
- **BLE & Acquisition Concurrency (`micro:bit V2`):**
  - Stock `pxt-spikerbit` enables no BLE services (`dependencies: { "core": "*" }`), and MakeCode's *Show Data* console only reads **USB serial**. Successful USB serial acquisition never establishes BLE compatibility.
  - Physical hardware update (2026-12-10) observed Spiker:bit power LED active with a blank micro:bit LED matrix after USB removal. To isolate battery boot from SoftDevice BLE and bio-acquisition, NeuroLab now provides three compiled Universal `.hex` builds (`mbdal` + `mbcodal`) under `firmware/spikerbit/`:
    1. `battery-power-check/` (`neurolab-battery-power-check.hex`, core-only): immediate 25-LED burst, checkmark + corner heartbeat, Button A/B load tests.
    2. `ble-diagnostic/` (`neurolab-ble-diagnostic.hex`, core + bluetooth only): immediate startup `B` burst -> pulsing `+` Advertising -> Connected `O` -> Streaming `↑` -> Disconnect flash -> Button A BLE event (`A,BTN,A\n`).
    3. `emg-streaming/` (`neurolab-emg-streaming.hex`, `pxt-spikerbit` `v1.0.6` + `bluetooth`): startup `E` burst -> Advertising/Connected LED states, `25 Hz` (`40 ms`) EMG envelope frames (`E,<seq>,<musclePower>,<ms>\n`), and `1200 ms` `P0` servo watchdog.

---

## 3. Verified Pinout & Vendor Documentation Discrepancy Resolution

Public Backyard Brains tutorials contain conflicting servo pin references (`P8` in prose/older Python *Dino Jump* vs. `servos.P0.set_angle(...)` in *Neuro-Hand* code blocks and *Pin 0* on the main Spiker:bit documentation page). Verified against **`SpikerBit_V421.kicad_sch`** (`HARDWARE.md`) and **`pxt-spikerbit` `spikerbit.ts`**:

| Signal / Function | Physical Hardware Pin (V4.21 + V2) | Firmware / UI Assignment | Notes / Conflict Check |
|---|---|---|---|
| **Biosignal Input (`SIGNAL IN`)** | `AnalogPin.P1` | `pxt-spikerbit` internal | 10-bit ADC `0..1023` |
| **Signal Mode MUX (`IC1` 74LV4053PW)** | `DigitalPin.P8`, `DigitalPin.P9` | `EMG: P8=0, P9=0` (`startMuscleRecording()`) | Driving a servo on `P8` on V4.21 would toggle `IC1` MUX instead of the servo header! |
| **Onboard Servo Header (`J1`)** | **`AnalogPin.P0`** | `SpikerBitOutputAdapter` (`servo`, `port = 0`, `0..180°`) | Driven from 2× AA -> `+5V` dual boost rail on header `J1 (GND / +5V / P0)` |
| **Grove Analog / Expansion** | `P2`, `P19/P20` (I2C) | Reserved | Not used in EMG-01 |
| **LED Matrix & V1 Hint** | nRF52 GPIO matrix (V2) | Non-blocking `led.plot` / `led.unplot` | `P9` matrix sharing applies to micro:bit V1 only (`control.hardwareVersion() == "1"` check in `spikerbit.ts`). Requires micro:bit **V2**. |

**Strict Rejection Rule:** Both `SpikerBitProtocol` handshake verification (`servoPin === 'P0' | 'none'`) and `SpikerBitOutputAdapter` (`port === 0`) reject non-`P0` servo ports.

---

## 4. Electrical, Bluetooth & Classroom Privacy Safety Summary

1. **No Galvanic Isolation (`SpikerBit_V421.kicad_sch`):** `GND` and `GNDA` tie directly via `FL1`. Students wearing skin electrodes MUST operate strictly on **2× AA batteries** (`SW3`), with **no USB cable** and **no mains-powered external circuits**.
2. **Bluetooth Pairing:** MakeCode `pxt.json` sets `open: 0`, `whitelist: 1`, `security_level: "SECURITY_MODE_ENCRYPTION_WITH_MITM"` (Passkey PIN; JustWorks documented fallback if IT blocks PIN toast) and disables unused DFU/Event/Eddystone services.
3. **No Silent Reconnection or Auto-Arming:** `SpikerBitBleTransport` always requires a user click (`requestDevice`); physical actuators boot disarmed; STOP latches both browser `SafetyManager` and micro:bit firmware (`X\n`); firmware auto-disarms & cuts `P0` PWM pulses after `1200 ms` host watchdog timeout or disconnect.
4. **No Student Biosignal Persistence/Upload:** Hardware EMG packets never leave the browser and `SignalRuntime` explicitly skips local recording/JSON export (`SignalSessionRecorder`) whenever `!frame.isSimulated`.
5. **No Medical or Force Claims:** Muscle power (`0..1023`) and calibrated normalized activation (`0..1`) represent relative envelope electrical activity, not calibrated newtons or clinical diagnostics.
