# EEG-01A: BrainBit Headband Pro browser compatibility

2026-12-14 | **Blocked before EEG-01B.** Three eight-channel units received, none connected or sampled. There is public eight-channel Web Bluetooth code, but no verified mapping from these units to a vendor-supported browser release. Do not install a guessed driver, use a Flex Pro path or issue BLE commands to find out.

## Evidence and limits

- [Headband Pro specification](https://brainbit.com/hardware-solutions/hardware-solutions-brainbit-headband-pro/): BLE, 250 Hz, eight positions Fp1/Fp2, T3/T4, T5/T6, O1/O2; optional central placement C3/C4 instead of T3/T4. This describes placement, not transport order or sample units.
- The earlier HARDWARE.md correspondence summary reports eight-channel browser acquisition, bands and focus/relaxation. No original message or promised model-specific SDK surfaced in the available correspondence and file search. The owner's latest update confirms delivery of hardware, not SDK.
- [Developer Zone](https://sdk.brainbit.com/), [Web Quickstart](https://sdk.brainbit.com/web-quickstart/), [SDK2 links](https://sdk.brainbit.com/sdk2_links/): direct retrieval timed out. Indexed Quickstart references web-neurosdk-brainbit; indexed SDK2 material lists native platforms and TypeScript/RN. Neither establishes a Pro browser release. Separate GitLab brainbit-sdk tree returned 403. No claim that private or newer vendor builds do not exist.
- [Official native SDK2](https://github.com/BrainbitLLC/neurosdk2/blob/main/Readme.md) places BrainBit Pro and Flex Pro in the eight-channel BrainBit2 group, with signal and resistance modes. Native family names do not establish the retail Headband Pro's GATT model number, browser API or permissions.

## Public artifacts inspected

Checked registry latest tags, manifests, README, distributed JS and available declarations. Verified tarball bytes against npm SHA-512 integrity before static inspection in memory. This is not publisher authentication. No package installed, executed, copied into Git or added to the lockfile.

| Artifact | Discovery and channel evidence | Declared license and runtime dependencies |
| --- | --- | --- |
| [brainbit-web master](https://gitlab.com/brainbit-inc/brainbit-web/-/tree/317729d964ae96d11583a7fad4fb3464ff235448) and [web-neurosdk-brainbit 2.1.0](https://registry.npmjs.org/web-neurosdk-brainbit/2.1.0) | GitLab manifest 2.0.2, one tag 2.0.1, no GitLab releases returned. npm 2.1.0 uses exact name BrainBit and decodes two samples of four channels, not eight electrodes. Reject. | ISC; rxjs ^6.5.5 |
| [web-neurosdk2 1.0.29](https://registry.npmjs.org/web-neurosdk2/1.0.29) | BrainbitPro name in scanner; separate Headband and Flex Pro paths. Eight-value handler is not proof of this model. | ISC; @types/web-bluetooth ^0.0.20, tsup ^8.3.6, typescript ^5.7.3 |
| [js-neurosdk2 1.0.30](https://registry.npmjs.org/js-neurosdk2/1.0.30) | Similar name filters; README mentions four channels and an eight-channel handler. No verified Headband Pro mapping. | MIT; @types/web-bluetooth ^0.0.20, tsup ^8.3.6, typescript ^5.9.3 |
| [@neurosdk2/websdk 1.0.1](https://registry.npmjs.org/@neurosdk2/websdk/1.0.1) | Strongest candidate. Browser implementation selects eight channels only for BrainBit2 family 48 model 3. Headband family 80 is four channels. | ISC; no runtime dependencies declared. Publisher also maintains the legacy package; no repository link in manifest. |

## What to verify for the strongest candidate

- Discovery: requestSensor with BrainBit2 uses the browser chooser with service/manufacturer filters, connects GATT and reads the Device Information model_number_string. The candidate expects **48.3** for eight channels; this is inferred from the package, NOT observed on school hardware. No promise of PIN-free or Windows-settings-free operation. README expects pairing mode or a prior bond.
- Metadata: name, id, state, firmwareVersion, batteryLevel and batteryLevelCallback (percent), samplingFrequency, channelInfo. Firmware parsing can fall back to 0.0.0; do not report that as a verified revision.
- Raw path: startSignal / stopSignal, signalCallback arrays of packNum, marker and channels. The 48.3 code lists O2, T4, T6, Fp2, T5, T3, O1, Fp1 at 250 Hz. Verify physical model, order, units, reference, scaling, packet numbering and wrap before acquisition. Do not infer volts from a different four-channel README.
- Contact: startResist / stopResist and resistCallback are separate for BrainBit2. No verified simultaneous contact quality, units or thresholds. Resistance is not an automatic quality score.
- Lifecycle: disconnectedCallback reports link loss. goIdle is standby, not a documented disconnect. No public disconnect method on the inspected Sensor type. Ask for supported explicit teardown, including incompatible selection and reconnect. Do not rely on private fields.
- No named delta/theta/alpha/beta/gamma streams, focus or relaxation outputs found in this Web package's public declarations. Filters are not band powers. Ask about separate Web libraries and licenses. Any future local spectral calculations must be labeled local, not vendor output. Derived metrics are experimental, not medical or student attention assessments.
- Distribution: treat license fields as metadata only. Obtain the applicable license text, copyright and permission notices, confirmation of browser bundling/public classroom distribution, offline operation, analytics terms and any key requirements. Preserve required notices; keep keys and vendor archives out of the public repo.

## Vendor request and next gate

Please confirm whether eight-channel BrainBit Headband Pro reports model 48.3 and is supported by @neurosdk2/websdk 1.0.1 as BrainBit2. Otherwise provide the exact supported browser package, version, documentation and model/firmware matrix. Please include an official Chrome example for discovery, battery, firmware, capabilities, explicit disconnect and reconnection; Windows pairing requirements; channel order, units, sample timing and resistance semantics; and separate band/experimental metrics packages and redistribution terms.

After confirmation, verify the model locally on one labeled unit with the other two powered off. Use the existing Live device workspace, connection only, no recording or outputs. Check identity, eight reported channels, capabilities, explicit disconnect and reconnect. Reject mismatches. Record only nonidentifying outcomes. Push a physically verified connection checkpoint before considering acquisition. Preserve synthetic mode and the instructor Spiker:bit baseline.
