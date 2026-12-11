# Pre-Flight Firmware: Standalone Battery-Powered Micro:bit Check

Use this minimal firmware **before Bluetooth or EMG testing** if the micro:bit V2 LED matrix goes blank after disconnecting USB on the Spiker:bit board.

## Expected Behavior on 2× AA Batteries (USB Unplugged)

1. Micro:bit V2 turns ON all 25 LEDs for `250 ms` immediately on power-up, then displays a **checkmark** with blinking corner heartbeat pixels (`500 ms`).
2. Press **Button A** to load all 25 LEDs steadily (checks 2× AA -> 3.3V boost stability).
3. Press **Button B** to display an X pattern briefly and return to the checkmark.

If the LED matrix remains blank after unplugging USB:
- Check orientation: micro:bit LEDs & A/B buttons must face **OUTWARD** (away from Spiker:bit components).
- Re-seat micro:bit V2 firmly into the edge connector.
- Verify Spiker:bit `SW3` is **ON** and replace the 2× AA batteries with fresh alkaline cells.
- Flash `battery-power-check` via USB first and verify `SW3` battery boot **before** adding Bluetooth UART (`ble-diagnostic`).
