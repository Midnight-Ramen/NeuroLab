# NeuroLab RC2 — Independent Acceptance Report & Student UX Backlog

**Target Branch / PR:** `feat/rc2-unified` · [Draft PR #24](https://github.com/Midnight-Ramen/NeuroLab/pull/24)  
**Exact Audited Commit:** `e2c4136af3c1d7b70561e24193dea9743b5044fe`  
**Review Branch:** `review/rc2-final-acceptance` (documentation-only report; implementation code unmodified)  
**Active Instructor Preview:** `http://127.0.0.1:4173/` (`VITE_INSTRUCTOR_EMG=1`, `VITE_GAME03` unset; port `5190` EEG bench preserved separately)  
**Independent Verdict:** **SOFTWARE GREEN · INTEGRATED HARDWARE `YELLOW` (Pending Instructor Physical Checklist Below)**

---

## 1. Priority 1 — Independent Software & Integration Verification (`PASS`)

### A. Component Preservation & Provenance Integrity
- **BrainBit (`EEG-03`):** `git diff --stat bd5d9ca..e2c4136` confirms **zero edits** to [`BrainBitProvider.ts`](src/services/signals/BrainBitProvider.ts), `src/services/signals/brainbit/*` (including `brainbitDsp.ts`, `brainbitMontages.ts`, `eegQualityDiagnostics.ts`), `SignalProcessing.ts` (`D01–D04`), and `vite.websdkPlugin.ts`.
- **SDK & Dependencies:** `@neurosdk2/websdk@1.0.1` (`sha512-vPiGp75/...`) lockfile entry is byte-for-byte identical (`SDK_LOCK_MATCH=true`) to accepted `74238a4`; `blockly@13.5.1` and `jsdom@31.3.0` pass `npm audit` with **`0` vulnerabilities**.
- **Firmware Integrity:** `firmware/spikerbit/` unchanged (`neurolab-emg-open-readonly.hex` `SHA-256: 6a7e8f92f426f98f46515f0671668aea6383d07ee5623494ce3c534a846b527f`).
- **Privacy & Security Gates:** Recording and JSON export remain disabled on hardware BrainBit; `Vite` default builds keep `NL-SB-EMG-OPEN` blocked; `VITE_GAME03` is unset on `127.0.0.1:4173/` (verified: `live` option is hidden in Game Studio, and [`EmgPreflight.ts`](src/services/games/EmgPreflight.ts) rejects `OPEN` firmware); zero private NeuroJump assets exist in this repo.

### B. SignalRuntime, Device Switching, Calibration Ownership & Studio Integration
- **Mutual Hardware Exclusion & Clean Switch ([`SignalRuntime.ts`](src/services/signals/SignalRuntime.ts)):** Switching to `brainbit` stops `spikerBit` + synthetic EEG and calls `signalSessionService.resetToIdle()`; switching to `spikerbit` stops `brainBit` + synthetic EEG/EMG and resets idle cleanly; clicking `Simulation` in [`DevicesPage.tsx`](src/features/devices/DevicesPage.tsx) resets both sources to `'synthetic'`. Selecting the same source preserves an active stream (`rc2-runtime.test.ts`).
- **Calibration Isolation ([`SignalSessionService.ts`](src/services/signals/SignalSessionService.ts)):** Hardware telemetry carries in-memory `hardwareCalibration` strictly separate from synthetic `calibrationStore` (`sourceKind === 'hardware' ? { eeg: null, emg: input.hardwareCalibration ?? null } : calibrationStore.getSnapshot()`).
- **Blockly (`Code Studio`), `Game Studio`, `Simulator` & `ProjectStorage`:**
  - [`Runner.ts`](src/services/programming/Runner.ts) & [`Frame.ts`](src/services/programming/Frame.ts) cancel cleanly on `SafetyManager` `STOP`, tab hide, or signal loss, isolate live Spiker:bit (`!calibration` or `!streaming` -> `null`), reject ambiguous BrainBit + Code Studio frames cleanly, and smooth only display visuals (`Preview.tsx`) rather than runner control truth.
  - [`InputMapper.ts`](src/services/games/InputMapper.ts) rejects synthetic features when either hardware source is active, blocking stale synthetic leakage into games.
  - [`ProjectStorage.ts`](src/services/project/ProjectStorage.ts) validates `version === 1` and `parseProgram(programXml)` before importing local Blockly projects.

### C. Independently Reproduced Verification Results (`e2c4136af3c1d7b70561e24193dea9743b5044fe`)

| Check | Environment | Observed Result |
| --- | --- | --- |
| Clean install (`npm ci --no-audit --no-fund`) | Windows Node `24.23.0` (`wt-rc2-review`) | **PASSED** (`266` packages) |
| Security audit (`npm audit --audit-level=moderate`) | Windows Node `24.23.0` | **PASSED (`found 0 vulnerabilities`)** |
| TypeScript (`npm run type-check`) & ESLint (`npm run lint`) | Windows Node `24.23.0` | **PASSED** (`0` errors, `0` warnings) |
| Vitest unit & integration (`npm test`) | Windows Node `24.23.0` | **PASSED** (`18` files, **`104/104`** tests) |
| Phase 2 Audit Unit (`npm run test:audit:unit`) | Windows Node `24.23.0` | **PASSED** (`2` files, **`36/36`**, `D01 3.31e-13`, `D02 1.33e-15`) |
| Production build (`npm run build`) | Windows Node `24.23.0` | **PASSED** (`1711` modules, `4.71 s`) |
| Isolated instructor Playwright (`5188`, `VITE_INSTRUCTOR_EMG=1`) | Windows Chrome (`1366`/`1600`/`1920`) | **PASSED (`15/15`)** (`spikerbit` + `queued-output`) |
| RC2 Preview Playwright (`127.0.0.1:4173` + `4174`) | Windows Chrome (`1366`/`1600`/`1920`) | **PASSED (`54/54`)** (`brainbit`, `code-studio`, `game-studio`, `navigation`, `signal-lab`, `student`) + **`3/3`** (`project-persistence`) + **`4/4`** (`session-lifecycle` `1366`, `60.06 s` sustained `0` net/`0` errs) |
| Private NeuroJump Bench (`playwright.game-bench.config.ts`) | Windows Chrome (`4173` + `4175`) | **Simulated `neurojump-local.spec.ts` PASSED (`6.3 s`)**; `2` `selectOption('live')` assertions expected-fail because `127.0.0.1:4173` is intentionally built with `VITE_GAME03` unset |
| Remote Clean Linux CI ([53247254487](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53247254487/job/164896089640)) | Ubuntu Node `24` | **PASSED (`success`)** on all executed checks incl. HEX SHA, E2E, Audit E2E, Instructor Mock, and `npm audit` |

---

## 2. Priority 2 — Integrated Physical Regression Protocol (One Device at a Time)

Execute cleanly in one Windows Chrome window at **`http://127.0.0.1:4173/`** (`Ctrl+Shift+R`). Use existing verified firmware — **no reflashing or Windows Bluetooth re-pairing needed**. Keep the other headset/board powered off while testing one device.

### Part A — Simulation & Safety Baseline (No Hardware)
1. Open `http://127.0.0.1:4173/` -> check **Home** -> **Signal Lab** (`Brain`, `Muscle`, `Combined`) -> **Code Studio** (run starter `Muscle LED`, switch `Rest / Half / Flex`, switch to `Alpha motor`, click **Save** then reopen project) -> **Game Studio** (`NeuroJump`, Rest -> Flex jump -> pause on held Flex -> Release -> Resume).
2. Click red **STOP**, reload page, confirm **STOP** stays latched until manual reset, then reset safely.

### Part B — BrainBit (`BRAINBIT-01`) in Unified RC2
1. Turn on **`BRAINBIT-01`** only (keep Spiker:bit powered off). Go to **Devices -> BrainBit**, click **Connect BrainBit**, match montage (`Standard` vs `Central Strap`), click **Check Contact** (verify live `kΩ` & age), then **Stop Contact**.
2. Click **Start EEG** (~`250 Hz`), verify valid channel waveforms and matching **`Band Channel`** (`O2`) identity, then click **Open Signal Lab** and verify acquisition continues seamlessly with **Record Local Session** / **Export JSON** remaining disabled.
3. Click **STOP** (confirm immediate halt & no implicit restart), reset, **Disconnect**, then **Connect** + restart manually to verify teardown & recovery. Power off `BRAINBIT-01`.

### Part C — Spiker:bit (Instructor-Only `NL-SB-EMG-OPEN`) in Unified RC2
1. Ensure Spiker:bit is on **2× AA batteries ONLY** (USB & mains disconnected before attaching skin electrodes). Note `OPEN` firmware is unencrypted instructor-only.
2. Go to **Devices -> Spiker:bit**, click **Connect Spiker:bit**, **Start Stream**, then run **Capture Rest** -> **Capture Flex** calibration.
3. Verify responsive virtual LED / P0 servo gauges, click into **Signal Lab** (verify EMG calibration continuity), then open **Code Studio** -> switch Preview input to **`Live Spiker:bit · read only`** -> run `Muscle LED` & servo blocks on live muscle flex. Confirm `Game Studio -> NeuroJump` does **not** allow unencrypted `OPEN` live muscle control.
4. Click **STOP** and verify halted virtual outputs + manual reset with zero automatic rearm/restart.

### Part D — Cross-Source Switch Verification (No Stale Data / No Leaked Calibration)
1. Return to **Devices** -> select **Simulation** -> return to **Signal Lab**, **Code Studio**, and **Game Studio**.
2. Verify no lingering BrainBit/Spiker:bit readings appear, Spiker:bit calibration does not overwrite synthetic calibration, and no unsolicited Bluetooth picker opens during navigation.

---

## 3. Priority 3 — First-Time K–12 Student Experience Assessment (Backlog — No Code Changes)

Live DOM inspection across all 7 primary routes (`1366×768`) confirmed zero horizontal overflow and strong accessibility fundamentals (`aria-label`s, keyboard modal trapping, clear synthetic/hardware separation). However, for a **first-time middle/high-school student**, the unified app exposes too much engineering terminology and cross-workspace friction:

### Prioritized UX Backlog

| Priority | Route / Area | Observed Friction on `127.0.0.1:4173` | Recommended Redesign Direction |
| --- | --- | --- | --- |
| **P0** | **Signal Lab** (`Pause Stream` ×2, controls density) | Live DOM has **two identically named `Pause Stream` buttons** visible simultaneously, alongside `Simulate Dropout`, `Arm Test Output (Watchdog)`, `Record Local Session`, `Export JSON`, `Import JSON`, `Artifact simulation mode`, and `60 Hz Notch` in the main view. | Deduplicate `Pause / Resume` into a single primary transport control; move `Simulate Dropout`, `Arm Test Output`, and JSON import/export into an expandable *"Instructor / Lab Tools"* drawer; default `Signal Lab` to clean waveform + plain-English band summary. |
| **P0** | **Simulator vs Code Studio mismatch** | `/simulator` shows **`Virtual Servo: Coming soon`** (plus 6 other locked tiles next to 1 active `Virtual LED`), while **Virtual Servo (`0–180°`), 5×5 LED Matrix, Motor, and Robot** ALREADY work inside `Code Studio -> Preview.tsx` and `SpikerBitPanel`! | Surface the working `Virtual Servo` / `LED Matrix` inside `/simulator` or clearly clarify how `Simulator` (interactive sandbox) differs from `Code Studio` (programmed outputs) so students never hit "Coming soon" for an already-working virtual servo. |
| **P0** | **Cross-workspace source handoff** (`Game Studio` / `Code Studio`) | When a student connects hardware earlier and later opens `Game Studio` or `Code Studio`, `Game Studio` tells them *"Switch to Simulation in Devices"*, while `Code Studio` stays disabled with generic *"Waiting for synthetic signals"* without explaining *which* hardware source is blocking it. | Show an inline one-click **"Return to Simulation"** contextual button right inside `Game Studio` and `Code Studio` (when physical outputs aren't armed) instead of sending students on a multi-page detour back to `Devices`. |
| **P1** | **Code Studio visual onboarding & chrome** | `/code-studio` is the **only primary page lacking an `<h1>` title**, packs `13` buttons + `2` dropdowns + toolbox + splitters, hides alpha control unless `Alpha motor` is selected, and offers `Live Spiker:bit · read only` in the dropdown even when students have no Spiker:bit paired. | Add a concise page header (`<h1>Code Studio</h1>`) with plain `"Download"` button label, hide/disable `"Live Hardware"` when no compatible board is connected (with helper link to Devices), and provide a starter card picker for first-time learners. |
| **P1** | **Catalog noise (`Experiments` & `Devices`)** | `7` of `9` Experiments cards are locked `"Coming soon"`; `Devices` displays `Hummingbird` / `Finch` `"Coming soon"` cards and **`Station settings` (`FINCH 01`, `ABC#FN7K29P`)** even when using BrainBit or Spiker:bit. | Group active K–12 activities at the top under `"Ready Now"` and collapse `"Upcoming Curriculum"` cleanly; scope `"Station settings"` labels dynamically or inside instructor settings rather than defaulting every station modal to Finch codes. |
| **P2** | **Plain-language copy & telemetry progressive disclosure** | Labels like `ADC Rail Saturation`, `µV²/Hz`, `PackNum`, `BLE Callbacks`, `Threshold pulse`, `Proportional speed`, `Default scaling`, `API 1.0 / Release 1.0.0`, and `NL-SB1` overwhelm 12–16 year-old beginners. | Keep engineering telemetry in collapsed `"Technical Details"` panels (`HeadbandMontageDiagram` / `BrainBitPanel` already model this well!) and promote student-friendly labels (*"Eye/Forehead Sensors"*, *"Relaxed Rhythm (8–12 Hz)"*, *"Flex Trigger"*, *"Smooth Speed"*). |

---

## 4. Limitations & Recommended Next Milestones

### Preserved Limitations & Gates
- **Integrated hardware physical pass pending:** Execution of Section 2 (`Part A–D`) on `http://127.0.0.1:4173/` (`BrainBit` + `Spiker:bit` + simulation switching) is required before upgrading RC2 physical status from `YELLOW` to `GREEN`.
- **SDK redistribution gate:** `@neurosdk2/websdk@1.0.1` (`ISC`) + `vite.websdkPlugin.ts` stays local/instructor-only pending vendor licensing confirmation.
- **Instructor-only EMG firmware & private game boundary:** `NL-SB-EMG-OPEN` remains unencrypted (`VITE_INSTRUCTOR_EMG=1` gated); `NeuroJump` (`VITE_GAME03=1` live path) remains isolated and disabled on standard/classroom builds (`4173`).
- **Neurological scope:** Quantitative occipital alpha reactivity, blink-rejection thresholds, and attention/relaxation claims remain unvalidated and excluded.

### Recommended Next Milestones
1. Execute the Section 2 single-device physical regression checklist on `http://127.0.0.1:4173/`.
2. Implement the **P0 K–12 UX decluttering backlog** (deduplicate `Pause Stream`, inline simulation switcher in `Code Studio` / `Game Studio`, reconcile `Virtual Servo` in `Simulator`) on a follow-up UI branch after physical RC2 signoff.
3. Build the first three guided student experiments ([`EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md`](EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md)) alongside vendor licensing confirmation for `@neurosdk2/websdk`.
