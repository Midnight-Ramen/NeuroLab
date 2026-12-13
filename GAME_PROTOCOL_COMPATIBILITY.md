# Local game protocol v1 - Phase 2A-R

Use only local previews. Host origin http://127.0.0.1:4173 (also localhost and dev port 5173). Public reference games use http://127.0.0.1:4174/mock.html. NeuroJump 0.1.0 uses http://127.0.0.1:4175/ served separately from its private repository. Use Node 24 and npm ci then npm run build in each repository. Run npm run preview -- --host 127.0.0.1 --port PORT --strictPort in three terminals, from the host for 4173 and 4174 and private game for 4175. Open /game-studio on 4173 and choose NeuroJump. No external endpoints, shared credentials or copying private files into the host.

## Session

The host generates a fresh UUID per mount. URL fragment fields are host, session, game and release. Reject unexpected release, origin, peer window, sender, game or session. Use the exact peer origin as targetOrigin. One strict object per message with protocol neurolab-games, version 1, sender neurolab-host or GAMEID-game, gameId, sessionId, requestId, sequence, command or event, payload. IDs use [A-Za-z0-9_-]{8,128}. Require positive increasing safe integer sequences per direction. Reject reused request IDs in a rolling 256-entry window. Limit processing to 80 messages per second. No extra fields.

After iframe load send initialize {}. Allow 15 seconds for ready after scene assets finish loading. Echo initialization requestId. ready carries apiVersion (1.x.y, independently of release) and unique capabilities (at most 32 lowercase hyphenated tokens). Require jump, speed, levels, pause, calibration for NeuroJump. Ignore optional additions. All other commands have new IDs. Only matching unexpired signal acknowledgements renew the host lease. Only accepted signals renew the game lease. Both check local monotonic clocks every 50 ms with a 750 ms limit. Lost host lease closes the session. A game interruption pauses play. Reconnect creates a new session. No automatic start or resume.

## Payloads

- signal {available: boolean, quality: 0..1} at about 10 Hz, ack {accepted: boolean} echoes requestId. Quality <=0.2 inhibits motion. Hidden, STOP, stale input or pause clears actions. Recovery requires explicit Resume or a new Start after reset.
- calibration {stage: baseline|validation|ready, progress: 0..1} drives stationary level 0 only. Ready indicates input availability. Actual calibration and profile remain in Signal Lab.
- start {level?: integer 1..4}, pause {}, resume {}, reset {} (return to stationary level 0), dispose {} (terminal). Reference games start with {}.
- inputs {speed: 0..1} maps to 0.6..1.6 times game pace. Zero is minimum pace. Use unavailable to stop. jump {strength: (0,1]} is one pulse after release then activation. Space supplies manual jumps in speed mode. No raw signal, calibration samples, student data or sensor API.
- Events use fresh IDs unless correlated above. state {state: title|calibration|validation|ready|playing|paused|completed, level: 0..4, score, elapsedSeconds, signalAvailable, disposed}. jump {strength: (0,1.5]}, collect {nodeId,points}, levelComplete {level:1..4,score,nodesCollected,totalNodes}, disposed {}. Counts are nonnegative safe integers and collected cannot exceed total.
- signalInterrupted {reason: unavailable|low-quality|hidden|expired|disposed}. error {code: unsupported-version|invalid-message|not-ready|stale-input|disposed}. Invalid traffic is discarded without renewing leases.

## Future hardware boundary

SignalRuntime already owns acquisition across routes. InputMapper reads the SignalSessionService snapshot, source provenance, per-stream quality, freshness, calibration and STOP latch. This release explicitly restricts signal mappings to synthetic data. Future separately authorized Stage 3 work would select the existing envelope provider in SignalRuntime and permit its fresh hardware-derived activation in that mapper. Never open BLE or start a second provider from Game Studio. Keep device output control outside games.

## Teaching controls

In speed mode choose EMG and change the existing synthetic pattern from Rest to Flex to vary pace. Space adds a jump. In threshold mode start at Rest and choose a high threshold below your displayed flex peak, e.g. 0.40 with release 0.20. Choose Burst cycle for automatic practice or alternate Rest and Flex. For EEG select a band and use its displayed range. Calibration is performed in Signal Lab. Switching mappings pauses the session. The game remains stationary while ready. Embedded audio may require clicking the iframe once to unlock playback and then resuming from the host.
