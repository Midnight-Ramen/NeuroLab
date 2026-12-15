# CODE-01 | Blockly Code Studio

Development checkpoint on `feat/code-01-blockly-studio`, based on instructor EMG
`be2f38f12715a7cfa4840e54f96a2272bc9e1189`. No merge or deployment.
The separate BrainBit investigation stays at `2d515c563415b8526bec672a42f25584a37b58bf`.

## Try it

With Node 24, run `npm ci`, then `npm run dev` and open `/code-studio`.
Run **Muscle LED** and move the synthetic contraction slider from low to high.
The provider's flex latch drives the LED and heart. **Muscle servo** multiplies
activation percent by 1.8. **Alpha motor** uses synthetic relative alpha power
as a percentage. Stop clears the virtual state. Emergency STOP remains latched
until explicitly reset; reset does not run a program.

Switching starters retains drafts until leaving the editor. A running synthetic
preview continues on clean examples. The Alpha motor slider adjusts synthetic EEG
alpha gain, not muscle contraction. Save creates a project from a starter and
updates the active local project when editing My project.
Download exports just the name, version and program. Open accepts a saved project
or imports the downloaded JSON as a new local project. Save before navigating away.
There is no automatic recording, upload or hardware output. Live input is opt-in:
an already connected, calibrated, fresh Spiker:bit EMG stream is required.
No EEG is supplied in live mode. The instructor-only firmware gate is unchanged.

## Implementation

- [Blockly](https://www.npmjs.com/package/blockly/v/12.5.1) is pinned to 12.5.1
  (Apache-2.0; license in public). This version uses the existing jsdom 26.1.0.
  No forced peer upgrades. The editor is route-loaded; Vite warns about its
  approximately 659 kB minified chunk (178 kB gzip). Tested on desktop Chrome;
  Safari, Firefox, mobile and full keyboard block assembly are not verified.
- The [Blockly block serializer](https://developers.google.com/blockly/guides/configure/web/serialization)
  stores version 1 JSON in the legacy programXml field. Only known shapes, inputs,
  field values and types are accepted. Limits: 200 nodes, depth 40, 200,000
  program characters. The file picker caps imports at 1 MiB.
- A cooperative interpreter, not a JavaScript generator, evaluates startup stacks
  once and signal stacks sequentially on a 50 ms poll, with no event backlog.
  Four named number slots reset per run. Repeats allow 0-100 iterations, waits
  0-30 seconds, with 64 generator steps per poll and 5,000 operations per dispatch.
  Waits store deadlines. Cancellation discards the iterator and virtual state.
- SignalRuntime supplies normalized EMG and relative EEG bands. The preview
  uses local state for LED color, matrix presets, servo, signed motor speed and
  robot action, not simulated physics. No arming, BLE writes or device adapter.
  Loss of freshness, source change, disconnect, STOP, editing, hidden tab or
  navigation cancels execution. Recovery requires a new Run.

## Evidence

Synthetic Chrome previews: [1366 x 768](code01-chrome-1366.png),
[1600 x 900](code01-chrome-1600.png), [1920 x 1080](code01-chrome-1920.png).
See [acceptance](../../ACCEPTANCE.md) for test scope. Physical validation of
Code Studio with a live calibrated instructor stream is still pending.
