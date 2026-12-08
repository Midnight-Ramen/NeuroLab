# Phase 2 remediation — self-verified, independent acceptance pending

Implementation owner: **None — Codex released ownership after remediation and verification**. Branch: `fix/phase-02-acceptance`. Base: `93376a0458a92486d0d9d15c4aa519eca7024240`. Explicit authorization received 2026-12-07 after GAME-01 was safely checkpointed and ownership released. Verified implementation: `37ae83b6f93df20814e7cda124736bb56961c40b`. Draft [PR #3](https://github.com/Midnight-Ramen/NeuroLab/pull/3) targets `feat/phase-02-signal-lab`. Readiness **YELLOW**: all self-verification checks pass; an independent reviewer must assess the remediation. The original audit remains historical RED.

Baseline: 33 unit/DSP/workflow, 24 browser and production build/lint pass; the audit's additional 42 cases expose 30 failed assertions across 15 grouped findings. All original assertions and validated DSP algorithms are preserved. Severity, affected files and full reproduction steps remain in [PHASE2_AUDIT.md](PHASE2_AUDIT.md). No private game code/assets were transferred here.

| Finding | Reproduction / root cause | Implementation fix | Regression evidence | Result |
|---|---|---|---|---|
| A01 | Freshness cached until another UI publish; null/idle allowed outputs; old EMG reused | Per-stream validation/deadline watchdog plus authorization-time freshness gate | S01–S04, B01 + sustained checks | Self-verified |
| A02 | Provider frames not attached to hub outside Signal Lab | Application-lifetime SignalRuntime, single-owner registry, full-batch recorder and UI subscriptions | H01 + navigation/headless checks | Self-verified |
| A12 | STOP latch resets on reload | Persist stopped marker only; manual reset, never persist armed | B03 + explicit reset/boot checks | Self-verified |
| A03 | Empty/reversed/nonfinite calibration and invalid persisted profiles accepted | Validate finite bounded separated baselines, complete stored profiles and synthetic marker; freeze saved profiles | C01–C02, baseline calibration tests | Self-verified |
| A04 | Stale metric closure, mixed targets, capture survives loss/unmount | Current getter ref; target/source identity resets; loss/poor contact/invalid sample cancels; unmount clears timer | U01–U04 | Self-verified |
| A05 | No hysteresis; edge boolean repeats on non-signal notifications | Configurable Schmitt thresholds, session-scoped event IDs, no edge replay on safety/calibration updates | C03, H02 + configurable release/identity regressions | Self-verified |
| A06 | Independent array truncation shifts streams and duration | Shared half-open epoch timeline; one cutoff for both arrays, derived duration/counts; bounded capture rings | R02 + long-gap/sustained checks | Self-verified |
| A07 | Save mutates metadata; load drops calibration snapshot | Clone metadata/samples; capture calibration at recording start; validate and retain it across reload | R03–R04 + immutability/snapshot regression | Self-verified |
| A08 | Invalid time/rates/bounds/provenance accepted | Reject complete malformed/oversized/nonfinite/out-of-bounds/nonmonotonic or non-synthetic input; validate calibration | R01 variants/R05 + strict rejection cases | Self-verified |
| A09 | Hardcoded playback rate, stale seek windows | Advance one playback clock from elapsed time and declared rates; preserve gaps/original epochs; seek clears windows and validity | R06–R07 + gap/seek regressions | Self-verified |
| A10 | Import immediate playback reads old React list | Pass validated imported recording directly into service-owned playback | B04 | Self-verified |
| A11 | Dropout disables Stop & Save | Stop & Save always enabled while recording; report storage failures and retain memory export | B05 + storage failure regression | Self-verified |
| A13 | Root tsc ignores referenced projects | `tsc -b --force` checks app and tooling; portable audit wrapper is included | Deliberate source type error rejected; clean check/build pass | Self-verified |
| A14 | Critical/high development tool advisories | Vitest/UI/coverage 5.1.2, compatible DOM matchers 8, TS ESLint 8.75, Playwright 1.65.2 and cross-spawn 7.1.2 | Clean install, full npm audit 0; production versions unchanged | Self-verified |
| A15 | Capability claims/attribution drift | Correct Lucide attribution/license; document in-process contract, clocks, gaps, privacy/STOP/storage/performance limits; reconcile coordination status | Source/license review, immutable original probe hashes, regression evidence | Self-verified |

## Implementation and verification checkpoints

- Group A `15a1ee9`: service-owned acquisition, independent safety watchdog and persistent stopped-only state. Original S/H 8/8 and B01–B03 3/3, baseline 33/33 and four runtime regressions pass.
- Group B `ecfba96`: calibration/capture/hysteresis/events. Original C/U/H02 12/12 and 39/39 baseline/addition tests pass.
- Group C `f66948a`: recording/playback integrity. All original 42 cases pass; five added recording checks pass.
- Group D `37ae83b`: effective compiler check, secure tools, portable audit runners, per-stream quality aggregation and timer-jitter correction. Final results below. No numerical DSP core change.

### Unit, scientific and workflow checks

**46/46 unit tests** pass. **36/36 unchanged original service/UI/numerical audit cases** pass under Vitest 5.1.2. FFT max absolute error `3.313e-13`; Welch `1.332e-15`; Parseval `7.105e-15`. Notch retains approximately 199.96/199.94 of 200 units of 10 Hz energy at 250/500 Hz, with residual hum below `1e-10` after settling; RMS/band boundaries pass. The SignalProcessing prefix through normalization is byte-equivalent to the audited source after newline normalization (SHA-256 in evidence).

### Browser checks and visual preservation

**34 pass, 0 fail, 2 intentional skips** in the complete workflow suite: the original 24 plus nine route/STOP/playback cases and one sustained case. All functional cases run at 1366×768, 1600×900 and 1920×1080; the duplicate sustained case is skipped at 1600/1920. **18/18 unchanged original browser executions** pass (six at each viewport), so all **42 original audit cases** are retained and passing. The three Combined screenshots were inspected; existing CSS/layout is unchanged. Synthetic screenshots, hashes and machine-readable evidence are in [docs/audits/phase-02-remediation/](docs/audits/phase-02-remediation/).

### TypeScript, build, security and licensing

Clean install, `npm run type-check`, lint and production build pass. The effective compiler rejects a deliberate real source error; only that negative-control error appeared, and the probe was removed before the clean check. Vitest/UI/coverage 5.1.2, DOM matchers 8.0.0 (Vitest entry point), TypeScript ESLint 8.75.0, Playwright 1.65.2 and compatible cross-spawn 7.1.2 resolve all reported advisories. **Full npm audit: 0 vulnerabilities**. Production dependency versions are unchanged. Changed development dependency license records are MIT, Apache-2.0 or BlueOak-1.0.0. Correct Lucide ISC attribution and exact license text are retained. No Phaser or prohibited dependency installed.

### Clean Linux CI

Both push and draft PR runs pass against the verified implementation: [47995623965](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/47995623965) and [47995676101](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/47995676101). Each checks clean install, effective compiler, lint, 46 units, build, 36 original audit cases, all browser workflows, 18 original browser executions and npm audit. The final documentation/evidence checkpoint has identical implementation; inspect its Actions status separately when resuming.

### Sustained performance, lifecycle and privacy

One minute of Combined capture with six Home/Signal Lab round trips passes bounded sample/heap checks, followed by Save. Windows: 60,094 ms elapsed, 7,302.692 ms script execution, GC-retained heap 5,192,884 → 8,260,372 bytes. Linux: 60,035 ms elapsed, 3,940.785 ms script, heap 4,446,640 → 7,949,496. Buffers/rings remain bounded; a separate minute of simulated headless acquisition plus subscription churn passes. Provider start/stop/subscription cleanup, jitter ordering, independent contact loss and authorization-time age checks pass. No unexpected requests or page errors occurred; existing Google Fonts GET requests contain no signal payloads. No upload path was added.

These script times are browser main-thread measurements, not OS CPU percentages. Capture fills bounded recording buffers during the interval, explaining retained growth; this is not a multi-hour leak or low-end-device certificate. The last four-second 1920px observation used 445.319 ms script versus the audit's 1366px 246.771 ms sample; different viewport/load/workload prevent a controlled regression conclusion. Headless acquisition intentionally continues outside Signal Lab. No claim of zero GC or universal frame-rate guarantees is made.

## Review corrections and remaining limits

The first extended browser run exposed overlapping wall-clock batches after timer delay/catch-up; strict validation correctly rejected those recordings. Acquisition now advances on the sample clock, performs bounded catch-up and preserves longer gaps. Review also caught one provider overwriting another's poor contact; quality is now independent per stream. Added regressions pass. Baseline fixtures were updated to publish valid samples before arm and use coherent explicit timestamps; their assertions remain. A new gap fixture was corrected to observe a sample before the exclusive loop endpoint. The Vitest upgrade's matcher augmentation mismatch was corrected using compatible DOM matchers. No original independent audit assertion was edited, deleted or weakened; source hashes and `git diff 93376a0 -- docs/audits/phase-02/probes` verify this.

V1 counts/duration were advisory and are derived from validated arrays; invalid samples/rates/provenance reject the whole file. Trusted in-process playback callers with repeated timestamps use the declared sample clock; JSON imports reject repetitions. Seek clears prior waveform/analysis instead of displaying old windows. Calibration is sampled at capture start and retained as metadata; current active calibration still applies to replay as documented.

STOP durability requires available localStorage. Storage denial preserves in-memory STOP but cannot persist a new latch across reload. Software STOP cannot guarantee physical stopping after communications loss. All signals remain synthetic; no hardware or clinical validation is claimed. The [in-process telemetry contract](docs/SIGNAL_TELEMETRY.md) supplies stream quality/freshness, timestamps/rates, provenance, event identity and safety state for future adapters; transport handshake/origin/heartbeat/deadline and game integration remain future authorized work.

## Exact next action and ownership

Codex implementation ownership is **released**. Another reviewer should check out the final pushed `fix/phase-02-acceptance` tip, independently inspect changes since `93376a0`, reproduce `npm ci`, type-check/lint/unit/build, both audit runners and browser workflows, and issue a Phase 2 acceptance verdict. Codex self-verification does not constitute that independent acceptance. No known A01–A15 assertion remains failing. No test/server process remains running at handoff.

No main merge, Vercel deployment, Phase 2A/NeuroJump integration, Blockly execution, physical sensor connectivity, 3D hand or Sight2Motion changes were performed. `main`, the audit feature branch and `v0-prototype` remain preserved. Separate GAME-01 remains released at private checkpoint `ee97fc0`; its Linux run has 27 functional passes and three performance assertion failures (7–15 observed callbacks in four seconds versus >20 required). It remains YELLOW and is not a NeuroLab Phase 2 integration dependency.
