# NeuroLab Handoff

Last updated: 2026-12-07. Authorized phase: **Phase 2 remediation A01–A15, WIP**. Branch: `fix/phase-02-acceptance`, based on audit checkpoint `93376a0458a92486d0d9d15c4aa519eca7024240`. **Exclusive implementation owner: Codex**.

## Current checkpoint

Groups A–C implemented and self-verified. Group A checkpoint: `15a1ee9`; Group B: `ecfba96`; obtain this checkpoint SHA via `git rev-parse HEAD` / `git ls-remote origin refs/heads/fix/phase-02-acceptance`. See [PHASE2_REMEDIATION.md](PHASE2_REMEDIATION.md) for the finding matrix.

- Application-lifetime providers and recorder, single-owner acquisition connections, per-stream freshness watchdog and authorization-time gate. Missing/invalid/paused/poor contact fail closed; recovery never rearms.
- STOP marker survives reload when local storage is available; no armed state persists.
- Validated calibration with current sample capture, target/source isolation, invalidation and timer cleanup. Configurable hysteresis and session-scoped event IDs.
- Tests: 39/39 unit/DSP/workflow/runtime/event; original focused S/H 8/8, C/U/H02 12/12, browser B01–B03 3/3. Lint, effective `tsc -b`, production build checked. Full final suite/42 cases and Linux CI remain pending. No numerical DSP changes.
- Changed modules: signals runtime/registry/session/providers, SafetyManager, AppProviders, SignalLabPage, CalibrationModal, regression tests and coordination docs. No new dependency yet. Standalone `type-check` is still the ineffective historical script until Group D.

## Exact next action

Group C now implements the common epoch timeline, immutable metadata/start calibration, strict validated synthetic imports, timestamp/rate/gap-driven playback, seek invalidation, direct import playback and stoppable recording during dropout. All 42 original audit cases pass; five added recording integrity checks pass. An added gap test initially sampled exactly at an exclusive endpoint; corrected that new fixture's clock to observe the sample before the loop boundary. No original assertion changed.

Exact next action: Group D (A13 effective TypeScript script, A14 compatible security upgrades, A15 docs/attribution), then full final regression/42 cases/three viewports/sustained performance/Linux CI. Commit/push and create draft PR into `feat/phase-02-signal-lab`.

## Boundaries and historical evidence

Historical independent audit **RED**: [PHASE2_AUDIT.md](PHASE2_AUDIT.md), code `84110547b934835eb8ac417c77a58b4ce8887446`, incoming tip `ab5b6fb4365f6b78b46f9babfddf7023ae5b9d23`. Both PR #1 and #2 remain open and unmerged. Main/prototype `171a5c528c723089584ca3f4e36487b7572aa7ed` and `v0-prototype` preserved. Remediation by the original auditor is self-verification; another reviewer must independently accept the final commit.

No Phase 2A integration, Blockly execution, physical sensors, 3D hand, Sight2Motion changes, main merge or Vercel deployment. Vercel auto-deploy guard is unverified; no deployment performed. Private GAME-01 was safely checkpointed and ownership released at `ee97fc0a6c03057f5961e5e19ee3bb02f87c3bff` in separate `NeuroLab-Games`; its Linux E2E rerun failed and readiness stays YELLOW. Never copy private game source/assets here.

## Reproduction and checkpoint protocol

Read AGENTS/ROADMAP/ARCHITECTURE/SAFETY/TASKS/DECISIONS/ACCEPTANCE; fetch/status/log/ls-remote and preserve unexpected work before edits. `npm ci`, `npx tsc -b`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`. Original independent probe sources are immutable `.txt` artifacts under `docs/audits/phase-02/probes`; copy without `.txt` into ignored `logs/phase2-audit` to reproduce. Windows browser runs require local loopback access. No test server should remain after a completed checkpoint; inspect current processes and working tree when resuming. Updates are pushed to the remediation branch; no ownership transfer yet.
