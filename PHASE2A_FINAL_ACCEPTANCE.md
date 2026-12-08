# NeuroLab — Phase 2A Checkpoint Recovery and Independent Acceptance

**Reviewer:** Google Antigravity (independent review; zero implementation code modified)  
**Date:** 2026-12-08 (America/Los_Angeles)  
**Repository:** `https://github.com/Midnight-Ramen/NeuroLab`  
**Reviewed Branch / PR:** `feat/phase-02a-game-studio` · Draft [PR #4](https://github.com/Midnight-Ramen/NeuroLab/pull/4)  
**Consolidated Foundation SHA:** `8f6c81305bf11ebae8c7cd498fbaef48bf7eea7b`  
**Exact Audited SHA:** `34cc10200edb7bdc9811e02773846a76a85dfadd`  
**Successful Linux CI Run:** [48140638955](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/48140638955)  
**Review Report Branch:** `review/phase-02a-final-acceptance`

---

## Final Verdict: **YELLOW** *(Reference Host & Mocks Functionally Pass; Full Phase 2A & Coordination Incomplete)*

The published Phase 2A checkpoint (`34cc10200edb7bdc9811e02773846a76a85dfadd`) cleanly delivers and passes all tested behaviors for the **public Game Studio reference host and two mock games** (`Signal Relay` and `Tempo Track`), **and** cleanly fixes both minor non-blocking Phase 2 items (`SignalSessionService.aggregate` per-stream dropout aggregation and target-specific `CalibrationModal` quality). Under **Node `v24.23.0`**, `npm ci`, `type-check`, `lint`, `build`, `52/52` unit tests, `36/36` original Phase 2 audit unit tests, `18/18` original Phase 2 browser audit tests, `40` passed / `2` intentional-skip Playwright E2E tests, `npm audit` (`0` vulnerabilities), cross-origin isolation, Bluetooth/device permission denial, dual-endpoint 750 ms heartbeat expiration, and repeated session cleanup all pass.

However, full Phase 2A acceptance remains **YELLOW** rather than GREEN because:
1. **`HANDOFF.md` and `TASKS.md` remain WIP / out of sync:** `HANDOFF.md` still labels the milestone `Phase 2A WIP`, leaves Codex as active owner without a release summary, and retains the stale Phase 2 handoff block; `TASKS.md` still shows `T-10` as `Planned` and `feat/phase-02a-game-studio` as `Unassigned` in the branch registry table; `ACCEPTANCE.md` has no Phase 2A record.
2. **Concrete protocol/contract mismatches exist with `NeuroLab-Games` (`3cc7c36`):** Exact `apiVersion === release` equality (`1.0.0` vs `0.1.0`), exact capability-list equality, 750 ms pre-`ready` initialization timeout vs NeuroJump's asynchronous asset load (`0.5–3.5 s`), `signalInterrupted` reason mismatch (`'low-quality'` / `'disposed'`), and dropped game telemetry/error events (`state`, `levelComplete`, `error`, `disposed`) must be reconciled before NeuroJump onboarding (detailed in [`GAME_PROTOCOL_COMPATIBILITY.md`](GAME_PROTOCOL_COMPATIBILITY.md)).
3. **Private game integration is not yet implemented:** `GameStudio` only connects to `127.0.0.1:4174/mock.html` (`Signal Relay` and `Tempo Track`), as intentionally scoped in `GAME_STUDIO_ARCHITECTURE.md`.

---

## 1. Checkpoint Recovery & Ownership State

- **Remote state:** `origin/feat/phase-01-foundation` is at `8f6c81305bf11ebae8c7cd498fbaef48bf7eea7b`; `origin/feat/phase-02-signal-lab` is at `7897b41cda9badb68da7f65725e438300007248f`; `origin/feat/phase-02a-game-studio` (PR #4) is at `34cc10200edb7bdc9811e02773846a76a85dfadd` (`665c361` + `34cc102`).
- **Local Codex workspace (`../Neuro Lab`, inspected read-only):** On branch `feat/phase-02a-game-studio` matching `origin/feat/phase-02a-game-studio` at `34cc102`, `nothing to commit, working tree clean`, empty `git stash list`. **Zero uncommitted or unpushed Codex changes exist.**
- **Ownership:** `HANDOFF.md` and `TASKS.md` still record **Codex** as the active implementation owner of `feat/phase-02a-game-studio`. This independent review did not claim implementation ownership or modify any implementation code.
- **Isolation:** Review and tests were executed from an isolated checkout of `34cc10200edb7bdc9811e02773846a76a85dfadd` in `NeuroLab _ Antigravity`, leaving `../Neuro Lab` untouched.
- **Private-asset & deployment boundaries:** Zero private `NeuroLab-Games` assets, Phaser dependencies, `@neurosity/sdk`, real hardware connections, `main` merges, or Vercel deployments exist in `34cc102`.

---

## 2. Independently Reproduced Test Results (Node `v24.23.0`)

**Environment:** Windows 11, Node `v24.23.0`, npm `11.21.3`, desktop Google Chrome via Playwright `1.65.2`.

| Check | Command | Observed Result |
|---|---|---|
| Clean install | `npm ci` | **Pass** (exit `0`; `272` packages added, `273` audited, `0` vulnerabilities) |
| TypeScript check | `npm run type-check` (`tsc -b --force`) | **Pass** (exit `0`) |
| ESLint | `npm run lint` (`--max-warnings 0`) | **Pass** (exit `0`; `0` errors, `0` warnings) |
| Unit & DSP suite | `npm test` (`vitest run`) | **Pass** (exit `0`; `11` files, **`52/52` passed** in `4.43s`, including `game-contract.test.ts` `2/2`, `game-session.test.ts` `2/2`, `signal-runtime.test.ts` `7/7`, `app-shell.test.tsx` `5/5`) |
| Production build | `npm run build` (`tsc -b && vite build`) | **Pass** (exit `0` in `2.81s`; emits `dist/index.html` and `dist/mock.html`) |
| Original Phase 2 unit/UI/DSP audit | `npm run test:audit:unit` | **Pass** (exit `0`; `2` files, **`36/36` passed**; FFT error `3.31e-13`, Welch `1.33e-15`, Parseval `7.11e-15`, `P01` `23.36 ms`) |
| Original Phase 2 browser audit | `npm run test:audit:e2e` | **Pass** (exit `0`; **`18/18` passed** across `1366×768`, `1600×900`, `1920×1080` in `35.9s`) |
| Full E2E + Game Studio suite | `npm run test:e2e` | **Pass** (exit `0`; **`40 passed`, `2 skipped`** [duplicate 60s sustained at 1600/1920], `0` failed in `1.2m`; 60s sustained Combined `60,043 ms`, `4,974.34 ms` script, heap `4.40 → 7.92 MB`, `0` errors) |
| Dependency audit | `npm audit --json` | **Pass** (exit `0`; `0` vulnerabilities across `299` deps: `11` prod, `289` dev) |

---

## 3. Independent Game Studio Verification (`34cc102`)

### 3.1 UI, Viewports, Frame Scheduling & Screenshots
- **Zero horizontal overflow** verified in Chrome at `1366×768`, `1600×900`, and `1920×1080` on `/game-studio` and all primary/secondary routes.
- **3-second `requestAnimationFrame` scheduling (`logs/phase2-audit/studio/*.json`):**
  - `/game-studio`: `181` samples at each viewport (`meanMs: 16.62 / 16.58 / 16.67`, `p95Ms: 16.80 ms`).
  - `/signal-lab` (Combined): `181` samples at each viewport (`meanMs: 16.63 / 16.58 / 16.59`, `p95Ms: 16.80 ms`).
- **Screenshots visually inspected and archived on review branch:**
  - `docs/audits/phase-02a/game-studio-chrome-1366.png`
  - `docs/audits/phase-02a/game-studio-chrome-1600.png`
  - `docs/audits/phase-02a/game-studio-chrome-1920.png`
  - All three viewports show clean layout, crisp `Signal Relay` canvas, `Start/Pause/Resume/Reset`, `Input source`, `Action`, `Live activation` meter, and status footer.

### 3.2 Feature Mapping, Calibration, Safety & Lifecycle
- **Registry & capabilities (`protocol.ts`):** Two pinned manifests (`relay` `['speed', 'jump']`, `tempo` `['speed']`). Switching to `Tempo Track` restricts `Action` options to `Proportional speed` (`1` option); `Channel.read` rejects `jump` commands when capability is absent.
- **EMG / EEG mapping & calibration (`InputMapper.ts`, `GameStudio.tsx`):**
  - `EMG activation` reads `emg.calibratedActivation`; `EEG band power` supports all five bands (`delta`, `theta`, `alpha`, `beta`, `gamma`), applying `normalizeWithCalibration(value * 100, profile, 100)` when `band === 'alpha'` with a valid EEG profile (`Calibrated`) and normalized relative power (`Default scaling`) for non-alpha bands or uncalibrated streams.
  - Live footer transitions verified: `Default scaling` (uncalibrated) -> `Calibrated` (with valid `neurolab:calibration:emg` and `neurolab:calibration:eeg` on `alpha`) -> `Default scaling` (`beta`).
  - Incompatible stored profiles (`profile.signalType !== source` or `profile.isSimulated !== t.isSimulated`) fail closed (`readFeature` returns `null`).
- **Duplicate threshold suppression:** `InputMapper` clears `released` on `clear()` (init, pause, reset, interruption, dispose) and requires `value <= m.low` before firing one `jump` at `value >= m.high`, ignoring subsequent high values until released.
- **Independent stream dropout aggregation & target-specific calibration:** `SignalSessionService.aggregate` (`SignalSessionService.ts:143-149`) tracks per-stream artifacts and computes `dropoutActive` across `requiredStreams` (`signal-runtime.test.ts` `7/7` pass). `SignalLabPage.tsx:760` passes `telemetry.streamQuality[calibrationTarget]` to `CalibrationModal` (`app-shell.test.tsx` `5/5` pass).
- **STOP, signal loss, visibility/focus, reload, switching & repeated cleanup:**
  - `Emergency STOP` immediately clears `InputMapper`, pauses playback, disables `Resume`, and blocks play until explicit `Reset to safe state` + explicit `Resume`.
  - Stream dropout (`signalRuntime.emg.stop()`), `document.hidden`, `window.blur`, and `iframe` reload (`closed` -> `Reconnect`) all pause/close cleanly without auto-resuming.
  - 5× `Game library` switching (`tempo` ↔ `relay`) maintained exactly `1` `<iframe>`, flat post-GC heap (`4.84 → 4.83 → 4.95 → 4.85 → 4.87 → 4.87 MB`), `0` `pageerror`s, and `0` `<iframe>`s after navigating away.
- **Keyboard & accessibility:** `Hold for activation` responds to `Space`/`Enter`/pointer (`meter` `0 -> 1 -> 0` while held/released); controls expose labels/ARIA labels (`Session diagnostics`, `Fullscreen`, `Reset game`, `Action`, `Game library`, `Input source`).

### 3.3 Security & Isolation Findings
- **Cross-origin iframe isolation verified:** Host on `http://127.0.0.1:4173`, iframe on `http://127.0.0.1:4174/mock.html#...`. Accessing `window.parent.document` from the iframe throws cross-origin `SecurityError` (`crossOriginBlocked: true`).
- **Sandbox & permission policy verified:** `sandbox="allow-scripts allow-same-origin"`, `allow="bluetooth 'none'; camera 'none'; microphone 'none'; usb 'none'; serial 'none'"`, `referrerPolicy="no-referrer"`. `navigator.bluetooth.requestDevice()` inside the iframe is blocked (`bluetoothBlocked: true`).
- **Origin, WindowProxy, envelope & replay validation (`protocol.ts`):** `Channel` enforces exact `e.origin === this.origin`, `e.source === this.peer`, rejects `'null'`/`'*'` origins, enforces strict packet keys (no extra fields), protocol/version/gameId/sessionId/sender matching, monotonic safe-integer `sequence`, `requestId` deduplication (`256`-entry window), and `80 msg/s` inbound rate limiting. Spoofed cross-message injection was rejected cleanly.
- **Direct standalone `mock.html` load:** Navigating directly to `http://127.0.0.1:4174/mock.html#...` outside a parent frame remains uninitialized (`blankCanvas: true`).
- **Dual-endpoint 750 ms heartbeat expiration:**
  - Host `GameSession`: expires at `750 ms` without valid `ack` matching a `pending` `signal` `requestId` (`game-session.test.ts` pass).
  - Mock `mock.ts`: dropping incoming `signal` frames inside the iframe causes the mock's `50 ms` watchdog to self-expire at `750 ms`, pause, and emit `{ event: 'signalInterrupted', payload: { reason: 'expired' } }`, followed by host transition to `closed · Disconnected; reconnect required`.
- **Wire privacy:** All observed `postMessage` packets (`initialize`, `signal`, `start`, `inputs`, `ack`, `signalInterrupted`) contained zero raw EEG channels, zero raw EMG samples, zero calibration baselines, and zero student identifiers.

---

## 4. Outstanding Defects, Observations & Incomplete Items

1. **WIP Coordination Documentation (Blocking for GREEN Phase 2A sign-off):**
   - `HANDOFF.md` still reads `Phase 2A WIP`, lists Codex as active owner without release notes, and retains old Phase 2 handoff sections.
   - `TASKS.md` still shows `T-10` (`Game Studio & NeuroJump integration`) as `Planned` and `feat/phase-02a-game-studio` as `Unassigned` in its registry table, while claiming Codex owns it at the top.
   - `ACCEPTANCE.md` has no Phase 2A section yet.
2. **NeuroJump Protocol Alignment Gaps (See `GAME_PROTOCOL_COMPATIBILITY.md`):**
   - `protocol.ts` assumes `apiVersion === game.release` (`1.0.0` vs `0.1.0`), exact capability-list equality, `750 ms` pre-`ready` handshake deadline (too short for NeuroJump's `0.5–3.5 s` Phaser asset load), only 3 inbound events (`ready`, `ack`, `signalInterrupted` with 3 reasons), and no `calibration` command.
3. **Minor Non-Blocking Host/UI Observations:**
   - **Short keyboard taps (`< 95 ms`):** `GameSession.tick()` samples `active.key` every ~`100 ms`; a rapid tap released between ticks can be missed (`Hold for activation` works as labeled).
   - **Threshold input UX (`GameStudio.tsx:60-61`):** Editing `low`/`high` thresholds triggers `reconnect()` (recreating the iframe) on every change, and `low >= high` or empty input silently switches status to `Unavailable` without an inline hint.
   - **Header `requiredStreams` mismatch (`Header.tsx` vs `GameStudio.tsx`):** Visiting `/game-studio` leaves `SignalSessionService.requiredStreams` on Signal Lab's last setting (default `['eeg']`), so the header Input pill may report `Synthetic EEG` or `Signal Stale` independently of Game Studio's selected `EMG activation` / `Keyboard` source (Game Studio itself gates safely on `t.streamFreshness[source]`).
   - **Preview origin allowlist (`GameStudio.tsx:10` / `mock.ts:6`):** Allows `http://127.0.0.1:4173` but omits `http://localhost:4173`, so running `vite preview` without `--host 127.0.0.1` shows `"Local reference games are unavailable on this origin."`
   - **Label selector collision (`GameStudio.tsx:55-57`):** Wrapping `<select><option>EEG band power</option></select>` inside `<label>Input source...` causes accessibility/Playwright queries for label `"Band"` to match both `Input source` and `Band` unless `aria-label` or `htmlFor` is used.

---

## 5. Recommended Next Steps

1. **Preserve Codex ownership / coordinate handoff:** Do not overwrite `feat/phase-02a-game-studio`; reconcile `HANDOFF.md`, `TASKS.md`, and `ACCEPTANCE.md` once Phase 2A scope (mock reference profile vs. NeuroJump adapter onboarding) is finalized.
2. **Align `protocol.ts` & `GameSession.ts` with `GAME_PROTOCOL_COMPATIBILITY.md`:** Separate `apiVersion` vs. `release`, allow configurable asset-ready boot timeout before `750 ms` steady-state lease begins, expand event/reason schemas (`low-quality`, `disposed`, `error`, `state`, `levelComplete`), and add `NeuroLab-Games` `postMessage` adapter under explicit Phase 2A authorization.
3. **Retain `main` / Vercel freeze (`T-04`):** Keep `main` frozen until Vercel Dashboard `Settings -> Git` / `Ignored Build Step` is confirmed.
