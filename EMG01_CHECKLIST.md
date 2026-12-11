# EMG01_CHECKLIST.md — Human-in-the-Loop Hardware Validation Checklist (Windows Chrome)

**Milestone:** `EMG-01` (`feat/emg-01-spikerbit-ble`)  
**Executor:** Human Instructor / Hardware Owner on Windows 10/11 + Google Chrome  
**Prerequisite State:** All software unit/E2E/CI gates passed against mocked BLE transports. Physical BLE reliability, RF packet loss under classroom load, and `P0` servo bench safety **must be verified with this checklist before removing the physical validation gate**.

---

## ⚠️ Mandatory Pre-Flight Safety Checks

- [ ] **Boards:** Verify BBC micro:bit **V2** (not V1) and Backyard Brains **Spiker:bit V4.21** (`J1` labeled for servo `GND / +5V / P0`).
- [ ] **Fresh 2× AA Alkaline Batteries:** Insert fresh AA batteries into Spiker:bit `BT2`. Confirm no leaky cells or brownout resets.
- [ ] **Electrical Isolation Rule:** Ensure **zero electrodes** are attached while USB cables are connected for flashing, and never connect mains-powered external supplies or ground-referenced bench power supplies to a body-connected Spiker:bit.

---

## Stage 0 — Battery-Powered Boot Check (Zero BLE, Zero Electrodes, Zero Servo)

*Run Stage 0 before BLE testing whenever the micro:bit LED matrix appears blank after unplugging USB on the Spiker:bit board.*

1. Flash precompiled [`firmware/spikerbit/battery-power-check/neurolab-battery-power-check.hex`](firmware/spikerbit/battery-power-check/neurolab-battery-power-check.hex) onto micro:bit V2 over USB (`MICROBIT` drive).
2. Unplug the USB cable completely.
3. Insert micro:bit V2 firmly into the Spiker:bit slot with **LEDs & A/B buttons facing OUTWARD** and switch `SW3` **ON**.
4. Verify:
   - [ ] All 25 LEDs light for `250 ms`, followed by a **checkmark** and blinking `(0,0)` / `(4,4)` corner heartbeat pixels every `500 ms`.
   - [ ] Press **Button A** -> all 25 LEDs illuminate cleanly without dimming or resetting (`3.3V` boost rail stable under load).
   - [ ] Press **Button B** -> X flash returns cleanly to checkmark heartbeat.
   - *If blank:* Replace the `2× AA` batteries with fresh cells, reseat micro:bit edge connector, and verify micro:bit V2 orientation (USB connector at top, LEDs outward). Do **not** proceed to Stage 1 until Stage 0 passes on battery alone.

---

## Stage 1 — Variant A: Standalone BLE UART Diagnostic (Desk / No Electrodes, No Servo)

*Do not assume USB serial acquisition proves BLE works. Verify standalone BLE advertising, Windows Chrome pairing, GATT enumeration, and bidirectional UART here before flashing EMG firmware.*

1. Flash precompiled [`firmware/spikerbit/ble-diagnostic/neurolab-ble-diagnostic.hex`](firmware/spikerbit/ble-diagnostic/neurolab-ble-diagnostic.hex) onto micro:bit V2 over USB (`MICROBIT` drive).
2. Unplug USB completely, seat micro:bit V2 into Spiker:bit with `2× AA` (`SW3` ON), with **no electrodes and no servo attached**.
3. Verify independent battery startup & BLE advertising LEDs *before* opening Chrome:
   - [ ] Immediate 25-LED flash → **`B`** boot glyph (`350 ms`) → **pulsing `+` / center dot** every `500 ms` (proves SoftDevice initialized and BLE is advertising).
   - [ ] Press **Button A** -> briefly flashes **`A`** cleanly.
4. Put micro:bit into **Pairing Mode**: hold **A + B + Reset**, release **Reset**, wait until pairing glyph appears on LED matrix.
5. Open NeuroLab (`http://localhost:5173/devices` or HTTPS build) in **Google Chrome on Windows** (note: MakeCode *Show Data* console only displays USB serial — never BLE).
   - *If Chrome/Windows fails pairing after flashing a new hex:* open Windows **Settings -> Bluetooth & devices**, remove old `BBC micro:bit` entry, re-enter Pairing Mode, and retry. If device is hidden, switch `Discovery` dropdown to **All BLE UART Devices (Debug)**.
6. Click **Connect Spiker:bit**, select your micro:bit in Chrome's picker, and complete Passkey PIN entry shown on the LED matrix.
7. Verify in **Chrome BLE GATT & Packet Visualizer**:
   - [ ] LED matrix changes from pulsing `+` to **solid `O` ring**; Badge reads **`Connected · BLE Diagnostic`** (`NL-SB-DIAG v1.1.0`).
   - [ ] **BLE GATT Services & Discovery Inspector** lists `micro:bit / Nordic UART Service (6e400001-...)`, TX (`0002`), RX (`0003`), and `Device Information (0000180a-...)`.
   - [ ] Press physical **Button A** on micro:bit -> **Button A Event** updates and **Incoming Packet Visualizer** shows `RX [A · 9B] A,BTN,A\r\n`.
   - [ ] Click **Echo Ping (P)** -> **Packet Visualizer** shows matching `TX` and `RX` `A,P,diag` frames and updates **RTT (`ms`)**.
   - [ ] Send custom command `L,10,31,31,14,4` -> micro:bit LEDs show Heart pattern cleanly.
   - [ ] Click **Start 25Hz (S,1)** -> LED matrix switches to animated **`↑`**, packet counter climbs cleanly at ~25 Hz, and **`Packets / Loss`** shows near-0% loss.
   - [ ] Click **EMERGENCY STOP** in NeuroLab header -> physical LED matrix immediately shows **`X`** STOP glyph; stream halts; reset STOP (`Safety stopped`) -> LED returns to Idle/Advertising cleanly.
   - [ ] Click **Disconnect** (or switch `SW3` OFF) -> micro:bit flashes diamond/corners for ~2 s before resuming pulsing `+` Advertising; NeuroLab shows **`Not Connected`** cleanly with zero console errors.

---

## Stage 2 — Variant B: Bench-Only Actuator Watchdog & `P0` Check (No Electrodes on Body!)

*Prerequisite: Stage 0 (`battery-power-check`) and Stage 1 (`ble-diagnostic`) must both pass cleanly first.*

1. **Keep skin electrodes completely detached.** Flash [`firmware/spikerbit/emg-streaming/neurolab-emg-streaming.hex`](firmware/spikerbit/emg-streaming/neurolab-emg-streaming.hex) onto micro:bit V2 via USB.
2. Unplug USB, seat micro:bit V2 into Spiker:bit V4.21 (LEDs facing outward), connect a **micro hobby servo** cleanly to **`J1` (`GND / +5V / P0` — brown/black to GND, red to +5V, yellow/orange signal to P0)**, and power via **2× AA (`SW3` ON)**.
3. Clear any stale Windows Bluetooth pairing if needed, enter Pairing Mode (`A + B + Reset`), and click **Connect Spiker:bit** on `/devices`.
4. Verify boot/safety invariants:
   - [ ] Firmware shows **`NL-SB-EMG v1.0.0`** and badge **`Envelope Only · Raw: Null`**.
   - [ ] Physical servo does **NOT** twitch, seek, or hold stall torque on connect or when clicking **Start Stream**.
   - [ ] Adjust **Test Servo Position** slider while **`Safe (Read-Only)`** -> virtual needle moves on screen, physical servo remains completely idle, **`Move Servo (P0)`** button stays disabled.
5. Explicit Arming, Movement, STOP & Watchdog checks:
   - [ ] Verify stream is active (~25 Hz), click **Arm Physical Outputs** -> click **Move Servo (P0)** (`20°`, `90°`, `160°`) -> servo moves smoothly without brownout reset of micro:bit.
   - [ ] Click **EMERGENCY STOP** -> physical LED displays **`X`**, servo PWM releases (servo shaft can turn gently by hand cleanly / stops holding torque), NeuroLab refuses re-arming until user clicks **`Safety Stopped`** reset.
   - [ ] Re-test watchdog: Arm & move servo, then close/minimize browser tab or turn off PC Bluetooth -> within **`~1.2 s`**, verify micro:bit LED drops from armed border to idle/standby and `P0` servo releases torque cleanly.
   - [ ] Power-cycle or reconnect micro:bit -> verify physical outputs boot **disarmed (`fwArmed = 0`)** and **never** auto-resume servo motion.

---

## Stage 3 — Read-Only On-Body EMG Acquisition (`2× AA` Batteries ONLY)

1. Turn `SW3` OFF, disconnect servo from `J1` for initial read-only acquisition check, **verify USB cable is physically unplugged from micro:bit and laptop**, and attach clean BYB orange cable + 3 electrodes (two on forearm flexors, reference on bony wrist/elbow) to `J7`.
2. Turn `SW3` ON (`2× AA` batteries only), click **Connect Spiker:bit** -> **Start Stream** on `/devices`.
3. Verify:
   - [ ] Live muscle power graph responds clearly during forearm rest (~low baseline) vs. squeeze (~clear envelope rise), measured update rate ~**25 Hz**, packet loss < 5% at 1–2 m classroom distance.
   - [ ] Raw Sample field always displays **`Null (Envelope)`** (`supportsRawSamples = false`).
   - [ ] Click **`1. Capture Rest`** (relax arm 1.2s) -> **`2. Capture Flex & Save`** (flex gently 1.2s) -> Normalized Flex scales smoothly `0%..100%` and calibration persists across `/signal-lab` <-> `/devices`.
   - [ ] Switch to `/signal-lab` -> select **Input Source: Backyard Brains Spiker:bit** -> verify `Record Local Session` refuses saving hardware biosignals.

---

## Stage 4 — Optional Combined Servo Reflex Bench Check (`2× AA` ONLY, No Mains)

1. Detach/re-verify strict **2× AA battery-only** power (zero USB, zero mains), mount servo arm safely clear of body/hair/clothing, connect servo to `J1 (P0)`.
2. Arm Physical Outputs, enable **`Map EMG flex threshold to Pin P0 servo`**, flex and release forearm cleanly.
3. Verify hysteresis prevents flutter near threshold, STOP latch halts movement immediately, and disconnecting resets everything to safe/disarmed.

**Sign-off Record:**
- Tested Date / Browser Version: `__________________________`
- micro:bit V2 Revision / Spiker:bit Battery Voltage: `__________________________`
- Pass / Observations / Blockers: `__________________________`
