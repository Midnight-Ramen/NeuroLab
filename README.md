# NeuroLab

**Connect. Discover. Create.**

NeuroLab is a modern, browser-based educational neurotechnology platform for high school students to explore EEG, EMG, visual programming, virtual simulation, robotics, and human-machine interfaces.

> **Turn signals into possibilities.**

## Quick Start

```bash
npm install
npm run dev
```

Then open http://localhost:5173 in Chrome.

## Technology Stack

| Tool | Version | Purpose |
|------|---------|---------|
| React | 19 | UI framework |
| TypeScript | 5.7+ | Strict-mode typing |
| Vite | 6 | Build tool |
| React Router | 7 | Client-side routing |
| Lucide React | latest | Icons |
| Vitest | 3 | Unit testing |
| Playwright | 1.50+ | E2E browser testing |
| CSS Modules | — | Scoped component styles |

## Project Structure

```
src/
├── app/           # Providers, router, global styles/tokens
├── common/        # Shared components, hooks, types
├── features/      # Feature modules (home, signal-lab, code-studio, etc.)
├── services/      # Business logic (project storage, safety, devices)
└── tests/         # Unit and E2E tests
```

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview production build |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run type-check` | Type-check without building |
| `npm run lint` | ESLint |

## Development Guidelines

See [AGENTS.md](AGENTS.md) for permanent development rules.

## Safety Requirements

See [SAFETY.md](SAFETY.md) for the complete safety architecture.

## Hardware

See [HARDWARE.md](HARDWARE.md) for device compatibility and integration plans.

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the full milestone plan.

## License

Educational use. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for dependency licenses.
