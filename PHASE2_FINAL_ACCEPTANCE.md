# NeuroLab — Independent Phase 2 Final Acceptance

**Reviewer:** Google Antigravity (independent acceptance; no implementation code modified)  
**Date:** 2026-12-08 (America/Los_Angeles)  
**Repository:** `https://github.com/Midnight-Ramen/NeuroLab`  
**Reviewed Branch / PR:** `fix/phase-02-acceptance` · Draft [PR #3](https://github.com/Midnight-Ramen/NeuroLab/pull/3) (targeting `feat/phase-02-signal-lab`)  
**Exact Audited SHA:** `f960c61b048dbcee81be42d294670dd227efee7c`  
**Verified Implementation Code SHA:** `37ae83b6f93df20814e7cda124736bb56961c40b`  
**Baseline RED Audit SHA:** `93376a0458a92486d0d9d15c4aa519eca7024240`  
**Review Report Branch:** `review/phase-02-final-acceptance`

---

## Final Verdict: **GREEN**

All 15 findings (`A01–A15`) from [`PHASE2_AUDIT.md`](PHASE2_AUDIT.md) are resolved and verified against `f960c61b048dbcee81be42d294670dd227efee7c`. All 42 untouched original independent audit cases (`36/36` Vitest service/UI/numerical assertions + `18/18` Playwright executions across `1366×768`, `1600×900`, and `1920×1080`) pass with zero modifications to `docs/audits/phase-02/probes/`. Clean install, effective TypeScript compilation across referenced projects, ESLint, production build, dependency audit (`0` vulnerabilities), browser workflows, storage-denied STOP checks, and an extended 143.3-second sustained Combined multi-route test all pass.

No real hardware connection, `@neurosity/sdk`, Sight2Motion source copy, private game source/assets (`GAME-01` / Phaser / Pillowfort), `main` merge, or Vercel deployment was introduced.

---

## 1. Probe Integrity & Diff Scope (`93376a0..f960c61`)

- `git diff 93376a0..f960c61 -- docs/audits/phase-02/probes` returned **no diff** (zero assertions edited, deleted, or weakened).
- LF-normalized SHA-256 digests of all five probe files under `docs/audits/phase-02/probes/` match `docs/audits/phase-02-remediation/original-probe-hashes.json` exactly:
  - `browser-audit.spec.ts.txt`: `ca6aaab2a4a7c1534ad8a69c9e902172f72180f9057659b7af21798042da0fd7`
  - `playwright.audit.config.ts.txt`: `644999644e095fb661349d59ca7eb304d783ec90c2b40450d3a57a1e2cb8e427`
  - `services.audit.test.ts.txt`: `b621cbe6bc7c7713e209e7ad45a80fbf33636416fe4e5b19de3ae6d1e3f1cf06`
  - `ui.audit.test.tsx.txt`: `dbb860a66dbab3691e99a9a1f7e31281703702a765d941684aafba5d3c11423c`
  - `vitest.audit.config.ts.txt`: `076fab19bbe7ae4ae3b0862bf2ed678d764c3d138ebf09ea12a698d5acadc338`
- `git diff --stat 93376a0..f960c61` covers 53 files (`1,722` insertions, `1,363` deletions) strictly scoped to Phase 2 signal runtime/services, Signal Lab UI/calibration/recording, safety latch persistence, tooling/CI, tests, and audit/coordination docs.
- Static boundary search across `src/` and `package.json` confirmed zero occurrences of `phaser`, `pillowfort`, `navigator.bluetooth`, `@neurosity/sdk`, `fetch(`, `WebSocket`, `XMLHttpRequest`, or `sendBeacon`.

---

## 2. Finding-by-Finding Verification (`A01–A15`)

| ID | Verification Summary | Code / Runtime Evidence | Status |
|---|---|---|---|
| **A01** | Per-stream quality/freshness checks (`streamFreshness.eeg/emg`), service-owned `setTimeout` deadline watchdog (`scheduleWatchdog`), `resetToIdle()` fail-closed, and authorization-time re-check via `safetyManager.setFreshnessCheck(() => this.currentFreshness(Date.now()).isFresh)` in `arm()` and `isOutputPermitted()`. Pause/idle/missing/future/nonfinite/poor-contact/dropout disarms and blocks arming; recovery never auto-rearms. | `SignalSessionService.ts`, `SafetyManager.ts`, `S01–S04` (pass), `B01` (pass), `signal-runtime.test.ts` (6/6 pass) | **Verified** |
| **A02** | `AppProviders.tsx` owns `signalRuntime.start()`/`stop()` at root lifetime; `ProviderRegistry` enforces single acquisition owner per stream; `SignalRuntime` wires full-batch recording and telemetry independently of Signal Lab route mount. Navigating away preserves full-rate capture and configuration. | `AppProviders.tsx`, `SignalRuntime.ts`, `ProviderRegistry.ts`, `H01` (pass), `session-lifecycle.spec.ts` (pass) | **Verified** |
| **A03** | `buildCalibrationProfile` validates non-empty, finite, range-bounded samples (`0–100` EEG, `0–1023` EMG) and requires `active.mean - rest.mean > Math.max(0.01, 2 * rest.std)`. `isValidCalibrationProfile` validates all fields, `isSimulated === true`, and optional `releaseThreshold < threshold`; `saveProfile`/`loadCalibrationFromStorage` freeze stored profiles and reject malformed entries. | `SignalProcessing.ts`, `C01–C02` (pass), `C04` (pass) | **Verified** |
| **A04** | `CalibrationModal` reads latest metric/state via `currentRef`, resets state when `open`, `signalType`, or `sourceKey` changes, cancels and clears samples on quality/freshness loss or invalid sample values, and clears intervals on unmount. | `CalibrationModal.tsx`, `U01–U04` (4/4 pass) | **Verified** |
| **A05** | `ThresholdHysteresis` enforces `0 <= release < rising <= 1` (`this.active ? value > release : value >= rising`). `SignalSessionService` generates session-scoped `thresholdEventId` (`${sessionId}:${thresholdEventCount}`) and clears `thresholdJustTriggered` on safety/calibration notifications. | `ThresholdHysteresis.ts`, `SignalSessionService.ts`, `C03` (pass), `H02` (pass), `threshold-events.test.ts` (2/2 pass) | **Verified** |
| **A06** | `SignalSessionRecorder` uses bounded rings (`6000` EEG / `12000` EMG). `recordingStorage.save` compacts using a single common timestamp cutoff (`Math.max(eeg.at(-2500), emg.at(-4000))`) and derives `durationMs` from shared `recordingTimeline`. | `SignalRecorder.ts`, `R02` (pass: first EEG `5000`, first EMG `5000`, duration `8000` ms) | **Verified** |
| **A07** | `SignalSessionRecorder.start()` clones active calibration snapshot; `appendEEG`/`appendEMG` clone sample objects/channel arrays; `recordingStorage.save` copies metadata/samples without mutating caller objects; `validateRecordingJson` preserves validated `calibrationSnapshot` across save/reload. | `SignalRecorder.ts`, `R03–R04` (pass), `recording-integrity.test.ts` (pass) | **Verified** |
| **A08** | `validateRecordingJson` enforces 5 MB UTF-8 limit, schema `version === 1`, `isSimulated === true` (rejects real-data markers instead of relabeling), finite sample rates `(0, 10000]`, bounded finite sample fields, strictly monotonic non-negative finite timestamps, valid calibration snapshot, and `0 < durationMs <= 3_600_000`. | `SignalRecorder.ts`, `R01` variants (pass), `R05` (pass), `recording-integrity.test.ts` (pass) | **Verified** |
| **A09** | `PlaybackSignalProvider` advances on one timeline using elapsed wall time × `speed` and declared sample rates, retains `recordedTimestamp` while mapping delivery `timestamp`, preserves gaps, bounds delayed-tab catch-up, and synchronously clears ring buffers, latest samples, PSD, `lastSampleTimestampMs`, and `thresholdLatch` on `seek()`. | `PlaybackProvider.ts`, `R06–R07` (pass), `recording-integrity.test.ts` (pass) | **Verified** |
| **A10** | `handleImportRecording` passes the validated recording object directly into `handlePlayRecording(id, rec)` rather than reading stale React `savedRecordings` state, and falls back to memory playback if `localStorage` fails. | `SignalLabPage.tsx`, `B04` (pass across all 3 viewports) | **Verified** |
| **A11** | `SignalQualityPanel` disables `Record Local Session` when `!qualityReport.isFresh || isPlayback`, while keeping `Stop & Save` enabled whenever `isRecording` is true—even during signal dropout. `SignalLabPage` retains `unsavedRecording` for JSON export if storage fails. | `SignalQualityPanel.tsx`, `SignalLabPage.tsx`, `B05` (pass across all 3 viewports), `recording-integrity.test.ts` (pass) | **Verified** |
| **A12** | `SafetyManager` persists only the stopped marker (`neurolab:safety:stop:v1 = 'stopped'`)—never armed state—restores `'stopped'` across reloads until explicit `reset()`, and propagates STOP across same-origin tabs via `window` `storage` events. | `SafetyManager.ts`, `B03` (pass across all 3 viewports), `session-lifecycle.spec.ts` (pass), plus storage-denied browser tests below | **Verified** |
| **A13** | `npm run type-check` runs `tsc -b --force`. `tsc -b --verbose --force` confirmed rebuilding both `tsconfig.app.json` (315 files via `--listFiles`) and `tsconfig.node.json` (config/tooling files). | `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json` | **Verified** |
| **A14** | Development tooling upgraded (`vitest`/`@vitest/ui`/`@vitest/coverage-v8` `5.1.2`, `@testing-library/jest-dom` `8.0.0`, `typescript-eslint` `8.75.0`, `@playwright/test` `1.65.2`) with production dependencies unchanged. `npm audit --json` reports `0` vulnerabilities across all `299` packages. | `package.json`, `package-lock.json`, `npm audit --json` | **Verified** |
| **A15** | `THIRD_PARTY_NOTICES.md` and `docs/licenses/lucide-react-ISC.txt` accurately attribute Cole Bemis / Lucide Contributors (ISC). `docs/SIGNAL_TELEMETRY.md`, `SAFETY.md`, `ARCHITECTURE.md`, and coordination docs accurately distinguish implemented synthetic/in-process behavior from planned hardware/Phase 2A boundaries. | `THIRD_PARTY_NOTICES.md`, `docs/licenses/lucide-react-ISC.txt`, `docs/SIGNAL_TELEMETRY.md`, `SAFETY.md` | **Verified** |

---

## 3. Independently Reproduced Test Results

**Execution Environment:** Windows, Node `v22.19.0`, npm `10.9.3` (note: `package.json` / `.nvmrc` / Linux CI target Node `24.x`, resulting in `EBADENGINE` warnings locally during `npm ci`), desktop Google Chrome via Playwright `1.65.2`.

| Check | Command | Observed Result |
|---|---|---|
| Clean install | `npm ci` | **Pass** (exit `0`; `272` packages added, `273` audited, `0` vulnerabilities) |
| TypeScript check | `npm run type-check` (`tsc -b --force`) & `tsc -b --verbose --force` | **Pass** (exit `0`; `tsconfig.app.json` `315` files + `tsconfig.node.json` rebuilt cleanly) |
| ESLint | `npm run lint` (`--max-warnings 0`) | **Pass** (exit `0`; `0` errors, `0` warnings) |
| Production build | `npm run build` (`tsc -b && vite build`) | **Pass** (exit `0`; `1669` modules transformed in `17.97s`) |
| Dependency audit | `npm audit --json` | **Pass** (exit `0`; `0` info/low/moderate/high/critical across `299` deps) |
| Unit & DSP suite | `npm test` | **Pass** (exit `0`; `9` files, **`46/46` passed**) |
| Original audit unit/UI/DSP | `npm run test:audit:unit` | **Pass** (exit `0`; `2` files, **`36/36` passed**) |
| Original audit browser | `npm run test:audit:e2e` | **Pass** (exit `0`; **`18/18` passed** across `1366×768`, `1600×900`, `1920×1080`; `66.8s`) |
| Full browser workflows | `npm run test:e2e` | **Pass** (exit `0`; **`34 passed`, `2 skipped`** [intentional duplicate 60s sustained at 1600/1920], `0` failed; `1.4m`) |

*Note on sandboxed Windows execution:* Under restricted sandbox mode, Vitest's initial config walk logs a caught `EPERM` probing `C:\Users\jdelgado\package.json` and Playwright's `webServer` teardown can hang; re-running both commands unsandboxed confirmed clean exit code `0` for every suite.

### Independent Scientific & Reference Control Observations (`test:audit:unit`)
- **D01 FFT vs $O(N^2)$ DFT:** max error `3.312905505481467e-13` (`< 1e-10`)
- **D02 Welch PSD / Parseval vs direct periodograms:** max PSD error `1.3322676295501878e-15`, Parseval error `7.105427357601002e-15`
- **D04 60 Hz Notch Filter:** at `250 Hz`, `199.962` 10 Hz energy retained and `5.98e-14` 58–62 Hz hum; at `500 Hz`, `199.942` 10 Hz energy retained and `9.85e-11` hum
- **R02 Storage Compaction:** `3000` EEG / `6000` EMG compacted cleanly to common `5000` ms start across both streams, `8000` ms duration
- **R05 Export Size:** `1,114,828` chars (`< 5,000,000` byte import limit)

### Storage-Denied STOP & Cross-Tab Verification (Independent Chrome Checks)
1. **Full `localStorage` denial (`getItem`/`setItem`/`removeItem` throw `SecurityError`):**
   - App boots cleanly (`0` page errors), arms when fresh, and engages the in-memory STOP latch (`STOPPED — Reset`, `Arm Test Output` disabled).
   - After `page.reload()`, because `neurolab:safety:stop:v1` could not be written, STOP does **not** persist across reload (`stopBtnAfterReload: 0`), and the app safely boots in `Safe (Disabled)` (`armedCountAfterReload: 0`).
2. **`removeItem` denied during `reset()` after STOP was persisted:**
   - In-memory `reset()` returns to `Safe (Disabled)`, and on `page.reload()` the remaining `'stopped'` key re-latches `'stopped'` (`relatchAfterReload: true`, `0` page errors).
3. **Cross-tab STOP (`storage` event):**
   - Engaging STOP in Tab B immediately latches an armed Tab A (`stoppedPropagatedToA: true`, `armDisabledInA: true`).

---

## 4. Performance Evidence

- **250 Combined provider ticks (`P01` in `services.audit.test.ts`):** `128.33 ms` (clean Vitest run; `138.22 ms` initial sandbox run).
- **4-second Combined Chrome CDP observation (`B06` in `browser-audit.spec.ts`):** `669.57 ms` script duration, `8,442,984 → 9,341,276` bytes JS heap, `0` page errors, external requests strictly GETs to `fonts.googleapis.com` / `fonts.gstatic.com` with `body: null`. `combined-1366.png` visually inspected (zero overflow or layout overlap).
- **60-second Combined + navigation Playwright test (`session-lifecycle.spec.ts`):** `60,074 ms` elapsed, `8,771.21 ms` script duration, `4,366,280 → 7,963,676` bytes JS heap, `0` external requests, `0` page errors.
- **Extended 143.3-second (2.4-minute) Combined + 6-route cycling Chrome test (independent CDP check):**
  - Baseline (post-GC): `4,422,884` bytes heap
  - Cycle 6 (`56,889 ms` elapsed): `6,688.56 ms` script delta, `8,119,828` bytes heap (`+3,696,944` bytes)
  - Cycle 12 (`113,618 ms` elapsed): `13,112.95 ms` script delta, `8,238,544` bytes heap (`+3,815,660` bytes)
  - Cycle 15 (`142,016 ms` elapsed): `16,332.66 ms` script delta, `8,267,820` bytes heap (`+3,844,936` bytes — net heap growth from 56.9s to 142.0s was `+147,992` bytes, confirming bounded ring/buffer plateau)
  - Stop & Save (`143,303 ms` total): compacted cleanly to `1,999` EEG / `4,000` EMG samples (`8,000` ms duration, `isSimulated: true`), `0` external requests, `0` page errors.

---

## 5. Telemetry Contract Review (`docs/SIGNAL_TELEMETRY.md` & `src/services/signals/index.ts`)

- **Framework independence:** `signalRuntime`, `signalSessionService`, `PlaybackSignalProvider`, `calibrationStore`, and `safetyManager` import zero React or Signal Lab UI modules and expose a clean `getTelemetry()` / `subscribeTelemetry()` contract compatible with `useSyncExternalStore` or plain JS subscribers (Phase 2A Game Studio / Phase 3 Blockly).
- **Safety & event semantics:** Snapshot provides per-stream `streamFreshness`, `streamQuality`, `sampleRatesHz`, `sourceKind`, `isSimulated`, calibrated EMG activation, `thresholdActive`, `thresholdJustTriggered` (cleared on non-signal updates), monotonic `thresholdEventCount`, session-scoped `thresholdEventId`, and `safety` snapshot. `isOutputPermitted()` re-evaluates stream freshness at authorization time.
- **Confirmed Phase 2A readiness notes:** As documented in `docs/SIGNAL_TELEMETRY.md`, rising edges are evaluated on 40 ms control-tick snapshots (sub-40 ms intra-batch crossings are not emitted individually), and any future external game transport (`NeuroJump` / Phase 2A) still needs its own authorized envelope (origin checks, session handshake, heartbeat/deadline, and `thresholdEventId` deduplication).

---

## 6. Newly Discovered Non-Blocking Observations

No blocking defects were found. Two minor non-blocking edge behaviors were observed during code inspection (both fail closed safely):

1. **`SignalQualityReport.dropoutActive` / `artifactMode` in `SignalSessionService.ts` (lines 172–174):** In `combined` mode (`requiredStreams = ['eeg', 'emg']`), if one stream independently enters `'dropout'` while the other continues emitting `'none'`, `report.dropoutActive` and `report.artifactMode` reflect whichever provider emitted most recently rather than aggregating across required streams. `streamFreshness`, `streamQuality`, `quality.overall`, `quality.isFresh`, and `safetyManager` **still fail closed properly** (outputs remain inhibited), though UI overlays keyed strictly on `qualityReport.dropoutActive` could flicker if independent per-device dropouts occur in Phases 5–6.
2. **`CalibrationModal` `overallQuality` prop in `SignalLabPage.tsx` (lines 760–761):** `SignalLabPage` passes `overallQuality={qualityReport.overall}` (scoped to `requiredStreams` / active tab) alongside `isFresh={telemetry.streamFreshness[calibrationTarget]}`. If the user is on the `EEG` tab with poor EEG contact and switches inside the calibration modal to `EMG`, EMG calibration remains blocked by EEG's poor contact (fails closed; UX coupling only).

---

## 7. Remaining Limitations

- **Synthetic-only signals & no physical devices:** All EEG/EMG data, impedance indicators, and recordings are synthetic; no BrainBit Pro, Spiker:bit, micro:bit V2, Hummingbird, or Finch hardware connection exists in Phase 2.
- **Software STOP & browser storage limits:** Software/browser STOP cannot guarantee physical stopping after communication loss (`SAFETY.md`). Reload durability of STOP requires available `localStorage`; when storage is denied, STOP remains enforced in memory for the active session and reloads to `safe` (never `armed`).
- **Offline font requests & unencrypted local storage:** Browser traffic includes GET requests to Google Fonts (`Inter`) with no signal payloads; `localStorage` data is unencrypted within same-origin browser storage.
- **Performance scope:** Verified up to 143.3s on Windows desktop Chrome and 60s on Linux CI; not a multi-hour soak certification or low-end Chromebook hardware benchmark.
- **Deployment / `main` merge gate (`T-04`):** `main` (`171a5c5`, `v0-prototype`) remains frozen; Vercel Dashboard `Settings -> Git` / `Ignored Build Step` verification is still required before any merge to `main`.

---

## 8. Recommended Next Authorized Milestone

1. **Close Phase 2 acceptance:** Merge PR #3 (`fix/phase-02-acceptance` → `feat/phase-02-signal-lab`) and PR #2 (`feat/phase-02-signal-lab` → `feat/phase-01-foundation`) per project workflow, while keeping `main` frozen until Vercel auto-deploy guard (`T-04`) is confirmed.
2. **Authorize Phase 2A (`feat/phase-02a-game-studio`):** Proceed with the universal hardware-independent game adapter and external controller integration for **NeuroJump** (keeping `Midnight-Ramen/NeuroLab-Games` asset/source licensing and Linux frame-timing investigation cleanly governed), and address the two minor non-blocking observations (`report.dropoutActive` per-stream aggregation and `CalibrationModal` per-target quality) alongside Phase 2A/5/6 work.
