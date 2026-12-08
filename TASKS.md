# NeuroLab Task Ledger & Ownership

**Last Updated:** 2026-12-07  
**Authoritative Remote:** `https://github.com/Midnight-Ramen/NeuroLab`  
**Active Implementation Owner:** `None` *(Released; Codex independent audit complete, no implementation edits authorized)*
**Current Authorized Phase:** Phase 2 (`feat/phase-02-signal-lab`) — **independent acceptance RED**; see [PHASE2_AUDIT.md](PHASE2_AUDIT.md).

---

## Active Branch & Ownership Registry

| Branch | Phase | Active Owner | Lock State | PR / CI Link |
|---|---|---|---|---|
| `main` | Prototype (`v0-prototype` @ `171a5c5`) | Protected | 🔒 Frozen pending Vercel guard confirmation | https://neuro-lab-chi.vercel.app (Aug 7 build) |
| `feat/phase-01-foundation` | Phase 0 & 1 | Released | ✅ PR #1 open (`30a52a9`) | https://github.com/Midnight-Ramen/NeuroLab/pull/1 |
| `feat/phase-02-signal-lab` | Phase 2 | Released (`None`) | 🔴 Audit RED; remediation requires authorization (PR #2 open) | https://github.com/Midnight-Ramen/NeuroLab/pull/2 |
| `feat/phase-02a-game-studio` | Phase 2A | Unassigned | ⏸️ Not yet authorized (depends on Phase 2 acceptance) | — |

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
| `T-10` | Game Studio & **NeuroJump** integration (TypeScript/Phaser + external JS controller + universal game adapter) | 2A | `T-09` + Phase 2A authorization | Unassigned | 📅 Planned |
| `T-11` | Google Blockly visual runtime (`BlocklyBridge`, `RuleEngine`, `ActionEngine`) + Virtual Servo | 3 | Phase 2A complete + auth | Unassigned | 📅 Planned |
| `T-12` | Remediate independently reproduced Phase 2 defects, beginning with A01 freshness and A02 headless lifecycle | 2 | Explicit remediation authorization | Unassigned | ⏸️ Not authorized; no fixes applied |

GAME-01 is separately authorized in private `Midnight-Ramen/NeuroLab-Games` after this audit checkpoint. It does not authorize changes to NeuroLab or Phase 2A integration here.
