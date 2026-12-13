# Student interface | feat/student-launchpad | 2026-12-13

Codex released ownership after the student interface redesign and regression verification in draft PR 9. Independent UI review is next. Host checks used the local reference game. The private game suite was not rerun. No live BLE on this baseline.

## Historical checkpoints

# NeuroLab Task Ledger & Ownership

Phase 2A-R | 2026-12-12 | feat/phase-02a-neurojump-integration from 876d459. Codex released implementation ownership for independent review. Local integration implemented. Independent acceptance pending. No hardware or deployment.

## Historical checkpoints

**Last Updated:** 2026-12-07  
**Authoritative Remote:** `https://github.com/Midnight-Ramen/NeuroLab`  
**Active Implementation Owner:** None; Codex released the public host and mock checkpoint for review.
**Current Authorized Phase:** Phase 2 independently GREEN; Phase 2A implementation. No production merge, deployment or private game distribution.

---

## Active Branch & Ownership Registry

| Branch | Phase | Active Owner | Lock State | PR / CI Link |
|---|---|---|---|---|
| `main` | Prototype (`v0-prototype` @ `171a5c5`) | Protected | 🔒 Frozen pending Vercel guard confirmation | https://neuro-lab-chi.vercel.app (Aug 7 build) |
| `feat/phase-01-foundation` | Phase 0 & 1 | Released | ✅ PR #1 open (`30a52a9`) | https://github.com/Midnight-Ramen/NeuroLab/pull/1 |
| `feat/phase-02-signal-lab` | Phase 2 | Released (`None`) | 🔴 Audit RED; remediation authorized on dedicated fix branch (PR #2 open) | https://github.com/Midnight-Ramen/NeuroLab/pull/2 |
| `fix/phase-02-acceptance` | Phase 2 remediation | Released (`None`) | Self-verified; independent review pending | [PR #3](https://github.com/Midnight-Ramen/NeuroLab/pull/3), code `37ae83b`, Linux CI pass |
| `feat/phase-02a-game-studio` | Phase 2A | Released | Mock host verified; independent verdict YELLOW | PR #4 |

---

## Milestone Tasks

| ID | Task | Phase | Dependencies | Owner | Status |
|---|---|---|---|---|---|
| `T-01` | Architecture audit (`v0-prototype` + read-only Sight2Motion eval) | 0 | — | Antigravity | ✅ Done |
| `T-02` | React 19 / Vite / CSS Modules shell, SafetyManager, ProjectStorage, 8 workspaces | 1 | `T-01` | Antigravity | ✅ Done |
| `T-03` | Hardware amendment (`BrainBit Pro` ×3, `Spiker:bit` replacing MyoWare) & Linux CI | 1 | `T-02` | Antigravity | ✅ Done |
| `T-04` | Verify Vercel `Settings -> Git` auto-deploy guard before merging PR #1 to `main` | Gate | Human / Vercel Dashboard | User / Owner | ⏸️ Blocked (no Vercel Dashboard access) |
| `T-05` | Ring-buffered 250 Hz EEG & 500 Hz EMG providers + Radix-2 Welch PSD + 60 Hz notch | 2 | `T-02` | Antigravity | ✅ Done |
| `T-06` | Local baseline calibration, JSON recording/playback, & `SIGNAL_MAX_AGE_MS=750` watchdog | 2 | `T-05` | Antigravity | ✅ Done |
| `T-07` | Extract `PlaybackSignalProvider` & `SignalSessionService` headless telemetry hub for Phase 2A | 2 | `T-06` | Antigravity | ✅ Done |
| `T-08` | Multi-agent protocol setup (`AGENTS.md`, `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, `HANDOFF.md`) | 2 | `T-07` | Antigravity | ✅ Done |
| `T-09` | Independent review of PR #1 and PR #2 | Review | `T-08` | Codex | ✅ Audit complete; 🔴 Phase 2 acceptance RED (A01–A15) |
| `T-10` | Game Studio public host and mock; separate NeuroJump onboarding | 2A | `T-09` | Released | Host delivered; external game blocked on protocol, acceptance and distribution approval |
| `T-11` | Google Blockly visual runtime (`BlocklyBridge`, `RuleEngine`, `ActionEngine`) + Virtual Servo | 3 | Phase 2A complete + auth | Unassigned | 📅 Planned |
| `T-12` | Group A: A01 per-stream freshness, A02 headless lifecycle, A12 persistent STOP | 2 | Explicit authorization received | Codex | Self-verified; independent review pending |
| `T-13` | Group B: A03–A05 calibration validation, capture lifecycle and threshold events | 2 | `T-12` | Codex | Self-verified; independent review pending |
| `T-14` | Group C: A06–A11 recording, playback and workflow integrity | 2 | `T-12` | Codex | Self-verified; independent review pending |
| `T-15` | Group D: A13–A15 type checking, dependency security, attribution/docs | 2 | `T-12..14` | Codex | Self-verified; Linux CI pass; independent review pending |
| `T-16` | All 42 audit cases, full regression/CI/performance, independent review handoff | 2 | `T-12..15` | Codex / future independent reviewer | Codex verification complete; independent review pending |

GAME-01 is separately authorized in private `Midnight-Ramen/NeuroLab-Games` after this audit checkpoint. It does not authorize changes to NeuroLab or Phase 2A integration here.
