# EXP-01: Guided Neuroscience Experiments — Verification Report

**Branch:** `feat/exp-01-guided-experiments` (branched cleanly from verified RC2 checkpoint `e2c4136af3c1d7b70561e24193dea9743b5044fe`)  
**Scope Ownership:** Strictly scoped inside `src/features/experiments/`, dedicated tests, and `docs/exp01/` screenshots (`0` edits to `src/features/shell/`, `AppRouter`, `SignalLab`, `CodeStudio`, `GameStudio`, or global theme styling so Codex layout/UX redesign merges cleanly without conflicts).  
**Status:** **SOFTWARE & SIMULATED VERIFICATION PASSED (`GREEN` for Draft PR / Review; live hardware testing in Experiments optional/deferred to instructor bench)**

---

## 1. Implemented Guided Experiments (`src/features/experiments/`)

| Experiment | Key Features Verified | Synthetic & Hardware Behavior |
| --- | --- | --- |
| **1. Exploring Alpha Waves** (`AlphaWavesExperiment.tsx`) | One-paragraph explanation (explicitly stating no measurement of attention, intelligence, or relaxation); valid `O1`/`O2` channel selector; timed `Eyes Open` & `Eyes Closed` stages (`3/6/12 s`); compares **both relative (`%`) and absolute (`µV²`) alpha power** (`8–12 Hz`) via audited Welch PSD; multi-trial repeat chart + table; explicit **`Inconclusive`** reporting on poor contact / loose sensor / `60 Hz` hum / paused or stale stream; non-graded reflection check. | Uses `SyntheticEEGProvider` (`O1`/`O2` indices `4`/`5`, switching `beta-focused` <-> `alpha-relaxed`) or live `BrainBitProvider` (`O1`/`O2` SDK indices `6`/`0` + `validForCalculations`). Temporary React state only. |
| **2. Blinks and Electrical Artifacts** (`BlinksArtifactsExperiment.tsx`) | Guides observing forehead **`Fp1` / `Fp2`** alongside posterior **`O1`** (`750`-sample `3.0 s` live traces); compares **Stillness**, **Intentional Blinking** (`97.2` / `95.7 µVpp` frontal deflection vs `60.5 µVpp` `O1` in synthetic verification), and **Movement & Noise** (`loose-contact` + `60 Hz Notch Filter` toggle); displays contact quality indicators & temporary snapshot table; explains artifacts vs cortical EEG; reflection check. | Maps `Fp1/Fp2` to `ch[0]/[1]` in simulation (`+45 µV` frontal bell) and SDK `ch[7]/[3]` on BrainBit; toggles notch filter cleanly on active source. |
| **3. Brain vs. Muscle** (`BrainVsMuscleExperiment.tsx`) | Interactive side-by-side comparison of **EEG (`~10–80 µV` brain rhythms)** vs **EMG (`0–1023` fast muscle envelope)**; explains neuroengineering applications; **Simulated EMG Practice** (`Rest`, `Gentle`, `Strong Flex`, `Burst Cycle`) + **Authorized Instructor-Only Spiker:bit Read-Only Demo** (`instructorEmgEnabled()` gated, completely absent in standard builds); interactive **Virtual LED & Virtual Servo (`0°–180°`) Challenge** halted immediately on `SafetyManager` `STOP`; reflection check. | Standard student builds keep instructor Spiker:bit button hidden; zero physical output arming or commands; zero persistent recording. |

---

## 2. Independent Software, DSP & Privacy Verification

| Check | Scope / Command | Result |
| --- | --- | --- |
| Known synthetic frequency accuracy | [`experiments-guided.test.ts`](src/tests/unit/experiments-guided.test.ts) (`analyzeChannelAlphaWindow`, `evaluateAlphaTrialValidity`, `summarizeAlphaTrials`, `getExperimentChannelMap`, `computePeakToPeakUv`) | **PASSED (`5/5`)**: pure `10 Hz` `20 µV` sine -> `peakFreqHz` `9.8 Hz`, relative alpha `> 75%`, absolute alpha `150–230 µV²`; `20 Hz` beta -> `< 10%`, `< 5 µV²`; simulated Eyes Closed > Eyes Open; `eye-blink` `Fp1 > O1`; `Inconclusive` gate triggered cleanly on stale/poor channels. |
| TypeScript & ESLint | `npm.cmd run type-check && npm.cmd run lint` | **PASSED (`0` errors, `0` warnings)** |
| Full Vitest suite | `npm.cmd test` | **PASSED (`19` files, `109/109` tests)** |
| Phase 2 Scientific & UI Audit Unit | `npm.cmd run test:audit:unit` (`D01–D04` untouched in `SignalProcessing.ts`) | **PASSED (`2` files, `36/36` tests, D01 `3.31e-13`, D02 `1.33e-15`)** |
| Production build | `npm.cmd run build` | **PASSED (`1719` modules transformed cleanly)** |
| Dependency audit | `npm.cmd audit --audit-level=moderate` | **PASSED (`found 0 vulnerabilities`)** |
| Playwright E2E across 3 viewports (`5193`) | `experiments-guided`, `brainbit`, `student`, `navigation`, `signal-lab`, `project-persistence` @ `1366x768`, `1600x900`, `1920x1080` | **PASSED (`36/36`)**: zero horizontal overflow, zero external network requests (`externalRequests: []`), STOP resets virtual challenge cleanly, Trial 2 loose-contact marks `Inconclusive`. |

---

## 3. Visual Evidence (`1366×768`)

- Catalog (`docs/exp01/catalog.png`)
- Experiment 1 — Exploring Alpha Waves (`docs/exp01/exp1-alpha.png`: Trial 1 `O2` `14.6% -> 97.2%` relative / `22.98 -> 1187.98 µV²` absolute, bar chart + metrics)
- Experiment 2 — Blinks & Electrical Artifacts (`docs/exp01/exp2-blinks.png`: `Fp1 97.2 µVpp` / `Fp2 95.7 µVpp` frontal blink vs `O1 60.5 µVpp`)
- Experiment 3 — Brain vs. Muscle (`docs/exp01/exp3-brain-muscle.png`: dual EEG/EMG waveforms, `Virtual LED: GREEN ON`, `Virtual Servo: 103°`)

---

## 4. Preserved Gates & Coordination Notes

- **Feature Isolation:** All UI components stay self-contained inside `src/features/experiments/` (Architecture Rule 14 — imports only from `common/`, `app/providers/`, and `services/`). Zero edits to `src/features/shell/`, global styles, `SignalProcessing.ts`, `BrainBitProvider.ts`, `SpikerBitProvider.ts`, or firmware.
- **Safety & Privacy:** All measurements stay ephemeral in React state (zero `localStorage` biosignal persistence, zero network uploads); zero physical output activation; `@neurosdk2/websdk@1.0.1` redistribution gate maintained; no merge to `main` or deployment.
