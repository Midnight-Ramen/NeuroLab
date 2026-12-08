# Phase 2 remediation — WIP

Owner: **Codex (exclusive)**. Branch: `fix/phase-02-acceptance`. Base: `93376a0458a92486d0d9d15c4aa519eca7024240`. Explicit authorization received 2026-12-07 after GAME-01 was safely checkpointed and ownership released. No remediation implementation is independently accepted yet.

Baseline: 33 unit/DSP/workflow, 24 browser and production build/lint pass; the audit's additional 42 cases expose 30 failed assertions across 15 grouped findings. Preserve those assertions and the validated DSP algorithms. Do not move private game code/assets here.

| Finding | Reproduction / root cause | Implementation fix | Regression evidence | Result |
|---|---|---|---|---|
| A01 | Freshness cached until another UI publish; null/idle allowed outputs; old EMG reused | Pending: per-stream independent watchdog and fail-closed gate | S01–S04, B01 + sustained checks | WIP |
| A02 | Provider frames not attached to hub outside Signal Lab | Pending: service-owned acquisition/session lifecycle | H01 + navigation/headless checks | WIP |
| A12 | STOP latch resets on reload | Pending: persist stopped state only | B03 + explicit reset/boot checks | WIP |
| A03 | Empty/reversed/nonfinite calibration and invalid persisted profiles accepted | Pending | C01–C02 | Pending |
| A04 | Stale metric closure, mixed targets, capture survives loss/unmount | Pending | U01–U04 | Pending |
| A05 | No hysteresis; edge boolean repeats on non-signal notifications | Pending | C03, H02 | Pending |
| A06 | Independent array truncation shifts streams and duration | Pending | R02 | Pending |
| A07 | Save mutates metadata; load drops calibration snapshot | Pending | R03–R04 | Pending |
| A08 | Invalid time/rates/bounds/provenance accepted | Pending | R01 variants | Pending |
| A09 | Hardcoded playback rate, stale seek windows | Pending | R06–R07 | Pending |
| A10 | Import immediate playback reads old React list | Pending | B04 | Pending |
| A11 | Dropout disables Stop & Save | Pending | B05 | Pending |
| A13 | Root tsc ignores referenced projects | Pending | Effective project check and build | Pending |
| A14 | Critical/high development tool advisories | Pending | npm audit, full regression | Pending |
| A15 | Capability claims/attribution drift | Pending | Documentation/source/evidence reconciliation | Pending |

Exact next action: implement Group A (A01/A02/A12), verify focused service/route/STOP cases, then commit/push a recoverable group checkpoint. No main merge, deployment, Phase 2A, Blockly execution, physical sensors or 3D hand. Final report must distinguish Codex self-verification from pending independent review.
