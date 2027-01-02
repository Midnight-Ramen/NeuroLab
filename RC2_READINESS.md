# RC2 | Unified integration readiness

**Historical plan.** Gate 0 was released by the owner following
[EEG-03 functional acceptance](EEG03_FINAL_PHYSICAL_ACCEPTANCE.md) and
bd5d9ca. Assembly on feat/rc2-unified only. Independent review pending.

Original hold (superseded): Do not combine the branches, build a
unified preview, tag, merge to main or deploy. Antigravity owns the physical
BrainBit session and its checkout. Do not use or restart port 5190, change
its dependencies, or initiate another Bluetooth connection.

## Inputs, not a merge queue

| Input | Evidence and disposition |
|---|---|
| Student shell | RC1 f5d2cf9 is already in the shared base. Home and Launch CSS match 6a63315; do not replay the standalone launchpad branch. Retain the RC1 routes and accessible navigation. |
| Spiker:bit | Common ancestor be2f38f12715a7cfa4840e54f96a2272bc9e1189. Firmware tree fe22740612732fedc4b1ec9cbe7bbce0b806ed28 matches both heads. Preserve all variants and the validated pizag baseline. |
| [EEG side #21](https://github.com/Midnight-Ramen/NeuroLab/pull/21) | a96c53bd4e24124416ccdfe613cf087edfa962f1 on Antigravity's EEG-03 74238a4. SDK 1.0.1, jsdom 31.3.0, no Blockly. [Linux success](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53244310545). Pending owner review, not applied to bench. |
| [Studio side #22](https://github.com/Midnight-Ramen/NeuroLab/pull/22) | 02d69b9056c1532c2b65a404a5ae11a4368596f2 includes NeuroJump 433c18b, selected Blockly work from 33167ca and SEC-01 manifest/lock equivalent to 652b346. [Linux success](https://github.com/Midnight-Ramen/NeuroLab/actions/runs/53244504709). Do not stack #17/#18/#20 again. |
| [Classroom policy](https://github.com/Midnight-Ramen/NeuroLab/blob/652b346/CLASSROOM_PRIVACY.md) | Carry forward the brief and current roadmap priorities from #20 explicitly; dependency equivalence does not transfer its documents. Simulation first. No accounts, student live approval or new security infrastructure. |

Each pinned Linux run: 18 successful steps, one conditional instructor-only
mock BLE step skipped. No failed steps. This is not combined, hardware or
independent acceptance. No private game content is a public input.

## Gate 0 | Before any integration

Antigravity must publish physical acceptance tied to the exact tested SHA,
headset configuration and firmware, covering the [five EEG-03 checks](https://github.com/Midnight-Ramen/NeuroLab/blob/74238a4/EEG03_PHYSICAL_ACCEPTANCE_PROTOCOL.md):
contact/age and montage, sustained eight-channel rate and blink response,
filter and channel identity, eyes-open/closed observation, STOP and reconnect.
Record pass/fail/inconclusive and disposition, not physiological traces.
An inconclusive alpha observation is not evidence of detection. Require
explicit owner sign-off and resolution of blockers, no inference from EEG-01
connectivity or CI. Confirm bench handoff and independent review of both PRs.
If the accepted SHA differs, use it as authority, re-evaluate #21 against
it and repeat the comparison. Do not replace newer DSP or provider fixes.

## Conflict inventory (read-only comparison)

Reproduce with git merge-base a96c53b 02d69b9, intersect the two git diff
--name-only lists from be2f38f, then inspect
`git merge-tree --trivial-merge be2f38f a96c53b 02d69b9`. No checkout merge.

- Seven common paths, six textual conflicts. package.json adds different
  dependencies at the same location. Retain both SDK 1.0.1 and Blockly
  13.5.1 plus jsdom 31.3.0 and existing overrides. package-lock.json shows
  27 conflict regions. Regenerate once from the reconciled manifest with
  the CI Node 24/npm toolchain, review integrity and transitive drift, compare
  the SDK entry against the accepted head, then clean install. Do not choose
  either entire manifest/lock, force upgrades or suppress audit failures.
- Reconcile TASKS, HANDOFF, DECISIONS and ACCEPTANCE manually. Retain both
  evidence histories and separate physical and simulated outcomes. Review
  THIRD_PARTY_NOTICES even though it auto-combines: retain Blockly license,
  SDK redistribution restrictions and private asset boundary.
- No common changed src paths at these tips. That does not prove compatibility.
  DevicesPage mounts both panels; SignalRuntime now tracks EEG and EMG
  independently. Check transitions against Header, Signal Lab, programming/
  Frame.ts, InputMapper and EmgPreflight. Frame.ts checks EMG selection and
  synthetic EEG freshness but not the new EEG selector. Test switching while
  an old sample is still fresh, not just after timeout. Reject ambiguous
  provenance; do not treat a fresh cached sample as source authorization.
  Confirm navigation does not silently start a second provider or tear down
  the selected stream. Coordinate shared interface changes before editing.

## After sign-off only | Integration order and pass criteria

1. Fetch and pin accepted heads. Create a new isolated worktree from the
   accepted EEG line with reviewed SEC-01 fixes. Integrate the studio delta
   once, resolve the inventory above, checkpoint each verified group. Preserve
   both original heads; on failure stop at the last green checkpoint. No
   rewriting or resetting another owner's branch.
2. Verify dependencies, SDK license boundary and firmware tree before running
   the combined app. Run clean npm ci, npm audit --audit-level=moderate,
   npm run type-check, npm run lint, npm test, npm run build,
   npm run test:audit:unit, npm run test:e2e and npm run test:audit:e2e.
   Require green Linux results, review skips and run the isolated mock-BLE
   profile separately on unused ports. No relaxed watchdog, retries as proof
   of reliability, or deleted assertions. No SDK redistribution without permission.
3. Check Home > Devices > Signal Lab > both studios and back, keyboard focus,
   deep links, reload and offline hardware absence at 1366x768, 1600x900 and
   1920x1080. One card per device, simulation clearly labeled and usable
   without hardware. No automatic connection, movement or recording.
4. Use mocks first. Preserve EEG order, montage, contact age, filtering and
   quality suppression; never substitute a different channel or generate
   missing data. Switching EEG/EMG/simulation/playback must not mix, leak or
   reuse calibration from another source. For the same uninterrupted EMG
   session, retain calibration and one connection across routes. Disconnect
   invalidates authorization. Check source labels, storage, exports, logs,
   network and game messages: no physiological recordings, uploads or raw
   samples in saved projects or game payloads. Keep hardware export disabled.
5. Blockly: run Rest/Half/Flex and combined LED + proportional servo; verify
   synthetic alpha, bounded loops, old project import, save/reopen and invalid
   import rejection. Preview smoothing never delays cancellation. NeuroJump:
   test mock handshake and separately the authorized private loopback build;
   keyboard and simulated EEG/EMG, 20% release / 35% activation defaults,
   invalid thresholds, one jump per crossing, held flex, source changes,
   pause, dropout and explicit Resume with a fresh release before another jump.
   No live EEG game input. Reject OPEN, stale, uncalibrated or unverified EMG
   for gameplay. Never fall back to raw power or add another BLE connection.
6. Inject STOP, stale data, disconnect, page hide and reconnection. Require
   idle virtual outputs, canceled pending actions, unchanged 750 ms watchdog,
   latched STOP across reload, manual reset and separate restart, no auto-arm.
   Physical outputs remain disabled. Bluetooth cannot guarantee physical stop.
   Authorized instructor checks only after separate permission: Spiker:bit
   battery-only (2 AA), USB and mains disconnected before electrodes. OPEN
   remains unencrypted, instructor-only and virtual-only, never student use.
7. Require independent review of the combined diff, green combined CI, gate
   evidence and explicit owner decision before labeling a candidate. Report
   any missing private or hardware check as pending, not passed. No release,
   main merge, student physiology or deployment is authorized by this plan.
