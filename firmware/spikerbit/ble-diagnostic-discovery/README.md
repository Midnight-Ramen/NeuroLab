# Browser discovery experiment (not EMG)

Spare micro:bit V2 only, standalone. No electrodes, servo or Spiker:bit needed.
Same diagnostic counter protocol as ble-diagnostic; version 1.2.0-discovery.
No production identity or game permissions. No changes to previously validated HEX files.
Build with pxt-microbit 9.1.2 / pxt-core 13.2.17, pxt build --cloud.

Only the Bluetooth whitelist setting changes from the authenticated diagnostic.
open=0 and SECURITY_MODE_ENCRYPTION_WITH_MITM remain requested. Broader discovery
allows nearby devices to attempt connections. This is not a replacement for peer
authorization. Do not infer encryption or bonding from a picker, name or handshake.
See [CODAL advertising](https://github.com/lancaster-university/codal-microbit-v2/blob/master/source/bluetooth/MicroBitBLEManager.cpp).

1. Use a spare not previously bonded to the PC. Normal boot, no A+B or Settings.
2. Chrome localhost:5173/devices > Spiker:bit > Connect. Record whether its
   five-letter label appears. Select only that board.
3. Record any system prompt, authentication error or link drop. If asked for a
   PIN, cancel: this fails the no-passkey goal. Do not switch to OPEN.
4. Only on success verify the diagnostic version, Ping UART and growing counter.
   Stop, disconnect, power-cycle, reconnect. Test Windows restart separately.
5. No game or physiological use. Owner observed discovery then passkey prompt.
