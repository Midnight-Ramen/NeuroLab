# Phase 2A / Game Studio & NeuroJump Independent Integration Review

**Date:** 2026-12-15  
**Review Branch:** `review/rc1-emg-final-acceptance`  
**Reviewed Public Checkpoints:**  
- Game Studio Baseline (`feat/phase-02a-game-studio` descendent): `39c563e730cc7284a60d61099dce13c0b28043e5` (`actions/runs/49058636565/job/150904705118` — Linux CI `completed / success`)  
- Unified Instructor Candidate (`codex/instructor-emg-readonly`): `be2f38f12715a7cfa4840e54f96a2272bc9e1189` (`actions/runs/49412465831/job/152091171063` — Linux CI `completed / success`)  
**Reviewed Private Checkpoint:** `Midnight-Ramen/NeuroLab-Games` @ `6537199e653ad695e014b66ec77dedf969958daf` (verified cleanly in its own isolated private worktree; zero private code, art, audio, or screenshots transferred to `NeuroLab`).  
**Final Verdict:** **YELLOW** (Standalone + host bridge suites **PASS** across all 3 viewports on Windows Chrome / Node 24 when isolated; host parallel E2E flakiness on 5s readiness assertion under CPU contention, minor collapsed `<details>` UI regression in `be2f38f`, unverified private CI API status from unauthenticated shell, and intentional live Spiker:bit gate keep integration at `YELLOW` pending hardware gate & host/spec refinements).

---

## 1. Independently Reproduced Verification Results (`node v24.23.0`)

### A. Public NeuroLab Host (`wt-rc1` @ `be2f38f`, diff vs `39c563e`)
| Check | Result | Notes |
|---|---|---|
| `npm test` (`game-contract.test.ts` + `game-session.test.ts`) | **PASS** | `3/3` + `3/3` unit specs (`Channel` validation, replay/rate limit, `InputMapper` hysteresis/STOP, `GameSession` lease/visibility/disposal) |
| `npx playwright test src/tests/e2e/game-studio.spec.ts` (isolated) | **PASS** | **6/6** across `chrome-1366`, `chrome-1600`, `chrome-1920` (`22.8 s`) |
| `npm run test:e2e` (full parallel run) | **4 failed in Game Studio** | `game-studio.spec.ts` timed out at `expect(status).toContainText('ready')` (`5000 ms` Playwright default) on `chrome-1600` & `chrome-1920` while Worker 1 saturated CPU running the 60s `Sustained Combined performance` E2E probe (`GameSession` allows `initMs = 15000 ms`). |
| rAF Sampling (`logs/phase2-audit/studio/`) | **PASS (Host UI)** | `game-studio` at `1366/1600/1920`: `181 / 178 / 181` callbacks over 3 s (mean `16.62 / 16.92 / 16.58 ms`, p95 `16.80 ms`) |

### B. Private `NeuroLab-Games` + Cross-Origin Bridge (`6537199e` wired to `NEUROLAB_HOST=be2f38f`)
| Check | Result | Notes |
|---|---|---|
| `npm ci` + `npm audit` | **PASS** | `0` vulnerabilities |
| `npm run type-check` & `npm run lint` | **PASS** | Zero errors/warnings |
| `npm test` (`vitest run`) | **PASS** | **2/2** files, **36/36** tests |
| `npm run build` | **PASS** | Phaser 4.2.1 bundled + assets copied cleanly |
| `npm run test:e2e` (standalone NeuroJump) | **PASS** | **30/30** across `1366/1600/1920` (`60.06 / 60.15 / 60.19 fps` on Intel Graphics D3D11 WebGL; all private screenshots retained strictly inside private repo) |
| `npm run test:bridge` (`host :4173` + `mock :4174` + `NeuroJump :4175` -> `be2f38f`) | **PASS** | **9/9** across `bridge-1366`, `bridge-1600`, `bridge-1920` (`46.7 s`; covers cold assets +850 ms delay, simulated EMG idle vs strong jump, EEG alpha mapping, keyboard `Space` debounce, STOP/reset/manual Resume, fullscreen transitions, cross-game switch `relay`/`neurojump`/`tempo`, message tampering rejection, sibling-iframe rejection, silent-parent 750 ms expiry, and terminal `dispose()`) |
| Private `NeuroLab-Games` Linux CI (`6537199e`) | **Not queried cleanly** | Unauthenticated GitHub API returns `404` on private repo and `gh` CLI is not installed locally (`HANDOFF.md` records prior Linux pass on `79d0566` / `actions/runs/49058803857`). |

---

## 2. Diff Assessment: `39c563e` (Public Game Studio) vs. `be2f38f` (Instructor Candidate)

Diff scope in `src/features/game-studio/` and `src/services/games/` is strictly UI copy + CSS in `GameStudio.tsx` and `Studio.module.css`:
- `Protocol.ts`, `GameSession.ts`, `InputMapper.ts`, `mock.ts`, and all unit/e2e game specs are **unchanged** between `39c563e` and `be2f38f`.
- `GameStudio.tsx` updated input labels (`Muscle activity (EMG)`, `Brain waves (EEG)`), added explicit hardware lockout banner (`Live signals stay out of games. Choose Keyboard or switch to Simulation in Devices.`), and wrapped `API {active?.api || 'pending'} / Release {game.release}` inside `<details><summary>Game details</summary>...</details>`.
- **Minor UI / Testability Note:** Wrapping `API ... / Release ...` inside a collapsed `<details>` hides API/Release text visually by default until clicked. `bridge.spec.ts:36` still passed only because Chromium gives the collapsed parent `<details>` element a non-zero layout box via its `<summary>`, so Playwright `getByText(...)` resolves `toBeVisible()` even though the text node is hidden inside the collapsed `<details>` disclosure. Consider wrapping inner details in an explicit child element or keeping API/Release visibly rendered if always-shown metadata is expected.

---

## 3. Control, Security, Watchdog & Disposal Audit

1. **Synthetic Inputs & Keyboard Controls:**
   - `InputMapper.map()` enforces a single active action (`speed` continuous `0..1` -> NeuroJump `0.6..1.6x`, OR discrete `jump` threshold pulse). Discrete jump requires falling below `low` (`release`) before firing `jump` (`strength = 1`) and clears latch (`mapper.clear()`) on pause, mapping switch, interruption, or STOP.
   - `GameSession.press(true)` ignores OS key-repeat events via `this.pressed` latch until `keyup` (`press(false)`), verified in `game-session.test.ts` and `bridge.spec.ts:52-55`.
2. **Cross-Origin Isolation & Envelope Validation:**
   - `GameStudio.tsx:72` mounts the iframe with `sandbox="allow-scripts allow-same-origin"`, `allow="bluetooth 'none'; camera 'none'; microphone 'none'; usb 'none'; serial 'none'"`, `referrerPolicy="no-referrer"`, and ephemeral `crypto.randomUUID()` session ID in `location.hash`.
   - Both `Channel` (`protocol.ts`) and `ProposedSessionGate` (`contracts/game-v1.ts`) validate `event.origin` against an explicit origin allowlist (`4173`/`5173` -> `4174`/`4175`), `event.source` against exact `WindowProxy`, strict top-level/payload schema keys (rejecting extra fields, `NaN`, out-of-range numbers), `sessionId`, strictly monotonic `sequence`, `256`-entry `requestId` replay set, and `80 msg/s` flood cap.
   - Confirmed privacy: **no** raw biosignal arrays, calibration baseline traces, device identifiers, or BLE permissions cross the transport.
3. **STOP Latch, Independent Watchdogs, Fullscreen & Disposal:**
   - **STOP:** Subscribed directly to `SignalSessionService.subscribeTelemetry` (`GameSession.ts:36`). Setting `stopLatch` sends `signal(available: false, quality: 0)` + `pause`, resets `InputMapper`, disables `Resume` until `Reset to safe state`, and still never auto-resumes (`paused` remains until explicit `Resume` click).
   - **Watchdogs:** Both endpoints independently enforce `leaseMs = 750 ms` on monotonic `performance.now()` ticked every `50 ms` (`GameSession.ts:37`, `hostBridge.ts:62-65`). Host only extends `this.deadline` on matching `ack(accepted: true)` within `leaseMs`; game only extends `deadline` on valid `signal`. Silent parent expiry triggers game `signalInterrupted(expired)` + stationary pause; dead/dropped `ack` closes host session (`closed`), requiring manual `Reconnect` (new `sessionId`).
   - **Visibility / Reload / Disposal:** `visibilitychange` (and browser fullscreen suspend beyond `750 ms`) pauses gameplay; iframe reload triggers host `load` listener -> `dispose()` -> `closed`; `dispose()` removes `message`/`visibilitychange`/`load` listeners, disconnects `MutationObserver`, unsubscribes `SignalSessionService`, clears `setInterval`, sends terminal `dispose` command, and (`hostBridge.ts:54-61`) removes `window.game`/`canvas` and disposes `NeuroController`.

---

## 4. Assessment: Requirements for Future Live Spiker:bit Input into Game Studio

Do **not** enable live Spiker:bit in `InputMapper.ts` until physical student EMG (`NL-SB-EMG`) passes its hardware validation gate. When separately authorized (Stage 3+ / Phase 2A-live), the following concrete changes and invariants are required:

1. **Strict Firmware Security Exclusion:**
   - Permit hardware `InputMapper` routing **only** when `telemetry.sourceKind === 'hardware' && !telemetry.isSimulated` AND connected Spiker:bit firmware is authenticated classroom firmware (`NL-SB-EMG`), **blocking unencrypted `NL-SB-EMG-OPEN` (`OPEN_EMG_ID`)** from driving Game Studio sessions.
   - Surface source identity clearly in Game Studio (`Hardware · Live BLE EMG` vs `Simulated`), never labeling live EMG as synthetic or vice versa.
2. **Require Valid Real Hardware Calibration (No Uncalibrated Fallback):**
   - Today `InputMapper.ts:10` blocks all hardware (`!t.isSimulated || t.sourceKind !== 'synthetic'`). Conversely, `SpikerBitProvider.ts:989-991` falls back to linear scaling (`musclePower / 1023`) when `this.calibration === null`, while `SpikerBitPanel.tsx:212` requires calibration only on `openBench`.
   - For real students, baseline & MVC envelope values vary heavily by electrode site and skin prep. `InputMapper.readFeature()` MUST fail closed (`return null`) when `t.sourceKind === 'hardware'` if `t.calibration.emg === null || t.calibration.emg.isSimulated !== false`, instructing the user to complete Rest/Flex calibration first.
3. **Single Authoritative Threshold Hysteresis:**
   - Currently `SpikerBitProvider` maintains `ThresholdHysteresis` (`SpikerBitConfig`), `SignalSessionService` computes `thresholdJustTriggered` / `thresholdEventId`, AND `InputMapper` runs a separate `InputMapper` `low`/`high` hysteresis over `calibratedActivation`.
   - Align whether Game Studio reads `InputMapper` (`low`/`high` sliders initialized from `t.calibration.emg`) or consumes `SignalSessionService`'s calibrated hysteresis edge cleanly so physical reflex thresholds in Devices/Signal Lab do not unexpectedly contradict Game Studio jump thresholds.
4. **Telemetry Rate, Freshness Margin & Jitter Handling:**
   - `SpikerBitProvider` emits at ~`25 Hz` (`40 ms` nominal) gated by `SIGNAL_MAX_AGE_MS = 750 ms` and `lagMs` burst accounting, while `GameSession` polls/sends `inputs`+`signal` at ~`10 Hz` (`95 ms`) under its own `750 ms` lease.
   - End-to-end physical test with real electrodes must verify that packet loss (`getChannelQuality()` dropping to `'poor'` when loss `> 0.2`) cleanly pauses gameplay (`available: false`, `mapper.clear()` -> re-release required before next jump) rather than triggering unintended jumps on reconnection or burst delivery.
5. **Runtime Ownership & Actuator Isolation:**
   - Preserve the boundary documented in `GAME_PROTOCOL_V1.md`: `SignalRuntime` owns the single `SpikerBitProvider` instance across routes (`Devices` -> `Signal Lab` -> `Game Studio`); switching to `Game Studio` must never spawn a duplicate BLE connection, grant `bluetooth` iframe permissions, transmit raw envelope/mV arrays, or arm `SpikerBitOutputAdapter` (`W,0` / physical actuators stay disabled unless a separately authorized physical-output + game experiment approves them).
6. **Fix Host Parallel Test Contention:**
   - Increase `expect(status).toContainText('ready')` timeout in `src/tests/e2e/game-studio.spec.ts` (to align with `GameSession`'s `initMs = 15000 ms`, e.g. `15_000`) so `npm run test:e2e` does not flake on slower machines when running alongside 60s `Sustained Combined performance`.
