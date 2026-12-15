# BrainBit Headband Pro — Standalone Localhost Web Diagnostic (`EEG-01C`)

Isolated browser diagnostic keeping `@neurosdk2/websdk@1.0.1` **separate from the main NeuroLab app** until physical browser validation and licensing confirmation are complete.

- **Localhost URL:** `http://localhost:5189`
- **Channel Order Verified (`"48.3"`):** `O2, T4, T6, Fp2, T5, T3, O1, Fp1` (`µV = Volts × 1e6`)
- **Zero Persistence / Zero Uploads:** In-memory waveform buffers only; nothing written to `localStorage` or external endpoints.

## Setup & Tests (Node 24)

```powershell
npm ci
npm run type-check
npm test
npm run build
npm run dev
```
