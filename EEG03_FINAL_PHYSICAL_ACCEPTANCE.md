# EEG-03: Final Physical Acceptance & Hardware Readiness Record (`BRAINBIT-01`)

**Date:** 2027-01-01  
**Active Branch / Preview:** `feat/eeg-02-brainbit-integration` (`74238a422382bd7697d4b2034682d1b086e889ed` + docs checkpoints) running untouched on `http://localhost:5190/devices?device=brainbit`  
**Hardware Unit:** `BRAINBIT-01` (`BB Pro`, DIS `"48.3"`, `FW 1.11.0`, `HW 2.0.0`, 8 channels @ `250 Hz` nominal)  
**Overall Physical Gate Status:** **PARTIAL PASS (`YELLOW`) — Acquisition & All-8 Contact Verified; Neurological/Functional Bench Wrap-Up Pending**

---

## 1. Observed Physical Results (Round 3 — Post-Fit & Foam Adjustment)

After adjusting headset seating and removing foam padding that had partially covered the dry electrode tips, instructor testing on `http://localhost:5190/` confirmed:

| Channel (Montage Label) | SDK Index | Measured Dry Contact | EEG-02/03 Classification (`<= 800 kΩ` Good) | Validation State |
| --- | --- | --- | --- | --- |
| `Fp1` | `ch[7]` | **109 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `Fp2` | `ch[3]` | **72 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `T3` | `ch[5]` | **675 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `T4` | `ch[1]` | **298 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `T5` | `ch[4]` | **168 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `T6` | `ch[2]` | **186 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `O1` | `ch[6]` | **531 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |
| `O2` | `ch[0]` | **358 kΩ** | Good (`<= 800 kΩ`) | Valid (`good`) |

**Verified Acquisition & UI Integrity Observations:**
- **All 8/8 channels** recognized as valid simultaneously without channel lockout.
- **Sustained acquisition rate:** **254 Hz** (closely matching the `250 Hz` nominal hardware clock; eliminates the earlier `418.9 Hz` BLE burst spike).
- **Global shell status:** Top bar displays **`BrainBit (Live EEG)`** accurately (no false `Disconnected` or `Signal Stale / Invalid` badge).
- **Spectral identity fidelity:** **`O2` selection matches the displayed Welch PSD badge** cleanly (no silent fallback to `T4` or `T6`).
- **Workspace continuity:** Live 8-channel stream continues smoothly from `/devices?device=brainbit` into `/signal-lab?mode=eeg` without reconnecting.
- **Privacy / non-persistence controls:** Recording (`Record Local Session`) and JSON export (`Export JSON`) remain disabled on hardware EEG.

---

## 2. Official Verification of Removed Foam Padding

Based on BrainBit's official user manuals and accessory specifications (`brainbit.com` — *Headband Pro / BrainBit Foam Parts*):

- **What the foam is:** BrainBit supplies soft open-cell circular cushions (*BrainBit Foam Parts*, packaged in sets of 4 or 8) as an **optional headset accessory — not disposable shipping packaging**.
- **Intended official use:** BrainBit's user guide specifies two valid purposes for foam pads:
  1. Comfort cushioning around the electrode contact points to reduce physical pressure during longer sessions.
  2. **Moistened conduction** (`"slightly wet the reference and common sensors with water and place moist foam pads on the electrodes"`) when dry skin yields high impedance.
- **Why removing dry foam solved the `747 kΩ – 1.5 MΩ` / `Open` readings:** Dry foam is an electrical insulator. When dry foam sits across or partially overlaps the gold pogo-pin tips, it physically prevents metallic contact with scalp skin. Clearing the obstructing dry foam allowed all 8 gold sensors to contact the forehead (`REF`, `GND`, `Fp1`, `Fp2`) and scalp (`T3–T6`, `O1–O2`) directly, immediately bringing all 8 impedances down to `72–675 kΩ`.
- **Classroom Assembly Policy:** Keep the removed foam pads stored with the kit (do not throw them away). Use bare dry gold tips by default for quick classroom sessions, or apply foam pads **only** around the base collar / **lightly moistened with plain water** without ever interposing dry foam over the metallic contact tips.

---

## 3. Verified Acquisition vs. Validated Neurological Responses (Pending Functional Gates)

NeuroLab explicitly separates **verified signal acquisition** from **validated physiological/neurological responses**:

| Gate | Status | Evidence / Required Next Instructor Action |
| --- | --- | --- |
| 8-channel dry contact (`72–675 kΩ`) | ✅ **Verified physically** | All 8 channels within `<= 800 kΩ` nominal dry range after headset fit adjustment. |
| Sustained `254 Hz` BLE stream, Header state, `O2` identity, Signal Lab continuity, disabled recording/export | ✅ **Verified physically** | Confirmed in instructor testing on `http://localhost:5190/`. |
| Intentional blink response (`Fp1`/`Fp2`) | ⏳ **Pending physical confirmation** | Have subject blink 3–4 times intentionally during live `254 Hz` EEG; verify frontopolar `Fp1`/`Fp2` deflections without false ADC rail lockouts. |
| Eyes-Open vs. Eyes-Closed occipital (`O1`/`O2`) comparison | ⏳ **Pending physical confirmation** | With `60 Hz Notch` **ON** and `Band Channel` set to `O1` or `O2` (`358–531 kΩ`), record 10–15 s Eyes Open vs. 10–15 s Eyes Closed (`8–12 Hz` alpha share & peak Hz). Report raw comparison without claiming reliable alpha classification if individual reactivity varies. |
| `60 Hz` Notch Off/On filter verification under dry EEG | ⏳ **Pending physical confirmation** | Toggle `Notch (60 Hz)` OFF/ON on `http://localhost:5190/signal-lab?mode=eeg` and confirm hum attenuation / PSD suppression toggle. |
| Post-fit **STOP**, Reset, **Disconnect**, & **Reconnect** | ⏳ **Pending physical confirmation** | Trigger top-bar **STOP** during live stream -> confirm immediate halt & reload latch -> reset -> **Disconnect** -> **Connect BrainBit** -> manual restart. |

> **Pedagogical Guardrail:** Do **not** present BrainBit focus/relaxation indices or unverified individual alpha shifts as validated cognitive measurements or diagnostic indicators. Guided experiments remain deferred (`available: false`) until the four remaining physical checks above are executed on port `5190`.
