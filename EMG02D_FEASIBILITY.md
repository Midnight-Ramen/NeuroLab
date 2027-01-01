# EMG-02D | Secure shared Spiker:bit | Design review only

**Decision requested:** permit a paper review of an ACE-OSCORE classroom
allocation service with IT. Do not authorize firmware or a prototype yet.
Retain the V2 as a candidate. There is a browser-to-Nordic precedent, but no
verified, independently assessed drop-in implementation for this exact stack.
If IT mandates authenticated BLE link security, an application channel on
open BLE is not a substitute. If IT requires forward secrecy, see option B.

## What students would do

Default target: **Connect > select the labeled kit > Calibrate > Play**.
No permanent laptop assignment, Windows settings, new student account,
browser flags, PIN or native app. Assumes an approved secure origin, supported
Web Bluetooth browser, and authorization already available when selecting.
An authorized student at another desk is part of the threat model.

- Staff inventory boards, not laptops. Each board needs a distinct protected
  credential and an IT-managed path to revoke, retire and replace it. Never
  put a fleet secret in the web app. Reject unknown firmware and credentials.
  A board credential proves possession, not that the loaded code is trusted.
- Preferred: use existing school sign-in only if IT permits and the school
  already knows which kit is checked out for that session. A class roster or
  shared class code alone does not establish this. Alternate: a teacher
  approves a single short-lived browser-to-kit checkout at handout, with
  physical verification of both kit and requesting screen. No student login
  required, but staff workload and rotation time must be measured.
- An issuer must authorize exactly the intended client, board and read-only
  activity for a short lease, not every class member. Allow one active reader.
  Reject a second claim rather than preempting an active connection. No
  streaming before authentication, authorization and any required consent.
  No Internet access to the board required. New sessions fail closed if the
  approved issuer is unavailable; use labeled simulation. A school-local
  HTTPS service is possible but still needs IT operations and trusted TLS.
- No raw or normalized samples to the issuer, analytics, logs, recordings
  or project files. Avoid durable student-board histories; IT sets minimal
  authorization audit retention. No third-party scripts in the trusted path.
  Protect the origin against script injection. Do not leave session secrets
  in storage, crash dumps or logs. A compromised authorized client can see
  plaintext. Radio metadata and connection denial remain possible.

### Can Button A confirm the browser?

**Not by itself.** A press on an openly discoverable board proves an action
at the board, not which nearby browser the person intended. First-connection
wins, proximity, a static sticker or a name in Chrome are insufficient.
After a standard authenticated channel and exclusive checkout already bind
the intended client, the board can treat a press as local consent for that
one pending session only. Clear consent on timeout, disconnect, replacement,
reset or competing ambiguity. Never carry a press into another attempt.
Do not treat this as cryptographic pairing, a distance proof or a defense
against all relays. Without a trusted allocation, require a separately
reviewed matching/authorization ceremony or stay synthetic. Do not invent
a display code, truncate a hash, or substitute an unauthenticated button.

## Standard alternatives

| Option | What authenticates and authorizes | Student actions beyond target | Complexity and limits |
|---|---|---|---|
| A. [ACE](https://www.rfc-editor.org/rfc/rfc9200.html) [OSCORE profile](https://www.rfc-editor.org/rfc/rfc9203.html) | Trusted authorization server, audience-scoped symmetric proof-of-possession token and protected CoAP exchanges. Require a verified protected reply before trusting the endpoint. | None with verified checkout; otherwise staff-assisted checkout. Optional consent press. | High. Requires issuer, protected token delivery, replay state across resets, expiry even without a reliable wall clock. Issuer is trusted with key material; do not assume forward secrecy. Best browser precedent. |
| B. [EDHOC](https://www.rfc-editor.org/rfc/rfc9528.html) with [OSCORE](https://www.rfc-editor.org/rfc/rfc8613.html) via [RFC 9668](https://www.rfc-editor.org/rfc/rfc9668.html) | Mutually authenticated ephemeral exchange with provisioned trust anchors, forward secrecy and key confirmation. A valid key alone grants no checkout rights. | Same target only with approved session credentials; otherwise staff approval. | Very high. Credential issuance, validation and authorization still needed. [ACE EDHOC profile](https://datatracker.ietf.org/doc/draft-ietf-ace-edhoc-oscore-profile/) is a separate standards-track effort, not RFC 9203. No ad hoc combination. |
| C. [TLS 1.3](https://www.rfc-editor.org/rfc/rfc9846.html) with mutual credentials | Device certificate and authorized client credential under school policy; no early data. | Same only if the browser can obtain suitable credentials without an extra prompt. | Very high. Needs reliable ordered stream, fragmentation and browser TLS engine. HTTPS to the page does not provide TLS to a GATT characteristic. No validated transport binding here. |
| Current images | [Verified configurations](EMG02_SECURE_CONNECTIVITY.md) | Open is simple but unprotected; legacy authenticated enrollment may involve a PIN; JustWorks lacks authenticated identity. | None qualifies. No change to pizag or zapeg; no new trial. |

### Implementation evidence, not endorsements

- [Published proof of concept](https://github.com/coap-security/coap-ace-poc-overview)
  connects a Web Bluetooth Rust/Wasm browser to an nRF52-DK with an
  authorization server. [Browser manifest](https://github.com/coap-security/coap-ace-poc-webapp/blob/8d407b6fd159fd7f5f681daa88204849809017cd/Cargo.toml)
  references liboscore 0.2.2 and wasm-bindgen; [firmware](https://github.com/coap-security/coap-ace-poc-firmware/blob/bb0b903fa22359c4ac0beef0dfcbab82c1432f54/README.md)
  targets S132, not our S113/CODAL. The demo is not a production issuer.
  Its Git branch dependencies, endpoint trust, demo credentials and logging
  require review. [CoAP over GATT](https://datatracker.ietf.org/doc/draft-ietf-core-coap-over-gatt/)
  remains a draft, not a Web Bluetooth standard. Require one interoperable
  reviewed binding and deployment policy before committing to this path.
- Candidates observed: [liboscore 0.2.7](https://crates.io/crates/liboscore/0.2.7),
  [coapcore 0.1.1](https://crates.io/crates/coapcore/0.1.1),
  [Lakers 0.8.0](https://github.com/lake-rs/lakers) (no_std EDHOC with C
  bindings, no heap for the core). Evaluate actual selected backends, random
  source, supported methods, CoAP Observe, memory, toolchain and security
  maintenance separately. A recent release is not an audit. Review BSD
  notices for the demo, Lakers and libOSCORE and the full transitive license
  inventory. No dependency selected, installed or vendored.
- [wolfSSL](https://github.com/wolfSSL/wolfssl) 5.9.6 (GPL/commercial)
  and [rustls](https://github.com/rustls/rustls) 0.23.49 are TLS candidates,
  not a verified pair for this target. [Rustls Wasm discussion](https://github.com/rustls/rustls/issues/808)
  does not demonstrate browser transport support. [Cure53 review](https://cure53.de/pentest-report_rustls.pdf)
  covers historical rustls, not this version or its embedding.
- IETF review and [independent EDHOC analyses](https://www.rfc-editor.org/rfc/rfc9528.html#name-informative-references)
  support evaluating the protocols. No independent audit covering the exact
  proposed board/browser/issuer stack was established. Require a supported
  release, advisory process, pinned dependencies, test vectors and independent
  integration review. Do not implement crypto in Blockly, JS or MakeCode.

## Resource and timing budget

| Evidence | Interpretation |
|---|---|
| [V2 hardware](https://tech.microbit.org/hardware/2-2-revision/): 64 MHz Cortex-M4, 512 KiB flash, 128 KiB RAM | Total, not free. The application shares resources with the BLE stack, runtime, storage and acquisition. |
| Read-only Universal HEX scan at e4ace3c: V2 0x9903, type 04 bases, 00/0D bytes below 512 KiB, erased FF, 4 KiB pages with non-FF data. Authenticated EMG pages 0-75 and 119-127, OPEN and diagnostic 0-74 and 119-127. | 172 KiB apparent gap for authenticated EMG, 176 KiB for others. Not a linker allocation. Exclude reserved storage, stacks, upgrade and boot space. No RAM headroom conclusion from HEX. |
| [Published comparison](https://github.com/zephyrproject-rtos/uoscore-uedhoc/blob/zephyr/benchmarks.md): nRF52840, 64 MHz, uOSCORE-uEDHOC 3.0.x, TinyCrypt. 41,156 bytes flash; fixed-stack responder 6,656 bytes. TLS comparison 52,023 flash and 21,692 RAM. | Different chip, builds and libraries, not simultaneous requirements or evidence for a particular Wasm/CODAL port. No inference of actual fit. |
| Same benchmark: 0.86-1.17 s compute-only EDHOC with certificates; 1.801 ms for 20-byte OSCORE benchmark. | About 4.5% of a 40 ms frame for one such operation. Not round trip time. Complete authorization before Start, never pause freshness checks to negotiate. |
| [Existing 25 Hz envelope](firmware/spikerbit/emg-open-readonly/main.ts#L185) and [20-byte command limit](src/services/signals/SpikerBitBleTransport.ts#L403) | The limit applies to outgoing app commands, not every BLE packet. At an assumed 20 usable bytes per transfer, 808 handshake bytes need at least 41 transfers. A 21-40 byte protected frame needs two, or 50/s at 25 Hz before acknowledgments. Measure both directions; one indication per interval may dominate. |

This cannot be a transparent wrapper around the existing line parser. Review
standard CoAP Observe support, congestion control, loss and ordering before
claiming 25 Hz delivery. No invented fragmentation or silent sample batching.
One future adapter would terminate protection before the existing local
SignalRuntime, preserving source, device time, calibration identity, monotonic
sequence, lag and loss accounting. Invalid, duplicate, delayed or previous-session
messages cannot freshen the stream. No parallel Bluetooth connection. Keep
the 750 ms freshness limit, STOP latch, manual restart, disabled outputs and
GAME-03 eligibility unchanged. A new identity is **not** implicitly eligible.

Battery life is unknown. After approval, compare the same spare, battery
chemistry, signal conditions and display duty with counter-only idle, initial
authorization, continuous streaming, contention and reconnect. Record peak
current, charge per setup, mean current and brownouts. Estimate runtime from
usable mAh / average mA and confirm under load for the planned class day.
Include retries, RAM high-water, stack margin, linker map, random source,
flash endurance, key isolation, debug and reflash exposure. No alternative
hardware justified yet.

## Gates, in order

1. Owner and school security decide whether application protection is allowed,
   trusted origin, checkout authority, acceptable interaction, credential
   lifecycle, offline policy, metadata retention and key storage. Obtain
   explicit design AND security approval before even counter code.
2. Only then, counters on approved isolated spares. Independently test
   interoperability, expiration, revoked and wrong devices, duplicate labels,
   concurrent claims, reset, previous-session traffic and fail-closed recovery.
   Stage two clients swapping kits, then intended class size with concurrent
   starts and radio congestion. No student-account or second-host authority
   inherited from the prior one-PC approval.
3. Proposed targets, not results: 25 Hz generated, >=24 Hz delivered over
   a lesson, <1% missing, p95 end-to-end age <150 ms, p99 <300 ms, zero
   unauthorized or cross-session samples, zero automatic resumes. Report
   picker time separately from authentication, tails, longest gaps and
   failed attempts. Any unsafe behavior fails regardless of averages.
4. Independent security validation and explicit school authorization before
   any physiological test. Only after those gates reconsider calibration or
   live gameplay. No such approval or acceptance is claimed here.
