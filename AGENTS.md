# AGENTS.md — NeuroLab Development Rules

This file establishes permanent rules for all AI agents (Codex, Antigravity, and others) working on this repository.

---

## ⚠️ Safety Rules — Never Override

1. **Physical outputs are disabled by default.** No hardware adapter may issue movement commands without explicit user arming. Never add automatic re-arming.
2. **STOP is a latch.** Once activated, STOP inhibits all physical movement until the user explicitly resets it. Never bypass the latch.
3. **Stale or disconnected signals inhibit actions.** A device adapter must check signal freshness and connection state before issuing commands.
4. **No automatic startup movement.** The application must boot in a safe, inactive state.
5. **Connection recovery never automatically rearms physical movement.** Reconnecting a device does not re-enable outputs.
6. **Do not claim software STOP guarantees physical stopping after communication loss.**
7. **Do not claim Bluetooth STOP guarantees physical stopping.** Network delays and packet loss are real.

---

## 🔬 Signal and Data Rules

8. **Never present synthetic data as real measurements.** All synthetic/simulated signals must be labeled "Synthetic Preview Data" or similar. Use `<Badge variant="simulated">Synthetic</Badge>`.
9. **No identifiable student biosignals in cloud storage.** No EEG or EMG data shall be uploaded to any third-party service by default.
10. **No EEG-based grading or medical diagnosis.** NeuroLab is an educational tool. Do not implement or claim diagnostic capabilities.
11. **BrainBit focus/relaxation indices are experimental derived values.** Label them as such. Do not present them as scientific measures of mental state.
12. **Do not invent undocumented SDK methods.** Only use documented BrainBit, micro:bit, Spiker:bit (`pxt-spikerbit`), Hummingbird, and Finch APIs.

---

## 🏗️ Architecture Rules

13. **No application logic in App.tsx.** App.tsx wraps providers and the router only.
14. **Features are self-contained.** A feature module only imports from `common/` or `services/`. Features never import from each other directly.
15. **Input and output systems are independent.** The signal acquisition layer must not depend on the device control layer. A student program works with any signal source and any output device.
16. **Safety layer is a singleton.** `SafetyProvider`/`SafetyManager` has one instance. All device adapters read from it.
17. **Phase boundaries are enforced.** Do not implement Phase N+1 features unless Phase N is complete and approved. See ROADMAP.md.
18. **CSS Modules only** for component styling. No inline styles except for dynamic values (e.g., waveform colors). No Tailwind.
19. **TypeScript strict mode is enforced.** `any` types are not permitted without a justified comment.

---

## 📦 Dependency Rules

20. **Do not introduce computer vision dependencies** (OpenCV, TensorFlow.js vision models, etc.) into NeuroLab unless explicitly requested.
21. **Do not install @neurosity/sdk.** The Neurosity Crown authentication workflow is permanently removed.
22. **Google Blockly is not installed in Phase 1.** Only prepare the architectural boundary.
23. **Three.js / React Three Fiber is not installed in Phase 1.** Only prepare the boundary.
24. **BrainBit SDK is not installed until Phase 5.**
25. **Sight2Motion code may not be copied** without reviewing redistribution licensing and obtaining authorization. See THIRD_PARTY_NOTICES.md.

---

## 🌐 Repository & GitHub Synchronization Rules

26. **GitHub (`https://github.com/Midnight-Ramen/NeuroLab`) is the single source of truth** for source code, design system, architecture, hardware documentation, roadmap, handoffs, tests, and deployment configuration. Do not create another repository.
27. **Preserve the prototype backup tag:** Keep commit `171a5c5` preserved on Git history with the `v0-prototype` tag. Never force-push or perform destructive history rewrites.
28. **Permanent milestone workflow for every subsequent milestone:**
    1. Fetch the latest repository updates.
    2. Read `AGENTS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `SAFETY.md`, and `HANDOFF.md` (along with `TASKS.md`, `DECISIONS.md`, and `ACCEPTANCE.md`).
    3. Verify current branch, remote commit, working tree status, and authorized phase.
    4. Claim single-agent branch ownership in `TASKS.md` / `HANDOFF.md` and create or continue the authorized `feat/phase-NN-name` branch.
    5. Implement the authorized milestone (strictly respecting phase boundaries).
    6. Run all required tests (`type-check`, `lint`, `vitest`, `vite build`, Playwright E2E) and independent code review.
    7. Update permanent documentation, `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, and `HANDOFF.md`, then release implementation ownership.
    8. Review staged files for credentials, private Sight2Motion code, student biosignals, secrets, or sensitive information.
    9. Commit and push the feature branch to GitHub — never leave completed or checkpointed work exclusively local.
    10. Open or update a pull request and verify Clean Linux CI.
    11. Report the branch URL, commit SHA, test results, and integration status.
29. **Never merge to `main` or deploy to Vercel without explicit approval.** Before updating `main`, check whether Vercel Git integration will automatically deploy and guard/report before proceeding.
30. **Update `HANDOFF.md` at the end of every session.**

---

## 📝 Documentation Rules

31. **Keep HANDOFF.md current.** It must include: branch, commit, completed features, limitations, architectural decisions, changed files, test results, pending issues, next milestone, and local dev instructions.
32. **CHANGELOG.md uses Keep a Changelog format.**
33. **Document `// FUTURE: Phase N` comments** when leaving extension points for later phases.

---

## 🧑‍🎓 Pedagogical Rules

34. **Students must be able to begin without connecting hardware.** Every workspace must be functional with synthetic data.
35. **Distinguish clearly** between: implemented, simulated/synthetic, planned (future phase), and unavailable due to disconnected hardware.
36. **No authentication required** for initial classroom use.
37. **Prioritize accessibility:** visible keyboard focus, ARIA labels on all interactive elements, sufficient color contrast.

---

## 🤝 Multi-Agent Continuous Development Protocol (Antigravity & Codex)

NeuroLab is developed collaboratively using **Google Antigravity** and **OpenAI Codex**, alternating cleanly when usage limits or sessions transition. GitHub (`https://github.com/Midnight-Ramen/NeuroLab`) is the absolute source of truth.

38. **Pre-implementation verification:** Before starting implementation, every agent must read `AGENTS.md`, `ROADMAP.md`, `ARCHITECTURE.md`, `SAFETY.md`, and `HANDOFF.md`, and inspect the current branch, remote commit SHA, working tree status, and authorized phase.
39. **Continue, do not recreate:** Always continue cleanly from existing repository implementation rather than recreating completed modules. Never expand the authorized scope without explicit user approval.
40. **Single active owner per branch:** Maintain one active implementation owner per `feat/phase-*` branch. Record active ownership in `TASKS.md` and `HANDOFF.md`, and explicitly release ownership on handoff. Independent reviews must not modify the active implementation branch without coordination.
41. **Non-destructive Git discipline:** Never force-push (`git push --force`), discard another agent's commits, or overwrite uncommitted work without explicit inspection and preservation.
42. **Strict merge & deploy gate:** Never merge into `main` or initiate/trigger a Vercel production deployment without explicit authorization. All existing safety, privacy, hardware, licensing, and deployment restrictions remain permanently in force.
43. **Coordination document suite (non-duplicative):** Maintain four concise coordination documents alongside existing permanent docs:
    - `TASKS.md` — Active tasks, single-branch ownership, dependencies, and completion status.
    - `DECISIONS.md` — Architectural decision log and rationale (referencing `ARCHITECTURE.md`, `SAFETY.md`, and `HARDWARE.md` without duplicating prose).
    - `ACCEPTANCE.md` — Phase-specific acceptance criteria, verified results, and open blockers.
    - `HANDOFF.md` — Current implementation state, commit SHA, open issues, and exact continuation steps.
44. **Periodic recoverable checkpoints (milestones & every 30–45 minutes):** Create recoverable Git checkpoints after major implementation milestones and roughly every 30–45 minutes during extended sessions. Each checkpoint must:
    - Update `TASKS.md`, `DECISIONS.md`, `ACCEPTANCE.md`, and `HANDOFF.md`.
    - Identify completed vs. incomplete functionality explicitly (label incomplete checkpoints **`WIP`** — never mark incomplete work accepted or production-ready).
    - Record tests actually executed and their exact results, plus any failing, interrupted, or unexecuted checks.
    - Record known defects, blockers, and any dependency/configuration changes.
    - Verify no credentials, personal biometric recordings, secrets, private Sight2Motion code, or unauthorized third-party assets are staged.
    - Commit and push recoverable work to the authorized feature branch and record the exact next development action.
45. **Agent handoff protocol:** Before transferring ownership to another agent, record active phase and branch, latest remote commit SHA, any uncommitted changes, and unfinished processes/tests; update `HANDOFF.md` with exact continuation instructions; confirm all recoverable work is pushed; and release implementation ownership cleanly.
46. **Incoming agent reproduction rule:** An incoming agent must independently inspect the latest checkpoint (`git status`, `git log`, `git ls-remote origin`) and reproduce relevant build/test checks before editing. Never assume previously reported test results remain valid after any subsequent modification.

47. **Phase 2 remediation authorization:** `fix/phase-02-acceptance` is explicitly authorized for A01–A15 from `PHASE2_AUDIT.md`, based on `93376a0`. Codex released implementation ownership after verified code `37ae83b`; independent acceptance is pending. Checkpoint each remediation group. Preserve the audited FFT/Welch/band/notch/RMS calculations unless numerical evidence requires a change. Retain all 42 independent audit assertions. Self-verification by the original auditor is not independent acceptance; another reviewer must assess the remediation commit.
48. **Private game boundary:** GAME-01 is separately authorized in private `Midnight-Ramen/NeuroLab-Games`. Never transfer its private source/art/audio/assets into this public repository. No Phase 2A, Blockly runtime, physical sensor connectivity, 3D hand, merge or deployment is authorized by Phase 2 remediation.
