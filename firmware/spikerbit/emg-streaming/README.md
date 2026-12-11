# Variant B: Spiker:bit EMG Streaming Firmware

**Target Hardware:** BBC micro:bit V2 seated in Backyard Brains Spiker:bit (V4.21)  
**Protocol:** `NL-SB1` (`v1`, `emg`, `1.0.0`, `NL-SB-EMG`)  
**Pin Map Verified Against `SpikerBit_V421.kicad_sch` & `pxt-spikerbit` `v1.0.6`:**
- `AnalogPin.P1`: Spiker:bit `SIGNAL IN` (10-bit ADC `0..1023`)
- `DigitalPin.P8 = 0`, `DigitalPin.P9 = 0`: `IC1` MUX EMG selection (managed internally by `spikerbit.startMuscleRecording()`)
- `AnalogPin.P0`: Onboard `J1` 3-pin servo header (`GND / +5V / P0`)

## Safety Design

- Boots with actuators **disabled** (`fwArmed = false`), servo PWM disabled (`pins.analogWritePin(AnalogPin.P0, 0)`), and streaming paused (`streaming = false`).
- `X` latches STOP (`stopped = true`), halts acquisition, disarms, releases `P0` PWM pulses, and displays `X` on the LED matrix until explicit `R` reset (which still keeps `fwArmed = false`).
- Automatic `1200 ms` output watchdog disarms and releases `P0` servo PWM if host keepalive/commands pause or BLE disconnects.
- LED updates use non-blocking `led.plot`/`led.unplot` to avoid delaying `spikerbit`'s `~250 Hz` background acquisition loop.
- Telemetry emits processed EMG envelope (`musclePower`, `0..1023`), never fabricated raw ADC samples.

## MakeCode Compilation Steps

1. Open [https://makecode.microbit.org/](https://makecode.microbit.org/) and create a **New Project**.
2. Switch to **JavaScript** -> **Explorer** -> `pxt.json` (`Edit Settings as Text`).
3. Copy `firmware/spikerbit/emg-streaming/pxt.json` (confirm removing `radio` and adding `bluetooth` if prompted).
4. Copy `firmware/spikerbit/emg-streaming/main.ts`.
5. Click **Download** to build `.hex` and flash via USB onto micro:bit V2 while **unplugged from electrodes**.
6. Disconnect USB, insert micro:bit into Spiker:bit, insert `2× AA` batteries, switch `SW3` ON, and pair over Windows Chrome BLE.
