# WarrantyDesk browser evidence

Haixiang Tang · Environment PR #150 · App revision `3fb93e2eb967f18c10af26c6bbc6ecedd5964068`.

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

Haixiang Tang reviewed the US Apple Support pages on 2026-11-30. All sources below are web pages, so PDF pagination does not apply. The WarrantyDesk states are from the isolated browser run linked above and use synthetic account and case data.

### Level 1 · Signed-in device and service selection

Haixiang Tang · 2026-12-21 · Chrome desktop, 1920 × 855 viewport. These are direct crops. Names, account details, serials, location, device dates and private URLs are outside the crops. Links below open the public starting points. The selected device determines the available services.

Open [My Support](https://mysupport.apple.com/), choose a device, then select **Request a Repair** from [Device Coverage](https://checkcoverage.apple.com/). On [iPhone Service and Repair](https://support.apple.com/iphone/repair), select AppleCare service options and Get started. In [Get Support](https://getsupport.apple.com/), choose the device and Battery service, then Continue to see the available service methods. The walkthrough ends at the estimate, before location selection, shipping, payment or an order.

| Live Apple reference · Level 1 · 2026-12-21 | WarrantyDesk implementation | Scope of comparison |
| --- | --- | --- |
| [My Support](https://mysupport.apple.com/)<br>[<img src="reference/apple-home.jpg" width="375" alt="My Support">](reference/apple-home.jpg) | [Device overview](screenshots/01-request.png)<br>[<img src="screenshots/01-request.png" width="375" alt="Device overview">](screenshots/01-request.png) | My Devices leads to the selected device. The journal opens with the synthetic device and the current case together. |
| [Device Coverage](https://checkcoverage.apple.com/)<br>[<img src="reference/apple-coverage.jpg" width="375" alt="Device Coverage">](reference/apple-coverage.jpg) | [Coverage and documents](screenshots/14-billing.png)<br>[<img src="screenshots/14-billing.png" width="375" alt="Coverage and documents">](screenshots/14-billing.png) | Both group coverage under the device. A coverage status alone cannot establish a replacement decision. |
| [Repair entry and benefits](https://checkcoverage.apple.com/)<br>[<img src="reference/apple-options.jpg" width="375" alt="Repair entry and benefits">](reference/apple-options.jpg) | [Unavailable remedy](screenshots/07-ineligible.png)<br>[<img src="screenshots/07-ineligible.png" width="375" alt="Unavailable remedy">](screenshots/07-ineligible.png) | The benefits list and service link explain the next action. The local case records the provider decision separately. |
| [AppleCare service options](https://support.apple.com/iphone/repair)<br>[<img src="reference/apple-service.jpg" width="375" alt="AppleCare service options">](reference/apple-service.jpg) | [Service overview](screenshots/01-request.png)<br>[<img src="screenshots/01-request.png" width="375" alt="Service overview">](screenshots/01-request.png) | The service appears above its action. The local view also identifies the current case. |
| [Choose a device](https://getsupport.apple.com/)<br>[<img src="reference/apple-choose.jpg" width="375" alt="Choose a device">](reference/apple-choose.jpg) | [Case device](screenshots/01-request.png)<br>[<img src="screenshots/01-request.png" width="375" alt="Case device">](screenshots/01-request.png) | The device title and image identify the selection. The local account already has a bound device. |
| [Choose a topic](https://getsupport.apple.com/)<br>[<img src="reference/apple-topics.jpg" width="375" alt="Choose a topic">](reference/apple-topics.jpg) | [Service type](screenshots/01-request.png)<br>[<img src="screenshots/01-request.png" width="375" alt="Service type">](screenshots/01-request.png) | The topic precedes the offer. The journal displays a preselected service instead of a symptom picker. |
| [Repair options and fee](https://getsupport.apple.com/solutions)<br>[<img src="reference/apple-estimate.jpg" width="375" alt="Repair options and fee">](reference/apple-estimate.jpg) | [Review financial terms](screenshots/02-accept-preview.png)<br>[<img src="screenshots/02-accept-preview.png" width="375" alt="Review financial terms">](screenshots/02-accept-preview.png) | Both show a proposed cost before proceeding. Apple showed in-person and mail-in battery repair. The amount in the local preview is a refundable replacement hold. |

The signed-in service options above did not offer Express Replacement for this selection. The separate public Express Replacement entry below shows that specific path. No repair or replacement case was created. Individual hold, withdrawal, collection and settlement screens still require a case in the corresponding state.

### Level 1 · Live public Express Replacement entry

On [Apple Get Support](https://getsupport.apple.com/), select **Choose a product → iPhone → Repairs & Physical Damage → Cracked screen (front only) → Continue → Get an Express Replacement**. The result is [Express Replacement Service](https://getsupport.apple.com/solutions), which is session-dependent. The live capture dated 2026-11-30 shows the iPhone context, the sign-in prompt, Live Chat and the coverage link. The comparison ends at the public entry.

| Apple Support · live capture | WarrantyDesk · matched service context |
| --- | --- |
| [<img width="400" src="reference/express-live-intake.jpg" alt="Public Apple Express Replacement service entry with iPhone, sign-in, and Live Chat">](reference/express-live-intake.jpg) | [<img width="400" src="screenshots/01-request.png" alt="WarrantyDesk case with device, coverage and available action">](screenshots/01-request.png) |

Both screens put the service and device above the next action and expose coverage information in the same view. WarrantyDesk opens to a preloaded case and puts the next action beside the case summary. Apple's public page directs the visitor to sign-in or support. The account-specific request details are covered by the next row.

### Case, return and account states

The official sources include [Apple’s Express Replacement overview](https://support.apple.com/products/repair/express-replacement), [return preparation guide](https://support.apple.com/en-us/102781), [service and repair landing page](https://support.apple.com/repair), [coverage guide](https://support.apple.com/en-us/102607) and [Apple Support app gallery](https://apps.apple.com/us/app/apple-support/id1130498044). The published overview illustrations, packaging photos and general support app images serve as workflow context. The Level 3 rows record where the reviewed official sources had no image of the corresponding view. The signed-in device and coverage crops above supplement the public sources. Capturing a case at each subsequent stage requires an actual service transaction.

| Function and implementation captures | Level and official reference | Live capture dependency and placement basis |
| --- | --- | --- |
| Quote, authorise and confirm · [case offer](screenshots/01-request.png), [amount and terms preview](screenshots/02-accept-preview.png), [confirmation](screenshots/03-accepted.png) | **Level 3 — no reference image** · 2026-11-30 · [Express Replacement, “Start your request”](https://support.apple.com/products/repair/express-replacement) describes the start and temporary hold. | An eligible device and an authenticated case with an actual offer are needed. The layout follows the public service entry with device context first. The written hold step informs a separate amount and deadline preview immediately before confirmation. |
| Ineligible request · [coverage decision](screenshots/07-ineligible.png) | **Level 3 — no reference image** · 2026-11-30 · [Express Replacement eligibility](https://support.apple.com/products/repair/express-replacement) and [AppleCare coverage guide](https://support.apple.com/en-us/102607). | A device with an ineligible case is needed for a private decision view. WarrantyDesk places coverage and the reason below the device header. Subsequent replacement, return and payment sections reflect the recorded decision. |
| Withdraw before shipping · [preview](screenshots/04-withdraw-preview.png), [withdrawal recorded](screenshots/05-withdrawn.png) | **Level 3 — no reference image** · 2026-11-30 · [Apple Service and Repair](https://support.apple.com/repair) directs customers to their existing repairs. [Express Replacement](https://support.apple.com/products/repair/express-replacement) explains the hold. | An authorised, withdrawable case is required. The repair-status entry and written hold description ground the case context and separate hold status. The preview and confirmation placement beneath the case summary are WarrantyDesk design choices. |
| No active request · [active list after closure](screenshots/06-empty.png) | **Level 3 — no reference image** · 2026-11-30 · [Apple Service and Repair](https://support.apple.com/repair) links to repair status. | My Support requires sign-in, and an empty list depends on the account's repair history. WarrantyDesk groups the active-list empty state in the case area and retains the closed case in history. |
| Replacement received · [delivered and ready for return](screenshots/08-delivered.png) | **Level 3 — no reference image** · 2026-11-30 · [Express Replacement, “Receive your replacement”](https://support.apple.com/products/repair/express-replacement). | An authenticated case at the delivery stage is needed. Apple's written sequence informs the timeline placement of delivery ahead of preparation and return. WarrantyDesk places the next available return action beside the current case state. |
| Prepare device and request erasure · [preparation and pending erasure](screenshots/11-preparation.png) | **Level 3 — no reference image** · 2026-11-30 · [Prepare your iPhone for Express Replacement](https://support.apple.com/en-us/102781) explains backup, erasure and packing. | The official photos illustrate shipping materials. The corresponding pending erasure state in WarrantyDesk comes from its device workflow. The preparation checklist follows Apple's written order, with recorded erasure status next to the erasure request. |
| Schedule, reject a full slot and reschedule pickup · [full slot](screenshots/09-slot-full.png), [booked](screenshots/10-pickup.png), [rescheduled](screenshots/10b-rescheduled.png) | **Level 3 — no reference image** · 2026-11-30 · [Apple’s return guide](https://support.apple.com/en-us/102781) hands pickup scheduling to the courier. | A real return and its courier's booking details are needed to reach an actual calendar. The instructions inform the placement of pickup under return actions. WarrantyDesk shows slot availability, then the selected window and booking result in that section. |
| Return received and hold released · [receipt with release pending](screenshots/12-return-received.png), [release posted](screenshots/13-release.png) | **Level 3 — no reference image** · 2026-11-30 · [Express Replacement, “Return your original device”](https://support.apple.com/products/repair/express-replacement) and [Apple's return and processing instructions](https://support.apple.com/en-us/102781). | A returned case and a processed authorisation are needed to see individual records. Apple’s written order informs separate receipt and release events. WarrantyDesk shows the event sequence in the case and the confirmed release in the financial summary. |
| Proof of coverage document and billing · [account documents](screenshots/14-billing.png), [mobile view](screenshots/15-mobile.png) | **Level 3 — no reference image** · 2026-11-30 · [AppleCare coverage and proof of coverage](https://support.apple.com/en-us/102607) describes selecting a device and viewing its proof. | The signed-in coverage card above does not show the proof document. Billing records also need a case with actual charges or documents. Apple's device-selection sequence informs the device and coverage section above the documents. WarrantyDesk uses synthetic account invoices and payment records. |

The [overview capture](reference/express-overview.png), [repair landing page](reference/repair-status.png), [return article](reference/return-preparation.png) and [coverage article](reference/coverage-guide.png) preserve the written and illustrated context used for Level 3. Customer data, device identifiers and transaction details in WarrantyDesk's implementation screenshots are synthetic.
