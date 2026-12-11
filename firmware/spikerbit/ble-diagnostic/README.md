# Variant A: Standalone Spiker:bit BLE UART Diagnostic Firmware

**Target Hardware:** BBC micro:bit V2 (standalone or seated in Spiker:bit with **zero body electrodes and zero servo/motors**)  
**Protocol:** `NL-SB1` (`v1`, `diag`, `1.1.0`, `NL-SB-DIAG`)  
**Dependencies:** `"core": "*"` and `"bluetooth": "*"` ONLY (`microphone` and `spikerbit` intentionally omitted).

## Startup & LED Status Legend (Visible on 2× AA Battery Without USB)

| LED Display Pattern | Firmware State | Meaning |
|---|---|---|
| All 25 LEDs (`200 ms`) → **`B`** (`350 ms`) | **Startup OK** | Confirms battery rail & CPU booted cleanly *before* BLE init. |
| Pulsing center **+** cross ↔ center dot (`500 ms`) | **BLE Advertising** | SoftDevice started cleanly and is waiting for Chrome BLE connection. |
| Solid hollow **O** ring | **BLE Connected (Idle)** | Paired & GATT UART open; awaiting `I`, `P`, `L`, or `S,1` commands. |
| Animated **↑** arrow | **Streaming (`25 Hz`)** | Sending `D,<seq>,<counter>,<ms>\n` UART notifications every `40 ms`. |
| Fast alternating diamond/corners (`2 s`) → **+** cross | **BLE Disconnected** | Host disconnected or dropped link; returned safely to Advertising. |
| Solid **X** | **Stopped (`X` command)** | Latched until `R` reset. |

**Physical Button Check:** Press **Button A** while connected to transmit `A,BTN,A\n` to Chrome's Packet Visualizer; press **Button A** while disconnected to briefly flash **`A`** and confirm loop liveness.

> **Important:** MakeCode's *Show Data* console ONLY reads **USB serial**. Once USB is unplugged, open NeuroLab **`/devices` → Spiker:bit BLE UART Diagnostics** in Google Chrome on Windows to discover services, view incoming packets, and test bidirectional commands.
