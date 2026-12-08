# Game Studio: public reference profile

## Boundaries
The shell mounts SignalRuntime once. GameSession subscribes to SignalSessionService for immediate invalidation and reads its snapshot at command time. It neither opens a device nor arms a physical output. Two original mock manifests exercise different capabilities. The registry pins ID, release, capabilities and local endpoint. No private implementation or artwork is included.

Run `npm run dev` on localhost:5173 and `npm run dev:game` in a second terminal; open /game-studio. Production-build tests start two independent preview origins (127.0.0.1:4173 and :4174). Other host origins are intentionally disabled. Do not deploy these reference endpoints.

## Proposed interoperable profile (pending independent review)
The URL fragment binds game, release, ephemeral session UUID and allowlisted parent origin. Neither side trusts the fragment alone: exact WindowProxy, origin and registered identity are checked for each message. Envelope: protocol = neurolab-games, version = 1, sender = neurolab-host or gameId + "-game", gameId, sessionId, requestId, sequence, exactly one command/event, and exact payload. No extension properties. Sequence starts at one and must advance in each direction. IDs are bounded tokens; the sender generates fresh UUIDs. Ready and heartbeat replies echo request IDs.

Host initialize -> ready(apiVersion, capabilities); exact manifest match required. start/resume/pause/reset/dispose use empty payloads. inputs(speed: 0..1) is exclusively continuous; jump(strength: 0..1 excluding zero) exclusively discrete. One mapping owns the input. Threshold mode requires a release before its first event and after interruption. signal(available:boolean, quality:0..1) renews the mock's lease; ack(accepted:boolean) for an outstanding signal renews the host's. signalInterrupted(reason) reports local suspension. This intentionally narrow subset is not a claim that a private game already implements the negotiated profile. Release and API version coincide for these fixtures; negotiate release pinning independently before real game onboarding.

## Safety and privacy
Monotonic performance.now() on each endpoint measures local elapsed time only. A 50 ms watchdog checks an exclusive 750 ms deadline; receivers check before processing messages, and the mock also checks before drawing. A late callback never backdates a lease. The host sends derived input at up to 10 Hz and rejects inbound traffic above 80 messages per second. STOP, stale or invalid selected input, hidden document, or focus loss clears motion and hysteresis. Recovery never starts play; a lost peer requires a new session. Disconnect removes listeners, timer and subscription. Browser suspension is not a real-time or physical safety guarantee.

Iframe runs on a different origin, sandboxed with script and own-origin access only, with Bluetooth, USB, serial, camera and microphone denied. Do not host arbitrary user content on either origin. No raw biosignals, calibration samples, recordings, identifiers, credentials or private URLs cross this channel. The only continuous data exposed is the selected derived action. EEG band power describes a feature, not attention or intent. Keyboard input needs no calibration. Simulated channels can use factory scaling; incompatible saved profiles fail closed. Hybrid mappings are future work.

## Acceptance and distribution
The host profile is proposed for independent review, not yet signed off by the game maintainer. Private GAME-01 acceptance, protocol agreement, reviewed immutable hosting and explicit distribution authorization remain separate gates. No GitHub credentials, remote embeds or deployment are required for this milestone.

Browser tests archive screenshots and requestAnimationFrame interval samples for both active workspaces at 1366x768, 1600x900 and 1920x1080 under logs/phase2-audit/studio. These three-second probes measure host callback scheduling, not GPU presentations or physical input latency.
