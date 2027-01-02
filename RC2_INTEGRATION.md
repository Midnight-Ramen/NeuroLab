# RC2 | Local instructor acceptance

Candidate for independent review only after green combined checks. No main
merge, deployment, SDK redistribution or student physiological use. Do not
reuse the separate EEG bench on 5190. See [privacy](CLASSROOM_PRIVACY.md).

## Provenance

- RC1 launchpad and simplified catalog via be2f38f, firmware unchanged.
  OPEN HEX SHA-256: 6a7e8f92f426f98f46515f0671668aea6383d07ee5623494ce3c534a846b527f.
- EEG-03 implementation 74238a4, acceptance 4a01a1f plus final STOP and
  reconnect clarification bd5d9ca. See [physical evidence](EEG03_FINAL_PHYSICAL_ACCEPTANCE.md).
  Qualitative reaction only; no quantitative alpha or attention claim.
- Reviewed #21 a96c53b on EEG line, #22 02d69b9 via planning tip 379635d.
  Combined checkpoint f4890d4. Reconciled histories and both dependency
  entries; regenerated lock against EEG base. SDK 1.0.1 lock entry, DSP,
  provider and frame-size workaround identical to accepted code. Blockly
  13.5.1, jsdom 31.3.0. No private game source, art, sound or build included.
- One runtime: switching hardware stops the prior provider; selecting the
  same source preserves its stream. Simulation clears both hardware selections.
  Reject stale synthetic frames after hardware selection in both studios.
  No change to the 750 ms watchdog, manual arming or authorization policy.

## Reproduce locally

Use a private instructor PC and Node 24. Run npm ci, npm run type-check,
npm run lint, npm test, npm run build, npm run test:audit:unit, npm audit,
npm run test:e2e and npm run test:audit:e2e with preview ports free.
Set RC2_ALL_VIEWPORTS=1 for sustained tests at all three sizes. CI also
runs playwright.instructor.config.ts against an isolated mock BLE build.
Private bench only: follow GAME03_BENCH.md with RC2_BENCH=1 and use
127.0.0.1:4173 instead of localhost:5173 for that separate test host.
Run playwright.game-bench.config.ts; repeat authenticated mock with
NEUROLAB_TEST_DISCONNECT=1. Do not reuse the game bench for acceptance.

Preview from a fresh PowerShell with VITE_GAME03 unset:

    $env:VITE_INSTRUCTOR_EMG='1'
    npx vite build --outDir logs/rc2-instructor
    npx vite preview --host 127.0.0.1 --port 4173 --strictPort --outDir logs/rc2-instructor

Serve mock.html from the default build on 127.0.0.1:4174 and the authorized
private NeuroJump preview separately on 127.0.0.1:4175. No public hosting.

## Antigravity checklist

Use one device at a time, one Chrome tab, normal settings. No students,
recordings, exports, screenshots of physiological traces or physical outputs.
Report only pass/fail, build, device alias and limitations.

1. Start in Simulation. Verify Home, catalog, Signal Lab, Blockly LED +
   servo Rest/Half/Flex, project save/reopen, and NeuroJump Rest > Flex >
   Rest. Hold produces no repeats. STOP, reset and manual restart.
2. BrainBit: select BRAINBIT-01, match the strap, check contact and age,
   stop contact, start EEG. Check eight real channels, about 250 Hz over
   30 s, correct O2 identity or explicit suppression and continuity into
   Signal Lab. No recording/export. STOP, reset, disconnect and reconnect;
   no implicit restart. Follow the [protocol](EEG03_PHYSICAL_ACCEPTANCE_PROTOCOL.md)
   for details, substituting RC2's URL and retaining only non-signal results.
3. Spiker:bit: unchanged pizag, two AA batteries only. Disconnect USB and
   mains equipment before attaching electrodes. Private instructor only:
   OPEN is unencrypted. Connect via picker, Start Stream, Capture Rest then
   Capture Flex. Verify virtual responses, Signal Lab calibration continuity
   and Blockly read-only preview. OPEN must not drive NeuroJump. Verify STOP,
   stale/disconnect cancellation, explicit reset and no automatic restart
   or movement. Bluetooth cannot guarantee physical stopping.
4. Switch back to simulation. Verify no stale hardware readings or leaked
   calibration and no second BLE picker during navigation. Stop on any
   unexpected acquisition, recording, output or source mismatch.
