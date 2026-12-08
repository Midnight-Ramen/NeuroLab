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
    2. Read `AGENTS.md` and `HANDOFF.md`.
    3. Create or continue the appropriate `feat/phase-NN-name` branch.
    4. Implement the authorized milestone (strictly respecting phase boundaries).
    5. Run all required tests (`type-check`, `lint`, `vitest`, `vite build`, Playwright E2E) and independent code review.
    6. Update permanent documentation and `HANDOFF.md`.
    7. Review staged files for credentials, private Sight2Motion code, student biosignals, or sensitive information.
    8. Commit and push the feature branch to GitHub — never leave completed milestones exclusively local.
    9. Open a pull request for integration into `main`.
    10. Report the branch URL, commit SHA, test results, and integration status.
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
