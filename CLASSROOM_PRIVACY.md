# Shared Spiker:bit | Classroom decision brief

**Decision pending.** The class can explore with labeled synthetic inputs
without supplying a body signal. Keep the validated pizag firmware and its
direct instructor connection intact. No student physiology, new pilot,
game exception or physical output authorization follows from this review.

## What is actually exposed?

The [compiled open profile](EMG02_SECURE_CONNECTIVITY.md) sends a live
muscle activity envelope, not raw EMG samples. It can still reveal when
someone contracts a muscle. A visible kit, timing or seating chart can
associate activity with a person even without names or accounts.

The [Chrome chooser](https://developer.chrome.com/docs/capabilities/bluetooth)
controls which site can use a selected device in that browser. HTTPS protects
page delivery. Neither encrypts this open radio link or authenticates the
other end. Nearby equipment could capture traffic; another client could
connect first and request a stream, or a lookalike name could lead to a
wrong selection. A competing connection can also interrupt a lesson.
These are plausible risks, not observed incidents. A label helps avoid
mistakes, not impersonation. Local processing reduces retention and sharing,
not interception. Read-only means no actuator access, not confidential data.

## Options in order of effort

| Path | Interaction and limits |
|---|---|
| Synthetic classroom default | Select simulation and explore. No body signal or Bluetooth dependency. |
| Existing private instructor demo | Power on, Connect, match the printed neutral kit name, select, calibrate, explore. Only the authorized instructor's signal in private; never student data. Disconnect and power down between uses. |
| Non-physiological practice | Existing counter diagnostics can exercise selection without electrodes on an approved bench. For lessons use synthetic signals. A future button-only activity could teach control without sensing a person; not a current EMG mode. |
| Standard encrypted BLE if required | Existing authenticated path may require OS pairing/PIN; not student-ready. Just Works can encrypt without authenticated peer identity and failed here. Do not retry without new evidence. If the school requires protected radio and seamless selection, stay synthetic until a supported option satisfies both. |

See [prior tests](EMG02_SECURE_CONNECTIVITY.md) and [Bluetooth SIG guidance](https://www.bluetooth.com/de/download/bluetooth-security-and-privacy-best-practices-guide/).
Sending fewer values or only a flex event could reduce detail, but still
reveals activity and would require separate review. No new protocol proposed.

## Minimum questions for the school

Record the responsible approver, decision, affected grades, setting and
review date without student data. These are policy questions, not assumed
legal requirements.

1. Is transient muscle activity permitted for this lesson? What notice,
   guardian permission, student choice and equivalent simulation option
   are required? Is instructor demonstration the limit?
2. Must the radio link be encrypted, must peers be authenticated, and is
   unencrypted exposure ever acceptable in a shared room? If unresolved,
   no student live use. A policy answer alone does not unlock software.
3. Which laptops, browser permissions and trusted origin are allowed?
   Who supervises kit identification, permission removal on shared PCs,
   handoff and response to suspected wrong-device access?
4. Who verifies no signal retention or transmission beyond the local
   sensor link? Confirm what screen sharing, screenshots, managed browser
   logging and crash reports are allowed. No grading or diagnosis.

## Separate acceptance checks

- Privacy: before reconsideration, review with mock inputs. Inspect network,
  browser storage, console, exports and saved programs across mode changes,
  STOP, disconnect and reload. No cloud, analytics, persistent recordings,
  identifiable labels or samples in projects. Calibration is session-only.
  Browser permissions may outlast a session. Check two similar kit names,
  occupied kits, wrong selection, explicit reconnect and handoff with
  non-physiological fixtures. Stop on ambiguity; never auto-select a neighbor.
- Electrical: follow [hardware instructions](HARDWARE.md). Two AA cells
  only; unplug USB and disconnect mains-connected equipment before attaching
  electrodes. No wired shortcut. Encryption does not provide isolation.
- Control: retain the latched STOP, 750 ms watchdog, freshness and disconnect
  cancellation, manual reset/restart, disabled physical outputs and unchanged
  GAME-03 gates. Bluetooth cannot guarantee a physical stop after link loss.
  Reconnection never re-arms. Safety checks do not provide radio privacy.

Independent review, school decision and explicit project authorization
are separate prerequisites. No student testing as a way to resolve them.
