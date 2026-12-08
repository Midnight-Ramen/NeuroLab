# Phase 2 remediation — WIP

Owner: **Codex (exclusive)**. Branch: `fix/phase-02-acceptance`. Base: `93376a0458a92486d0d9d15c4aa519eca7024240`. Explicit authorization received 2026-12-07 after GAME-01 was safely checkpointed and ownership released. No remediation implementation is independently accepted yet.

Baseline: 33 unit/DSP/workflow, 24 browser and production build/lint pass; the audit's additional 42 cases expose 30 failed assertions across 15 grouped findings. Preserve those assertions and the validated DSP algorithms. Do not move private game code/assets here.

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
| A13 | Root tsc ignores referenced projects | Pending | Effective project check and build | Pending |
| A14 | Critical/high development tool advisories | Pending | npm audit, full regression | Pending |
| A15 | Capability claims/attribution drift | Pending | Documentation/source/evidence reconciliation | Pending |

Group A: baseline 33/33 + new runtime 4/4, original S/H 8/8 and original B01–B03 3/3 pass. Group B: baseline + additions 39/39, original calibration/UI/event cases 12/12 pass; ESLint and effective TypeScript pass. Production build is checked at each group. Initial baseline fixtures were corrected to supply fresh samples before arm and coherent explicit timestamps; assertions retained. The 42 original audit cases remain unmodified. No numerical DSP changes.

Group C: all 36 original service/UI/numerical cases and all six original browser cases pass (42/42). Five added recording/gap/seek/quota cases pass; lint/effective TypeScript/build pass. V1 advisory counts/duration are canonicalized from validated samples (the original B04 fixture has advisory counts); sample/rate/provenance errors reject the whole file. Trusted in-process playback callers with repeated timestamps use the declared sample clock; JSON imports reject repetitions. Seek clears analysis instead of showing a previous window.

Exact next action: Group D dependencies/quality/docs, then complete regression, all 42 assertions under final dependencies, sustained browser/lifecycle and clean Linux CI. No main merge, deployment, Phase 2A, Blockly execution, physical sensors or 3D hand. This is Codex self-verification; independent acceptance remains pending.
