# EEG-01D: Official BrainBit SDK Resources, Lifecycle Comparison & DSP Audit

**Date:** 2026-12-16  
**Branch:** `feat/eeg-01c-browser-diagnostic`  
**Prior Checkpoint Preserved:** [`3504e5bb03998851f1431222340160c1ee63ef9a`](https://github.com/Midnight-Ramen/NeuroLab/commit/3504e5bb03998851f1431222340160c1ee63ef9a)  
**Hardware Reference:** `BRAINBIT-01` (`BB Pro`, DIS `0x2A24 = "48.3"`, `LEBrainBitPro` `19.3`, `FW 1.11.0`, `HW 2.0.0`, 8 channels at `250 Hz`: `O2, T4, T6, Fp2, T5, T3, O1, Fp1`)  
**Official Resources Audited:**
- `https://gitlab.com/neurosdk2/neurosamples` (cloned and inspected directly)
- `https://sdk.brainbit.com/brainbit-2-devices`

---

## 1. Official Sample Repository Inspection (`neurosamples`)

Audited the top-level platform matrix and all JavaScript/TypeScript directories in `gitlab.com/neurosdk2/neurosamples`:

| Sample Directory | SDK Package | Platform / Transport | Status for NeuroLab Browser App |
|---|---|---|---|
| `web/Websdk2_example` | `@neurosdk2/websdk@^1.0.1` (pinned `1.0.1`) | **Browser Web Bluetooth** (Vue 3 + TypeScript + Vite 8 + `uplot` + `ahrs`) | **Official active browser example** (`requestSensor(['Headband', 'BrainBitFlex', 'BrainBit2'])`). |
| `web/Web_example (deprecated)` | `js-neurosdk2@^1.0.30` | Legacy Browser Web Bluetooth (React 19 + CRA) | **Deprecated by vendor.** Calls `startScannerHeadband()` / 4-ch handlers; incompatible with `BB Pro` `48.3`. |
| `react-native/brainbit2` & `react-native/neuro_eeg` | `react-native-neurosdk2@1.0.20` (`npm latest: 1.0.30`) | **Mobile Native** (iOS / Android BLE `Scanner` + `PermissionsAndroid`) | **Not browser Web Bluetooth** — native Android/iOS bridges only. |
| `python/` (`sample_brainbit_2.py`, `_filters.py`, `_emotions.py`) | `pyneurosdk2` (`1.0.15`), `pyfilters-lib` (`1.0.3`), `pyem-st-artifacts` (`1.0.8`) | **Desktop Native** (Windows / Astra Linux BLE) | Desktop/validation only; must not become a NeuroLab runtime requirement. |
| `android/`, `iOS/`, `cpp/`, `csharp/`, `flutter/`, `maui/`, `unity/`, `xamarin/` | Native `neurosdk2` bindings | Mobile / Desktop native apps | Out of scope for zero-installer browser runtime. |

### Vendor-Supported Browser SDK Conclusion
- **`@neurosdk2/websdk` (`1.0.1`, npm publisher `was-dev`)** is the sole official vendor-supported Web Bluetooth SDK for eight-channel `BrainBit2` / BrainBit Headband Pro (`DIS "48.3"`, `FW 1.11.0`).
- `Websdk2_example/pnpm-lock.yaml` references a private tarball URL (`https://git.neiry-bci.com/api/v4/projects/331/packages/npm/@neurosdk2/websdk/-/@neurosdk2/websdk-1.0.1.tgz`, returning HTTP `404`, SRI `sha1-UHKHJMsx/cwifB56gneSo9FwjVY=`), whereas the public npm registry serves `@neurosdk2/websdk@1.0.1` (`latest = 1.0.1`, `shasum 0fb2fc37eb8acf35de365ceec5ecc5be4143856e`, SRI `sha1-D7L8N+uKzzXeNlzuxezFvkFDhW4=`). Both ship version `1.0.1` (`"license": "ISC"`).

---

## 2. Official Example vs. NeuroLab Isolated Diagnostic Comparison

Comparison between `neurosamples/web/Websdk2_example` and `tools/brainbit-web-diag/`:

| Lifecycle Area | `neurosamples/web/Websdk2_example` | `tools/brainbit-web-diag/` | Finding |
|---|---|---|---|
| **8-Ch Packet Size (`204` vs `104` B)** | Uses unmodified `@neurosdk2/websdk@1.0.1` (`vite.config.ts` has `vue()` + `vueDevTools()` only). No workaround present. | `websdkFrameSizeWorkaroundPlugin` (`src/websdkFrameSizePatch.ts`) + `optimizeDeps.exclude` injects dynamic `() => this.S(this.config)` so `b()` reads `104` bytes after `kt(4)`. | **Critical upstream defect confirmed:** unmodified `Websdk2_example` cannot receive 8-channel `Signal` frames on `48.3` because `class C` caches `204` bytes before `init()` sets `samplesPerPack = 4`. |
| **Initialization** | `requestSensor(['Headband', 'BrainBitFlex', 'BrainBit2'])` -> `protocol.init()` configures default `Gain6`, `Normal`, `Curr6nA`, `[11, 4]`, stops active streams. | Identical `requestSensor(['BrainBit2'])`, validates `deviceType === 'BrainBit2'`, `8` channels, and exact `O2, T4, T6, Fp2, T5, T3, O1, Fp1` order. | **Aligned** (our diagnostic adds explicit 8-channel guard to reject 4-ch fallbacks). |
| **Signal Decoding & Filtering** | Displays Raw signal (`V`) and Filtered signal (`µV`, `× 1_000_000`) using `@neurosdk2/websdk`'s `FILTERS` (`hp4_250`, `lp30_250`, `bs4555_250`/`bs5565_250`) + `createFilterChain`. Drops `packNum < highestPackNum`. | Converts `V -> µV` (`× 1_000_000`), tracks monotonic `packNum` gaps (`seqGaps`), sliding-window sample rate (`Hz`), `nonFiniteCount`, and `750 ms` freshness watchdog. | **Compatible.** Built-in `FILTERS` can optionally supplement NeuroLab's `SignalProcessing.ts` pipeline cleanly. |
| **Disconnect & Disposal** | **No Disconnect button.** Only exposes `Go idle` (`sensor.goIdle()`) and listens to `sensor.disconnectedCallback`. | Explicit teardown: `stopSignal()`/`stopResist()` -> `await sensor.goIdle()` (stops notifications) -> clears callbacks -> `navigator.bluetooth.getDevices()` matching `sensor.id` -> `device.gatt?.disconnect()`. | **Diagnostic stronger than official sample** without calling undocumented SDK internals. |
| **Resistance Checks** | `startResist()` / `stopResist()` plotted in `kOhm` (`value / 1000`). | `startResist()` / `stopResist()` formatted in `kΩ` / `MΩ` with `Open (>4 MΩ)` indicator per channel (`O2..Fp1`). | **Verified physically on `BRAINBIT-01`** (`Fp2 195 kΩ`, `Fp1 190 kΩ` in Round 1). |

---

## 3. Licensing & Redistribution Assessment

1. **Vendor documentation & Python/C#/GitHub baseline:** `sdk.brainbit.com` states SDK libraries are free for educational, wellness, biofeedback, and BCI applications (commercial end-user products such as EEG Waves / NeuroREC use separate EULAs). All audited native/companion packages (`pyneurosdk2==1.0.15`, `pyfilters-lib==1.0.3`, `pyem-st-artifacts==1.0.8`, `pyspectrum-lib==1.0.2`, `BrainbitLLC` GitHub repos) use **MIT License (`Copyright (c) BrainBit LLC / BrainbitLLC`)**.
2. **npm & `neurosamples` packaging gaps still present:**
   - Public `@neurosdk2/websdk@1.0.1` `package.json` declares `"license": "ISC"`, lists `homepage: null` and `repository: null`, and omits a `LICENSE` file inside the npm tarball.
   - `gitlab.com/neurosdk2/neurosamples` has no top-level `LICENSE` file.
   - `Websdk2_example/pnpm-lock.yaml` references a non-public Neiry GitLab npm registry URL (`404`).
3. **Resolution for NeuroLab (`EEG-02` readiness):** Because BrainBit technical support explicitly provided `neurosamples` + `sdk.brainbit.com/brainbit-2-devices` as the supported integration path, `@neurosdk2/websdk@1.0.1` (`ISC`) plus the localized Vite frame-size patch can be attributed clearly in `THIRD_PARTY_NOTICES.md` (strictly local execution, zero biosignal uploads, zero redistribution of proprietary apps) **once physical browser acceptance on `BRAINBIT-01` passes**.

---

## 4. Official DSP, Spectrum, Filtering, Concentration & Relaxation Investigation (Future Milestones)

| Capability | Official Browser Support (`@neurosdk2/websdk@1.0.1`) | Official Native / Python (`MIT`) | Recommendation for Future `EEG-02`+ |
|---|---|---|---|
| **IIR Filtering (`hp`, `lp`, `bs50`, `bs60`)** | **Built-in:** `FILTERS` (`hp4_250`, `lp4_250`, `hp30_250`, `lp30_250`, `bs4555_250`, `bs5565_250`), `createFilterChain`, `createArrayFilterChain`. Verified 2nd-order biquad HP/LP + 4th-order notch filters in `dist/index.js`. | `pyfilters-lib` (`1.0.3`, `MIT`). | Keep NeuroLab's DSP configurable in `SignalProcessing.ts` and/or compose `FILTERS` cleanly on `250 Hz` browser streams. |
| **FFT Spectrum & Band Power** | **None in browser SDK** (no official `@neurosdk2/spectrum` JS/WASM package exists). | `pyspectrum-lib` (`1.0.2`, `MIT`, `SpectrumMath` — Delta/Theta/Alpha/Beta/Gamma raw & relative power). | **Reuse NeuroLab's existing validated Radix-2 Welch PSD** (`src/services/dsp/SignalProcessing.ts`) for local band powers (`µV²/Hz` / relative `%`). |
| **Concentration, Relaxation & Artifact Detection** | **None in browser SDK** (`em-st-artifacts` is native C++/C#/Python only; no official npm/browser release exists). | `pyem-st-artifacts` (`1.0.8`, `MIT`, `EmotionalMath` — 6s calibration, bipolar `T3-O1` / `T4-O2` inputs, artifact flags, relaxation/concentration indices). | **Pedagogical/Safety Rule #11 enforced:** Do **not** port or fabricate experimental "attention/relaxation" claims as validated measurements of student mental state. Focus `EEG-02+` on raw waveforms, contact quality (`>4 MΩ` / `<2 MΩ` dry ranges), and transparent local frequency bands. |

---

## 5. Status of Acceptance Gates Before `EEG-02`

- [x] Official `neurosamples` + `sdk.brainbit.com` inspected (`@neurosdk2/websdk@1.0.1` confirmed; React Native & desktop deps separated).
- [x] Upstream 8-channel `204`-byte vs `104`-byte bug diagnosed and patched cleanly in isolated diagnostic (`6/6` tests + mocked `104`-byte E2E decoding passing).
- [x] **PHYSICAL GATE PASSED (Step 5, 2027-01-01):** Round 2 verified on `BRAINBIT-01` (`FW 1.11.0`, 8 channels, `250 Hz` configured / `258.8 Hz` measured, `24,344` samples / `6,086` BLE callbacks, `0` sequence gaps, `0` non-finite samples, STOP/disconnect/reconnect/restart pass).
- [ ] **NEXT (`EEG-02` on `feat/eeg-02-brainbit-integration`):** Prepare NeuroLab `SignalRuntime` + Devices + Signal Lab integration behind local/instructor SDK licensing & modification approval gate (no merge or deploy until vendor confirmation).
