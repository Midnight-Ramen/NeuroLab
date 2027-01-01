# EMG-02C | Shared classroom devices | Decision needed

**Recommendation:** match BirdBrain's selection experience, not its radio
security model. No current NeuroLab build meets every requirement. Pause
fixed-station enrollment. This is research, not implementation approval.
Keep pizag, zapeg and the spare unchanged. No student data or game exception.

## What BirdBrain actually ships on the web

The [Snap! web app](https://snap.birdbraintechnologies.com/) serves
[ble.js](https://snap.birdbraintechnologies.com/js/ble.js),
[robot.js](https://snap.birdbraintechnologies.com/js/robot.js) and
[fancyNames.js](https://snap.birdbraintechnologies.com/js/fancyNames.js).
All three script texts compared equal to the public WebApps-Snap-Brython
revision dfea7b57f8952af7093aa3f4126a0f95a37c1050 during review. No robot
was tested. The public firmware below is source evidence, not proof of the
exact image on any school robot.

1. [Chooser and GATT](https://github.com/BirdBrainTechnologies/WebApps-Snap-Brython/blob/dfea7b57f8952af7093aa3f4126a0f95a37c1050/js/ble.js#L67):
   browser selection filters on advertised Nordic UART service AND product
   prefix (FN Finch 2.0, BB Hummingbird Bit, MB standalone). It validates
   the family, obtains the service, subscribes and locates the write endpoint.
   [Robot initialization](https://github.com/BirdBrainTechnologies/WebApps-Snap-Brython/blob/dfea7b57f8952af7093aa3f4126a0f95a37c1050/js/robot.js#L189)
   queries firmware where supported. External disconnect follows the disconnect
   path; timed auto-reconnect is commented out (lines 314-328).
2. [V2 device naming](https://github.com/BirdBrainTechnologies/microbit-v2-BirdBrain-BLE/blob/e063e23e5fcdbebeead93956385fb7ce1132845c/source/Naming.cpp#L48)
   derives recognizable initials from the device address and displays them.
   [Advertising](https://github.com/BirdBrainTechnologies/microbit-v2-BirdBrain-BLE/blob/e063e23e5fcdbebeead93956385fb7ce1132845c/libraries/codal-microbit-v2/source/bluetooth/MicroBitBLEManager.cpp#L816)
   includes a full name and service UUID in scan response. The [published protocol](https://github.com/BirdBrainTechnologies/Protocols/blob/4480ce7cb1cd4f9e72e2ed1d152dc30ee64b47b3/MicroBitProtocols.md#L19)
   specifies write 0002, notify 0003. NeuroLab's current micro:bit UART uses
   the opposite direction. Do not swap UUIDs or require service advertising
   on a board that has not been verified to advertise it.
3. [Public V2 configuration](https://github.com/BirdBrainTechnologies/microbit-v2-BirdBrain-BLE/blob/e063e23e5fcdbebeead93956385fb7ce1132845c/libraries/codal-microbit-v2/inc/MicroBitConfig.h#L159)
   sets open mode, disables the allowlist and pairing UI. [Mode 1](https://github.com/BirdBrainTechnologies/microbit-v2-BirdBrain-BLE/blob/e063e23e5fcdbebeead93956385fb7ce1132845c/libraries/codal-microbit-v2/source/bluetooth/MicroBitBLEManager.cpp#L389)
   requests neither bonding nor MITM protection. No authenticated encrypted
   application session was evident in the reviewed robot path. This explains
   a PIN-free workflow without implying Chrome silently authenticates boards.
4. [BirdbrainBLE](https://github.com/BirdBrainTechnologies/BirdbrainBLE)
   is Swift, not a browser dependency. The [desktop Python library](https://github.com/BirdBrainTechnologies/BirdBrain-Python-Library)
   uses BlueBird Connector, not the direct browser route. The V2 repository
   identifies MIT licensing; no clear repository-wide grant was verified for
   WebApps-Snap-Brython or Protocols. No vendor code, assets or binaries copied.

## What transfers

[Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth)
requires a secure context and user action. HTTPS protects delivery of the web
app; permission to access a device is not radio protection or proof of the
operator's authority. [Browser support](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API)
is not universal. Inventory actual student OS/browser combinations, managed
policy and Bluetooth support. Unsupported clients stay in labeled simulation.

Target: **Connect > Select > Calibrate > Play**. Show a short neutral label on
both board and picker. Never advertise student identity or signal values.
Filter by family/service when supported. Bind selection to the authenticated
board for this session, not to a permanent laptop. On ambiguous matches stop.
The current [saved assignment](src/features/devices/components/SpikerBitPanel.tsx#L259)
and [selection checks](src/services/signals/SpikerBitBleTransport.ts#L132)
are station-oriented; do not just delete the checks. A future shared mode
must replace their purpose before dropping persistent assignment.

## Decision options

| Option | Classroom fit | Limitation |
|---|---|---|
| Existing OPEN or BirdBrain-style open UART | Direct selection | No protection for EMG over radio. Instructor baseline only. Even normalized activation is sensitive. |
| Legacy JustWorks | No passkey by design | No authenticated peer identity. OS pairing behavior varies. Busy results in both conditions do not establish the cause. Not approved. |
| Existing authenticated build | Staff-controlled legacy bonding | Fresh peers need enrollment. Shared laptop rotation impractical. No classroom pass. |
| Reviewed protected application session over discoverable BLE | Best candidate if IT permits equivalent end-to-end protection | Requires new board and web components, trust distribution, independent review and policy approval. Not current OPEN. |
| Hardware with vendor-supported secure browser sessions | Investigate if existing hardware cannot protect keys or policy mandates authenticated BLE | Require proof on school laptops. New hardware or BLE Secure Connections alone does not guarantee PIN-free authenticated access. |

See [stack findings](EMG02_SECURE_CONNECTIVITY.md), [bench evidence](EMG02B_ACCEPTANCE.md)
and [Bluetooth SIG security manager](https://www.bluetooth.com/wp-content/uploads/Files/Specification/HTML/Core-61/out/en/host/security-manager-specification.html).

## Preferred feasibility review, not a new implementation

- Establish trust once per **board**, not per board/laptop pair. Assess protected
  device credentials, firmware integrity, revocation, loss and replacement.
  Do not rely on browser device IDs, names, copied stickers or a shared JS secret.
- Authenticate both directions with a reviewed standard secure channel and
  maintained libraries. Authorize the browser via short-lived, device-bound
  session permission from existing school sign-in if available. No biosignals
  to the issuer. Minimize or prohibit identity-to-board logs. Address clock,
  offline use, compromised browsers and cross-origin access. Without a trusted
  issuer or other trusted credential, any nearby browser could request access.
- A roster cannot tell which authorized student is physically holding a board.
  Require a trusted session allocation or a deliberate physical approval
  bound to the intended session before samples start. A button alone does not
  identify a requesting laptop. If no existing trusted allocation is available,
  budget a short additional match/confirm step or stay in simulation.
- Authenticate and encrypt all samples and control messages before transmission,
  reject replay and plaintext downgrade, expire sessions on disconnect, and
  test CPU, memory, battery, latency and lost-packet behavior. Metadata,
  contention and denial of service remain possible. No recordings or uploads.
  A policy requiring BLE link authentication specifically would rule out this
  substitution. No extension of GAME-03's current authenticated identity gate.

## Acceptance before real signals

After design and IT approval only, use counters on approved spares. Test two
laptops swapping boards, simultaneous selection, duplicate labels, wrong
authorized student, unapproved host, expired permissions, power loss, radio
dropout and browser restart. Require denial before protected content, no
cross-session leakage, no pairing UI or helper, and deliberate reconnect.
Revalidate identity and signal freshness, require new calibration after a
new session, clear outputs on loss and preserve STOP/manual Resume. Synthetic
mode stays separate. Current single-PC approval cannot establish these results.
