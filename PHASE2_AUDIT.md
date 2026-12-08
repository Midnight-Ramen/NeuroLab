# Phase 2 Independent Acceptance Audit — RED

**Auditor:** OpenAI Codex · **Date:** 2026-12-07 (America/Los_Angeles)
**Audited branch:** `feat/phase-02-signal-lab`
**Audited tip:** `ab5b6fb4365f6b78b46f9babfddf7023ae5b9d23`
**Code checkpoint:** `84110547b934835eb8ac417c77a58b4ce8887446`
**PR #1:** `30a52a9b2e17c9ed9864b1ec0cb1c2d010c9218d` → `main`
**PR #2:** audited tip → `feat/phase-01-foundation`

**Verdict: RED — acceptance withheld.** The existing regression suites reproduce successfully. Additional probes expose failures in freshness safety, headless operation, calibration, event semantics, and recording integrity. These are acceptance gaps, not failures of the previously reported test commands. No application source, accepted tests, dependency lockfile, CI, or deployment configuration was changed. No fixes were applied.

Implementation ownership remains released. Remediation requires separate authorization. GAME-01 in the separate private `Midnight-Ramen/NeuroLab-Games` repository is independently authorized; that authorization does not permit NeuroLab remediation or Phase 2A integration.

## 1. Reproducibility of unit, DSP, workflow, browser and build tests

Environment: Windows, Node `24.15.0`, npm `11.12.1`, locked Vitest `3.2.7`, Vite `6.4.6`, Playwright `1.65.1`, installed desktop Chrome. `npm ci --no-audit --no-fund` installed 325 packages successfully. PR #1 and #2 have identical dependency manifests and lockfiles.

| Check | PR #1 exact source archive | PR #2 exact checkout |
|---|---|---|
| `npm run type-check` | Exit 0; ineffective (A13) | Exit 0; ineffective (A13) |
| `npm run lint` | Pass, 0 warnings | Pass, 0 warnings |
| `npm test` | 4 files, **20/20 pass** | 6 files, **33/33 pass** |
| `npm run build` | Pass, including actual TS project checks | Pass, including actual TS project checks |
| `npx playwright test` | **12/12 pass**, 3 viewports | **24/24 pass**, 3 viewports |

PR #1 was tested in an isolated archive of its exact commit, using the same locked dependency installation; the active branch was not switched. The historical Linux CI runs on `8411054` and `ab5b6fb` were verified successful via GitHub. This audit did not create a Linux runner locally.

The final **additional** audit evidence contains **36 service/UI assertions: 10 pass, 26 fail**, and **6 browser assertions: 2 pass, 4 fail**. Multiple assertions exercise variants of one defect; these are not 30 separate defects. The probe harness initially needed `globals: true`; one timer-count assertion was replaced with observable callback behavior and passed. Those harness issues are excluded from findings. Durable STOP across reload and the particular hysteresis margin are explicit audit expectations that need a documented policy.

### A13 — P2: standalone type-check does not inspect the application (both PRs)

**Files:** `package.json:19`, `tsconfig.json`.
**Reproduce:** `node node_modules/typescript/bin/tsc --noEmit --listFiles` prints no files and exits 0: the root config has `files: []` and project references. Plain `tsc` does not traverse those references.
**Recommendation:** use build mode or explicit checks of both referenced projects; retain the production build check. A passing build currently provides real TS verification, so the audit does not claim unchecked code was shipped.

## 2. Scientific correctness of FFT, Welch PSD, band integration, notch and RMS

**Valid-input numerical controls pass.** A complex 64-point FFT agrees with a separately implemented O(N²) DFT within `1e-10` absolute error. Welch output agrees bin by bin with independently calculated Hann-windowed direct periodograms within `1e-10`; integrated density agrees with averaged window-weighted energy. DC removal, averaging, and single-sided DC/Nyquist scaling are correct for the tested configuration.

Band integration uses nonoverlapping documented intervals: delta `[0.5,4)`, theta `[4,8)`, alpha `[8,12)`, beta `[12,30)`, gamma `[30,100]`, with rectangular `PSD × df` bin integration. Boundary fixtures pass. At 250 Hz with 256 samples, bin spacing is approximately `0.9766 Hz`; leakage and finite resolution remain expected limitations. The displayed spectrum stops at 65 Hz while gamma integrates through 100 Hz; reported peak search is limited to 0.5–45 Hz. Those ranges should accompany future adapter documentation.

At both 250 and 500 Hz, the notch test retains more than 196 of the theoretical 200 units of 10 Hz power while residual 58–62 Hz power is below `0.01` after settling. The EMG RMS matches the last 50 raw samples (100 ms at 500 Hz) and a known sine's `amplitude / sqrt(2)`.

The algorithm review used [SciPy Welch documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html) and [notch documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.iirnotch.html) as references. This is numerical validation of synthetic processing, not clinical or physical sensor validation. Invalid calibration and timestamp handling below prevent overall scientific acceptance.

## 3. Calibration accuracy, invalid baselines and threshold hysteresis

Valid linear rest/midpoint/active normalization maps to `0 / 0.5 / 1` and calibration persistence reproduces in the existing browser tests.

### A03 — P2: invalid baselines and stored profiles are accepted

**File:** `src/services/signals/SignalProcessing.ts:490` and `:534`. **Probes:** C01, C02.
**Reproduce:** call `buildCalibrationProfile('emg', [], [])`, equal baselines `[100] / [100]`, reversed `[100] / [10]`, or nonfinite inputs. All return profiles instead of rejecting. Equal/reversed baselines fabricate an active mean at least `restMean + 0.01`; a stored profile with `restMean:100, activeMean:10, threshold:-3` also loads.
**Recommendation:** validate sample count, finite values, signal type, bounds, and meaningful separation/noise; return an explicit failure and preserve the last valid profile.

### A04 — P2: calibration capture can use stale metrics, mix targets, and continue after invalidation

**Files:** `src/features/signal-lab/components/CalibrationModal.tsx:46`, `:69`, `:78`, `:93`; `src/features/signal-lab/SignalLabPage.tsx:478`. **Probes:** U01–U04.
**Reproduce:** begin EEG rest capture, then change its metric callback from 10 to 30 halfway through. Capture still reads the old callback (the page callback closes over an older EEG band result). Capture EEG rest, switch to EMG: active capture remains enabled and reuses EEG baseline units. Lose contact halfway through active capture: a profile is still saved. Unmount during capture: one capture interval remains running.
**Recommendation:** read the latest metric through a current ref/service getter, reset capture state on target changes, cancel on quality/freshness loss, and clear the interval in effect cleanup on unmount.

### A05 — P2: threshold events chatter and repeat on non-signal notifications

**Files:** `src/services/signals/SyntheticProviders.ts:583`, `PlaybackProvider.ts:227`, `SignalSessionService.ts:118` and `:217`. **Probes:** C03, H02.
**Reproduce:** alternate normalized EMG `0.349 / 0.351 / 0.349 / 0.351` around the default `0.35` threshold: two rising events occur. There is one comparison threshold and no release threshold/hysteresis. Separately publish one rising edge, trigger STOP and save calibration: three telemetry callbacks still report `thresholdJustTriggered:true`, although the event counter is only one.
**Recommendation:** define rising/release thresholds and debounce policy, and specify event identity/delivery semantics. Consumers can currently deduplicate using the counter, but the boolean alone is unsuitable as a once-only event trigger. The exact hysteresis margin needs product agreement.

## 4. Freshness, artifacts, dropout and persistent STOP

Explicit simulated dropout correctly inhibits outputs and recovery does not rearm them in the existing tests. Artifact generation, poor-contact classification and notch behavior were inspected; these are synthetic conditions, not measured electrode quality. STOP survives dropout recovery, calibration updates, stream teardown and in-app navigation until manual reset.

### A01 — P1: freshness does not expire independently, and idle/pause can retain output permission

**Files:** `src/services/signals/SignalSessionService.ts:94`, `:181`, `:247`; `src/services/safety/SafetyManager.ts:24`; `src/features/signal-lab/SignalLabPage.tsx:211` and `:283`. **Probes:** S01–S04, B01.
**Reproduce:** publish a fresh frame, arm, then allow 1000 ms without another publication: the cached report remains fresh. Publish a null timestamp or call `resetToIdle()` after arming: `isOutputPermitted()` remains true. In Chrome, arm and click Pause Stream; it still displays Armed after one second. A fresh aggregate timestamp also permits a five-second-old EMG sample to report activation `0.9`.
**Recommendation:** fail closed with no valid sample, disarm on pause/teardown, validate each consumed stream's timestamp, and move expiration into a UI-independent watchdog/request gate. Reconnection must restore freshness only, never arming. There are no active physical adapters in this phase; these tests demonstrate permission-state defects, not observed physical movement.

### A12 — P2: STOP latch is in-memory only and disappears on reload

**File:** `src/services/safety/SafetyManager.ts:22`. **Probe:** B03.
**Reproduce:** click STOP, reload the page: STOPPED/Reset disappears without manual reset. Startup is still safe/disarmed, so this does not cause automatic movement. It conflicts with the unqualified persistent-latch wording in `SAFETY.md`.
**Recommendation:** agree whether the latch must persist across reload/restart; persist only the stopped state if required, and never restore an armed state. Otherwise narrow the safety claim to an app session.

## 5. Recording/playback timestamps, malformed input and privacy

Local JSON round-trip for a representative generated recording passes its own import-size limit. Schema-version rejection and no-valid-frame rejection work. No human recordings were used. Static review found no biosignal upload path. Browser observation found only GETs to Google Fonts, with no request bodies; there is third-party font traffic, so the app is not completely offline. This bounded observation does not prove absence of every possible network path.

### A06 — P1: storage independently truncates EEG and EMG and retains the wrong duration

**File:** `src/services/signals/SignalRecorder.ts:184`. **Probe:** R02.
**Reproduce:** save aligned 12-second data (3000 EEG at 250 Hz and 6000 EMG at 500 Hz). Storage retains 2500 EEG frames (10 seconds) and 4000 EMG frames (8 seconds). First timestamps become `3000` and `5000` for a fixture starting at `1000`, yet metadata still says 12000 ms. Playback loops these arrays independently. Combined playback is therefore shifted by two seconds and has inconsistent loop lengths.
**Recommendation:** trim to one common timestamp interval, recompute counts/duration, and replay both streams on one timestamp-based playhead, preserving any intentional gaps.

### A07 — P2: save mutates caller metadata; reload discards calibration metadata

**File:** `src/services/signals/SignalRecorder.ts:139` and `:185`. **Probes:** R03, R04.
**Reproduce:** save the 3000/6000 fixture; original metadata now says 2500/4000 although its original arrays retain their full length. Save a recording with `metadata.calibrationSnapshot`; `recordingStorage.list()` returns it without that field because validation rebuilds metadata without the snapshot.
**Recommendation:** copy metadata before compaction and validate/preserve the calibration snapshot through import and reload.

### A08 — P2: malformed or non-synthetic recordings are accepted and relabeled

**File:** `src/services/signals/SignalRecorder.ts:92` through `:150`. **Probes:** R01 variants.
**Reproduce:** import negative/zero sample rates, normalized activation `2` with negative muscle power, reversed timestamps, timestamp `1e309` (Infinity), or `isSimulated:false`. Each fixture is accepted; the last is silently rewritten as synthetic. Validators filter invalid frames instead of enforcing timeline integrity.
**Recommendation:** enforce finite monotonic timestamps, sensible rates/durations/counts, numeric bounds and provenance; reject unsupported real data instead of relabeling it. Confirm byte-size and empty/partial-stream policy explicitly.

### A09 — P2: playback ignores declared rates and seek retains prior signal history

**File:** `src/services/signals/PlaybackProvider.ts:102` and `:187`. **Probes:** R06, R07.
**Reproduce:** a recording declaring 500 Hz EEG / 1000 Hz EMG advances 10/20 samples per 40 ms at 1x: half the declared speed. After building a 300-sample waveform window, `seek(0.8)` leaves that window and the old latest sample/spectrum intact. A paused scrub changes the slider without rebuilding displayed samples.
**Recommendation:** use the recording timeline/rates, clear or rebuild analysis windows on seek/loop discontinuities, and update the paused display from the new position. Alternatively reject unsupported rates explicitly.

### A10 — P2: import's immediate playback uses stale React state

**File:** `src/features/signal-lab/SignalLabPage.tsx:465`. **Probe:** B04.
**Reproduce:** import valid JSON into an empty saved-recordings list. The new item appears, but the playback region does not. `setSavedRecordings(next)` is followed immediately by `handlePlayRecording()`, whose closure still searches the previous list. Manual Play Session works afterward.
**Recommendation:** construct playback from the validated imported recording directly, or pass the new list explicitly.

### A11 — P2: dropout disables the active recording's Stop & Save action

**File:** `src/features/signal-lab/components/SignalQualityPanel.tsx:258`. **Probe:** B05.
**Reproduce:** start a recording, simulate dropout: Stop & Save becomes disabled. Restore Signal is needed to finish/save it.
**Recommendation:** allow stopping an active recording regardless of contact; only starting a new recording should be gated.

## 6. Headless telemetry while Signal Lab is not mounted

### A02 — P1: headless providers do not feed the advertised telemetry hub

**Files:** `src/services/signals/SignalSessionService.ts:118`; `src/features/signal-lab/SignalLabPage.tsx:200` and `:277`; `src/services/signals/index.ts`. **Probe:** H01.
**Reproduce without mounting React:** instantiate `SyntheticEMGProvider`, subscribe, start, advance 200 ms. Five provider frames arrive, but `signalSessionService.getTelemetry().emg.sample` remains null and the hub remains idle. All production `publishTelemetry()` orchestration is in Signal Lab. Unmounting that page resets the hub to idle.
**Recommendation:** implement or explicitly specify a service-owned session lifecycle connecting selected provider subscriptions, telemetry, calibration, and freshness, independent of route mount. The existing headless test manually calls `publishTelemetry()`; it verifies access to a snapshot, not autonomous headless acquisition. The lower-level providers and stores are reusable already.

## 7. Provider lifecycle, cleanup and duplicate loops

Repeated `start()` calls on EEG, EMG and playback each produce exactly four callbacks in 160 ms, not eight. Unsubscribe prevents subsequent callbacks, and repeated `stop()` calls are safe. Synthetic acquisition effect cleanup clears its interval. No duplicate provider acquisition loop was reproduced.

Calibration's separate interval leaks on unmount (A04), which is a real lifecycle defect. The final lifecycle control asserts observable callbacks; fake timer counts alone were not used as defect evidence.

## 8. Sufficiency for future external game adapters

**Field coverage is useful; the runtime contract is not acceptance-ready.** The barrel exports EEG/EMG providers, local playback, calibration and telemetry with normalized activation, bands, aggregate quality/freshness, edge count and STOP state. No Signal Lab UI import is required to instantiate providers or read/write the hub.

Before a future adapter relies on this interface, resolve A01, A02, A05 and A06/A09. Document stream selection and lifecycle ownership, per-stream freshness, event deduplication/reset identity, source-switch behavior, sample versus delivery time, and supported playback rates. No Phaser, game adapter, Pillowfort asset or Phase 2A integration was added during this audit.

## 9. Dependencies, licensing, security and performance

### A14 — P1: current development tooling has critical/high audit advisories

**Files:** `package-lock.json`, `package.json`.
**Reproduce:** `npm audit --json` returns **9 affected package entries: 2 critical, 1 high, 6 moderate**. Critical entries are `tinypool@1.1.1` and its dependent `vitest@3.2.7`; the high entry is `cross-spawn@7.1.0`. All are development dependencies. `npm audit --omit=dev --json` reports **0** production advisories. No dependency changed between PR #1 and PR #2, so this is inherited, not a new Phase 2 dependency regression.

See [Tinypool worker-options advisory](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [Tinypool run-options advisory](https://github.com/advisories/GHSA-85c8-ppgw-ccpr), and [cross-spawn Windows advisory](https://github.com/advisories/GHSA-w3gc-668g-rf8f). These describe conditional attack paths; this audit did not demonstrate an exploitable NeuroLab production route.
**Recommendation:** authorize a compatible toolchain/lockfile update, review the dependency paths and exposure conditions, and rerun acceptance. Do not use an unreviewed `npm audit fix --force`.

Lockfile license metadata includes MIT, ISC, Apache-2.0, BSD, BlueOak, MIT-0, Python-2.0 (`argparse`) and CC-BY-4.0 (`caniuse-lite`). No new runtime dependency or copyleft license was identified in the Phase 2 diff. Metadata review is not a complete redistribution/legal audit; there is no root project LICENSE file. Sight2Motion was not accessed, copied or modified by Codex.

One four-second Combined Chrome sample used **246.771 ms script time**, heap **6,442,388 → 7,644,776 bytes**, and **0 page errors**. That is below the historical 318.06 ms sample, but machine/load/method differences prevent a controlled regression conclusion. No sustained leak or performance regression was established. One 1366×768 Combined screenshot was visually inspected; original multi-viewport overflow checks pass. Long-duration/low-end-device profiling remains unexecuted.

## 10. Multi-agent documentation consistency and remaining gates

### A15 — P3: claims need to distinguish implemented accessors from verified runtime behavior

**Files:** `ACCEPTANCE.md`, `HANDOFF.md`, `TASKS.md`, `SAFETY.md`, `ARCHITECTURE.md`, `THIRD_PARTY_NOTICES.md`.
**Evidence:** historical documents call watchdog/headless behavior complete without the above failure cases. `HANDOFF.md` correctly distinguishes code SHA `8411054` from docs tip `ab5b6fb`; the latter contains only Markdown changes. The checked branch, PR bases, released ownership and protected prototype are consistent. Lucide's installed LICENSE credits Cole Bemis/Feather and Lucide Contributors, whereas the notices list Luca Burgio.
**Recommendation:** retain historical test evidence but make the independent RED verdict and open defect list authoritative; correct safety/headless claims during authorized remediation and repair attribution notices. This checkpoint updates coordination status only, not the implementation claims in architecture/safety prose.

PR #1 remains open, unmerged; PR #2 remains stacked on it. `main` is still `171a5c528c723089584ca3f4e36487b7572aa7ed`; annotated `v0-prototype` resolves to the same commit. The Vercel connector's accessible team lists nine projects but no NeuroLab project. Therefore the dashboard Git/ignored-build guard for NeuroLab could not be independently verified. No Vercel configuration was changed and no deployment was requested. The feature branch retains `git.deploymentEnabled:false`.

**Exact next NeuroLab action:** obtain explicit authorization for a Phase 2 remediation milestone, starting with A01 and A02, then repair calibration/events and recording integrity and rerun the acceptance probes. Keep `main`, PR merge gates and Phase 2A frozen. GAME-01 proceeds separately after this audit checkpoint is pushed.

## Recoverable evidence and reproduction

Versioned evidence lives in [`docs/audits/phase-02/`](docs/audits/phase-02/). Probe sources are stored as `.txt` audit artifacts, so they do not alter the accepted test suites or lint scope. To reproduce, copy them into the ignored scratch directory, removing only the final `.txt` extension:

```powershell
New-Item -ItemType Directory logs/phase2-audit -Force | Out-Null
Get-ChildItem docs/audits/phase-02/probes | ForEach-Object {
  Copy-Item -LiteralPath $_.FullName -Destination (Join-Path 'logs/phase2-audit' $_.BaseName)
}
npx vitest run --config logs/phase2-audit/vitest.audit.config.ts
npx playwright test --config logs/phase2-audit/playwright.audit.config.ts
```

The extra audit assertions intentionally express requirements the checkpoint does not meet. Keep diagnostic files outside normal lint/production input; move scratch artifacts out before a normal repository-wide lint run. The saved merged results incorporate the corrected provider lifecycle control and the additional contact-loss probe. No test or server process was left running at checkpoint preparation.
