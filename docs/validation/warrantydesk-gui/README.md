# WarrantyDesk browser evidence

Haixiang Tang · Environment PR #150 · App revision `3fb93e2eb967f18c10af26c6bbc6ecedd5964068`.

## GUI scope for maintainer review

The GUI covers the existing account and case journal, model and serial, offer and withdrawal previews, shipment and return timeline, pickup booking and changes, device preparation and coverage/billing records. The scope adds an Agent-facing view of existing business operations. It leaves the approved proposal, shared Host, external actors and financial policy in place. Scope approval and independent review remain with the maintainers.

The reference is the public Apple Express Replacement flow. WarrantyDesk uses its own visual design, synthetic devices and organisations. Its request display numbers describe this local journal and are not Apple repair IDs. Erasure checks and physical/financial events require separate evidence. The browser can't claim a provider result or call Infra operations.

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

## Implemented workflows and ordered screenshots

The [browser report](screenshots/browser-checks.json) records the revision, exact package hash, Chromium version, synthetic time and persisted revision for each state. The desktop viewport was 1280 × 900. The mobile viewport was 390 × 844. Browser actions used real Agent MCP calls through the Host. Trusted events came from a separate Infra client. All five direct management-call attempts through the browser returned HTTP 403.

| Workflow | Before → action → outcome |
| --- | --- |
| Offer and amount | [Case detail](screenshots/01-request.png) → [read-only authorisation preview](screenshots/02-accept-preview.png) → [confirmed order and recorded authorisation](screenshots/03-accepted.png). The case remains after reload. |
| Withdrawal and empty state | [Withdrawal preview before shipping](screenshots/04-withdraw-preview.png) → [release requested](screenshots/05-withdrawn.png) → [no request in progress after release and closure](screenshots/06-empty.png). |
| Ineligible | [Coverage decision](screenshots/07-ineligible.png). No replacement, pickup or money held. |
| Courier availability | [Delivered and ready to arrange return](screenshots/08-delivered.png) → [slot at full capacity rejected](screenshots/09-slot-full.png) → [booked pickup](screenshots/10-pickup.png) → [new pickup with previous one cancelled](screenshots/10b-rescheduled.png). The test separately verifies cancellation and rebooking. |
| Preparation and settlement | [Erasure request pending](screenshots/11-preparation.png) → confirmed erasure and separately collected return → [receipt with release still pending](screenshots/12-return-received.png) → [provider release posted](screenshots/13-release.png). |
| Coverage and billing | [Plan, equipment and account documents](screenshots/14-billing.png) · [mobile layout](screenshots/15-mobile.png). |

## Apple reference comparison

Public full-page captures from 2026-11-30, captured and indexed by Haixiang Tang at a 1280 × 900 viewport. Reference screenshots are review evidence and aren't shipped as App assets.

| Apple public reference | WarrantyDesk |
| --- | --- |
| [Express Replacement overview](https://support.apple.com/products/repair/express-replacement) · [capture](reference/express-overview.png). The public guidance explains eligibility, replacement delivery, the temporary credit-card authorisation and return timing. | [Eligibility and device](screenshots/01-request.png) · [authorisation preview](screenshots/02-accept-preview.png) · [decision without an offer](screenshots/07-ineligible.png). The journal records this scenario's own offer terms and status. |
| [Repair and repair-status entry](https://support.apple.com/repair) · [capture](reference/repair-status.png). | [Shipment and delivery timeline](screenshots/08-delivered.png) · [actual receipt](screenshots/12-return-received.png). |
| [Prepare your iPhone for Express Replacement](https://support.apple.com/en-us/102781) · [capture](reference/return-preparation.png). The guide explains backup/erasure, preparing the shipment and handing it to the designated courier. | [Preparation and erasure acknowledgement](screenshots/11-preparation.png) · [booked pickup](screenshots/10-pickup.png). Courier windows are part of the approved WarrantyDesk workflow. |
| [Check AppleCare and warranty coverage](https://checkcoverage.apple.com/). | [Covered equipment and readable account invoices](screenshots/14-billing.png). |

Apple's signed-in order detail, authorisation confirmation, withdrawal and billing screens were unavailable without an authorised account and matching replacement case. The public references cover the observable workflow; full matching signed-in screenshots remain pending an authorised, redacted capture or review approval of this documented substitute.
