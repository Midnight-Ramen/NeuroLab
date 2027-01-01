# EEG-03: Instructor-Only Physical Acceptance Protocol (`BRAINBIT-01`)

> **Important Port Notice:** Do **NOT** open `localhost:5173` — an older UI process occupies port `5173` and shows `"Live EEG is coming soon"`. Always open the dedicated EEG-02/EEG-03 preview at:
> **`http://localhost:5190/devices?device=brainbit`** (or `http://127.0.0.1:5190/devices?device=brainbit`), then hard-refresh once (`Ctrl+Shift+R`).

**Safety & Privacy Constraints:** Instructor-only self-test. Zero cloud uploads, zero persistent physiological recording/export (`Record Local Session` and `Export JSON` must remain disabled), zero unvalidated attention/relaxation claims.

---

## Step 1 — Headset Fit & All-8 Contact Preparation

1. Turn on **only `BRAINBIT-01`** (`BB Pro`, `FW 1.11.0`). Seat forehead **`REF`**, **`GND`**, **`Fp1`**, **`Fp2`** flat against clean skin, then brush hair aside beneath **`T3/T4/T5/T6/O1/O2`** (`C3/C4` if central strap is attached) and gently press each dry gold comb against scalp skin.
2. Open `http://localhost:5190/devices?device=brainbit`, click **Connect BrainBit**, select **`BB Pro`**.
3. Verify the **Montage selector** matches physical assembly (`Standard (T3/T4)` or `Central Strap (C3/C4)`).
4. Click **Check Contact (Impedance)**, adjust loose electrodes if needed, then click **Stop Contact** once contact stabilizes (`<= 800 kΩ` good, `<= 2.0 MΩ` fair).
   - **Pass criterion:** Contact check displays actual `kΩ`/`MΩ` + measurement age; dry pins with open/high contact before adjustment update after re-seating.

---

## Step 2 — Sustained 250 Hz Acquisition, DC Offset Separation & Blink Check

1. Click **Start EEG** (note BrainBit hardware exits Contact mode during Signal streaming).
2. Observe for **>= 30 seconds** at `±150 µV` scale with **Center DC (display)** and **60 Hz Notch** enabled.
   - **Pass criteria:**
     - **Mode / Rate** reads **`signal · ~250.0 Hz`** (expected `~230–265 Hz`, no `~419 Hz` spike).
     - **Global Header pill** reads **`BrainBit (Live EEG)`** or **`BrainBit (Signal Artifact)`** (never `Disconnected` or `Signal Stale` while packets are arriving!).
     - Expanding **Advanced Diagnostics** shows realistic **Raw DC (`µV`)** (dry half-cell potentials in tens of thousands of `µV`) without false **`ADC Saturation`** unless exceeding `±380 mV`.
     - If an electrode was `"Open"` before fitting and now shows live brainwaves, contact shows **`Live (re-check)`** rather than permanently locking out the channel.
3. Blink intentionally 3–4 times cleanly:
   - **Pass criterion:** Clear frontopolar blink deflections appear on **`Fp1`** and **`Fp2`** waveforms cleanly without freezing acquisition.

---

## Step 3 — 60 Hz Filtering & Honest Channel Identity (`O1/O2`)

1. Click **Open Signal Lab** (verifying zero reconnection prompt and preserved headset stream).
2. Set **Band Channel** to **`O2`** (and test toggling to **`O1`** or a noisy channel).
   - **Pass criteria:**
     - Spectral plot header **always** matches the exact selected **`Band Channel`** (`O2` never silently turns into `T4` or `T6`).
     - If the selected channel is invalid, flat, unchecked, or `60 Hz` contaminated, band power is **paused/suppressed** with an explicit explanation and an optional manual **"Switch Band Channel to ..."** button, while the raw waveform remains visible for observation.
3. With **Notch (60 Hz)** **OFF** (if ambient mains hum `>= 35%`), verify `60 Hz interference` suppresses misleading `~94% Gamma`; toggle **Notch (60 Hz)** **ON** and verify `60 Hz` suppression drops and valid PSD resumes cleanly.

---

## Step 4 — Eyes Open vs Eyes Closed Comparison (`O1` / `O2` When Valid)

1. Confirm **`O1`** or **`O2`** shows valid quality (no open-channel/drift/60 Hz suppression) and **Notch (60 Hz)** is **ON**.
2. Keep **eyes open** looking steadily at a neutral target for **~10–15 seconds**; note occipital **`8–12 Hz` Alpha** share and peak frequency.
3. Close eyes gently while staying still (minimizing jaw clench) for **~10–15 seconds**; note occipital **`8–12 Hz` Alpha** share and peak frequency vs eyes-open baseline.
4. *(Record observed values verbatim—if motion/contact prevents clean alpha reactivity, report inconclusive rather than tuning thresholds or claiming detection.)*

---

## Step 5 — STOP Latch, Route Continuity, Disconnect & Reconnect

1. Click red **STOP** button in the top bar while EEG is running:
   - **Pass criterion:** BrainBit halts immediately (`Stopped`), `Start EEG` stays inhibited, and reload/navigation keeps `STOP` latched until manual reset.
2. Reset **STOP**, restart EEG manually, confirm **`Record Local Session`** and **`Export JSON`** remain disabled on hardware BrainBit.
3. Return to `/devices?device=brainbit`, click **Disconnect**, then click **Connect BrainBit** again and **Start EEG** once more to verify clean GATT teardown and recovery.
