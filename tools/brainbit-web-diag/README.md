# BrainBit Headband Pro — Standalone Localhost Web Diagnostic (`EEG-01C`)

Isolated browser diagnostic keeping `@neurosdk2/websdk@1.0.1` **separate from the main NeuroLab app** until physical browser validation and licensing confirmation are complete.

- **Localhost URL:** `http://localhost:5189`
- **Channel Order Verified (`"48.3"`):** `O2, T4, T6, Fp2, T5, T3, O1, Fp1` (`µV = Volts × 1e6`)
- **SDK Workaround (`src/websdkFrameSizePatch.ts`):** `@neurosdk2/websdk@1.0.1` evaluates signal frame length once (`204` bytes for `samplesPerPack=8`) before `protocol.init()` configures 8-channel `BrainBit2` to `samplesPerPack=4` (`104` bytes), causing `incomplete message received` to drop all EEG packets. `vite.config.ts` excludes `@neurosdk2/websdk` from `optimizeDeps` and injects `() => this.S(this.config)` dynamically in dev & build.
- **Zero Persistence / Zero Uploads:** In-memory waveform buffers only; nothing written to `localStorage` or external endpoints.

## Setup & Tests (Node 24)

```powershell
npm ci
npm run type-check
npm test
npm run build
npm run dev
```
