# Game Protocol Compatibility & Proposed Integration Specification

**Date:** 2026-12-08  
**NeuroLab Checkpoint:** `feat/phase-02a-game-studio` @ `34cc10200edb7bdc9811e02773846a76a85dfadd`  
**NeuroJump Checkpoint:** `Midnight-Ramen/NeuroLab-Games` (`fix/game-01-renderer-performance` @ `3cc7c36d527dfe9339d8d81c04b02ee1e31a321f`; accepted on `review/game-01-final-acceptance` @ `b0b537ce13c51726e25fa44edeabd725ea325a33`)  
**Status:** Independent compatibility analysis & proposed integration specification (no NeuroJump integration implemented)

---

## 1. Compatibility Matrix (`NeuroLab` Reference Host vs. `NeuroJump` Proposed Contracts)

| Area | NeuroLab Host (`src/services/games/protocol.ts`, `GameSession.ts`) | NeuroJump Proposed (`contracts/game-v1.ts`, `contracts/*.schema.json`) | Compatibility & Gap |
|---|---|---|---|
| **Protocol & Envelope** | `protocol: 'neurolab-games'`, `version: 1`, `sender: 'neurolab-host' \| '${gameId}-game'`, `gameId`, `sessionId`, `requestId`, `sequence`, `command \| event`, `payload` (strict keys) | Identical envelope keys, constants (`'neurolab-games'`, `1`, `'neurolab-host'`, `'neurojump-game'`, `'neurojump'`), regex IDs `^[A-Za-z0-9_-]{8,128}$`, strict `additionalProperties: false` | **Compatible** (Note: `protocol.ts` uses `requestId` deduplication set of 256; `ProposedSessionGate` checks monotonic `sequence` only; `game-envelope-v1.schema.json` allows `requestId: null` on unsolicited events) |
| **Origin & WindowProxy** | Exact `e.origin === origin` & `e.source === peer`; rejects `'null'` and non-canonical origins; URL fragment `#host=&session=&game=&release=` | `validateHostEnvelope` & `validateGameEnvelope` enforce exact `origin === expectedOrigin`, `source === expectedSource`, rejects `'null'` & `'*'` | **Compatible** (NeuroJump does not yet parse `#` fragment or install `window` message listener) |
| **Init & Readiness Handshake** | Sends `initialize` (`{}`) on `iframe.onLoad`; requires `ready` echoing `init.requestId` within **`750 ms` (`leaseMs`)** | `initialize` (`{}`) -> `ready` (`{ apiVersion, capabilities }`); `canvas[data-ready="true"]` waits for `~17.1 MB` Phaser asset load (`457–689 ms` HW, `3.08–3.46 s` SwiftShader) | **Breaking Gap:** `750 ms` pre-`ready` deadline will timeout NeuroJump on cold/software loads; `game-envelope-v1.schema.json` must also require echoing `initialize.requestId` on `ready` |
| **API Version vs. Game Release** | Checks `p.apiVersion === this.game.release` (exact equality) | `NeuroController.version = '1.0.0'`, `apiVersion` matches `/^1\.\d+\.\d+$/`, while package/game release is `'0.1.0'` | **Breaking Gap:** `'1.0.0' !== '0.1.0'` causes host `Channel.read` to drop `ready`; must decouple `apiVersion` (major `1.x.y` check) from optional `gameRelease` pinning |
| **Capabilities** | Requires exact length & set match (`p.capabilities.length === game.capabilities.length && every(...)`) | Allows up to 32 `/^[a-z-]{1,48}$/` capabilities (e.g., `['calibration', 'jump', 'speed', 'pause', 'levels']`) | **Breaking Gap:** Extra capabilities advertised by NeuroJump will be rejected by host unless manifest matches exactly or host checks required-subset inclusion |
| **Continuous `inputs`** | `inputs` requires exact keys `['speed']` (`0..1`); sent at `<= 10 Hz` | `host-envelope-v1.schema.json` accepts `{ activation?: 0..1, speed?: 0..1 }` (`minProperties: 1`); `docs/GAME_INTEGRATION.md` maps `speed [0,1]` -> `0.6 + speed` (`[0.6, 1.6]`) | **Partial Gap:** Schema compatible (`{ speed }` is valid under NeuroJump's schema), **but semantic difference:** `speed: 0` stops the mock ball, whereas in NeuroJump gameplay `setSpeed(0)` clamps to `0.6×` unless `setMovementEnabled(false)` or `pause` is used |
| **Discrete `jump`** | `jump` `{ strength }` with `0 < strength <= 1` (capability `'jump'` required) | `jump` `{ strength }` with `0 < strength <= 1` (`exclusiveMinimum: 0, maximum: 1`) | **Compatible** (Note: NeuroJump clamps physics jump minimum to `0.3` and emits `jump` event with `0 < strength <= 1.5`) |
| **`start` Command** | `start` requires empty `{}` payload | `start` accepts `{}` OR `{ level?: 1..4 }` | **Compatible for `{}`**; sending `{ level }` requires updating `protocol.ts` |
| **Calibration Commands** | Not supported (`protocol.ts` omits `calibration`); calibration runs in NeuroLab UI | `calibration` `{ stage: 'baseline' \| 'validation' \| 'ready', progress: 0..1 }` supported to drive Level 0 HUD | **Gap (Optional Feature):** NeuroLab keeps calibration in `SignalLabPage` / `CalibrationModal`; either omit Level 0 mirroring or add `calibration` command to `protocol.ts` |
| **Heartbeat (`signal` ↔ `ack`)** | Host sends `signal` `{ available, quality }` at `~10 Hz`; game replies `ack` `{ accepted: true }` echoing `requestId`; both sides enforce independent `750 ms` `performance.now()` lease | Schemas define `signal` `{ available, quality }` and `ack` `{ accepted }` echoing `requestId`; **not yet wired in `NeuroLab-Games`** | **Schema Compatible / Impl Pending:** NeuroJump needs `postMessage` adapter + `50 ms` `750 ms`-deadline watchdog |
| **STOP & Pause** | Host clears `InputMapper`, sends `pause`, and sends `signal: { available: false, quality: 0 }`; blocks `resume` while STOP/stale | `setSignalAvailability(false)` or `quality <= 0.2` pauses, clears jump buffer, latches activation (`activationLatched = true`), requires explicit `resume()` | **Compatible** (Both fail closed and require explicit resume; adapter should map `signal({ available: false })` to `setSignalAvailability(false, quality)` and `pause` to `pause(true)`) |
| **Error & Event Schemas** | Accepts **only 3 events**: `ready`, `ack`, `signalInterrupted` (`reason: 'expired' \| 'hidden' \| 'unavailable'`) | Emits **9 events**: `ready`, `ack`, `error`, `state`, `jump`, `collect`, `levelComplete`, `signalInterrupted` (`'unavailable' \| 'low-quality' \| 'expired' \| 'hidden' \| 'disposed'`), `disposed` | **Breaking Gap:** `protocol.ts` drops `'low-quality'` / `'disposed'` reasons and drops `'error'`, `'state'`, `'jump'`, `'collect'`, `'levelComplete'`, `'disposed'` events |
| **Session Disposal** | Host sends `dispose` (`{}`), clears timers/listeners, transitions immediately to `closed`; also disposes on iframe `load` / DOM removal | `dispose` (`{}`) calls `window.NeuroJump.dispose()`, permanently closes `ProposedSessionGate`, and optionally emits `disposed` | **Compatible** (Note: `Phaser.Game.destroy(true)` removes `<canvas>` on next rAF tick; iframe hosts removing the `<iframe>` are unaffected) |

---

## 2. Proposed Phase 2A Integration Specification (NeuroLab ↔ NeuroJump)

1. **Manifest & Version Negotiation:**
   - Extend `Manifest` in `src/services/games/protocol.ts` with `apiMajor: 1` and optional `release` pinning (e.g., `{ id: 'neurojump', apiMajor: 1, release: '0.1.0', capabilities: ['speed', 'jump', 'calibration', 'levels'] }`).
   - Update `ready` payload validation to accept `{ apiVersion: '1.x.y', capabilities, gameRelease? }`, verifying semver major `1`, optional `gameRelease === manifest.release`, and that all host-required capabilities (`['speed', 'jump']`) are present in `capabilities` (ignoring unknown capabilities only if they match `/^[a-z-]{1,48}$/`).
2. **Two-Phase Boot Timeout vs. Steady-State Lease:**
   - Separate `initDeadline` (e.g., `15_000 ms`, matching NeuroJump's asset-load budget on software renderers) from steady-state `leaseMs` (`750 ms`).
   - Do **not** start the `750 ms` `signal`/`ack` heartbeat lease until `ready` is received and validated; once `ready` arrives, enforce the strict `750 ms` `performance.now()` lease on both endpoints.
3. **Aligned Event & Reason Whitelist in Host `Channel`:**
   - Expand `signalInterrupted.reason` in `protocol.ts` to `['expired', 'hidden', 'unavailable', 'low-quality', 'disposed']`.
   - Accept validated `error` (triggering safe pause/diagnostics without leaking private inputs), `state`, `jump`, `collect`, `levelComplete` (`nodesCollected <= totalNodes`), and `disposed` events per `contracts/game-envelope-v1.schema.json`.
   - Allow `requestId: null` only on unsolicited game telemetry events (`state`, `jump`, `collect`, `levelComplete`, `signalInterrupted`, `error`, `disposed`), while requiring `requestId` echo on `ready` and `ack` and maintaining monotonic `sequence` deduplication.
4. **Input & Level Semantics for NeuroJump:**
   - When `start` is sent with `{ level: 1..4 }`, NeuroJump enters gameplay directly (avoiding Level 0 `calibration` conflict unless calibration mirroring is explicitly authorized).
   - Map NeuroLab `inputs: { speed }` (`0..1`) via `NeuroJump.setSpeed(0.6 + speed)` during gameplay, and explicitly map `pause` / `signal({ available: false })` to `pause(true)` / `setSignalAvailability(false, quality)` so zero activation never drifts forward at `0.6×`.
   - Keep discrete `jump: { strength }` (`0 < strength <= 1`) wired to `NeuroJump.jump(strength)`, governed by NeuroLab's `InputMapper` hysteresis and `SafetyManager.stopLatch`.
5. **Private Asset & Origin Isolation Boundary:**
   - Host built `NeuroLab-Games` (`dist/neurojump`) on a **separate origin** from `Midnight-Ramen/NeuroLab`, with `sandbox="allow-scripts allow-same-origin"`, `allow="bluetooth 'none'; camera 'none'; microphone 'none'; usb 'none'; serial 'none'"`, `referrerPolicy="no-referrer"`, and zero private assets copied into public `NeuroLab`.
   - Implement the `postMessage` adapter (`contracts/game-v1.ts` + `50 ms` watchdog for `750 ms` lease) inside `Midnight-Ramen/NeuroLab-Games` only under explicit integration authorization.
