# NeuroLab Hardware Compatibility

## Input Devices

### BrainBit Headband Pro

| Property | Value |
|----------|-------|
| EEG Channels | 8 |
| Sample Rate | 250 Hz |
| Connection | Web Bluetooth (Chrome 70+) |
| SDK | web-neurosdk-brainbit |
| SDK Package | npm: web-neurosdk-brainbit |
| Phase | 5 |

**Confirmed by vendor (written):**
- Web Bluetooth SDK support for all 8 EEG channels
- Real-time raw EEG streaming
- Precalculated frequency band access
- Focus and relaxation algorithms available

**Requires verification:**
- Exact browser SDK version for 8-channel API
- Redistribution licensing for classroom deployment
- Offline operation capability
- Derived metric availability in JavaScript

**Developer resources:**
- https://sdk.brainbit.com/
- https://sdk.brainbit.com/web-quickstart/
- https://gitlab.com/brainbit-inc/brainbit-web

### MyoWare EMG Sensor

| Property | Value |
|----------|-------|
| Channels | 1 (expandable) |
| Connection | Wireless (via MyoWare 2.0 BLE) |
| Phase | 6 |

**Safety note:** Always electrically isolated from mains-connected equipment.

## Output Devices

### Hummingbird Bit

| Property | Value |
|----------|-------|
| Connection | BlueBird Connector (HTTP localhost:30061) |
| Outputs | LEDs, servos, sensors |
| Phase | 4 |

### Finch 2

| Property | Value |
|----------|-------|
| Connection | BlueBird Connector (HTTP localhost:30061) |
| Outputs | RGB beak, wheels, sensors |
| Phase | 4 |
| Station Pairing | STATION N / FINCH XX / BlueBird name |

**Station pairing workflow** (from prototype):
1. Apply stickers to robot and laptop
2. Run BlueBird startup wizard
3. Identify Finch (purple beak + station label display)

### micro:bit

| Property | Value |
|----------|-------|
| Connection | Web Bluetooth |
| Outputs | LED matrix, GPIO |
| Phase | 4 |

### Hiwonder AiHand

| Property | Value |
|----------|-------|
| Connection | Serial / USB |
| Fingers | 5 (individual control) |
| Phase | 12 (last milestone) |

> ⚠️ Physical AiHand integration is intentionally the final milestone. The 3D prosthetic hand simulator (Phase 8A) must be developed and classroom-validated first.

## Classroom Setup (3 Stations)

| Station | BrainBit | Finch | Laptop |
|---------|---------|-------|--------|
| 1 | BRAINBIT-01 | FINCH-01 | STATION-01 |
| 2 | BRAINBIT-02 | FINCH-02 | STATION-02 |
| 3 | BRAINBIT-03 | FINCH-03 | STATION-03 |

Operating system: Windows  
Browser: Chrome (required for Web Bluetooth)
