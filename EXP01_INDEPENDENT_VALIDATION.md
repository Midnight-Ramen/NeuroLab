# EXP-01: Independent Educational, Timing & Physical Validation Report

**Audited Branch / PR:** `feat/exp-01-guided-experiments` · [Draft PR #25](https://github.com/Midnight-Ramen/NeuroLab/pull/25)  
**Exact Audited Commit:** `35a04e2696455ac8f8f5d046364dae4fa13de013`  
**Validation Review Branch:** `review/exp-01-validation` (zero implementation edits; code preserved cleanly)  
**Live Preview for Instructor Physical Check:** `http://localhost:5194/experiments` (start BrainBit at `http://localhost:5194/devices?device=brainbit`)  
**Verdict:** **EDUCATIONAL SOFTWARE `GREEN` (with 1 minor STOP timer ref defect & `15–20 s` hardware window recommendation) · PHYSICAL BRAINBIT EXP-01 `YELLOW` (Pending Instructor Execution Below)**

---

## 1. Educational & First-Time K–12 Student Review

### What Works Well
- **Clear non-diagnostic framing:** `Experiment 1` opens with a concise two-sentence paragraph that explicitly states measurements stay temporary and *do not measure attention, intelligence, or relaxation*.
- **Intuitive visual feedback:** All three experiments (`AlphaWavesExperiment`, `BlinksArtifactsExperiment`, `BrainVsMuscleExperiment`) display clear progress indicators (`Step 1..3 of 3`), prominent `<Badge variant="simulated">Synthetic Preview Data</Badge>` vs hardware source chips, dark-background high-contrast SVG traces, and ungraded reflection questions with immediate conceptual explanations.
- **Safety & privacy preservation:** Zero `localStorage` biosignal persistence, zero network telemetry (`externalRequests: []`), zero physical hardware output actuation, and read-only `Brain vs. Muscle` hardware demo completely hidden unless `VITE_INSTRUCTOR_EMG === '1'`.

### Discovered Educational Friction & Code Findings
| Severity | Finding | Exact Location & Detail | Recommended Follow-Up (`EXP-02`) |
| --- | --- | --- | --- |
| **P1 — Defect** | **`AlphaWavesExperiment` STOP mid-stage timer ref leak** | [`AlphaWavesExperiment.tsx#L98-L103`](src/features/experiments/components/AlphaWavesExperiment.tsx#L98-L103): when `isStopped` turns `true` during `eyes-open`/`eyes-closed`, `useEffect` calls `setPhase('ready')` & `setSecondsLeft(0)` **without** resetting `phaseStateRef.current.stage = 'ready'`. The `120 ms` interval still reaches `remainingMs <= 0` when `endsAt` elapses and appends an `Inconclusive` trial (due to `!phaseStateRef.current.isStopped`). | Set `phaseStateRef.current.stage = 'ready'` and clear `pendingOpen` cleanly inside the `isStopped` effect. |
| **P1 — Window & Welch Sampling** | **`3 s` / `6 s` / `12 s` stages all analyze only the trailing `2.048 s` (`512` samples)** | [`AlphaWavesExperiment.tsx#L121-L133`](src/features/experiments/components/AlphaWavesExperiment.tsx#L121-L133) reads `buf.toArray(512)` at the end of the countdown regardless of chosen timer (`3 s`, `6 s`, or `12 s`). At `250 Hz`, `512` samples yields `2.048 s` (`3` overlapping `256`-pt Welch segments, `~0.98 Hz` resolution), discarding the earlier `4–10 s`. | Label `3 s` **"Quick Simulation Only"**. For live BrainBit hardware, accumulate samples over **`15–20 s`** (skipping the first `2 s` eyelid-closure transient and averaging `13–18 s` = `25–35` overlapping segments, or `512`-pt `~0.49 Hz` resolution). |
| **P1 — UX** | **No inline `Start EEG` / `Check Contact` trigger inside `AlphaWavesExperiment`** | If an instructor connects `BRAINBIT-01` in `/devices`, switches to `/experiments`, and forgets to press `Start EEG` (or resets `STOP`), `AlphaWavesExperiment` shows `Inconclusive: signal paused or stale` with no inline button to resume the headset stream. | Add an inline `"Start BrainBit Stream"` button when `connectionState === 'connected'` and `mode === 'idle'`. |
| **P2 — Chart** | **Comparison SVG omits `Eyes Open` absolute µV² marker** | [`AlphaWavesExperiment.tsx#L494-L535`](src/features/experiments/components/AlphaWavesExperiment.tsx#L494-L535) draws side-by-side bars for *relative alpha %* (`Open` vs `Closed`), but plots a green dot for *Closed* absolute µV² only (`Open` absolute µV² appears only in the table & summary card). | Plot paired `Open` vs `Closed` bars or two aligned small charts (one for `%`, one for `µV²`). |
| **P2 — Shell / Labeling** | **`Fp1 (Sim)` parenthetical & Header `OUTPUT Virtual LED`** | Students without BrainBit see `Fp1 (Sim) (Left Forehead)` (nested parentheses) and the global Header (`Header.tsx`, Codex-owned) still displays `OUTPUT Virtual LED` during read-only EEG experiments. | Simplify simulated label to `Fp1 — Left Forehead (Simulated)` and suppress unrelated `OUTPUT` badge on read-only EEG views in Codex's shell pass. |

---

## 2. Channel Selection, Timing, Filtering & Quality Audit Verification

- **Live Channel Mapping ([`experimentCalculations.ts`](src/features/experiments/experimentCalculations.ts)):** Confirmed distinct mapping (`getExperimentChannelMap(true)` -> `Fp1=7, Fp2=3, O1=6, O2=0`; `getExperimentChannelMap(false)` -> `Fp1=0, Fp2=1, O1=4, O2=5`). Selecting `O1` or `O2` updates `signalRuntime.brainBit.setAnalysisChannelIndex(...)` cleanly and never silently substitutes another channel.
- **Window Adequacy Assessment (`3 s` / `6 s` / `12 s`):**
  - **`3 s`:** **Inadequate** for real physical EEG (blink/closure transient `~1–2 s` consumes most of the window); valid only for synthetic previews and rapid E2E checks.
  - **`6 s`:** **Marginally adequate** if eyelid settling is clean, but current `512`-sample (`2.048 s`) end-crop underutilizes the window.
  - **`12 s`:** Currently the best physical test setting on `EXP-01`, **though full-window accumulation over `15–20 s` is recommended** for classroom BrainBit consistency.
- **Inconclusive Handling & No Mental-State Claims:** Verified `evaluateAlphaTrialValidity` flags `< 256` samples, stale `> 750 ms`, synthetic `'poor'`/`'no-contact'`, and hardware `validForCalculations === false` (open contact, `60 Hz` hum without notch, flatline, drift, ADC saturation). Zero attention, intelligence, relaxation, or diagnostic claims anywhere in copy or outputs.
- **Distinguished Simulated vs. Hardware Signals:** `<Badge variant="simulated">Synthetic Preview Data</Badge>` renders cleanly whenever simulated, switching automatically to `<Badge variant="connected">BrainBit Pro ...</Badge>` when BrainBit is connected.

---

## 3. Instructor Physical Test Guide (`BRAINBIT-01` on `http://localhost:5194/`)

> **Pre-step:** Keep only **`BRAINBIT-01`** powered on (clear dry foam off the gold pogo tips). Open **`http://localhost:5194/devices?device=brainbit`** -> **Connect BrainBit** -> **Check Contact** (verify valid `O1`/`O2`/`Fp1`/`Fp2` kΩ) -> **Stop Contact** -> **Start EEG** (~250 Hz). Do **not** refresh the page after starting (navigating via the left sidebar keeps the BLE session alive!).

### Test A — Experiment 1: `Exploring Alpha Waves`
1. Click **Experiments** in the left sidebar -> select **Exploring Alpha Waves (Eyes Open vs Eyes Closed)** -> **Launch Guided Experiment**.
2. Confirm top badge shows **`BrainBit Pro ... · O2`** (NOT `Synthetic Preview Data`). Toggle between **`O1`** and **`O2`** and verify contact impedance matches `/devices`.
3. Select **Stage timer: `12 s (Extended)`**.
4. Click **Start Eyes Open**, look steadily at a dot on the screen for 12 s. Note captured `Relative %` and `Absolute µV²`.
5. Click **Start Eyes Closed**, gently close eyes (relaxed jaw) for 12 s. Inspect Trial 1 in the bar chart & table (observe whether qualitative alpha shift appears; do not claim quantitative diagnostic reactivity on dry 2 s windows).
6. Repeat **Trial 2**. Then deliberately lift **`O2`** slightly off hair/scalp during capture to verify NeuroLab marks Trial 3 **`Inconclusive`** cleanly!
7. Start an Eyes Open timer and press the top-right red **STOP** button mid-stage: confirm immediate hardware stop and banner alert *(note whether the minor `phaseStateRef` end-of-timer callback appends an `Inconclusive` row cleanly per Finding #1)*. Reset STOP, return to `/devices` -> **Disconnect**, reconnect, and restart manually.

### Test B — Experiment 2: `Blinks and Electrical Artifacts`
1. Return to `/devices` -> ensure **Start EEG** is active -> open **Experiments -> Blinks and Electrical Artifacts -> Launch Guided Experiment**.
2. Confirm **`Fp1 (Left Forehead)`**, **`Fp2 (Right Forehead)`**, and **`O1 (Back Reference)`** traces update live over 3 s windows along with contact indicators.
3. With **`1. Stillness`**, sit still and click **Capture Stage Snapshot**.
4. Select **`2. Intentional Blinking`**, perform 3–4 relaxed blinks within ~3 s, and click **Capture Stage Snapshot** — confirm `Fp1`/`Fp2` show noticeably larger `µVpp` deflections than `O1`.
5. Select **`3. Movement & Noise`**, uncheck **`60 Hz Notch Filter`** briefly during a mild jaw clench or light temple movement (or hum exposure), observe raw hum/noise change, toggle **`60 Hz Notch Filter`** back **ON**, and verify Snapshot table + reflection check stay strictly temporary in memory.
