# Signal session contract — version 1

This is an in-process TypeScript contract with no React dependency. It is preparation for future consumers; no external game transport, game adapter or hardware connectivity is implemented by Phase 2 remediation.

Import `signalRuntime` and `signalSessionService` from `src/services/signals`. The application starts/stops the runtime at its root provider lifetime. A headless host calls `signalRuntime.start()` and `stop()` once for its own lifetime. Never create another acquisition timer or step the running providers from a view. `setMode('eeg' | 'emg' | 'combined')` selects required streams; `setStreaming(false)` pauses live acquisition and disarms. Provider `start`/`stop` are idempotent, and the registry replaces overlapping acquisition owners. Stop the host when disposing; removing a telemetry subscription does not stop the session.

`getTelemetry()` returns a cached snapshot; treat it and its nested objects as read-only. `subscribeTelemetry(callback)` returns an unsubscribe function. UI may use `useSyncExternalStore`; any plain JavaScript consumer may subscribe directly. Snapshots contain:

| Field | Meaning |
|---|---|
| `contractVersion`, `sessionId`, `publishedAt` | Schema version, teardown-scoped UUID and publication epoch milliseconds |
| `sourceKind`, `isSimulated` | Idle/synthetic/playback/hardware provenance; currently only synthetic and playback acquire |
| `requiredStreams`, `sampleRatesHz` | Output gate's required streams and each provider's declared sample clock |
| `streamFreshness.eeg/emg`, `streamQuality`, `quality` | Independent sample validity/age/contact quality and aggregate selected-stream quality |
| `eeg`, `bands`, `peakFreqHz` | Latest eight-channel EEG sample (µV) and Welch band results; invalid/stale values are historical display data |
| `emg.sample`, `calibratedActivation` | Raw/envelope/RMS layers plus activation; activation is zero when EMG is invalid/stale |
| `emg.thresholdActive`, `thresholdJustTriggered` | Schmitt state and transient rising edge on that signal publication |
| `emg.thresholdEventId`, `thresholdEventCount` | Last edge's `sessionId:count` identifier and monotonic count within that session |
| `calibration`, `safety` | Validated local profiles and current safety snapshot, including latched STOP |

Consumers must check their required stream's freshness, provenance and STOP, and recheck age at action time. Physical adapters must also call `safetyManager.isOutputPermitted()` immediately before every command. A cached `safety.isOutputPermitted` is unsuitable as a lasting command permission. Missing, paused, future-dated, nonfinite, poor-contact, dropout or >750 ms old data fail closed. Freshness expires independently of UI renders; authorization checks age again if browser timers were delayed. Recovery never rearms. No browser timer can guarantee physical stopping after communications loss.

Deduplicate events by `thresholdEventId`, including when subscribing to an existing snapshot. `thresholdJustTriggered` clears on non-signal safety/calibration notifications. Updates are delivered in 40 ms batches; this contract exposes control-tick edges, not every possible 500 Hz intra-batch crossing. Rising/release defaults are 0.35/0.30; configure synthetic EMG using `thresholdNormalized` and `releaseThresholdNormalized`, or a valid calibration profile's `threshold` and `releaseThreshold`. Release must be strictly below rising. A profile takes precedence over synthetic defaults.

## Recording and playback clocks

Version 1 JSON stores original epoch millisecond timestamps in both arrays. One shared timeline spans the earliest sample to the latest sample plus that stream's period (exclusive end). Gaps are retained; sample count is not a duration estimate when gaps exist. A recorder captures calibration at start and clones sample values; its bounded rings hold at most 6000 EEG/12000 EMG samples. Saving compacts with one common cutoff to at most 2500 EEG/4000 EMG samples and derives counts/duration. With normal simultaneous 250/500 Hz streams, that is the latest eight seconds. Capacity limits are sample limits, so timestamp gaps can extend the saved elapsed span. Up to five recordings fit subject to browser storage quota; storage errors are visible, with the stopped recording retained for explicit JSON export in the current view.

Imports reject an entire file on invalid schema/provenance, rates (finite >0 and <=10000 Hz), sample values, repeated/reversed/nonfinite timestamps, malformed calibration, frame limits, >5 MB UTF-8 JSON or a timeline >one hour. V1 counts/duration were advisory; they are recomputed from validated arrays. This preserves valid legacy exports without fabricating samples. Only explicit `isSimulated: true` is accepted. There is no reliable way to prove a user-supplied JSON marker is truthful; no physiological-data import feature is offered.

`PlaybackSignalProvider` is a trusted in-process constructor; production file entry points must use `validateRecordingJson`. Legacy in-process repeated-time arrays use their declared sample clock; such arrays are rejected by JSON import. Playback follows original relative timestamps and rates using elapsed wall time and speed. `timestamp` in delivered samples maps onto the delivery clock for freshness; `recordedTimestamp` retains the original epoch. Sample timestamps do not advance through gaps. Seek clears samples, waveform/spectral history and freshness synchronously; new samples rebuild analysis. Playback loops; delayed tabs process at most a tail and one current loop, without replaying every skipped cycle.

The future external adapter still needs an explicitly authorized transport envelope: origin/source checks, session negotiation, heartbeat/deadline, event deduplication and pause/reset semantics. This in-process contract supplies data and safety state; it does not implement that transport or authorize Phase 2A integration.

## Local privacy and lifecycle limits

Signals, calibration, recordings, projects and STOP are stored in browser memory/localStorage only. Export downloads JSON only on user action; no signal upload path exists. The existing Inter font stylesheet/fonts may issue GET requests to Google Fonts without signal payloads. Local data remains accessible to code with the same origin and is not encrypted. STOP durability requires available localStorage; storage denial preserves in-memory STOP but cannot preserve a new marker across reload. Never store armed state. Typed buffers reuse storage, but generated sample objects, snapshots and React rendering allocate; the full pipeline is not zero-GC. See remediation evidence for measured short/sustained performance, not a hardware real-time or leak guarantee.
