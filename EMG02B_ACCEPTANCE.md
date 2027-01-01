# EMG-02B | Classroom connectivity | WIP

**Paused.** [Shared laptop requirements](EMG02C_SHARED_DEVICES.md) supersede
the fixed station proposal. Historical test plan only. Do not repeat the
flag experiment, enroll a laptop, flash a board or collect EMG for this review.

Scope: counters only. No EMG, electrodes, actuators, student biosignals,
game input or permission changes. [Investigation and source evidence](EMG02_SECURE_CONNECTIVITY.md).
Owner confirmed IT authorization for staff bench on ONE managed PC and a
separate spare only. No student account, additional peer or second host.
Preserve pizag and zapeg; neither is a provisioning target.

## A. Browser hypothesis (staff, zapeg only)

Owner reports JustWorks is installed. Verified repository HEX SHA-256:
1976fc8ad1b8f56f64a4da7dcb0dbc9dbe719a585c8c6341a335d8cf4e2adb44.
File checks are not physical readback. Browser on this PC: 158.0.8127.109.
No change to Windows bonds, managed policy or everyday Chrome preferences.

| Observation | Result |
|---|---|
| Historical normal Chrome (d0babd2) | Picker succeeded, immediate authentication error, no confirmation |
| A: isolated Chrome default | Owner reported Authentication failed after PC restart and default launch instructions. Earlier Connection already in progress excluded. Confirm same disposable directory and no prompt before B. |
| B: temporary confirmation support | Owner confirmed feature text in chrome://version. Two busy errors (Connection already in progress), including retry. Inconclusive; no more retries. |
| C: default restored | Local process inventory found no running Chrome command line containing the experimental feature. No persistent flag set by agent. Verify absence in ordinary chrome://version before enrollment. |

Use one unique disposable Chrome user-data directory, no sign-in or sync.
Keep the host, browser version, directory, localhost:5173 origin, board and
boot mode constant. No other board connected. In Devices select Spiker:bit,
Connect, zapeg, Connect. Cancel any prompt immediately. Never approve pairing
or start a stream. Stop if baseline differs or access succeeds unexpectedly.

Only if A reproduces, close every window/process belonging to that disposable
directory, not normal Chrome. Relaunch the same directory with only the added
process argument --enable-features=WebBluetoothConfirmPairingSupport. Check
chrome://version locally for the argument; do not share the command line.
Repeat once. Never modify policy or chrome://flags. Even on failure, close
the experimental instance completely and reopen without the argument; check
its absence, then close the disposable instance. No persistent flag to reset.
If isolation or closure cannot be confirmed, stop and ask IT.

A new confirmation supports a host UI dependency, not encryption, identity
or classroom suitability. Unchanged failure needs IT inspection of pairing
kind, result, bond status and failing GATT operation. Do not export identifiers,
keys, PINs, packets or full system logs. A separate directory does not isolate
the Windows Bluetooth bond store.

## B. Fixed station pilot (one staff PC only)

Staff only, separate authorized spare, normal managed Chrome, no flags.
Use the existing [authenticated counter HEX](firmware/spikerbit/ble-diagnostic/neurolab-ble-diagnostic.hex),
SHA-256 4fd22d219c4804084d9994b4888d79a9defca46290f194a084451a6f0c04e579.
Not Discovery, JustWorks, Open or EMG. Staff inventory prior bonds and verify
the spare's label in isolation. Enroll only the designated host with the
board's dedicated pairing UI and displayed passkey in a controlled location.
Return to normal boot. No guessed codes, automatic acceptance or fallbacks.

Staff gates below may now be attempted; Blocked means not accepted until
evidence exists. With only the approved spare powered, enter pairing mode
using A+B and tap Reset; release on pairing display. In Windows Add device,
select only the verified spare. If prompted press A and use displayed PIN
privately. Stop on absent/ambiguous board or missing digits. Tap Reset once
after enrollment. Open http://localhost:5173/devices?device=spikerbit in
ordinary Chrome. Connect, select the assigned board, press A and confirm the
sticker on first setup. Check diagnostic identity, Ping UART, Start, count
advance and Stop. No EMG. After a PC restart restart the same localhost
server (npm run dev -- --host localhost --port 5173 --strictPort).

| Gate (independently record each verified milestone) | Required evidence | State |
|---|---|---|
| Protected UART | IT verifies authenticated encrypted link and access policy. NL-SB-DIAG v1.1.0, cnt:led:btn, servo none; Button A from intended board, Ping echo, increasing D counters, Stop acknowledgement and no continuing stream. | Blocked |
| Board restart | Disconnect, power cycle, normal boot and reconnect three times. Repeat identity, Ping and counter check without re-enrollment. | Blocked |
| Chrome restart | Fully exit designated browser, restart normally, repeat check with no pairing prompt. | Blocked |
| Windows restart | Staff schedules reboot after saving work. Repeat check without new enrollment. | Blocked |
| Intended student account | IT supervises diagnostic only. No sign-in credentials in evidence. Confirm managed profile survives logout and next login; no PIN, Settings, pairing, Button A or sticker setup by student. | Blocked |
| Nearby boards | IT-approved diagnostic peers only. Correct selection works; wrong board cannot produce accepted stream or silently replace assignment. If merely filtered from picker, record prevention separately from rejection. | Blocked |
| Unauthorized host | Disconnect assigned host. IT-controlled unbonded test host, normal board boot. No enrollment. Require verified denial of protected access; absence in picker alone is inconclusive. Confirm assigned station still works afterward. | Blocked |
| Unauthorized account | Check managed access restrictions separately: a host bond may be available to other accounts or apps. Any unintended protected access blocks approval. | Blocked |

Record only anonymous pass/fail, trial count, prompt type, error stage and
approval scope. Keep software, physical and IT security evidence separate.
An inconclusive or skipped check is not a pass. No student troubleshooting.

## Release conditions

CODAL requests legacy pairing (lesc=0), not LE Secure Connections. Staff must
control enrollment exposure, physical reset/re-pairing, host access, revocation
and replacement. Obtain IT risk review including negotiated key protection.
The browser chooser, device name, handshake and saved assignment are not
cryptographic authentication. Storage is profile/origin-specific; a fresh
diagnostic assignment can require Button A plus sticker verification. Staff
must complete setup in the authorized context or daily usability fails.

Only after all gates and explicit security acceptance, separately validate
authenticated EMG firmware identity, protection and bond state after flashing
on an authorized target before any acquisition. Diagnostic approval does not
transfer across firmware. Then assess calibration and GAME-03 with its existing
freshness, STOP, manual resume and authenticated-source checks intact.
Target student flow: Connect, Select, Calibrate, Play. Not released.
