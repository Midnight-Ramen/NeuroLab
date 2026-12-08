# NeuroLab Hardware Compatibility & Technical Investigation

## Deployment Status (Updated Dec 2026)

- **BrainBit Headband Pro (3 units):** Shipped — direct Windows Chrome Web Bluetooth integration scheduled for **Phase 5**.
- **Primary EMG Platform:** **Backyard Brains Spiker:bit** (amended from SparkFun MyoWare) — **Phase 6** (`SpikerBitProvider` + compatible micro:bit BLE firmware + onboard `P0` servo capability).
- **BirdBrain Robotics (Hummingbird Bit & Finch 2):** Preserved via **BlueBird Connector** (`http://127.0.0.1:30061`) in **Phase 4**.
- **BlueBird Independence:** Spiker:bit **does not** use or require BirdBrain BlueBird Connector.

---

## Input Devices

### 1. BrainBit Headband Pro (Phase 5)

| Property | Value |
|---|---|
| Units | 3 classroom units (shipped) |
| EEG Channels | 8 |
| Sample Rate | 250 Hz |
| Connection | Direct Web Bluetooth (Windows Chrome 70+) |
| SDK | `web-neurosdk-brainbit` (not installed until Phase 5) |
| Developer Resources | `https://sdk.brainbit.com/`, `https://sdk.brainbit.com/web-quickstart/`, `https://gitlab.com/brainbit-inc/brainbit-web` |

**Confirmed by vendor (written):**
- Web Bluetooth SDK support for all 8 EEG channels
- Real-time raw EEG streaming
- Precalculated frequency band access
- Focus and relaxation algorithms available (must be labeled **experimental derived indices**)

**Requires verification before Phase 5:**
- Exact browser SDK version & 8-channel Headband Pro API
- Derived metric availability in JavaScript
- Classroom redistribution licensing and offline operation

---

### 2. Backyard Brains Spiker:bit (Phase 6 — Primary EMG Platform)

| Property | Value |
|---|---|
| Board Revision Audited | Schematic `SpikerBit_V421.kicad_sch` (dated `2025-01-14`) |
| Host Microcontroller | BBC micro:bit **V1 or V2** via edge connector slot `U5` (`MIC127-140-001`) — **V2 strongly recommended** for BLE memory/concurrency |
| Power Supply | **2× AA batteries** (`BT2`) with slide switch `SW3`, reverse-polarity protection `Q2`, dual `PAM2401YPAADJ` boost converters (`U8`/`U9` -> `+3.3V` logic/Grove/analog & `+5V` Servo/Expansion) |
| Electrode Input | 3.5 mm TRS jack `J7` (`SJ-3524-SMT`) accepting Backyard Brains orange 3-lead electrode cable (2 active + 1 ground) |
| Analog Input Pin | `AnalogPin.P1` (`SIGNAL IN`, 0–1023 10-bit normalized ADC in MakeCode) |
| Mode Control Pins | `DigitalPin.P8` & `DigitalPin.P9` driving analog MUX `IC1` (`74LV4053PW`) across op-amp stages (`U4`, `U7`, `U10` `TLV9004IRUCR`) |
| Mode Pin Truth Table | EMG: `P8=0, P9=0` · ECG: `P8=1, P9=0` · EEG: `P8=0, P9=1` |
| Onboard Servo Header | `J1` (`SERVO`: `GND / +5V / P0`) — driven via **micro:bit Pin `P0`** |
| Additional I/O | Grove I2C (`P19 SCL`, `P20 SDA`, `+3.3V`), Grove Analog (`P2`, `+3.3V`), underside 2×5 Expansion Port `J4` (`+5V`, `GND`, `P1`, `P2`, `P13`–`P15` SPI, `P19`–`P20` I2C) |
| Transport (Phase 6) | Direct micro:bit BLE (`SpikerBitProvider`) — **no BlueBird Connector** |

#### Official MakeCode Extension Investigation (`BackyardBrains/pxt-spikerbit` v1.0.6, MIT)

Audited directly from `https://github.com/BackyardBrains/pxt-spikerbit` (`spikerbit.ts`, `pxt.json`, `LICENSE.txt`):

1. **Dependencies & Target:** `pxt.json` targets `microbit` `8.0.16` with sole dependency `"core": "*"`. **No Bluetooth/BLE extension is included in the stock extension.**
2. **Sampling Loop:** Uses `control.inBackground(backgroundTask)` with `basic.pause(0)`, nominally `SAMPLING_RATE = 250` Hz (~4 ms/sample) into a 250-sample (~1 s) rolling `buffer`.
3. **Signal Processing by Mode:**
   - **EMG (`startMuscleRecording`):** Subtracts `NOISE_FLOOR = 580` from `AnalogPin.P1`, rectifies positive values into `envelopeValue` with decay `ENVELOPE_DECAY = 2` per tick (`max(0, envelope)`). **`buffer` stores `envelopeValue` (processed muscle power), NOT raw ADC samples.** Exposed API: `musclePowerSignal(): number`. Raw EMG is explicitly undocumented/unexposed in MakeCode blocks (`README.md`: *"Raw EMG function is not exposed; use the envelope with musclePowerSignal()"*).
   - **ECG (`startHeartRecording`):** Buffers raw ADC, applies biquad LPF (40 Hz, `Q = 0.5`) and HPF (3 Hz, `Q = 0.5`), detects peaks (`±70`, 300 ms debounce), computes `heartRate()`, fires `onHeartBeat`.
   - **EEG (`startBrainRecording`):** Buffers raw ADC, applies 10 Hz biquad notch filter (`Q = 1`), outputs `brainSignal()` and `brainAlphaPower()`.
   - **Utilities:** `print(value)` (USB serial `serial.writeValue("Value", value)`), `signalBlock(durationMs?)`, `maxSignalInLast(durationMs)`, `numPeaksInLast(durationMs)`, `stopRecord()`.
4. **micro:bit V1 `P9` Note:** On micro:bit V1 (`control.hardwareVersion() == "1"`), `P9` shares LED matrix Column 7; `spikerbit.ts` saves/restores `P9` around `analogReadPin(P1)`, causing a harmless faint LED glow.
5. **Neuro-Hand Project Note:** `https://docs.backyardbrains.com/neuroengineering/spikerbit/projects/neuro-hand/` maps `musclePowerSignal() > 10` to onboard servo **`P0`** (`0°` open -> `180°` closed). (The webpage prose contains a minor typo mentioning P8/P0 and Muscle SpikerShield, whereas the Blocks/JS/Python code and schematic all confirm `P0` for servo and `P1` for EMG.)

#### NeuroLab Signal Distinction (Hardware-Independent EMG Contract)

NeuroLab retains a hardware-independent `EMGSignalProvider` contract (`src/services/signals/SignalProvider.ts` & `signal.types.ts`) so `SpikerBitProvider` and any future EMG sensors distinguish four layers cleanly:
1. **Raw samples (`raw: number | null`):** Instantaneous ADC/mV waveform sample (`null` when running envelope-only firmware).
2. **Processed muscle power (`musclePower: number`):** Envelope/power metric (e.g., `0..1023` from `musclePowerSignal()`).
3. **Normalized activation (`normalizedActivation: number`):** Calibrated `0..1` activation level relative to resting baseline / MVC.
4. **Threshold events (`thresholdActive: boolean`):** Debounced trigger state used by student rules/programs (e.g., closing a virtual prosthetic or driving servo `P0`).

#### BLE Communication & Concurrency Risk Assessment (Phase 6 Verification Required)

> **CRITICAL:** **Do NOT assume direct browser streaming is supported by existing Spiker:bit firmware without empirical testing.**

- Stock `pxt-spikerbit` only writes USB serial (`serial.writeValue`) and contains zero BLE GATT services.
- **BLE UART vs. Custom GATT Service:** In Phase 6, evaluate Nordic/micro:bit BLE UART (`6e400001-b5a3-f393-e0a9-e50e24dcca9e`, 20-byte packet chunks) versus a compact custom GATT service (notify characteristic packing `[uint16 musclePower, uint8 normalized, uint8 flags]` + optional batched raw packets + write characteristic for servo `P0` / STOP).
- **Concurrent Acquisition vs. BLE Streaming:**
  - **micro:bit V1 (`nRF51822`, 16 KB RAM):** Running SoftDevice BLE alongside `pxt-spikerbit` arrays frequently triggers RAM exhaustion (`Error 020`) or fiber starvation.
  - **micro:bit V2 (`nRF52833`, 128 KB RAM, CODAL):** Strongly preferred for concurrent BLE + ADC; however, `spikerbit.ts`'s tight `while (true) { ... basic.pause(0) }` fiber loop must be tested and likely replaced with paced timer/CODAL sampling (e.g., 20–50 Hz BLE notification cadence for muscle power, or batched packets if raw waveforms are streamed) so BLE stack servicing does not drop samples or disconnect.

#### Electrical Safety Finding from Schematic (`SpikerBit_V421.kicad_sch`)

The Spiker:bit schematic does **not** include galvanic or opto-isolation (`GND` and `GNDA` tie via ferrite bead `FL1`, with series `1 kΩ` / `100 nF` input RC protection on `J7`).
- **Mandatory classroom rule:** Operate Spiker:bit **strictly on 2× AA battery power** when electrodes are attached to students. Unplug all USB cables and never connect mains-powered computers or mains-powered external robotics while body electrodes are worn.

---

## Output Devices

### Virtual Outputs (Phase 1 / 3 / 8A / 8B)
- Virtual LED (Phase 1 preview), Virtual Servo (Phase 3), 3D NeuroProsthetics hand (Phase 8A — required before Phase 12 physical hand).

### Spiker:bit Onboard Servo Output — Pin `P0` (Phase 6)
- Uses 3-pin `+5V` header `J1` (`P0`, `0°–180°`), controlled via direct micro:bit BLE (`SpikerBitServoAdapter`), gated by `SafetyManager` manual arming + STOP latch. Does **not** require BlueBird Connector.

### Hummingbird Bit & Finch 2 (Phase 4 — BlueBird Preserved)
- Connection: BirdBrain **BlueBird Connector** (`http://127.0.0.1:30061/hummingbird`, slots `A` / `B` / `C`).
- Station pairing workflow: Sticker-matched `STATION N` / `FINCH XX` / Bluetooth code + purple `Identify` sequence before wheel motion.

### micro:bit V2 Standalone (Phase 4)
- Target hardware: **BBC micro:bit V2** (`nRF52833`, 128 KB RAM, CODAL) over direct Web Bluetooth for 5×5 LED matrix / GPIO / buttons.

### ESP32 (Phase TBD)
- Future Wi-Fi / BLE extension.

### Hiwonder AiHand (Phase 12 — Final Milestone)
- Serial / USB 5-finger robotic hand. **Must wait until Phase 8A 3D prosthetic hand simulator is developed and classroom-validated.**

---

## Classroom Station Setup (3 Stations, Windows Chrome)

| Station | EEG Headset | EMG Board + micro:bit | BirdBrain Robot (Optional) |
|---|---|---|---|
| 1 | `BRAINBIT-01` | `SPIKERBIT-01` | `FINCH-01` |
| 2 | `BRAINBIT-02` | `SPIKERBIT-02` | `FINCH-02` |
| 3 | `BRAINBIT-03` | `SPIKERBIT-03` | `FINCH-03` |
