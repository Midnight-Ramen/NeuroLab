# Third-Party Notices

## NeuroLab Dependencies

### Blockly 13.5.1
Copyright Google LLC and Blockly contributors. [Official repository](https://github.com/RaspberryPiFoundation/blockly).
Apache-2.0; [license distributed with the app](public/blockly-apache-2.0.txt).
Code Studio imports the editor and English messages, not a JavaScript generator.

### React & React DOM
**License:** MIT  
Copyright (c) Meta Platforms, Inc.

### React Router
**License:** MIT  
Copyright (c) Remix Software

### Vite
**License:** MIT  
Copyright (c) 2019-present, Yuxi (Evan) You and Vite contributors

### Rollup WASM (`@rollup/wasm-node`)
**License:** MIT  
Used via npm `overrides` for Windows Smart App Control compatibility.

### Lucide React
**License:** ISC  
Portions copyright (c) Cole Bemis 2013–2022, originally part of Feather (MIT). Other Lucide portions copyright (c) Lucide Contributors 2022. The exact installed ISC license and notices are preserved in [docs/licenses/lucide-react-ISC.txt](docs/licenses/lucide-react-ISC.txt).

### Vitest
**License:** MIT  
Copyright (c) 2021-present Vitest contributors

### Playwright
**License:** Apache 2.0  
Copyright (c) Microsoft Corporation

### TypeScript
**License:** Apache 2.0  
Copyright (c) Microsoft Corporation

---

## Sight2Motion — Code Transfer Policy

NeuroLab draws architectural inspiration from `https://github.com/Midnight-Ramen/Sight2Motion` (private repository, no `LICENSE` file in repository root).

**Current status:** **Zero Sight2Motion source files or code lines have been copied into NeuroLab.** Only architectural patterns (hardware adapter interface separation, monotonic request gating, bounded execution diagnostics, `localStorage` validation invariants, and test mocking strategies) were evaluated in Phase 0 and independently authored for NeuroLab.

Before copying any source code from Sight2Motion into NeuroLab:
1. Establish explicit license terms and written redistribution authorization from the repository owner (`Midnight-Ramen`).
2. Review any transitive open-source notices.
3. Document specific transferred files and license terms in this file.

---

## BrainBit Web SDK (`@neurosdk2/websdk@1.0.1`) — Instructor / Local Preview Gated (EEG-02)

- **Package:** `@neurosdk2/websdk@1.0.1` (`was-dev@brainbit.com`, npm registry; referenced by official `gitlab.com/neurosdk2/neurosamples/-/tree/main/web/Websdk2_example`).
- **Declared License:** `ISC` in npm `package.json` metadata (`pyneurosdk2`, `pyfilters-lib`, `pyem-st-artifacts`, and `pyspectrum-lib` declare `MIT`, `Copyright (c) BrainBit LLC`). Note `@neurosdk2/websdk@1.0.1` tarball omits a standalone `LICENSE` text file.
- **Local Build Transform:** `vite.websdkPlugin.ts` / `src/services/signals/brainbit/websdkFrameSizePatch.ts` applies a runtime frame-size getter workaround (`() => this.S(this.config)`) for the upstream `204` vs `104` byte 8-channel `BrainBit2` packet bug without modifying files inside `node_modules`.
- **Redistribution Gate:** Integrated strictly on isolated branch `feat/eeg-02-brainbit-integration` for local/instructor preview. **Do not merge to `main` or deploy publicly until formal vendor licensing & upstream patch/redistribution confirmation is obtained.**
- Audit references: [EEG01A_COMPATIBILITY.md](EEG01A_COMPATIBILITY.md), [EEG01D_OFFICIAL_RESOURCES_AND_SDK_AUDIT.md](EEG01D_OFFICIAL_RESOURCES_AND_SDK_AUDIT.md), [EEG02_BRAINBIT_INTEGRATION.md](EEG02_BRAINBIT_INTEGRATION.md).

---

## Backyard Brains `pxt-spikerbit` — Evaluated (Phase 6)

**Repository:** `https://github.com/BackyardBrains/pxt-spikerbit` (v1.0.6)  
**License:** **MIT License** — Copyright (c) 2024 BackyardBrains Inc.  
**Status in Phase 1:** Audited only (NOT installed in web app). Custom compatible BLE micro:bit firmware and `SpikerBitProvider` will be validated empirically in Phase 6 without requiring BlueBird Connector.

---


## Three.js / React Three Fiber — Phase 8A

Three.js (MIT) is intentionally NOT installed in Phase 1. Architectural boundary only exists in `src/services/simulation/SimulationEnvironment.ts`.

---

## Fonts

**Inter** — SIL Open Font License 1.1  
Copyright (c) 2016 The Inter Project Authors
