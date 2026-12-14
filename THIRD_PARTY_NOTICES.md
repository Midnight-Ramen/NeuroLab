# Third-Party Notices

## NeuroLab Dependencies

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

## BrainBit Web SDK — License Review Required (Phase 5)

EEG-01A: [manifest and distribution review](EEG01A_COMPATIBILITY.md). No BrainBit dependencies or SDK files added. Approval pending.

The BrainBit Web SDK (`web-neurosdk-brainbit`) is NOT installed in Phase 1.

**Required before Phase 5:**
- Verify exact browser SDK version and 8-channel Headband Pro JavaScript API (`sdk.brainbit.com` / `gitlab.com/brainbit-inc/brainbit-web`).
- Verify classroom redistribution licensing and offline operation.
- Confirm availability of derived frequency band / experimental focus-relaxation algorithms in JS.
- Document findings in this file.

---

## Backyard Brains `pxt-spikerbit` — Evaluated (Phase 6)

**Repository:** `https://github.com/BackyardBrains/pxt-spikerbit` (v1.0.6)  
**License:** **MIT License** — Copyright (c) 2024 BackyardBrains Inc.  
**Status in Phase 1:** Audited only (NOT installed in web app). Custom compatible BLE micro:bit firmware and `SpikerBitProvider` will be validated empirically in Phase 6 without requiring BlueBird Connector.

---

## Google Blockly — Phase 3

Blockly (Apache 2.0) is intentionally NOT installed in Phase 1. Architectural boundary only exists in `src/services/programming/BlocklyBridge.ts`.

---

## Three.js / React Three Fiber — Phase 8A

Three.js (MIT) is intentionally NOT installed in Phase 1. Architectural boundary only exists in `src/services/simulation/SimulationEnvironment.ts`.

---

## Fonts

**Inter** — SIL Open Font License 1.1  
Copyright (c) 2016 The Inter Project Authors
