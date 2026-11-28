# NeuroLab Safety Requirements

## Permanent Architecture Requirements

### Output Safety

| Requirement | Status |
|------------|--------|
| Physical outputs disabled by default | ✅ Enforced in Phase 1 |
| Explicit manual arming before physical movement | ✅ Architected (Phase 4+ implementation) |
| STOP takes priority over normal execution | ✅ Enforced via SafetyProvider latch |
| Stale signals inhibit actions | 📅 Phase 2+ (signal freshness tracking) |
| Connection recovery never auto-rearms | ✅ Architected |
| No automatic movement on startup | ✅ Enforced |

### Stop Latch Behavior

The safety state machine has three states:

```
safe → armed → stopped
 ↑               │
 └───── reset ───┘  (manual only)
```

- Once `stopped`, the system remains stopped until `reset()` is called by explicit user action.
- `arm()` is blocked while the latch is active.
- Reset never happens automatically (not on reconnect, not on page reload — latch persists in session state).

### Disclaimer (must remain visible in UI)

> Software STOP does not guarantee physical stopping after communication loss.  
> Bluetooth and USB communication may have delays. Always maintain physical access to hardware power switches in classroom settings.

### EMG Electrical Safety

Body-connected EMG sensors (MyoWare) must remain electrically isolated from:
- Mains-connected computers
- Powered robotics equipment (Hummingbird, Finch)

**Never connect a body-worn EMG sensor to the same circuit as powered actuators.**

### BrainBit Focus/Relaxation Indices

BrainBit's focus and relaxation scores are vendor-derived experimental indices. They are:
- Not validated as medical measures
- Not suitable for grading or assessment
- Dependent on vendor SDK implementation
- Subject to change between SDK versions

Always label these as "experimental" in the UI.

## Privacy Requirements

| Requirement | Status |
|------------|--------|
| No identifiable student biosignal uploads | ✅ No cloud storage implemented |
| No cloud processing of biosignals by default | ✅ All processing local |
| No accounts or authentication required | ✅ Enforced |
| No EEG-based grading | ✅ No grading system |
| No medical diagnosis claims | ✅ Explicitly avoided |

## Classroom Deployment Checklist

Before deploying NeuroLab in a classroom:

- [ ] Verify Chrome browser version supports Web Bluetooth (Chrome 70+)
- [ ] Confirm HTTPS deployment (required for Web Bluetooth)
- [ ] Test BrainBit pairing with each headset
- [ ] Verify MyoWare sensors are properly isolated from powered equipment
- [ ] Confirm physical power switches accessible for all robotics equipment
- [ ] Review student data privacy with school IT policies
- [ ] Do not connect BrainBit or MyoWare to any cloud processing service
