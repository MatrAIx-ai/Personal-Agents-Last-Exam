# WarrantyDesk browser evidence

Haixiang Tang · Environment PR #150.

## Re-review on 2026-12-30

[Review findings](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/150#issuecomment-8214977864) · [Browser regression checks](history.cjs) · [Runtime evidence](../warrantydesk-history-2025-2026.md)

1. [The default account](screenshots/default.png) starts at midnight UTC on 1 January 2027. Accept the new tablet offer in WD-006 or schedule the shipped phone return in WD-005. The standalone account adds one inspection, one reserved device, an offer and a case to Maya's archived history. The three exported account histories retain their original data.
2. My Devices lists only devices held by each user. Serial lookup keeps the custody status of other devices visible. The return card and previews identify the exact serial to hand over.
3. [Service options after withdrawal](screenshots/revised-date.png) show January 22 for the replacement. Completed returns have no outstanding due date. Pickup history uses the actual start and end of each scheduled window.
4. [The cancellation cutoff](screenshots/deadline.png) is visible. The test checks one second before the deadline, the exact boundary, handoff and a missed collection. A missed window permits withdrawal again. A collected original cannot be recalled.
5. Paper 8 uses a [real e-reader photograph](https://commons.wikimedia.org/wiki/File:Kindle_Paperwhite_WiFi.jpg). The [catalogue](../../../apps/warrantydesk/contribution/assets.catalog.json) records the source, licence, resizing, dimensions and checksum.

## Re-review on 2026-12-29

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/150#issuecomment-8176483891) · [Action checks](browser.cjs) · [History checks](history.cjs) · [Account and replay checks](../warrantydesk-history-2025-2026.md)

- The December 29 build opened Maya's 62 records. Coverage & billing includes Account messages for conversations without a request, including incoming notices. The three compact accounts use ordinary device names and support text.
- Pickup windows use labelled UTC. Device and activity summaries show the inspection decision for refused requests. A withdrawal after the cutoff explains the courier deadline. The App guide links the ten photographs.
- After requesting erasure confirmation, cancellation needs a separate disclosure. Long pages keep action feedback in view. The pickup form stays within 390 CSS pixels and Refresh preserves a valid choice or typed serial. Returning to the list restores its scroll position.
- The browser test drops the response after an accepted offer. The dialog explains the uncertainty, and retry produces one authorisation. An unavailable page replaces stale content and can be refreshed.

## GUI scope for maintainer review

The GUI covers the existing account and case journal, model and serial, offer and withdrawal previews, shipment and return timeline, pickup booking and changes, device preparation and coverage/billing records. The scope adds an Agent-facing view of existing business operations. It leaves the approved proposal, shared Host, external actors and financial policy in place. Scope approval and independent review remain with the maintainers.

References include the public Apple Express Replacement flow and signed-in device and service views. WarrantyDesk uses its own visual design, synthetic devices and organisations. Its request display numbers describe this local journal and are not Apple repair IDs. Erasure checks and physical/financial events require separate evidence. The browser can't claim a provider result or call Infra operations.

## Reproduction

From the repository root with Node.js 18 or later:

```sh
npm ci
npx playwright install chromium
node docs/validation/warrantydesk-gui/browser.cjs
```

The test assembles the exact App in an isolated registry, starts the existing shared Host, and prints the outcome. Screenshots and the report are saved under `.artifacts/warrantydesk-gui/`. To use an already installed browser, set `WARRANTYDESK_CHROMIUM` to its executable.

To explore the default account without running the browser test, launch the same Web Host and open the local access link it prints:

```sh
node - <<'NODE'
const {prepare}=require('./runtime/prepare.cjs');
const {start}=require('./runtime/web/server.cjs');
const isolate=prepare('apps/warrantydesk');
start({app:'warrantydesk',registry:isolate.registry,stateDir:isolate.root+'/state'})
 .then(host=>{
  console.log(host.accessUrl);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{
   await host.close();
   isolate.cleanup();
  });
 }).catch(error=>{
  isolate.cleanup();
  console.error(error.message);
  process.exitCode=1;
 });
NODE
```

## Measured account views

Run `node docs/validation/warrantydesk-gui/history.cjs .artifacts/real-gui` to capture the delivered histories. The separate browser.cjs workflow exercises the compact fixture, including a successful work check that depended on the old phone. The [published screenshots](screenshots/browser-checks.json) use only delivered account histories and a chronological export of Maya before 2026-09-11 14:00 UTC. No live customer data is used for the App.

| Apple view | WarrantyDesk | Correspondence |
| --- | --- | --- |
| [My Support](https://mysupport.apple.com/) · [full page](../../../apps/warrantydesk/evidence/layout/shots-ref/home.jpg) · 0.5753 | [My Devices](screenshots/devices.png) | Device photos and model selection in a grid below the centred heading |
| [Device Coverage](https://checkcoverage.apple.com/) · [full page](../../../apps/warrantydesk/evidence/layout/shots-ref/coverage.jpg) · 0.8910 | [Coverage](screenshots/coverage.png) | Model, serial number, coverage decision and Request a Repair |
| [Get Support](https://getsupport.apple.com/topics) · [full page](../../../apps/warrantydesk/evidence/layout/shots-ref/choice.jpg) · 0.9961 | [Service selection](screenshots/choice.png) | Choose the type of help for the selected device |
| [Service options](https://getsupport.apple.com/solutions) · [full page](../../../apps/warrantydesk/evidence/layout/shots-ref/estimate.jpg) · 0.6444 | [Authorisation estimates](screenshots/options.png) | Each inspection has its own amount, due date and next step. The amount is a refundable authorisation, not a repair fee. |

[Layout report · 0.7767 · pass](../../../apps/warrantydesk/evidence/layout/report/index.html) · [measurements, sources and exclusions](../../../apps/warrantydesk/evidence/layout/README.md). Open the HTML report from a checkout. The live originals were measured on 2026-12-28.

## Case-specific views

| Workflow | Delivered account evidence | Reason for Level 3 |
| --- | --- | --- |
| Offer | [Ren’s estimate](screenshots/quote.png) | The preview is tied to an individual refundable authorisation. |
| Withdrawal | [Maya’s withdrawal preview](screenshots/withdrawal.png) | An existing shipment is required. |
| Collection | [Return window](screenshots/collection.png) | Availability depends on a courier and return address. |
| Return and release | [Completed timeline](screenshots/settlement.png) | Only a received shipment and posted release produce this history. |
| Billing | [Eli](screenshots/14-billing.png), [Maya](screenshots/billing.png), [mobile](screenshots/15-mobile.png) | The plan documents and amounts belong to the individual account. |
| Case evidence | [Diagnosis](screenshots/decision.png), [provider correspondence](screenshots/shipment.png), [device checks](screenshots/checks.png) | Private inspection, delivery and access history is specific to one serial number. |

The case views use the sequence in [Express Replacement](https://support.apple.com/products/repair/express-replacement) and [return preparation](https://support.apple.com/repair) as contextual guidance. No appointment, order or payment on the original site is needed. See the [data counts](../../../apps/warrantydesk/evidence/data/record-kinds.md) and [image credits](../../../apps/warrantydesk/contribution/assets.catalog.json). Device pictures illustrate the fictional models. Each image is resized and converted to JPEG, and retains its listed licence.


Run `node docs/validation/warrantydesk-gui/check-evidence.cjs` after rebuilding the readback reports. It checks account consistency, screenshot files and package hashes across the App verifier, business workflow, repository runtime, independent runtime and standalone replay. Layout acceptance is reported separately.

### Capture provenance

The 17 history views were captured again with the masked references in place. The [earlier capture record](capture-provenance.json) documents the prior masking change. The current browser report and all six readbacks use the same package digest.
