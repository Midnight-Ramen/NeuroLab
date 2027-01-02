# Design Proposal — NeuroHand Lab: Virtual EMG Prosthetic Hand

**Milestone:** Post-RC3 / Educational Milestone (`SIM-02 / EXP-02`)  
**Status:** Design & Architecture Proposal (**No Code Implemented Yet**)  
**Constraints Respected:** `AGENTS.md` Rules 1–37 (`SafetyManager` singleton, strict `common/`/`services/` import boundaries, zero `@neurosity`/`OpenCV`/`Sight2Motion` code copying, default-disabled physical outputs, battery isolation, `0` cloud uploads, Three.js kept gated/optional).

---

## 1. Pedagogical Goal & Target Audience (K–12)

Transform EMG envelope control from abstract numbers into an intuitive **virtual prosthetic engineering sandbox** where students investigate:
1. **Signal-to-Intent Mapping:** Why forearm EMG amplitude (`0–1023` envelope -> `0..1` normalized activation) must be calibrated (`rest` noise floor vs. comfortable `flex` target) before driving a multi-finger prosthetic hand.
2. **Engineering Trade-offs (Latency, Deadband, Hysteresis & Fatigue):** How low-threshold triggers open/close easily but risk false grabs, while overly high thresholds cause muscle fatigue (`"normalized activation"` is **not** calibrated Newton force).
3. **Human-Centered Assistive Design:** Grasping fragile vs. rigid virtual objects cleanly (`soft cup` vs. `solid cube`) without crushing or dropping them!

---

## 2. Architecture & Strict Boundaries (`AGENTS.md`)

- **Feature Self-Containment (Rule 14):** Implement inside a dedicated module (e.g., `src/features/simulator/` extension for the locked `neuroprosthetics` slot or `src/features/neurohand/`) importing **only** from `@/common/`, `@/app/providers/`, and `@/services/`. Never import from `features/experiments/` or `features/devices/`.
- **Clean Graphics Decision (Rule 23 + Low-End Chromebook Readiness):**
  - Notice `Three.js` / `@react-three/fiber` is currently **not installed** and adds WebGL memory/context-loss failure risks on low-end K–12 laptops (as previously seen in Phase 2A audits).
  - **Recommended Renderer:** Lightweight **2D/2.5D articulated SVG Canvas Hand** (`<svg>` with smooth CSS/path joint transforms for Thumb + Index + Middle + Ring + Pinky + Tendon activation gauges + Virtual Target Object compression state). Works across all school Chromebooks/Chrome at 60 FPS with `0` extra bundle weight and instant deterministic unit/Playwright testability (`aria-label` states on joints & objects!). Reserve `Three.js` as a future optional view only if explicitly authorized later.
- **Zero Sight2Motion Code (Rule 25):** All kinematics, control loops, SVG art, and calibration UI authored cleanly from scratch.

---

## 3. Input Modes, Calibration & Safety Interlocks

| Input Mode | Activation & Auth Rules | Behavior on Loss / `STOP` |
| --- | --- | --- |
| **Synthetic EMG Practice (Default — Zero Hardware Required)** | Driven cleanly by `SyntheticEMGProvider` presets (`Rest`, `Gentle`, `Flex`, `Burst Cycle`, + interactive contraction slider + local `CalibrationWizard`) with prominent `<Badge variant="simulated">Synthetic Preview Data</Badge>`. | Signal dropout (`> 750 ms`) or `STOP` immediately returns fingers to safe neutral `Open (0%)` rest pose. |
| **Instructor-Only `Spiker:bit` Demo (Optional)** | Strictly gated behind `instructorEmgEnabled()` (or future classroom-authenticated `NL-SB-EMG` firmware), `signalRuntime.getEmgSource() === 'spikerbit'`, valid hardware `CalibrationProfile` identity (`profile === telemetry.calibration.emg && profile.isSimulated === false`), and `SIGNAL_MAX_AGE_MS = 750 ms` freshness. | **Virtual Hand Only** (no physical servo/LED arming permitted in `NeuroHand Lab`); `STOP`, disconnect, or stale packet immediately opens fingers to `0%` rest and pauses until explicit user resume. Reconnecting never auto-resumes. |

---

## 4. Virtual Prosthetic Control Law (`NeuroHandController.ts`)

1. **Pure Signal Conditioning & Safety Deadband:**
   - Consumes calibrated normalized EMG activation $a \in [0, 1]$ from `SignalSessionService` (hardware or synthetic).
   - **Rest Deadband ($d_{\text{rest}} \approx 0.12$):** Activations below rest noise clamp cleanly to `0%` grip so fingers never twitch at rest.
2. **Three Selectable Classroom Control Modes:**
   - **Mode 1 — Proportional Power Grip (All 5 Fingers):** Grip target $g = \operatorname{clamp}((a - d_{\text{rest}}) / (1 - d_{\text{rest}}), 0, 1)$ drives flexion from `0°` (open) to `90°` (closed), rate-limited visually so sudden EMG spikes glide naturally without hiding instantaneous safety stops (`SafetyManager` `STOP` snaps directly to `0°`).
   - **Mode 2 — Threshold Toggle / Latch (`Flex-to-Grasp, Relax, Flex-to-Release`):** Uses `ThresholdHysteresis` (`high = 0.45`, `low = 0.25`) so students don't need to strain muscles holding a heavy squeeze! Teaches the exact ergonomic engineering pattern used in real myoelectric prostheses.
   - **Mode 3 — Precision Pinch vs. Full Fist Target Practice:** Two comfortable effort bands (`Gentle Zone: 25–55%` -> Thumb-Index Precision Pinch to hold a fragile virtual cup; `Strong Zone: > 65%` -> Warning `"Over-squeeze! Drop back into Green Zone"`!).
3. **Interactive Grasp Challenge:**
   - **Task 1 (`Pick & Hold Cup`):** Hold activation smoothly inside the `30–60%` target band for `2.0 s` without over-squeezing (`> 75%` triggers soft `"Cup Slip / Over-force warning"`, teaching modulation over raw strength!).
   - **Task 2 (`Relax & Release`):** Drop below release threshold cleanly (`<= 20%`) to set the object down intact.

---

## 5. UX Integration & Acceptance Gates

- **Minimalistic Student Workspace:** Clear 2-column layout (Left: large interactive prosthetic hand + object grasp stage + safety/STOP notice; Right: concise 3-step mode/calibration/target controls + live EMG bar + ungraded reflection card). Advanced numbers (`µV`, `RMS`, threshold ratios) stay tucked inside a collapsed `"Engineering Metrics"` disclosure.
- **Unlocks `/simulator` `NeuroProsthetics` Card:** Replaces `"Coming soon"` with a live `Preview` badge while sharing `Experiments` links seamlessly.
- **Verification Plan (`Phase Acceptance`):**
  1. Unit tests (`NeuroHandController.test.ts`): deadband zeroing, hysteresis latch state machine, precision zone bounds, immediate `STOP`/stale reset, calibration source isolation.
  2. Playwright E2E (`1366x768`, `1600x900`, `1920x1080`): synthetic preset progression (`Rest -> Gentle Cup Hold -> Release`), overload feedback, STOP latch reset, zero external requests, `0` horizontal overflow, 60 s bounded memory check.
  3. Instructor-only `Spiker:bit` bench validation (battery isolation, zero hardware persistence, no automatic resume).
