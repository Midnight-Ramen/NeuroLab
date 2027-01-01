# EMG-02 | Windows Chrome and micro:bit V2 | WIP

**Decision: do not build another image.** Investigate the host first. For fixed
stations, evaluate staff enrollment with the existing authenticated, filtered
diagnostic before any student EMG. No secure classroom pass yet. No firmware,
device state, browser settings, output permissions or GAME-03 gates changed.

## Physical evidence

[Owner record](RC1_HARDWARE_RECORD.md), checkpoint d0babd2: with the peer filter
off, Chrome listed zapeg in normal mode. Authenticated Discovery requested a
passkey; JustWorks returned Authentication failed immediately after selection
without confirmation. Neither demonstrated protected UART. Earlier difficulty
finding a filtered board in normal boot is consistent with an empty allowlist.
That alone cannot explain a failed scan in dedicated pairing mode. Historical
[JustWorks failure and Open successes](EMG01B_CLASSROOM.md) are separate trials.
Do not disturb pizag or its [read-only baseline](firmware/spikerbit/emg-open-readonly/README.md).

## Build evidence

Compared archived built/codal.json files only where adjacent binary.hex matched
the committed HEX byte for byte (git hash-object --no-filters vs git ls-tree).
Below: Git blob prefixes, not commit IDs. All under firmware/spikerbit; all
PAIRING_MODE=1 (feature compiled in, not current boot state). Both generated
MICROBIT_DAL_BLUETOOTH_ and YOTTA_CFG_ prefixed forms agree. Security values
below omit SECURITY_MODE_ENCRYPTION_. [Mapping](https://github.com/lancaster-university/codal-microbit-v2/blob/v0.3.5/inc/compat/yotta_cfg_mappings.h#L124)
and [mode selection](https://github.com/lancaster-university/codal-microbit-v2/blob/v0.3.5/inc/MicroBitConfig.h#L181).

| Project | Blob | OPEN | WHITELIST | SECURITY_LEVEL | Mode |
|---|---|---:|---:|---|---|
| ble-diagnostic-open | b435644 | 1 | 0 | absent | 1 |
| emg-open-readonly | 9661112 | 1 | 0 | absent | 1 |
| ble-diagnostic | f1547ef | 0 | 1 | WITH_MITM | 3 |
| emg-streaming | c1a8340 | 0 | 1 | WITH_MITM | 3 |
| ble-diagnostic-discovery | a9c760c | 0 | 0 | WITH_MITM | 3 |
| ble-diagnostic-justworks | 19b9dfa | 0 | 0 | NO_MITM | 2 |

- [Build record](firmware/spikerbit/README.md): MakeCode pxt-microbit 9.1.2,
  pxt-core 13.2.17. Manifest target 8.0.16 is not compiler provenance.
  Both EMG projects use pxt-spikerbit 1.0.6. No independent per-HEX compiler
  attestation. All six sidecars select microbit-v2-samples v0.2.13 and
  lancaster-university/codal-microbit-v2 v0.3.5.
- [Release lock](https://github.com/lancaster-university/codal-microbit-v2/blob/v0.3.5/target-locked.json):
  codal-core e6b061f2a6d8977811e3025da387d3007e5796f2, codal-nrf52
  1fbb7240290fe36a55c61378f5cdeb7640f3ec4a, [Nordic SDK subset](https://github.com/microbit-foundation/codal-microbit-nrf5sdk/tree/4b8abc690f6c9fca6132e6db5ee13a795a263f88)
  4b8abc690f6c9fca6132e6db5ee13a795a263f88. Release references, not a cloud
  checkout log; unlocked target has floating refs. Full upstream SDK package
  version unverified; do not infer it from the SoftDevice.
- Direct binary verification: decode Universal HEX V2 block 0x9903, extended
  linear addresses and data records 00/0D, fill gaps FF. All six have the same
  SHA-256 prefix f84bfa5194ca for [0x1000,0x1c000). Little-endian FWID at
  0x300c = 0x00cc, ID at 0x3010 = 113, version at 0x3014 = 7000001:
  **Nordic S113 7.0.1**. [Header layout](https://github.com/microbit-foundation/codal-microbit-nrf5sdk/blob/4b8abc690f6c9fca6132e6db5ee13a795a263f88/nRF5SDK/components/softdevice/s113/headers/nrf_sdm.h#L86).

## What the board requires

[BLE manager](https://github.com/lancaster-university/codal-microbit-v2/blob/v0.3.5/source/bluetooth/MicroBitBLEManager.cpp#L327):
mode 1 does not request bonding. Modes 2 and 3 request bonding, legacy pairing
(lesc=0), key size range 7-16 bytes, no OOB. Mode 2 has no I/O or MITM
authentication; mode 3 requests MITM and display-only passkey. These are
requested properties, not measured negotiated keys. [GATT permissions](https://github.com/lancaster-university/codal-microbit-v2/blob/v0.3.5/source/bluetooth/MicroBitBLEService.cpp#L125)
cover the notification configuration descriptor as well as characteristic access.

Fresh encrypted access needs pairing without reusable keys. This differs from
entering the special board UI. With filtering enabled, normal advertising
depends on stored peers (manager lines 411-423, 489); staff need pairing mode
for a new peer. That mode temporarily removes the filter and provides the
passkey display flow (800-897). Removing the filter permits normal discovery,
not automatic authentication or normal-mode PIN display. JustWorks does not
need a displayed passkey; the host can still require consent.

Peer Manager uses persistent storage; expect matching keys to survive normal
restart. Default capacity four, pruning possible in bonding mode and re-pairing
allowed (390, 1366). WebUSB retention support (1120) is not a guarantee across
erase, drag/drop or variant changes. No zapeg name match in local Windows PnP
inventory; this is not a bond query. Neither current peer table nor matching
Windows keys proven. Browser permission, saved station ID and an OS bond are
different. Do not erase bonds to diagnose this observation.

## Windows failure boundary

Installed Chrome 158.0.8127.109 (not necessarily the original trial build);
its binary contains the confirmation flag. Matching Chromium source:

1. [WinRT pairing](https://github.com/chromium/chromium/blob/158.0.8127.109/device/bluetooth/bluetooth_pairing_winrt.cc#L323)
   requests a PIN directly for ProvidePin. ConfirmOnly and ConfirmPinMatch
   require [WebBluetoothConfirmPairingSupport, disabled by default](https://github.com/chromium/chromium/blob/158.0.8127.109/device/base/features.cc#L24).
   With it off, the callback returns ERROR_AUTH_FAILED without a dialog.
   Windows AuthenticationFailure also maps there (line 400). Runtime flags,
   WinRT pairing kind and result were not recorded.
2. [Chromium GATT handling](https://github.com/chromium/chromium/blob/158.0.8127.109/content/browser/bluetooth/web_bluetooth_service_impl.cc#L2389)
   can trigger pairing on subscription or writes; [pairing errors](https://github.com/chromium/chromium/blob/158.0.8127.109/content/browser/bluetooth/web_bluetooth_pairing_manager_impl.cc#L96)
   reuse connect error translation and [Blink text](https://github.com/chromium/chromium/blob/158.0.8127.109/third_party/blink/renderer/modules/bluetooth/bluetooth_error.cc#L130).
3. [Transport](src/services/signals/SpikerBitBleTransport.ts#L297): connect,
   service, characteristics, profile inspection, TX startNotifications (347),
   RX identity write. [Help text](src/services/signals/ClassroomStation.ts#L19)
   interprets the message; it does not identify the rejected promise. The
   failure is after selection, before verified identity. Subscription is a
   candidate, not a proven failing call. No evidence of EMG parser failure.

## Next bench test only: isolate confirmation handling

Hypothesis: Windows requests ConfirmOnly and Chrome declines it before UI.
Staff only, standalone zapeg already running the JustWorks counter diagnostic,
no electrodes, actuators or other boards. If image uncertain, stop. Do not
change managed policy or persistent flags on a classroom profile.

1. On an approved disposable Chrome **user data directory** (separate
   --user-data-dir, not just another profile or Incognito; flags can affect
   all profiles sharing a directory), same PC and browser version,
   open localhost:5173/devices, Spiker:bit. Reproduce once at default settings.
   In DevTools Sources, pause on caught exceptions in the transport to note
   the first **propagated** failing await and error name only. Ignore optional
   profile reads. Stop if behavior differs. No data dumps or identifiers.
2. Only if IT permits and the flag exists, in that same test profile change
   chrome://flags/#enable-web-bluetooth-confirm-pairing-support from Default
   to Enabled, relaunch and repeat identically. Cancel any dialog immediately;
   do not complete pairing. Restore Default and relaunch even on failure.
3. New confirmation supports the browser hypothesis, not secure access. If
   absent, blocked or unchanged, stop; request IT review of WinRT pairing kind,
   result and paired status only, correlated with the failed operation. No
   password guesses, firmware changes or student workaround.

## Classroom decision

Best candidate: staff enroll one numbered board per managed computer with
the existing filtered authenticated counter image, in a controlled location.
Keep browser defaults. Staff verify board label and assigned browser identity,
handle PIN, removal and replacement privately. Students only select the
assigned board via Connect. Require same-origin/profile persistence, correct
identity and UART after board power cycle, Windows reboot and student sign-in,
no extra prompts, and rejection of a wrong nearby board and unbonded host.
Validate in a crowded room; names and firmware strings alone are not proof.
Require IT review of legacy pairing risk, negotiated protection and host
access controls before considering EMG. If bonds or identity do not survive,
fail closed. No approved roaming or zero-provisioning solution yet.

If fixed stations are infeasible, commission a separate reviewed design:
authenticated application sessions with unique provisioned device credentials,
mutual authentication, fresh session keys, authenticated encryption of every
sample and command, replay protection, key storage, rotation and revocation.
No shared browser secret, plaintext fallback or home-grown protocol. Assess
board resource constraints, physical key extraction, trusted origin and loss
recovery first; consider hardware with native authenticated secure connections.
Neither Open nor JustWorks alone meets the identity requirement. No live game
exception, physiological recording, student trial or deployment authorized.
