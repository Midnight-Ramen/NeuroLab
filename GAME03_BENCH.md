# Private instructor test only

Use the private NeuroLab-Games checkout at 6537199, not a similarly named folder.
Verify dist/neurojump/index.html, then run npm run preview -- --host 127.0.0.1 --port 4175 --strictPort
there. HTTP 200 alone did not prove the bridge worked. The private host allowlist
includes localhost:5173, not 5184. Keep the reference preview on 127.0.0.1:4174.

In NeuroLab PowerShell (Node 24), set these only for this separate local build:

    $env:VITE_INSTRUCTOR_EMG='1'
    $env:VITE_GAME03='1'
    npx vite build --outDir logs/game03-preview
    npx vite preview --host localhost --port 5173 --strictPort --outDir logs/game03-preview

Separate shell with VITE_INSTRUCTOR_EMG=1 and NEUROLAB_GAME_BENCH=1:
run npx playwright test --config playwright.game-bench.config.ts. Uses mocked BLE,
private game, one picker and stream. Do not publish the build or game assets.

## Physical gate (pending)

Preserve the OPEN board and firmware/spikerbit/emg-open-readonly/neurolab-emg-open-readonly.hex.
Use the spare V2 with firmware/spikerbit/emg-streaming/neurolab-emg-streaming.hex.
No electrodes while flashing. No servo. Disconnect USB and mains before electrodes;
use two AA cells only. Staff must verify the correct board and passkey bond:
Web Bluetooth handshake identity cannot attest link encryption.

Authenticated MakeCode config specifies open=0, whitelist=1 and encryption with MITM;
OPEN specifies open=1, whitelist=0, no security level. A missing or obsolete bond
is a hypothesis, not a confirmed radio fault. Try an existing valid bond first.
Otherwise hold A+B, tap Reset, release A+B on pairing display, add the matching
board in Windows Bluetooth, press A for the passkey when prompted, then reset once.
If a previous bond fails after flashing, remove only that board and pair again.
Do not substitute OPEN for game testing.

In Chrome use http://localhost:5173/devices in one tab. Connect, confirm board,
Start Stream, capture rest then flex. Set release below flex in Devices. Use sidebar
Game Studio > NeuroJump > Spiker:bit muscle control > Start. Rest half a second,
flex and hold: expect one jump. Release and repeat. STOP must pause; reset alone
must not restart. Power loss must pause. Reconnect and recalibrate as needed,
then manually Resume or Start and release before the next jump. Never arm hardware.
Record observations only. No physiological logs. Code Studio's live preview uses
a four-frame servo mean, smoothed percentage and 150 ms LED persistence; the runner,
provider, game threshold and 750 ms freshness checks never consume those values.
