# RC1 & Stage 3-R Independent Spiker:bit Acceptance Report

**Date:** 2026-12-15  
**Review Branch:** `review/rc1-emg-final-acceptance`  
**Audited Checkpoint:** `be2f38f12715a7cfa4840e54f96a2272bc9e1189` (descendant of `3adcf13`, `7836c5c`, `cc485fe`)  
**Scope:** Independent software verification, safety/privacy audit, firmware preservation audit, and separation of physical bench evidence vs. mocked automated verification for EMG-01 RC1 + Stage 3-R (`NL-SB-EMG-OPEN` instructor bench + `NL-SB-EMG` student target).  
**Final Verdict:** **YELLOW** (Software & mocked E2E verification **PASS** with one minor Playwright contention note and one copy discrepancy; physical hardware sign-off remains **incomplete/unverified** for `NL-SB-EMG`, revised `3adcf13` flicker/Signal Lab hardware retest, and physical `P0` servo).

---

## 1. Evidence Separation: Software Verification vs. Physical Observations

### Physical Observations (Instructor-Reported Bench Testing — Prior to `3adcf13` / `be2f38f`)
Reported by the hardware owner against `codex/instructor-emg-readonly` (`cc485fe` baseline, recorded in `RC1_HARDWARE_RECORD.md`):
- **Confirmed on physical Spiker:bit + micro:bit V2 (`NL-SB-EMG-OPEN`):** Direct PIN-free Chrome BLE connection (`3.2 s` picker, `1.1 s` to first stream frame), ~`24.2 Hz` nominal EMG streaming (`1,491` packets observed, `0` loss), rest/flex calibration (`~810` rest -> `1022` flex raw units), normalized activation updates, virtual LED and virtual servo response, and STOP / manual reset / reconnection recovery.
- **NOT physically tested / NOT yet retested:**
  1. Revised UI LED flicker remediation (`3adcf13`) and Signal Lab route-continuity check on physical hardware (`be2f38f` awaits owner hardware retest).
  2. Authenticated / JustWorks student firmware (`NL-SB-EMG`) over BLE.
  3. Physical Pin `P0` servo movement and physical `L,` LED matrix dispatch (`NL-SB-EMG-OPEN` intentionally omits all physical actuator handlers).

### Independently Reproduced Software & Browser Checks (`be2f38f12715a7cfa4840e54f96a2272bc9e1189`)
Executed in an isolated worktree (`node v24.23.0`, clean `npm ci`):

| Check | Result | Notes |
|---|---|---|
| `npm ci` + `npm audit` | **PASS** | `0` vulnerabilities |
| `npm run type-check` | **PASS** | Strict TS (`tsc -b --force`) clean |
| `npm run lint` | **PASS** | ESLint clean (`--max-warnings 0`) |
| `npm test` (`vitest run`) | **PASS** | **13/13** files, **82/82** tests (`spikerbit-ble.test.ts` 24 tests, `game-contract.test.ts` 3, `game-session.test.ts` 3, Signal/Safety suites) |
| `npm run build` | **PASS** | Production `dist/` built cleanly |
| `npm run test:audit:unit` | **PASS** | **36/36** tests (2 files: `services.audit.test.ts` 32, `ui.audit.test.tsx` 4) |
| `npm run test:audit:e2e` | **PASS** | **18/18** tests (`B01`–`B06` at `1366×768`, `1600×900`, `1920×1080`) |
| `npm run test:e2e` (parallel full suite) | **57 passed, 2 skipped, 4 failed** | `spikerbit.spec.ts`, `queued-output.spec.ts`, `signal-lab.spec.ts`, `session-lifecycle.spec.ts`, `navigation.spec.ts`, `project-persistence.spec.ts`, `student.spec.ts` **all passed** at all 3 viewports (`2` intentional viewport skips on `session-lifecycle.spec.ts:50` at 1600/1920). All `4` failures were `game-studio.spec.ts` on `chrome-1600` & `chrome-1920` hitting the `5000 ms` `expect(...).toContainText('ready')` timeout while Worker 1 ran the 60s `Sustained Combined performance` test (`60046 ms`). |
| `npx playwright test src/tests/e2e/game-studio.spec.ts` (isolated) | **PASS** | **6/6** tests passed (`22.8 s`) at `1366×768`, `1600×900`, `1920×1080` |
| `VITE_INSTRUCTOR_EMG=1` build + `playwright.instructor.config.ts` | **PASS** | **15/15** tests passed (`38.9 s`, mocked BLE) across `1366×768`, `1600×900`, `1920×1080` (`queued-output.spec.ts` + `spikerbit.spec.ts`) |
| Clean Linux CI (`be2f38f`) | **PASS** | `Clean Linux Build & Tests (Node 24)` (`actions/runs/49412465831/job/152091171063`) `completed / success` |

---

## 2. Firmware Preservation & Security Gate Audit

1. **Original RC1 Firmware Intact (`DIFF_EXIT=0`):**
   - `git diff --exit-code 7836c5c HEAD` across `battery-power-check/`, `ble-diagnostic/`, `ble-diagnostic-justworks/`, `ble-diagnostic-open/`, and `emg-streaming/` showed **zero modifications**.
   - Canonical Git blob SHA-256 checksums for `neurolab-battery-power-check.hex` (`1d785936dec02d9774e3df464137fae98e017a122d0d4a8ea026c530f21420e8`), `neurolab-ble-diagnostic.hex` (`b115b52c8be8dcc6ef7d865aa288331d80301653b6a3c2e16fa1df4ad3793f6a`), `neurolab-emg-streaming.hex` (`61f0a07891628cac7cd0b22c927c6c24ec0dbf6885bdd0f81f7b4410af68c837`), `neurolab-ble-justworks.hex` (`1976fc8ad1b8f56f64a4da7dcb0dbc9dbe719a585c8c6341a335d8cf4e2adb44`), and `neurolab-ble-no-pairing.hex` (`bd0fb466733acdcf5e7368ad5bd23696767a0e4f7b7a4b1c2811492c9a7ca976`) match `RC1_HARDWARE_RECORD.md`.
2. **Instructor Firmware (`firmware/spikerbit/emg-open-readonly/`):**
   - `neurolab-emg-open-readonly.hex` SHA-256 on disk matches `SHA256SUMS` (`6a7e8f92f426f98f46515f0671668aea6383d07ee5623494ce3c534a846b527f`).
   - `pxt.json` sets `open: 1, whitelist: 0, security_level: null`; `main.ts` advertises `H,1,emg,1.0.0,NL-SB-EMG-OPEN,emg-env,none`, omits `L,`, `M,`, and `W,1` command handlers (`W,0` is a no-op), sets `SERVO_PIN = "none"`, and enforces a `1200 ms` `S` / `P` watchdog.
3. **Student Classroom Isolation Enforced (Must NOT Authorize Student Use):**
   - `SpikerBitProtocol.ts` (`instructorEmgEnabled()`) permits `NL-SB-EMG-OPEN` **only** when BOTH `import.meta.env.VITE_INSTRUCTOR_EMG === '1'` AND `['localhost', '127.0.0.1'].includes(location.hostname)`.
   - Standard builds reject `NL-SB-EMG-OPEN` in `firmwareError()`, show the alert (`NL-SB-EMG-OPEN is instructor-only...`), hide & disable `Arm Physical Outputs`, and do not issue `S,1` or `W,1` (verified in `spikerbit.spec.ts:130-137`).
   - **Advised Copy Discrepancy (Low):** `SpikerBitProtocol.ts:46` error text still cites `http://localhost:5184/devices#station-connect`, whereas `HANDOFF.md` supersedes `5184` with `http://localhost:5187/devices#station-connect`.

---

## 3. Acquisition Freshness, Safety, LED Flicker Remediation & Continuity

1. **Physical Outputs Disabled by Default & STOP Latch:**
   - `SpikerBitProvider.connect()` sends `W,0` on handshake (`X` if STOP already latched) and never calls `safetyManager.arm()`.
   - `SpikerBitOutputAdapter` gates every physical write through `verifyDispatchGate()` (max command age `1000 ms`, `!isStopped`, `canControlPhysicalOutputs()`, `isFresh()`, `safetyManager.isOutputPermitted()`) and `HardwareRequestGate` token revision.
   - `UartWriteQueue.writeLine()` (`SpikerBitBleTransport.ts:422-437`) splices `X\n` to index `0` (and `W,0\n` after `X\n`), cancels pending `L,`/`M,`/`W,1`/`P,` commands on STOP/disarm, and re-evaluates `authorize()` immediately prior to ATT transmission (verified by `queued-output.spec.ts`).
2. **Board Sample-Clock & Freshness Validation:**
   - `SpikerBitProvider.advanceClock()` checks positive monotonic board millisecond deltas, tracks cumulative BLE burst delivery debt (`lagMs`), triggers clock faults on frozen/discontinuous/delayed telemetry, and pairs with `SignalSessionService` (`SIGNAL_MAX_AGE_MS = 750 ms` watchdog) to mark stale streams and auto-disarm `safetyManager`.
3. **LED Flicker Remediation (`3adcf13` -> `be2f38f`):**
   - `useStableLed` in `SpikerBitPanel.tsx:43-59` requires sustained sample timestamps (`160 ms` ON, `240 ms` OFF) and updates display state only; manual presets/sliders do not mutate live telemetry and physical buttons remain hidden + disabled in `openBench`. Mock jitter toggling in `spikerbit.spec.ts:156-167` passes (`flickered === false`). Real electrode jitter behavior still needs owner confirmation.
4. **Signal Lab Continuity (`be2f38f`):**
   - When `activeSignalSource === 'spikerbit'`, `SignalLabPage.tsx:237` selects `signalRuntime.setEmgSource('spikerbit')`, disables recording/export (`isHardwareSpikerBit || telemetry.sourceKind === 'hardware'`), preserves raw=`null` without fabricating ADC samples, keeps streaming across navigation (`spikerbit.spec.ts:207-227` checks `data-starts === '1'`), and keeps Game Studio blocked (`Live signals stay out of games...`).

---

## 4. Open Blockers for GREEN

1. Owner physical re-verification of `be2f38f` (`VITE_INSTRUCTOR_EMG=1` on `http://localhost:5187/devices#station-connect`) confirming real muscle LED debounce smoothness (`useStableLed`) and Signal Lab live switching/continuity.
2. Physical verification of encrypted/authenticated student firmware (`NL-SB-EMG`) on Windows Chrome (`JUST_WORKS` / bonded flow) and Station Confirmation.
3. Physical Pin `P0` servo + STOP response bench testing (separate gate after student BLE acquisition passes).
