RC3 | feat/rc3-student-learning from RC2 e2c4136, UI-03 f29ef9b, EXP-01 35a04e2. Codex releases integration for independent review, not deployment. See docs/rc3 for changed workspaces, preview commands and limits. Local type/lint/build, 109 unit, 36 audit, 9 initial guided and 12 game checks passed, npm audit clean. Verify final Linux push check on draft including sustained browser and mock instructor coverage. Monday Spiker:bit physical regression pending.


UI-03 | Local type-check, lint, build, 104 unit and 36 audit cases passed. Chrome at 1366x768, 1600x900 and 1920x1080: 42 Code/Game/Simulator/navigation cases including private simulated NeuroJump plus 21 Signal Lab, montage and student workflows passed. Linux CI tracked on draft. See docs/ui03; integrated Spiker:bit physical check pending.
# EXP-01 Verification Summary (`feat/exp-01-guided-experiments`) | 2027-01-02

- **Checks (`e2c4136` + EXP-01):** `type-check` (`0`), `lint` (`0`), Vitest `109/109` (`experiments-guided.test.ts` `5/5` validating known `10 Hz` vs `20 Hz` relative `%` & absolute `µV²`, blink frontal prominence, `Inconclusive` gate), Phase 2 audit unit `36/36` (`D01–D04`), `vite build` (`1719` modules), `npm audit` = `0` vulnerabilities, Playwright `36/36` (`experiments-guided`, `brainbit`, `student`, `navigation`, `signal-lab`, `project-persistence` across `1366`/`1600`/`1920`), and 4 visual screenshots in `docs/exp01/` (`EXP01_VERIFICATION.md`).

RC2 runtime follow-up: 104 unit and 36 audit tests, type-check and lint
passed. Initial isolated instructor mock: 15 passed. See head CI and draft
PR for final browser and bench results. Integrated physical retest pending.

RC2 WIP: npm ci, audit (zero), type-check, lint, 103 unit, 36 independent
unit, build and HEX/SDK comparisons passed. Browser and CI checks pending.

# EEG-03 Final Functional Acceptance (`GREEN` for RC2 Integration) | 2027-01-01

- **Verified Code Checkpoint:** `74238a422382bd7697d4b2034682d1b086e889ed` on `feat/eeg-02-brainbit-integration` (`EEG03_FINAL_PHYSICAL_ACCEPTANCE.md`). Docs checkpoints leave code identical.
- **Physical Evidence (`BRAINBIT-01`):** Round 2 (`258.8 Hz`, `24,344` samples, `0` gaps, `STOP`, `Disconnect`, `Reconnect`) + Round 3 (`8/8` dry contacts `72–675 kΩ`, `254 Hz`, `BrainBit (Live EEG)` top bar, `O2` PSD identity match, Signal Lab continuity, disabled Record/Export, **latest-build `STOP`, `Disconnect`, and `Reconnect` confirmed**, and qualitative Eyes-Open vs. Eyes-Closed live signal reaction without claiming quantitative alpha detection).
- **Automated & CI Verification:** Local `type-check` (`0`), `lint` (`0`), Vitest `89/89`, Phase 2 audit unit `36/36` (`D01–D04`), `vite build` (`1696` modules), Playwright E2E `64 passed / 2 skipped` (`1366`/`1600`/`1920`), Phase 2 audit E2E `18/18`; pre-PR21 Linux CI [53245433661](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53245433661) passed every code/browser check (`Dependency security audit` only failed from the 6 pre-existing dev advisories).
- **PR #21 (`feat/sec-01-eeg-review` @ `a96c53b`):** **APPROVED** (`SDK_LOCK_EQUAL=true`, `npm audit` = `0`, `89/89` unit, `36/36` audit unit, build, Clean Linux CI [53244310545](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53244310545/job/164886604414) all green). Ownership released (`None`); Codex notified RC2 integration may proceed while maintaining SDK licensing, privacy, and hardware safety gates.

# EEG-03 Physical Acquisition & PR #21 Compatibility | 2027-01-01

- **Physical Round 3 Acquisition (`BRAINBIT-01` on `http://localhost:5190/`, `YELLOW` — Partial):** Observed all 8 channels valid (`Fp1 109 kΩ`, `Fp2 72 kΩ`, `T3 675 kΩ`, `T4 298 kΩ`, `T5 168 kΩ`, `T6 186 kΩ`, `O1 531 kΩ`, `O2 358 kΩ`), sustained `254 Hz`, accurate `BrainBit (Live EEG)` header, `O2` spectral identity match, live Signal Lab continuity, and disabled recording/export after adjusting headset fit & clearing obstructing dry foam pads. **Still Pending Physical Observation:** intentional blink response, Eyes-Open vs. Eyes-Closed `O1`/`O2` alpha reactivity test, live `60 Hz` notch toggle, and post-fit STOP/Disconnect/Reconnect (`EEG03_FINAL_PHYSICAL_ACCEPTANCE.md`).
- **PR #21 (`feat/sec-01-eeg-review` @ `a96c53b`) Independent Compatibility Review (`PASSED`):** Disposable checkout against `74238a4` verified `SDK_LOCK_EQUAL=true` (`@neurosdk2/websdk@1.0.1`), clean `npm ci`, `npm audit` = `0` vulnerabilities, `type-check` (`0`), `lint` (`0`), Vitest `89/89`, Phase 2 audit unit `36/36` (`D01–D04` exact), `vite build` (`1696` modules), and Clean Linux CI ([53244310545](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53244310545/job/164886604414)). Port `5190` preview & SDK redistribution gate preserved pending Codex coordination.

SEC-01 | 74238a4 isolated candidate: clean npm ci audit 6 to 0. Type-check,
lint, 89 unit tests, build and audit unit suite passed. SDK lock entry deep
equality passed. Browser suites delegated to Linux CI. No physical retest,
production acceptance, merge or deployment. PR 20 Linux run 53242953991 green.

# EEG-01A | 2026-12-14

Hardware owner reports three eight-channel units received. No physical tests attempted. Windows type-check and 82/82 baseline unit tests passed; four registry artifacts verified against SHA-512 and inspected statically. Documentation only. Full tests delegated to branch CI. [Compatibility and open gates](EEG01A_COMPATIBILITY.md)

RC2 HOLD | Linux 53244310545 and 53244504709 successful, each 18 steps
passed and one instructor-only mock step skipped. Firmware diff empty on
both heads. Read-only conflict inventory in RC2_READINESS.md. No unified
tests/build, physical tests or independent review performed on this docs branch.

Simulated practice: npm ci zero findings, type-check, lint, unit and build
passed. 24 focused Chrome tests across three sizes passed. Private loopback
NeuroJump at 1366: synthetic rest, jump, held flex (one jump), STOP paused.
Not physical acceptance. Full workflow suites delegated to Linux CI.

Synthetic only: 93 unit, 6 public browser, 3 private bench and 1 mock disconnect passed. No live acceptance.

# GAME-03 local bench (WIP)

93 unit tests passed. Real private NeuroJump acknowledged a keyboard jump and
a separate jump using simulated authenticated BLE packets. Both Chrome bench
cases passed including OPEN rejection, dropout, manual Resume and STOP.
Not physical EMG acceptance. See GAME03_BENCH.md.

# GAME-03 preparation (WIP)

Antigravity reported four timeouts with parallel browser workers. On Windows Chrome,
the six game cases passed serially (37.4 s); with the sustained Combined workload,
seven passed (1.1 min). All three laptop sizes passed. Navigation-to-load and subsequent
ready-check timings were logged separately: ready checks 143-317 ms isolated and
174-264 ms concurrent. Frame p95 was 16.8-16.9 ms. This does not establish the original
cause or rule out environment-specific startup failures. No acceptance timeout or
750 ms watchdog change. Reproduce concurrency with playwright.game-load.config.ts.
Physical CODE-01 continuity, flicker and cancellation remain pending owner observations.

# CODE-01 | 2026-12-15

Hardware owner verified Signal Lab continuity and observed both individual live
Blockly starters responding. Combined toolbox servo edit awaits physical retest.

[Linux CI](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49592298433) passed at fc0ba2f.
Isolated instructor build and five Chrome 1366 checks passed locally (mock BLE),
including calibrated 50% to 90 degrees, single picker/start, stale reset and no auto-resume.
No physical Code Studio results claimed. See [hardware record](RC1_HARDWARE_RECORD.md).

Starter fix after 8df6c12: initial dev checks hit a retired port and a transient initialization error; corrected. Build and lint passed. All 12 Code Studio Chrome checks passed across three sizes, including draft recovery, dialog-free switches and alpha response. Switching also passed on 5190. Five baseline interpreter tests passed. Full suite delegated to branch CI.

Local Windows Chrome: [report and three synthetic screenshots](docs/code01/README.md).
Type-check, lint, 87 unit tests, production build and npm audit (0 vulnerabilities)
passed. An alternate-origin test was interrupted because the game mock requires
4173. Standard Playwright on 4173: 70 passed, 2 intentional skips (the sustained
test runs only at 1366). Independent review prompted undo/redo cancellation and
pending file read invalidation. ProjectStorage validates before writing.
Targeted rerun: 21/21 passed across all three sizes, covering review fixes and mock calibrated Spiker:bit handoff,
staleness and recovery. No physical Code Studio validation or release approval.
Independent audit suites run in branch CI, not locally for this checkpoint.

# Instructor EMG bench | 2026-12-14

CI 49411530239 at 3adcf13 failed three standard-build rejection tests because the role selector excluded hidden controls. Fresh standard Vite build: corrected tests passed 3/3 on Windows Chrome, checking rejected identity, hidden AND disabled arm, no arm or stream command. Application unchanged. See subsequent branch CI for clean Linux results.

Display refinement after 424570a: Windows type-check, lint, instructor build, Vitest 82/82 and isolated instructor Chrome 15/15 passed at 1366, 1600 and 1920. Includes rapid alternation, threshold hysteresis, proportional angle, collapsed manual controls, no actuator writes, stale/STOP/disconnect and queued STOP. Mocked Signal Lab followed 50% to 75% to 50% on one picker and stream start, retaining calibration. Initial stale-recovery fixture failed at all sizes because it froze the board clock; corrected delivery gap simulation, no freshness changes. Full Linux results in branch Actions. Real-board retest of flicker and Signal Lab pending. No independent release acceptance.

**Physical milestone passed (owner, 2026-12-14):** actual wireless muscle acquisition, successful rest and flex calibration, responsive normalized activation, muscle-controlled virtual LED and proportional virtual servo. Tested on cc485fe with unchanged NL-SB-EMG-OPEN v1.0.0 (unencrypted instructor self-test only). No physical actuator, student use, Signal Lab hardware continuity or revised UI acceptance implied.

## Earlier notes

Owner confirmed muscle response, calibration and original virtual indicators on cc485fe. New large display pending hardware verification. Baseline 24 Spiker:bit unit cases passed. Instructor build, lint and 12 mocked Spiker:bit Chrome cases passed at three sizes. Queued STOP on localhost had two origin failures and one disabled-arm timeout; unchanged tests passed 3/3 on expected 127.0.0.1. No gate relaxed. Full suite delegated to branch CI; no independent acceptance.

## Connectivity checkpoint (historical)

**Only the instructor connectivity gate passed.** [Hardware record](RC1_HARDWARE_RECORD.md): 3.2 s direct Chrome, no Windows pairing/PIN, 24.2 Hz BLE, 1,491 packets, zero reported loss/duplicates/malformed, X latch, explicit O recovery, + disconnect, O reconnect, physical outputs disabled. Unencrypted. Muscle acquisition and calibration pending.

0327684 implementation unchanged: Windows Node 24.15.0 type-check, lint, 82/82 Vitest, default production build passed; npm audit 0 vulnerabilities. Chrome spikerbit.spec.ts 12/12 default and 12/12 instructor preview (mock BLE, 1366/1600/1920). Desktop and repository HEX SHA-256 matched. Full browser/audit suites not rerun locally; Linux status tracked in Actions. No independent release acceptance.

## Prior checkpoints (historical)

Build, lint and 82 unit checks passed. Compiled instructor preview 12 browser checks; standard preview 3 rejection and 3 queued STOP checks passed at all three sizes. A development-server run was interrupted after simulated calibration went stale; compiled reruns passed without relaxing freshness. No full regression or physical acceptance.

Both builds and lint passed, 77 unit, 15 focused instructor-build browser and 3 default-build rejection checks passed across all three laptop sizes. Mock BLE only. Full RC1 and private game suites not repeated. No independent or physical acceptance. [Procedure](firmware/spikerbit/emg-open-readonly/README.md)

# School RC1 verification | 2026-12-14

School self-verification: safety, student UI and private game regressions passed. Combined candidate ready for bench, not physically or independently accepted. See [results](RC1_CODEX_VERIFICATION.md).

# UI-02 | integration/student-experience-rc1 | 2026-12-13

97b1997 passed type-check, lint, build, 77 host unit, 36 original audit unit, 58 browser workflows (two intentional duplicate performance skips) and 18 browser audit runs. Private checkout 6537199 passed build, 36 unit, 30 standalone and 9 bridge runs. Windows Chrome at 1366x768, 1600x900 and 1920x1080. [Clean Linux CI](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49145866523) passed. [Verification scope](STUDENT_EXPERIENCE_RC1.md). Self-verification only. No physical or independent acceptance.

## Earlier checkpoints (historical)

# Student interface | feat/student-devices | 2026-12-13

Self-verification at bf9faf308c1c46bcd2eeb66d582c5495ba0f470a. Windows Node 24 passed build, lint, 69 unit tests, 36 original audit unit tests, 49 Chrome workflows and 18 original browser audits. Two duplicate performance cases intentionally skipped. Functional viewports 1366x768, 1600x900 and 1920x1080. [Linux CI](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49140267085) passed including type-check and dependency audit. The new keyboard checks cover launching both signal modes, dialog focus, station controls and STOP. Mock Bluetooth only. No bench acceptance. Game Studio remains unavailable on this hardware baseline.

## Historical checkpoints

# Stage 3-R | 2026-12-13

Self-verification at 99ae6dd passed type-check, lint, build, 69 unit, 36 original audit unit, 46 browser workflow and 18 browser audit executions across three widths. Two intentional duplicate performance skips. [Linux CI](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49137036742) passed. [Evidence and limitations](STAGE3_REMEDIATION.md). Independent assessment and hardware acceptance remain pending.

## Earlier checkpoints (historical)

# NeuroLab Acceptance Criteria & Verified Results

Stage 3 WIP (2026-12-12). At 5e1b054, [clean Linux CI passed](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49054772747). Windows build and lint passed, unit 59/59, original audit 36/36 plus 18/18 browser runs, workflows 43 passed and two intentional single-viewport performance skips. npm audit found zero vulnerabilities. Original wizard passed 3/3 on Windows. Missing navigator.bluetooth reproduces the disabled control. Supported focus, unsupported guidance and mock GATT are separate cases. Following the hardware rate label and waveform isolation edits, Windows build and all nine targeted browser checks passed. See PR 6 for final CI. [Physical test](EMG_STAGE3_PLAN.md) still pending. No physical rate or security claim.

**EMG-01B diagnostic usability: physically accepted by the hardware owner (2026-12-11)** at `7e2725d`. Direct named-device connection without student pairing; 3.8 s ready, 11.0 s first packet. First run: 96 packets; latest: 188 at 24.2 Hz, zero loss/duplicates/malformed, 31 ms RTT and LED ACK. Reconnect, power cycle, browser restart and multi-board selection passed per owner. See [full evidence and limits](EMG01B_CLASSROOM.md). Approval does not extend to physiological data, secure EMG transport or servo operation.

Only checks executed directly against the verified commit state are marked as passed. Unexecuted, blocked, or deferred gates are explicitly identified.

## EMG-01 — Spiker:bit Wireless BLE Integration (`feat/emg-01-spikerbit-ble`) — At Hardware Validation Gate

- **Status:** ⏸️ **Software, MakeCode builds, & mocked verification PASS; Physical Windows Chrome hardware validation UNVERIFIED (stopped at HITL gate).**
- **Compiled Firmware Binaries (`pxt-core` `v13.2.17`, `pxt-microbit` `v9.1.2` Universal HEX):**
  - Stage 0 [`battery-power-check/neurolab-battery-power-check.hex`](firmware/spikerbit/battery-power-check/neurolab-battery-power-check.hex) (`SHA256: 1D785936DEC02D9774E3DF464137FAE98E017A122D0D4A8EA026C530F21420E8`)
  - Stage 1 [`ble-diagnostic/neurolab-ble-diagnostic.hex`](firmware/spikerbit/ble-diagnostic/neurolab-ble-diagnostic.hex) (`SHA256: B115B52C8BE8DCC6EF7D865AA288331D80301653B6A3C2E16FA1DF4AD3793F6A`)
  - Stage 2+ [`emg-streaming/neurolab-emg-streaming.hex`](firmware/spikerbit/emg-streaming/neurolab-emg-streaming.hex) (`SHA256: 61F0A07891628CAC7CD0B22C927C6C24EC0DBF6885BDD0F81F7B4410AF68C837`)
- **Verified Software Checks (Mocked BLE Transport):**
  - `npm run type-check` (`tsc -b --force`): **0 errors**
  - `npm run lint`: **0 errors, 0 warnings**
  - `npm test`: **53 / 53** passed across 10 files (including `7/7` in `src/tests/unit/spikerbit-ble.test.ts`)
  - `npm run test:audit:unit`: **36 / 36** passed (original Phase 2 assertions unmodified)
  - `npm run build`: **Passed** cleanly (`dist/`)
  - `npm run test:e2e`: **37 passed, 2 skipped** (intentional duplicate 1-minute skips at `1600`/`1920`; `1366` 60.1s sustained run + `spikerbit.spec.ts` ×3 viewports passed)
  - `npm run test:audit:e2e`: **18 / 18** passed (`B01–B06` ×3 viewports)
  - `npm audit`: **0 vulnerabilities**
- **Explicit Unverified Gate:** Empirical battery-powered micro:bit V2 boot, Windows Chrome Web Bluetooth Passkey pairing, GATT UART streaming at `25 Hz`, RF packet loss, and physical `P0` servo / watchdog cutoffs remain **unverified** until user executes [`EMG01_CHECKLIST.md`](EMG01_CHECKLIST.md).

---

## Authorized remediation — self-verified, independent acceptance pending

Verified code `37ae83b6f93df20814e7cda124736bb56961c40b`, draft [PR #3](https://github.com/Midnight-Ramen/NeuroLab/pull/3), readiness **YELLOW pending independent review**. Codex ownership is released. All A01–A15 fixes are implemented and self-verified; this does not replace independent acceptance. The final documentation/evidence checkpoint preserves identical implementation.

- Unit/DSP/workflow/lifecycle: **46/46**. Original independent service/UI/numerical cases: **36/36**.
- Original browser audit: **18/18** (six unchanged cases at each viewport); all 42 original cases retained. Full workflow browser suite: **34 pass, 2 intentional duplicate sustained-test skips**, zero failures.
- Clean install, effective TypeScript with a deliberate negative control, ESLint and production build: pass. Full dependency audit: **0 vulnerabilities**; production versions unchanged.
- One-minute Combined capture/navigation and headless lifecycle checks pass; three viewport screenshots inspected. Exact performance, source hashes, privacy observations, limits and all finding-by-finding results are in [PHASE2_REMEDIATION.md](PHASE2_REMEDIATION.md) and [versioned evidence](docs/audits/phase-02-remediation/verification.json).
- Clean Linux push and PR CI: [47995623965](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/47995623965), [47995676101](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/47995676101), both successful.
- Exact next action: another reviewer independently inspects/reproduces the final pushed remediation tip and issues a verdict. No known A01–A15 test remains failing. No main merge, deployment or Phase 2A integration is authorized.

## Historical independent audit verdict — RED (2026-12-07)

Codex independently audited tip `ab5b6fb4365f6b78b46f9babfddf7023ae5b9d23` (code `84110547b934835eb8ac417c77a58b4ce8887446`) and PR #1 at `30a52a9`. Full findings, severity, reproductions and recommendations are in [PHASE2_AUDIT.md](PHASE2_AUDIT.md), with versioned evidence in [docs/audits/phase-02/](docs/audits/phase-02/).

- PR #1: lint/build pass; 20/20 unit and 12/12 browser tests pass.
- PR #2: lint/build pass; 33/33 unit/DSP/workflow and 24/24 browser tests pass.
- Standalone type-check exits 0 but checks no source files (A13); build performs the real TypeScript checks.
- Additional probes: 36 service/UI assertions (10 pass, 26 fail), 6 browser assertions (2 pass, 4 fail). Core valid-input DSP reference controls pass. Failures cover safety freshness, missing headless orchestration, calibration invalidation, event semantics and recording integrity.
- `npm audit`: 9 development package entries (2 critical, 1 high, 6 moderate); production-only audit: 0. No dependencies changed and no fixes applied.
- Vercel dashboard guard remains unverified; no merge/deploy authorization. Phase 2A remains unauthorized. GAME-01 is a separate repository assignment.

The historical results below are retained as test evidence; they do not override the current RED acceptance verdict.

---

## Phase 0 & 1 — Platform Foundation and UI (`feat/phase-01-foundation`)

- **PR / Commit:** https://github.com/Midnight-Ramen/NeuroLab/pull/1 · `30a52a9b2e17c9ed9864b1ec0cb1c2d010c9218d`
- **Status:** ✅ Verified locally & on Clean Linux CI · ⏸️ **`main` merge blocked** pending Vercel Dashboard guard confirmation

| Criterion | Status | Observed Evidence |
|---|---|---|
| Legacy prototype preserved with history | ✅ Pass | Tag `v0-prototype` & untouched `main` @ `171a5c5` |
| Strict TS, ESLint clean, zero `@neurosity/sdk` / zero Sight2Motion code copy | ✅ Pass | Verified `0` TS errors, `0` ESLint warnings, license audit complete |
| All 8 routes load without hardware & persist projects cleanly | ✅ Pass | 20/20 Vitest tests + 12/12 Chrome E2E tests (`1366×768`, `1600×900`, `1920×1080`) |
| Hardware alignment (`BrainBit Pro` ×3, `Spiker:bit`, `micro:bit V2`, BlueBird preserved) | ✅ Pass | Verified in `DevicesPage`, types, and hardware/safety docs |
| Clean Linux CI build (`ubuntu-26.04`, Node 24, `npm ci`, zero `EBADENGINE`) | ✅ Pass | GitHub Actions run `47974475312` succeeded |
| Vercel `main` auto-deploy guard verified before merge | ⏸️ Blocked | `vercel.json` contains `git.deploymentEnabled: false`, but Vercel Dashboard access unavailable to confirm pre-merge `main` behavior |

---

## Phase 2 — Functional Signal Lab (`feat/phase-02-signal-lab`)

- **PR / Verified Code Commit:** https://github.com/Midnight-Ramen/NeuroLab/pull/2 (`feat/phase-02-signal-lab` -> `feat/phase-01-foundation`) · Verified code SHA: `84110547b934835eb8ac417c77a58b4ce8887446` *(protocol/docs checkpoint commit stacked cleanly on top)*
- **Status:** Implementation delivered; original checks reproduced; **independent audit RED** (not accepted, merged or deployed).

| Criterion | Status | Observed Evidence (After Final Code Edit) |
|---|---|---|
| TypeScript strict check (`npm run type-check`) | ✅ Pass | 0 errors |
| ESLint (`npm run lint -- --max-warnings 0`) | ✅ Pass | 0 errors, 0 warnings |
| Production bundle (`npm run build`) | ✅ Pass | Built cleanly into `dist/` (`5.67s`) |
| 8-ch 250 Hz EEG + 500 Hz EMG + Radix-2 Welch PSD DSP accuracy (`vitest`) | ✅ Pass | 33 / 33 tests across 6 files passed; Parseval variance `< 4%` error; 5 EEG bands `> 85%` peak isolation; 4:1 composite ratio; flatline zero safe; 60 Hz IIR notch `> 88%` 10 Hz retention & artifact `< 0.1` |
| Calibration, recording, playback (`PlaybackSignalProvider`) & safety watchdog | ✅ Pass | Calibration persists in `localStorage`; JSON export/import validated; `SIGNAL_MAX_AGE_MS = 750` disarms armed outputs on dropout and never auto-rearms |
| UI-independent headless access for Phase 2A / Blockly | ✅ Pass | Verified via headless test in `signal-lab-workflow.test.ts` consuming `@/services/signals` & `SafetyManager` with zero React/UI imports |
| Multi-viewport Chrome E2E (`npx playwright test`) | ✅ Pass | 24 / 24 tests passed across `1366×768`, `1600×900`, `1920×1080`; zero horizontal overflow |
| CPU & memory performance | ✅ Pass | Node SSR benchmark (250 ticks / 10s @ 250 Hz EEG + 500 Hz EMG): `74.72 ms` (`0.2989 ms`/tick); Chrome CDP Combined 4s run: `318.06 ms` script time, `9.39 MB` heap, `0` console errors |
| Updated workspace screenshots captured & visually verified | ✅ Pass | EEG (`1366×768`), EMG (`1366×768`), Combined (`1920×1080`), Calibration modal, & Dropout watchdog alert inspected cleanly |
| Clean Linux CI (`.github/workflows/ci.yml`) | ✅ Pass | Run `47981285526` (`completed` / `success` on `8411054`) — re-verified after final docs checkpoint commit too |
| Zero Game Studio / Phaser / Pillowfort / physical hardware / deploy changes | ✅ Pass | Boundaries strictly enforced; zero Vercel deployments triggered |

---

## Phase 2A — Game Studio and External Game Integration (`feat/phase-02a-game-studio`)

- **Status:** 📅 Planned — awaiting Phase 2 independent acceptance and separate Phase 2A authorization.
- **Planned Gates (Not Executed):**
  - Integrate **NeuroJump** (Pillowfort-generated TypeScript/Phaser game) external JS controller (`jump`, `speed`, `difficulty`, `pause`, `reset`, level selection, gameplay events).
  - Universal hardware-independent game adapter consuming Phase 2 telemetry/calibration/freshness/safety interfaces with zero Signal Lab UI coupling.
