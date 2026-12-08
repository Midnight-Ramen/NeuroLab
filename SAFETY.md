# NeuroLab Safety Requirements

## Permanent Architecture Requirements

### Output Safety

| Requirement | Status |
|---|---|
| Physical outputs disabled by default | ✅ Enforced in Phase 1 (`SafetyManager` boots `'safe'`) |
| Explicit manual arming before physical movement | ✅ Enforced (`arm()` required; blocked if latched or stale) |
| STOP takes priority over normal execution | ✅ Enforced via `SafetyManager` one-way latch |
| Stale or disconnected signals inhibit actions | ✅ Enforced (`SIGNAL_MAX_AGE_MS = 750` watchdog via `SignalSessionService` -> `SafetyManager.setSignalFreshness()`) |
| Connection recovery never auto-rearms | ✅ Enforced in `SafetyManager.handleDeviceDisconnected()` |
| No automatic movement on startup | ✅ Enforced |

### Stop Latch Behavior

```
safe ──arm()──▶ armed ──emergencyStop()──▶ stopped
 ▲                                           │
 └────────────── reset() (manual) ───────────┘
```

- Once `stopped`, all output permission checks (`isOutputPermitted()`) return `false` until `reset()` is explicitly invoked by the user.
- `arm()` is rejected while `stopLatch` is active or signals are stale.
- Reset never occurs automatically on reconnect or startup.
- Phase 2 remediation stores only the STOP marker (`neurolab:safety:stop:v1`). Reload restores stopped or safe, never armed. Explicit reset removes the marker; a STOP in another same-origin tab is observed through browser storage events. Storage denial retains in-memory STOP but cannot persist a new marker across reload.
- Independent per-stream age/quality checks reject missing, invalid, future-dated, paused, poor-contact or stale samples. A service-owned deadline watchdog disarms without UI publication. Every `arm()` and `isOutputPermitted()` call checks age again in case browser timers were delayed; consumers must not treat a cached snapshot as permanent permission. No physical adapter is implemented in this phase.

### Mandatory STOP Disclaimers

> Software STOP does not guarantee physical stopping after communication loss.  
> Bluetooth STOP does not guarantee physical stopping. Wireless delays, BLE connection drops, and packet loss are real. Always keep physical power switches (`SW3` on Spiker:bit, robot battery switches) immediately accessible.

---

## Body-Connected EMG Electrical Isolation (Spiker:bit)

Schematic inspection of `SpikerBit_V421.kicad_sch` (2025-01-14) confirms that the Spiker:bit does **not** include galvanic or opto-isolation between the electrode jack (`J7`) and micro:bit logic (`GND`/`GNDA` connect through ferrite bead `FL1`).

Therefore, whenever body electrodes are attached to students:
1. **Operate strictly on 2× AA battery power (`BT2`).**
2. **Disconnect all USB cables** between the micro:bit and mains-connected laptops/chargers.
3. **Do not wire mains-powered robotics or external mains-powered servo supplies** to the Spiker:bit board while skin electrodes are attached. Onboard servo output (`P0`, `J1`) draws power exclusively from the onboard battery-fed +5V boost stage.
4. Wireless classroom telemetry in Phase 6 must use **battery-powered Bluetooth Low Energy (BLE)** (`SpikerBitProvider`), never tethered USB serial during live human electrode sessions.

---

## BrainBit Focus/Relaxation Indices

BrainBit's focus and relaxation scores are vendor-derived experimental indices. They are:
- Not validated as medical or diagnostic measures
- Not suitable for student grading or psychological evaluation
- Always labeled **Experimental Derived Index** in the UI

---

## Privacy Requirements

| Requirement | Status |
|---|---|
| No identifiable student biosignal uploads | ✅ Zero cloud storage or telemetry |
| No cloud processing of biosignals by default | ✅ All processing local in Chrome |
| No accounts or authentication required | ✅ Enforced |
| No EEG-based grading or medical diagnosis | ✅ Explicitly prohibited |

---

## Classroom Deployment Checklist

Before deploying NeuroLab in a classroom:

- [ ] Verify Windows Chrome supports Web Bluetooth (`chrome://bluetooth-internals`) and site uses HTTPS (or localhost)
- [ ] Pair and label the 3 shipped BrainBit Headband Pro units (`BRAINBIT-01..03`)
- [ ] Verify every Spiker:bit unit runs strictly on **2× AA batteries** with **no USB cable** attached when student electrodes are applied
- [ ] Verify Spiker:bit micro:bit BLE firmware concurrency & sample stability (Phase 6 empirical validation before classroom rollout)
- [ ] Confirm physical power switches are reachable for all Finch 2, Hummingbird, and Spiker:bit servo hardware
- [ ] Confirm BlueBird Connector (`127.0.0.1:30061`) is isolated to BirdBrain hardware only
