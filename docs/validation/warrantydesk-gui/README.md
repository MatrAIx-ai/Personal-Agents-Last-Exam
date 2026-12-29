# WarrantyDesk browser evidence

Haixiang Tang · Environment PR #150.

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

To explore the smoke account without running the browser test, launch the same Web Host and open the local access link it prints:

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
| [My Support](https://mysupport.apple.com/) | [My Devices](screenshots/devices.png) | Device photos and model selection in a grid below the centred heading |
| [Device Coverage](https://checkcoverage.apple.com/) | [Coverage](screenshots/coverage.png) | Model, serial number, coverage decision and Request a Repair |
| [Get Support](https://getsupport.apple.com/) | [Service selection](screenshots/choice.png) | Choose the type of help for the selected device |
| [Service options](https://getsupport.apple.com/) | [Authorisation estimates](screenshots/options.png) | Each inspection has its own amount, due date and next step. The amount is a refundable authorisation, not a repair fee. |

These four Level 1 comparisons are pending full-page originals. The 2026-12-21 crops in reference/ provide historical context only. The 2026-11-30 public support articles cannot replace those signed-in views. [Layout results and exclusions](../../../apps/warrantydesk/evidence/layout/README.md) show the incomplete comparison.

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
