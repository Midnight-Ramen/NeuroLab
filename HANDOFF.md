RC3 | feat/rc3-student-learning from RC2 e2c4136, UI-03 f29ef9b, EXP-01 35a04e2. Codex releases integration for independent review, not deployment. See docs/rc3 for changed workspaces, preview commands and limits. Local type/lint/build, 109 unit, 36 audit, 9 initial guided and 12 game checks passed, npm audit clean. Verify final Linux push check on draft including sustained browser and mock instructor coverage. Monday Spiker:bit physical regression pending.


UI-03 | feat/ui-03-student-experience based on RC2 e2c4136. Codex releases UI implementation for review. See docs/ui03 for workspace changes, screenshots and limits. Type/lint/build, 104 unit, 36 audit and 63 focused Chrome cases passed locally. Check Linux push workflow before acceptance. Reproduce with npm ci, npm run build and npm run preview -- --host 127.0.0.1 --port 5173 (if free); use RC2_INTEGRATION.md for separate game services. Instructor confirms RC2 BrainBit connection, Signal Lab and STOP; integrated Spiker:bit retest deferred to Monday. No hardware acceptance inferred from UI tests.

# EXP-01 | Guided Neuroscience Experiments Ready for Review | 2027-01-02

- **Branch:** `feat/exp-01-guided-experiments` (from verified RC2 `e2c4136af3c1d7b70561e24193dea9743b5044fe`). Ownership on `src/features/experiments/` ready for independent/Codex integration; Codex retains ownership of shared app styling and layout.
- **Implemented (Simulated + Live Source-Ready):** (1) `Exploring Alpha Waves` (`O1`/`O2`, timed stages, relative `%` + absolute `µV²`, repeated-trial SVG comparison chart, `Inconclusive` quality gate, zero attention/intelligence/relaxation claims), (2) `Blinks and Electrical Artifacts` (`Fp1`/`Fp2` vs `O1` `3.0 s` traces, Stillness/Blinking/Movement+Noise, contact quality & `60 Hz` notch toggle), (3) `Brain vs. Muscle` (side-by-side EEG/EMG contrast, synthetic practice + gated read-only instructor Spiker:bit mode, safe Virtual LED/Servo hold challenge with `STOP` halt). Every experiment ends with an ungraded local reflection check and stores measurements temporarily in memory only.
- **Checks Passed:** `type-check` (`0`), `lint` (`0`), Vitest `19/19` files (`109/109`, including 5 new tests in `experiments-guided.test.ts`), Phase 2 audit unit `36/36` (`D01–D04`), `vite build` (`1719` modules), `npm audit` = `0` vulnerabilities, Playwright `36/36` across `1366/1600/1920` on isolated port `5193` + verified screenshots under `docs/exp01/`. Preserved gates: SDK redistribution, no hardware persistence, no physical output arming, no merge/deploy. See [EXP01_VERIFICATION.md](EXP01_VERIFICATION.md).

RC2 | feat/rc2-unified from bd5d9ca plus #21 and #22 via #23. See
RC2_INTEGRATION.md for local instructions, checks and limitations. Codex
releases implementation to Antigravity for independent review only once
combined Linux, instructor and private bench checks pass. No deployment.

RC2 WIP | Codex owns feat/rc2-unified. EEG-03 accepted; SEC-01 #21 green. Historical notes below.

# EEG-03 Functional Acceptance Complete & Ownership Released for RC2 | 2027-01-01

- **Verdict:** **GREEN for RC2 integration** ([EEG03_FINAL_PHYSICAL_ACCEPTANCE.md](EEG03_FINAL_PHYSICAL_ACCEPTANCE.md)). Verified implementation code commit: `74238a422382bd7697d4b2034682d1b086e889ed` (subsequent documentation commits add no code changes; resolve latest tip via `git ls-remote origin refs/heads/feat/eeg-02-brainbit-integration`).
- **Physical Acceptance Summary (`BRAINBIT-01`):** Confirmed 8/8 valid dry impedances (`72–675 kΩ` after clearing dry obstructing foam; official `brainbit.com` Foam Parts documented as optional comfort/moist-contact accessories), sustained `254 Hz` acquisition, accurate `BrainBit (Live EEG)` header, honest `O2` spectral identity, live Signal Lab continuity, disabled recording/export, **STOP, Disconnect, and Reconnect on the latest `EEG-03` build**, and **successful qualitative Eyes-Open vs. Eyes-Closed live signal reaction** (reported strictly as a qualitative physiological observation — no quantitative alpha-detection claims). Further quantitative spectral validation is deferred to future educational experiment work so RC2 is not delayed.
- **PR #21 (`feat/sec-01-eeg-review` @ `a96c53bd4e24124416ccdfe613cf087edfa962f1`) — APPROVED:** Independently verified (`SDK_LOCK_EQUAL=true`, `npm ci`, `npm audit` = `0` vulnerabilities, `type-check` `0`, `lint` `0`, `89/89` unit, `36/36` audit unit D01–D04, `vite build` `1696` modules) + full Clean Linux CI [Run 53244310545](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53244310545/job/164886604414) (resolves the `Dependency security audit` failure seen on pre-PR21 CI run `53245433661`). See [PR21_INTEGRATION_READINESS_REVIEW.md](PR21_INTEGRATION_READINESS_REVIEW.md).
- **Educational Proposal Ready:** First 3 guided student experiments specified in [EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md](EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md) (no code implementation added).
- **Ownership Released (`None`) & Notice to Codex:** Antigravity releases branch ownership on `feat/eeg-02-brainbit-integration`. Codex may proceed with RC2 integration combining `feat/eeg-02-brainbit-integration` and PR #21 (`a96c53b`), while maintaining SDK redistribution gates (`@neurosdk2/websdk@1.0.1`), classroom privacy, hardware safety locks, and zero merge/deploy to `main` or Vercel. Local preview on `http://localhost:5190/devices?device=brainbit` left running cleanly.

# EEG-03 Final Physical Acquisition Record & PR #21 Review | 2027-01-01

- **Physical Round 3 Acquisition (Partial Pass / `YELLOW`) on `BRAINBIT-01` (`http://localhost:5190/devices?device=brainbit`):** After adjusting headset fit and clearing dry foam padding that partially covered the electrode tips, all 8 dry channels read nominal contact (`Fp1 109 kΩ`, `Fp2 72 kΩ`, `T3 675 kΩ`, `T4 298 kΩ`, `T5 168 kΩ`, `T6 186 kΩ`, `O1 531 kΩ`, `O2 358 kΩ`), live stream sustained **254 Hz**, top header showed **`BrainBit (Live EEG)`**, **`O2` matched displayed Welch PSD**, Signal Lab continuity worked cleanly, and recording/export remained disabled. See [EEG03_FINAL_PHYSICAL_ACCEPTANCE.md](EEG03_FINAL_PHYSICAL_ACCEPTANCE.md).
- **Official Foam Verification (`brainbit.com`):** Removed cushions correspond to *BrainBit Foam Parts* (optional comfort pads / moistened sponges, **not** transit packaging); dry foam is insulating if covering gold tips, so classroom kits should retain pads off the tips in dry mode (or lightly moisten with plain water when used).
- **Pending Physical Wrap-Up (Before Claiming Validated Neurological Responses):** Intentional blink deflection (`Fp1`/`Fp2`), physical Eyes-Open vs. Eyes-Closed `O1`/`O2` comparison (`Notch ON`), `60 Hz` Notch Off/On toggle, and post-fit STOP/Reset/Disconnect/Reconnect checks still require instructor execution on preserved `http://localhost:5190/`.
- **PR #21 (`feat/sec-01-eeg-review` @ `a96c53b`) Independent Review — APPROVED FOR COORDINATED ADOPTION:** Verified in disposable worktree (`SDK_LOCK_EQUAL=true` for `@neurosdk2/websdk@1.0.1`, `npm ci`, `npm audit` = `0` vulnerabilities, `type-check` `0`, `lint` `0`, `89/89` unit, `36/36` audit unit D01–D04, `build` `1696` modules) + Clean Linux CI ([53244310545](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53244310545/job/164886604414)). See [PR21_INTEGRATION_READINESS_REVIEW.md](PR21_INTEGRATION_READINESS_REVIEW.md). Preserved `wt-eeg02` & port `5190` untouched pending Codex coordination and physical wrap-up.
- **Educational Proposal (Docs Only):** First 3 guided student experiments specified in [EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md](EEG03_GUIDED_EXPERIMENTS_PROPOSAL.md) (no experiment code added yet).
- **Gates Maintained:** Zero merges to `main`, zero Vercel deployment, SDK redistribution gate active; Spiker:bit, Blockly, and NeuroJump branches untouched.

SEC-01 | Codex released isolated feat/sec-01-eeg-review from 74238a4.
Antigravity: review after physical testing, in a disposable checkout only.
Do not replace the EEG manifest with PR 20. Only package.json, lockfile and
coordination docs changed. Node 24: npm ci, npm audit, npm test, npm run build.
See ACCEPTANCE.md. Wait for Linux CI and explicit coordination before adoption.
No changes to the port 5190 preview or SDK distribution restrictions.

# EEG-03 Signal Integrity Remediation Ready for Physical Acceptance | 2027-01-01

Remediated all Priority 1–4 software/DSP findings on `feat/eeg-02-brainbit-integration` (see [EEG03_SIGNAL_INTEGRITY_REPORT.md](EEG03_SIGNAL_INTEGRITY_REPORT.md) and [EEG03_PHYSICAL_ACCEPTANCE_PROTOCOL.md](EEG03_PHYSICAL_ACCEPTANCE_PROTOCOL.md)). Verified: `type-check` (`0` errors), `lint` (`0` warnings), `npm test` (`14` files, `89/89` passed), `npm run test:audit:unit` (`36/36` passed with D01–D04 `SignalProcessing.ts` intact), `npm run build` (`1696` modules), `npm run test:e2e` (`64` passed / `2` pre-existing skipped across `1366`/`1600`/`1920`), `npm run test:audit:e2e` (`18/18` passed), and `npm audit --omit=dev --audit-level=moderate` (`0` production vulnerabilities; `6` pre-existing `devDependencies` advisories left for coordinated remediation with Codex). Added zero-transient `1.0 Hz` high-pass conditioning, true Gain6 `±380 mV` ADC vs display scale separation, `RATE_WINDOW_MS = 2000` sample-rate smoothing (eliminating `418.9 Hz` burst spikes), honest `Band Channel` suppression with zero silent channel substitution, `resistAgeSec` + `Live (re-check)` tracking, global `Header` + `SignalQualityPanel` freshness/quality clarity, and deferred `Eyes Open vs Eyes Closed` card in `ExperimentsPage`. **Instructor local preview uses `http://localhost:5190/devices?device=brainbit` (`127.0.0.1:5190`, NOT `:5173` which hosts an older Codex UI process). SDK redistribution gate remains active; no merge or deployment.**

# EEG-02 Branch Integration Ready for Local Preview | 2027-01-01

Prepared `EEG-02` + interactive overhead montage mapper on separate branch `feat/eeg-02-brainbit-integration` (from preserved `feat/eeg-01c-browser-diagnostic` @ `392314c`). See [EEG02_BRAINBIT_INTEGRATION.md](EEG02_BRAINBIT_INTEGRATION.md). Supports manual Standard (`T3/T4`) and Central Strap (`C3/C4` mapped onto SDK `ch[5]` / `ch[1]`) montages, clickable overhead electrodes, required forehead `REF / GND` indicators, 6-channel subsets, exclusion of inactive/invalid (`flat`, `clipping`, `no-contact`) channels from DSP calculations, concise assembly guide with official BrainBit manual links, and collapsed-by-default advanced diagnostics. Integrated `BrainBitProvider` with shared `SignalRuntime`, `ProviderRegistry`, `SignalSessionService`, `SafetyManager` STOP latch, `BrainBitPanel`, and Signal Lab (`88/88` unit, `36/36` audit unit, `64 passed / 2 skipped` E2E, `18/18` audit E2E). Physiological EEG stays strictly local and non-persistent; no unvalidated attention/relaxation metrics. **SDK redistribution gate remains active (`@neurosdk2/websdk@1.0.1` `ISC` + localized `vite.websdkPlugin.ts` workaround): do not merge or deploy without vendor confirmation.** Spiker:bit, Blockly (`feat/code-01-blockly-studio`), and NeuroJump branches untouched.

# EEG-01C/D Diagnostic Checkpoint PASSED | 2027-01-01

Physical Round 2 browser validation **PASSED** on `BRAINBIT-01` (`http://localhost:5189/`, `feat/eeg-01c-browser-diagnostic`): `FW 1.11.0`, 8-ch acquisition, `250 Hz` configured / `258.8 Hz` measured, `24,344` samples across `6,086` BLE callbacks, `0` sequence gaps, `0` non-finite samples, plus STOP, disconnect, reconnect, and manual restart pass (alongside Round 1 `Fp2 195 kΩ` / `Fp1 190 kΩ` resistance pass). **Working diagnostic preserved on `feat/eeg-01c-browser-diagnostic`; next milestone `EEG-02` prepared on separate branch `feat/eeg-02-brainbit-integration`** (SDK redistribution remains gated pending vendor confirmation; no merge/deploy).

# EEG-01D | 2026-12-16

Inspected BrainBit's official `gitlab.com/neurosdk2/neurosamples` and `sdk.brainbit.com/brainbit-2-devices` on `feat/eeg-01c-browser-diagnostic` (see [EEG01D_OFFICIAL_RESOURCES_AND_SDK_AUDIT.md](EEG01D_OFFICIAL_RESOURCES_AND_SDK_AUDIT.md)). Confirmed `@neurosdk2/websdk@1.0.1` (`ISC`) is the official browser Web Bluetooth SDK for `BB Pro` (`48.3`, `FW 1.11.0`), distinct from React Native (`react-native-neurosdk2`) and desktop (`pyneurosdk2`), and confirmed BrainBit's own `web/Websdk2_example` lacks a `Disconnect` button and hits the same 8-ch `204` vs `104` byte SDK packet bug patched in `tools/brainbit-web-diag/`. Official spectrum (`pyspectrum-lib` `1.0.2`) and emotions (`pyem-st-artifacts` `1.0.8`) have no browser JS/npm release (`FILTERS` is built into `@neurosdk2/websdk@1.0.1`). **Next physical gate before `EEG-02`:** user tests `BRAINBIT-01` on `http://localhost:5189/` (`Ctrl+Shift+R` -> sustained EEG, Resistance, Stop, Disconnect, Reconnect). Do not modify Spiker:bit, Blockly (`feat/code-01-blockly-studio`), NeuroJump, or merge/deploy.

# EEG-01A | 2026-12-14

EEG-01A investigation complete; EEG-01B blocked. Codex released ownership on feat/eeg-01-brainbit-integration from be2f38f12715a7cfa4840e54f96a2272bc9e1189. [Report and vendor request](EEG01A_COMPATIBILITY.md). Await official product mapping, browser lifecycle and terms before diagnostic work. No SDK, firmware, dependencies, UI or dev server changes. See ACCEPTANCE.md for checks. No hardware test, merge or deploy.

Codex released feat/rc2-readiness from 02d69b9. See RC2_READINESS.md,
ROADMAP and coordination docs. Both input CI runs green; no combined build
or physical claims. No server needed. Leave 5190 alone. Next: await signed
EEG-03 results, fetch and recheck accepted tips before any integration.

Codex released feat/sim-studio-practice from 433c18b. Includes Code Studio
33167ca combined starter/filter and SEC-01 dependencies/notices/selector
652b346. GameStudio and Preview now offer practice guidance, percent tuning
and synthetic presets; see ACCEPTANCE.md. Node 24 npm ci then npm run build,
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort on a free port
4173 with separately authorized private preview on 4175. Next: independent
review and CI. No live, firmware, safety or BrainBit changes.

GAME-03 | feat/game-acceptance from 567bd3d | Codex released.
GameStudio and CSS: simulated muscle jump default (20/35%), source labels,
unavailable state. Local bench config and tests exercise repeated jumps.
See GAME03_BENCH.md; run again with NEUROLAB_TEST_DISCONNECT=1 and
-g "mock authenticated" for disconnect. No real hardware or security approval.
Type check, lint, build, 93 unit, 6 public browser, 3 private bench and 1
disconnect passed. Initial second jump failed during collisions; test now
observes game time rollback before second flex. Next: independent review.

# GAME-03 instructor bench | WIP

Codex handoff on feat/game-03-live-instructor from 295cdde (ed5965e + a78a2ae).
See GAME03_BENCH.md for local build, tests and pending physical validation.
Private game, firmware and BrainBit untouched. No release or deployment.

# GAME-03 preparation | 2026-12-15

WIP review handoff on feat/game-03-emg-preparation from ac89221. Antigravity owns BrainBit.
No game UI integration: EmgPreflight is tested separately and never sends data.
Next: hardware owner follows RC1_HARDWARE_RECORD.md on the same instructor tab
(localhost:5184/devices). Record observations only; no biosignal files. Independent
review and authenticated hardware acceptance are required before game wiring.

# CODE-01 | 2026-12-15

Physical update: Signal Lab continuity and individual Blockly output responses
observed. Retest combined LED + toolbox servo after rebuilding the instructor
preview; see RC1_HARDWARE_RECORD.md. No firmware or runtime safety changes.

Codex released bench preparation on feat/code-01-blockly-studio at code fc0ba2f.
Documentation only: [pending physical checks](RC1_HARDWARE_RECORD.md), acceptance,
decisions and tasks. Instructor build passed; five 1366 mock checks passed.
PowerShell: set `$env:VITE_INSTRUCTOR_EMG='1'`, run `npx vite build --outDir logs/instructor-preview`,
then `npx vite preview --host localhost --port 5184 --strictPort --outDir logs/instructor-preview`.
Keep calibrated tab open. Next: collect owner observations; no GAME-03 implementation.

Starter switching follow-up to 8df6c12 on `feat/code-01-blockly-studio`. Codex ownership released.
CodeStudioPage, Preview and browser checks updated. Test repeated switches on /code-studio.
See ACCEPTANCE.md for results. Draft PR #14; check latest branch CI. Base:
`be2f38f12715a7cfa4840e54f96a2272bc9e1189`. Resolve this checkpoint with
`git log -1 --format=%H -- docs/code01/README.md`. No merge or deployment.

Local checks: type-check, lint, build, audit, 87 unit tests, 70 browser passes
(2 planned skips), then 21 targeted browser passes. See [report](docs/code01/README.md)
and [checks](ACCEPTANCE.md).
Changes: code-studio UI, programming services, project validation/types, tests,
Blockly 12.5.1 dependency, notices and docs. No device or game changes.
Node 24: npm ci, npm run dev, open /code-studio. Test synthetic starters first.
Next: review draft and Linux CI, then instructor bench check of calibrated input,
STOP and loss of freshness with virtual outputs only. BrainBit blocked at 2d515c5.

# Instructor EMG bench | 2026-12-14

UI source checkpoint 3adcf13e554b8f1d8d4da86a805aafa3334c35f9. Follow-up fixes standard preview rejection assertion only (ACCEPTANCE.md); hardware retest still pending. Ownership released.

**Current WIP, codex/instructor-emg-readonly.** Physical milestone recorded first at 424570aa71331c6629937c38b607726950a4f8d6. Follow-up changes SpikerBitPanel.tsx, CSS module, spikerbit.spec.ts, isolated Playwright config, tsconfig, branch CI and coordination docs. See ACCEPTANCE.md for results. No firmware or dependency change. Ownership released for hardware retest, no merge or deployment.

Current instructor preview: http://localhost:5187/devices#station-connect (supersedes 5184/5185). To recreate, use the PowerShell instructions below substituting rc1-emg-final and port 5187. Stop and disconnect any older tab first. Recalibrate once per new stream. See RC1_HARDWARE_RECORD.md for pending flicker and Signal Lab checks. Keep unencrypted signals instructor-only; no recordings.

**BrainBit connectivity preparation only:** after authorization, confirm exact headband model and firmware, supported browser/OS and official SDK licensing, BLE transport and available documented APIs. Start with discovery, station identification, connect/disconnect and power-cycle recovery on one unit, then test nearby units. Require signal provenance, stale/disconnected handling and local-only read-only operation before EEG work. No SDK installed or implementation started. No joint Spiker:bit testing or physical outputs.

**Physical milestone passed (owner, 2026-12-14):** actual wireless muscle acquisition, successful rest and flex calibration, responsive normalized activation, muscle-controlled virtual LED and proportional virtual servo. Tested on cc485fe with unchanged NL-SB-EMG-OPEN v1.0.0 (unencrypted instructor self-test only). No physical actuator, student use, Signal Lab hardware continuity or revised UI acceptance implied.

## Earlier notes

WIP on codex/instructor-emg-readonly from cc485fe. Codex ownership released. Instructor preview http://localhost:5185/devices#station-connect (use build commands below with rc1-live-preview and port 5185). Old 5184 preview unchanged. SpikerBitPanel.tsx, its CSS module and spikerbit.spec.ts updated for live matrix and needle. See ACCEPTANCE.md. Next: confirm large previews and Signal Lab physically; never run both previews connected. No release.

## Connectivity checkpoint (historical)

WIP: codex/instructor-emg-readonly, verified implementation 0327684af69b22273a939bab7165acd8d8aa930d. Codex released implementation ownership. Connectivity passed on the instructor preview; [physical evidence](RC1_HARDWARE_RECORD.md) supersedes the earlier pending notes. No app or firmware edits. Checkpoint updates coordination docs, firmware guides, SHA256SUMS and branch CI trigger/checksum verification. [Local results](ACCEPTANCE.md); check Actions on the checkpoint SHA for Linux status. Independent review and release pending. No merge or deployment.

Next: instructor self-test only, no servo or students. Use [the verified HEX and procedure](firmware/spikerbit/emg-open-readonly/README.md). Existing preview http://localhost:5184/devices#station-connect. To recreate from this checkout in a fresh PowerShell with Node 24 and npm ci completed, isolate the instructor bundle from dist:

```powershell
$env:VITE_INSTRUCTOR_EMG = '1'
npm.cmd run build -- --outDir "$env:TEMP/rc1-bench-identity"
Remove-Item Env:VITE_INSTRUCTOR_EMG
npm.cmd run preview -- --host localhost --port 5184 --strictPort --outDir "$env:TEMP/rc1-bench-identity"
```

## Prior checkpoints (historical)

WIP on codex/instructor-emg-readonly from 2408d31. Protocol validator, provider, panel and tests updated. Codex released ownership; instructor preview restarted on localhost:5184. Refresh and check the instructor banner before reconnecting. No reflash. Physical packet and calibration tests pending.

Branch codex/instructor-emg-readonly from 1425e6a. Codex released ownership. Added separate firmware, provider validation, warnings and browser cases. See ACCEPTANCE.md. Next: electrode-free flash and Chrome discovery on localhost:5184, then validate STOP before body contact. No deployment. [Procedure](firmware/spikerbit/emg-open-readonly/README.md)

# School RC1 verification | 2026-12-14

School station recovered at f5d2cf9; separate private checkout 6537199. Codex released software verification ownership. No source or firmware changes. See [school verification and local launch](RC1_CODEX_VERIFICATION.md) and [pending hardware gates](RC1_HARDWARE_RECORD.md). Next: instructor flashes authenticated HEX with no electrodes or servo, then tests bonded access and unauthorized-host rejection. No merge or deployment.

# UI-02 | integration/student-experience-rc1 | 2026-12-13

Codex released ownership for independent review. [Draft PR 11](https://github.com/Midnight-Ramen/NeuroLab/pull/11) targets feat/student-devices. Pushed implementation 97b19978d3c9ad471b9b6ca9605fec1f0c5f8a10 followed by documentation only. Resolve tip with git ls-remote origin refs/heads/integration/student-experience-rc1. No outstanding implementation edits or local test runs. Loopback preview intentionally running on 4173, 4174 and 4175.

Router, Home, Devices, Game Studio, shell, Signal Lab, teaching copy, session artifact aggregation, tests, preview config and CI changed. [Integration decisions, verified results and local commands](STUDENT_EXPERIENCE_RC1.md). No new dependencies. Next independently reproduce the four-device navigation, synthetic and mock hardware transitions and game isolation at the tested commit. Original components and combined candidate need separate independent acceptance. No physical signoff, merge or deployment.

## Earlier checkpoints (historical)

# Student interface | feat/student-devices | 2026-12-13

Codex released implementation ownership. [Draft PR 10](https://github.com/Midnight-Ramen/NeuroLab/pull/10) targets fix/stage-3-output-safety at b66f175. Pushed implementation bf9faf308c1c46bcd2eeb66d582c5495ba0f470a, followed by a documentation-only handoff. Resolve the tip with git ls-remote origin refs/heads/feat/student-devices. No outstanding local edits or test processes at handoff.

Home, Devices, shell, dialogs, workspace labels and browser checks changed. [Rationale and screenshots](docs/ui/README.md). Windows Node 24 passed build, lint, 69 unit tests, 36 original audit unit tests, 49 Chrome workflows and 18 original browser audits. Two duplicate performance cases intentionally skipped. Functional viewports 1366x768, 1600x900 and 1920x1080. [Linux CI](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/49140267085) passed including type-check and dependency audit. Mock Bluetooth only. No bench acceptance. Game Studio remains unavailable on this hardware baseline.

Next, independently review keyboard navigation and STOP during setup, then compare the Home and Devices screenshots at laptop widths. Use Node 24, npm ci and npm run dev for local exploration. Run npm run build before npm run test:e2e. The parallel UI PR shares presentation changes only. Review each against its own base. No merge or deployment.

## Historical checkpoints

# Stage 3-R | 2026-12-13

Codex released implementation ownership on fix/stage-3-output-safety, [draft PR 8](https://github.com/Midnight-Ramen/NeuroLab/pull/8) targeting codex/stage-3-live-emg. Remote tested implementation 99ae6ddb05de5b048ad63053465d28b6e2c7e796, followed by this documentation checkpoint. Resolve the documentation tip with git ls-remote origin refs/heads/fix/stage-3-output-safety. No unfinished local tests or outstanding implementation edits.

Changed the BLE transport, protocol, provider, output adapter, Devices panel, Header, index.html and regression tests. [Remediation evidence](STAGE3_REMEDIATION.md) covers the dispatch and clock rules, limitations and passing Windows and Linux runs. No firmware changes. Start locally with Node 24, npm ci and npm run dev -- --host localhost --port 5174 --strictPort, then visit /devices.

Next, Antigravity should independently reproduce the original cf64fa4 findings against 25c9f1f and rerun the corrected probes at 99ae6dd, including the held-write STOP ordering and frozen-clock cases. Keep physical outputs on hold. No servo test, merge or deployment authorized.

## Earlier checkpoints (historical)

# NeuroLab Handoff

Stage 3 WIP - ownership released by Codex on codex/stage-3-live-emg, [draft PR 6](https://github.com/Midnight-Ramen/NeuroLab/pull/6). Base 7836c5c. Verified remote implementation checkpoint 5e1b0549200e87794ba929ec7069d6e31b46b1f5 followed by this hardware display and test update. Resolve current tip with git ls-remote origin refs/heads/codex/stage-3-live-emg. See ACCEPTANCE.md for results. Devices, Signal Lab, provider/runtime, output gates, station guidance, CI and tests changed. Original firmware and dependencies unchanged. No physical acceptance, merge or deployment.

Next action: verify branch status and latest CI, then with electrodes and servo disconnected perform [authenticated bench steps](EMG_STAGE3_PLAN.md). No listed board or MICROBIT drive was available. Log only outcomes. Run npm run dev -- --host localhost --port 5174 --strictPort and open /devices. Development server left running for the operator. Earlier entries below are historical.

EMG-01B physical diagnostic usability accepted on 2026-12-11. Preserve firmware and interface at `7e2725d` on `feat/emg-01b-classroom-ble`; authenticated fallback remains at `062a724`. This checkpoint changes documentation only. Start the local interface with `npm run dev -- --host localhost --port 5174 --strictPort` and open /devices. See [physical results](EMG01B_CLASSROOM.md) and [Stage 3 plan](EMG_STAGE3_PLAN.md). Next decision: approve a staff-provisioned encrypted station pilot, not open student EMG. Ownership released; no deployment.

Last updated: 2026-12-10. **Milestone `EMG-01` — Stopped at Physical Hardware Validation Gate. Branch: [`feat/emg-01-spikerbit-ble`](https://github.com/Midnight-Ramen/NeuroLab/tree/feat/emg-01-spikerbit-ble).**

- Base checkpoint: [`8f6c81305bf11ebae8c7cd498fbaef48bf7eea7b`](https://github.com/Midnight-Ramen/NeuroLab/commit/8f6c81305bf11ebae8c7cd498fbaef48bf7eea7b) (consolidated Phase 2 foundation). Does **not** depend on `feat/phase-02a-game-studio`.
- **Implementation owner (`feat/emg-01-spikerbit-ble`): Stopped cleanly at the physical Windows Chrome hardware gate (`EMG01_CHECKLIST.md`).**
- **Completed Software & Precompiled Firmware:**
  - Precompiled Universal `.hex` builds (`battery-power-check`, `ble-diagnostic`, `emg-streaming`) under `firmware/spikerbit/` with SHA-256 inventory and Stage 0->Stage 4 battery-first diagnostics.
  - Lightweight Web Bluetooth UART transport (`SpikerBitBleTransport.ts` — GATT enumeration, discovery mode toggle, `20 B` chunk queue, no silent `getDevices()`), `NL-SB1` v1 parser (`SpikerBitProtocol.ts`), `SpikerBitProvider.ts` (sequence/loss/Hz/RTT/Button A diagnostics, packet tracer, hysteresis thresholds, `raw = null` envelope truth, zero hardware persistence), and `SpikerBitOutputAdapter.ts` (arm-gated LED & `P0` servo).
  - `/devices` `SpikerBitPanel.tsx` (live EMG envelope plot, calibration, GATT inspector, live RX/TX packet visualizer, bidirectional test controls, battery/BLE troubleshooting) + `/signal-lab` Spiker:bit selection & recording privacy guard.
  - Documentation: `EMG01_HARDWARE.md`, `EMG01_PROTOCOL.md`, `EMG01_CHECKLIST.md`, updated `HARDWARE.md`, `ROADMAP.md`, `DECISIONS.md` (`ADR-014`), `TASKS.md`, `ACCEPTANCE.md`, `CHANGELOG.md`.
- **Verified Software Test Results (Under Node `v24.23.0`, mocked BLE transport):**
  - `npm run type-check`: pass (`0` errors) · `npm run lint`: pass (`0` warnings) · `npm test`: `53/53` · `npm run test:audit:unit`: `36/36` · `npm run build`: pass · `npm run test:e2e`: `37 passed, 2 skipped` (`spikerbit.spec.ts` ×3 viewports passed) · `npm run test:audit:e2e`: `18/18` · `npm audit`: `0` vulnerabilities.
- **Physical Hardware Limitations & Exact Next Action for User:**
  - Do **not** assume USB serial EMG/LED/servo operation guarantees wireless BLE reliability.
  - User executes Stage 0 (`neurolab-battery-power-check.hex`) -> Stage 1 (`neurolab-ble-diagnostic.hex` + Chrome BLE GATT/Packet Inspector on `/devices`) -> Stage 2 (`neurolab-emg-streaming.hex` bench servo w/ zero electrodes) -> Stage 3/4 (`2× AA` battery-only EMG) using [`EMG01_CHECKLIST.md`](EMG01_CHECKLIST.md) and records results before merging PR or moving to EMG streaming sign-off.
- **Strict Guards Enforced:** No merge to `main`, no Vercel deploy, no hardware biosignals stored/exported, no `BlueBird` dependency for Spiker:bit, no `@neurosity/sdk`, no private game/Sight2Motion code copied.

---

## Previous Phase 2 Remediation Handoff (Preserved Reference)

*(Branch `fix/phase-02-acceptance`, code `37ae83b`, consolidated foundation `8f6c813`)*

- Branch: [`fix/phase-02-acceptance`](https://github.com/Midnight-Ramen/NeuroLab/tree/fix/phase-02-acceptance).
- Verified implementation and last verified remote code SHA: `37ae83b6f93df20814e7cda124736bb56961c40b`. Final documentation/evidence-only checkpoint follows it; get exact current tip with `git rev-parse HEAD` and `git ls-remote origin refs/heads/fix/phase-02-acceptance`.
- Draft [PR #3](https://github.com/Midnight-Ramen/NeuroLab/pull/3) targets `feat/phase-02-signal-lab`. PR #1/#2 remain open/unmerged. Main/prototype `171a5c528c723089584ca3f4e36487b7572aa7ed` and tag `v0-prototype` preserved; audit feature branch remains `93376a0458a92486d0d9d15c4aa519eca7024240`.
- **Implementation owner: None — Codex released ownership.** No ownership conflict detected. All recoverable work pushed; working tree clean after this documentation checkpoint. No unfinished command/test/preview server remains.

## Completed implementation

Groups A/B/C/D are checkpointed at `15a1ee9`, `ecfba96`, `f66948a`, `37ae83b`. App-lifetime runtime and single-owner provider registry keep acquisition/recording across routes. Per-stream quality, deadline watchdog and authorization-time freshness fail closed; recovery requires manual arm. STOP persists stopped-only. Calibration validates input/storage and captures current isolated samples with cleanup. Hysteresis has configurable release and unique event identity. Recording uses a shared original timestamp timeline with immutable start calibration; strict synthetic JSON import, rate/gap-driven playback and seek invalidation preserve data integrity. Import immediately plays and recording can always stop during dropout. Effective compiler checking and compatible secure development tools are in place. Approved CSS and validated numerical DSP core remain unchanged.

See [PHASE2_REMEDIATION.md](PHASE2_REMEDIATION.md) for every finding, affected-source references, reproductions, fixes, evidence and limitations; [docs/SIGNAL_TELEMETRY.md](docs/SIGNAL_TELEMETRY.md) for the versioned in-process contract; [evidence](docs/audits/phase-02-remediation/verification.json) for results. Changed modules are signals runtime/registry/session/providers/recorder/calibration, SafetyManager, AppProviders/Signal Lab, tests/tooling/CI and coordination docs. Production dependency versions are unchanged; development tools upgraded as documented. No private game source/assets were copied.

## Verified results

46/46 unit; 36/36 original service/UI/numerical audit; 18/18 original browser executions (six cases × three viewports); full browser 34 pass/2 intentional duplicate-performance skips. All 42 original assertions are unchanged/passing. Clean install, effective TypeScript (including negative control), lint, build and full npm audit (0) pass. Three viewport screenshots inspected. One-minute real browser acquisition/navigation/capture, bounded memory/sample counts, no data uploads/page errors, and headless/lifecycle/jitter regressions pass. Linux runs [47995623965](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/47995623965) and [47995676101](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/47995676101) pass for verified code. The final docs/evidence commit uses identical implementation; check its own CI status when resuming.

Original historical independent audit RED is preserved in [PHASE2_AUDIT.md](PHASE2_AUDIT.md); its 30 failed assertions across 15 findings are now resolved in self-verification. Codex was the original auditor and implementer: another reviewer must independently accept this commit.

## Exact next action

Independent reviewer: fetch/status/log/ls-remote, read AGENTS/ROADMAP/ARCHITECTURE/SAFETY/TASKS/DECISIONS/ACCEPTANCE and this handoff, inspect the final pushed tip against `93376a0`, then reproduce:

```sh
npm ci
npm run type-check
npm run lint
npm test
npm run build
npm run test:audit:unit
npm run test:e2e
npm run test:audit:e2e
npm audit
```

Browser tests need installed Google Chrome (`npx playwright install --with-deps chrome` on clean Linux). Audit runners copy the original `.txt` sources verbatim into ignored `logs/phase2-audit`; do not edit or weaken them. Use Node 24. Record an independent GREEN/YELLOW/RED verdict; do not start Phase 2A without separate authorization. No implementation is awaiting silent repair and no known finding remains failing.

## Remaining limits and separate checkpoint

No real sensors/outputs or game transport exist. STOP reload durability needs available localStorage; never store armed state. Browser scheduling cannot guarantee physical stopping after communications loss. One-minute performance evidence is not a long-duration/low-end certification or controlled baseline regression comparison. Local data is not encrypted; Google Fonts GET requests remain. Vercel main auto-deploy guard remains unverified; no main merge/deployment is authorized.

Private GAME-01 remains clean/released at `ee97fc0a6c03057f5961e5e19ee3bb02f87c3bff` in separate `Midnight-Ramen/NeuroLab-Games` (draft PR #1). Its final Linux run has 27 functional passes and three performance assertion failures, so readiness remains YELLOW. Exact game follow-up is investigation of software-rendered frame timing on Linux; do not weaken >20-frames/4s assertion or integrate it here. No Phase 2A, Blockly, physical connectivity, 3D hand, Sight2Motion modification, main merge or Vercel deployment was performed.
