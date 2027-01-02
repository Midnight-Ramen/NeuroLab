# EEG-03: Proposal for First Three Guided Student Experiments

**Status:** Pedagogical & Architectural Proposal (**Do Not Implement Yet** — gated behind completion of `EEG-03` physical acceptance checks on `BRAINBIT-01` and RC2 readiness coordination)

---

## Shared Student Design Principles

- **Hardware Optional (`Synthetic Fallback`):** Every experiment supports synthetic preview data (clearly badged `Synthetic`) when hardware is unavailable or disconnected, while supporting live 8-channel `BRAINBIT-01` hardware when connected.
- **No Unvalidated Mental-State Claims:** Experiments never display proprietary focus/relaxation scores, letter grades, or medical claims. Students observe measurable waveform amplitude (`µV`), contact impedance (`kΩ`/`MΩ`), `60 Hz` filtering, and Welch relative PSD (`delta–gamma`) on explicitly labeled electrodes.
- **Safety, Freshness & Privacy First:** Hardware streams remain local and non-persistent (`Record Local Session` and `Export JSON` disabled on BrainBit), `Band Channel` never silently substitutes another channel on quality failure, and emergency `STOP` inhibits outputs immediately.

---

## Experiment 1 — `Exploring Alpha Waves: Eyes Open vs. Eyes Closed`

*(Updates the deferred `exp-eyes-open-closed` placeholder once unlocked)*

- **Grade Level / Time:** Beginner · ~25 min
- **Core Question:** *How does visual input affect posterior (`O1` / `O2`) electrical rhythms in the `8–12 Hz` alpha band?*
- **Montage & Channel Focus:**
  - Montage: Standard (`Fp1, Fp2, T3, T4, T5, T6, O1, O2`) or Central Strap (`C3/C4`).
  - Target channels: Occipital **`O1` / `O2`** for spectral comparison, plus forehead **`REF / GND`**.
- **Built-in Readiness Gate (Before Trials Start):**
  1. Verify `O1` or `O2` packet freshness (`<= 750 ms`), active channel check, and valid contact/signal status (`validForCalculations === true` — suppresses PSD and guides reseating if open, `60 Hz`-contaminated, or drifting).
  2. Recommend **Notch (`60 Hz`) ON** and `±150 µV` display scale.
- **Structured Student Flow:**
  1. **Phase A (15 s Baseline — Eyes Open):** Look calmly at a fixed neutral dot; record snapshot summary (non-identifying aggregate band share only: relative `8–12 Hz` alpha % and peak Hz in memory for session comparison, never persisted/uploaded).
  2. **Phase B (15 s Rest — Eyes Closed):** Close eyes gently with relaxed jaw (instructors note jaw clenching introduces high-frequency EMG). Compare in-memory Eyes-Open vs. Eyes-Closed `O1`/`O2` relative spectrum side-by-side.
  3. **Synthesis Prompts:** Discuss why some individuals show a pronounced `~10 Hz` alpha peak while others show modest shifts (individual physiology, drowsiness, scalp contact), reinforcing scientific humility vs simplistic `"focus/relaxation"` meters.

---

## Experiment 2 — `Blinking and EEG Artifacts`

- **Grade Level / Time:** Beginner · ~20 min
- **Core Question:** *How can we tell eye blinks, jaw clenches, and wall-power `60 Hz` hum apart from underlying brain activity?*
- **Montage & Channel Focus:**
  - Primary observation: Frontopolar **`Fp1` / `Fp2`** (strongest ocular dipole deflection near the eyes) vs. Posterior **`O1` / `O2`** and Temporal **`T3` / `T4`** (`C3/C4`).
- **Structured Student Flow:**
  1. **Stationary Quiet Baseline (10 s):** Keep eyes steady without blinking; observe baseline trace amplitude (`±150 µV` vs `±300 µV`) and inspect **Raw DC vs. Conditioned AC** diagnostics (teaching why dry electrodes carry tens of millivolts of DC offset while cortical oscillations are microvolts).
  2. **Intentional Blink Trial (3 single blinks):** Observe large slow deflections peaking on **`Fp1`/`Fp2`** and attenuating posteriorly toward **`O1`/`O2`**, verifying that blinks do **not** falsely indicate cortical pathology or hardware failure.
  3. **Muscle Tension & Mains Interference Contrast:** Briefly grit teeth cleanly -> observe broadband high-frequency EMG bursts across temporal channels; toggle **Notch (`60 Hz`)** Off/On -> watch how mains hum triggers `SignalLab` / `BrainBitPanel` **quality suppression** (pausing misleading `~94% Gamma` readout while keeping the raw trace visible for inspection!).
- **Assessment Takeaway:** Teaches students the engineering concept of **signal-to-noise ratio (SNR)** and why NeuroLab gates downstream control/spectral outputs when channels contain artifacts.

---

## Experiment 3 — `Exploring Electrode Locations and Signal Quality`

- **Grade Level / Time:** Beginner · ~20 min
- **Core Question:** *Why does electrode placement, forehead reference contact, and skin-to-metal coupling determine EEG signal quality?*
- **Montage & Channel Focus:**
  - Interactive overhead **10–20 BrainBit Headband Pro Diagram** switching between **Standard (`T3/T4`)** and **Central Strap (`C3/C4`)**, plus **All 8** vs **6-Channel (`No C3/C4`)** presets.
- **Structured Student Flow:**
  1. **Assembly & Anatomy Discovery:** Click each site on the overhead SVG map (`Fp1/Fp2` prefrontal, `T3/T4` temporal or `C3/C4` central motor strip, `T5/T6` temporo-parietal, `O1/O2` visual cortex, plus **`REF/GND`**). Notice why the SDK firmware reads fixed indices (`ch[5]` / `ch[1]`) while manual montage selection relabels `T3/T4` <-> `C3/C4`.
  2. **Dry Contact Lab:** Run **Check Contact** -> inspect live `kΩ`/`MΩ` values against NeuroLab's dry BrainBit rubric (`<= 800 kΩ` Good, `<= 2.0 MΩ` Fair, `> 4 MΩ` Open). Demonstrate what happens when hair sits under an occipital comb or when dry foam cushions obstruct gold pogo tips vs. bare dry gold pin contact on parted hair/skin.
  3. **Partial-Channel Resilience Check:** Selectively exclude 1–2 noisy channels (or click **6-Ch Preset**) and verify that valid remaining channels continue operating cleanly while excluded channels stay clearly marked (`Inactive by selection`) and omitted from Welch calculations.

---

## 4. Gating Checklist Before Implementation Branch

1. Complete remaining physical `BRAINBIT-01` wrap-up checks (blink deflection, Eyes Open vs. Eyes Closed raw observations on `O1`/`O2`, Notch toggle, STOP/Disconnect/Reconnect) in `EEG03_FINAL_PHYSICAL_ACCEPTANCE.md`.
2. Adopt PR #21 (`a96c53b`) cleanly onto integration baseline after Codex coordination.
3. Implement only inside a dedicated student-experiments milestone branch with synthetic simulation support for all 3 activities and Playwright coverage at `1366x768`, `1600x900`, and `1920x1080`.
