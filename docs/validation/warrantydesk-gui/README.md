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

Haixiang Tang captured the Apple public pages on 2026-11-30 at a 1280 × 900 viewport. These files are review evidence outside the App package. The implementation runs on the shared Web Host from public runtime 1.6.0. The [browser report](screenshots/browser-checks.json) identifies the tested App package, revision and Chromium version. Transaction captures use the synthetic `warranty-eli` account. The billing captures use the authored historical seed for that account.

| Workflow | Apple public reference or proposed substitute | WarrantyDesk implementation |
| --- | --- | --- |
| Check eligibility and accept an offer | [<img width="390" src="reference/express-overview.png" alt="Apple Express Replacement public overview">](reference/express-overview.png) [Express Replacement Service](https://support.apple.com/products/repair/express-replacement). The public overview explains eligibility, the initial hold and the general return conditions. The individual quote is behind sign-in. | [<img width="390" src="screenshots/02-accept-preview.png" alt="WarrantyDesk authorisation preview with the temporary hold and return deadline">](screenshots/02-accept-preview.png) [Offer](screenshots/01-request.png) → [confirmed order and posted authorisation](screenshots/03-accepted.png). |
| View a refused case | [<img width="390" src="reference/express-overview.png" alt="Apple publishes Express Replacement eligibility by covered device">](reference/express-overview.png) [Apple's public eligibility section](https://support.apple.com/products/repair/express-replacement). It explains which devices can use the service. An individual's refusal is case-specific. | [<img width="390" src="screenshots/07-ineligible.png" alt="WarrantyDesk eligibility decision with no replacement, hold or return">](screenshots/07-ineligible.png) The case shows no offered replacement, hold or return obligation. |
| Withdraw or review request status | [<img width="390" src="reference/repair-status.png" alt="Apple repair and repair-status public entry page">](reference/repair-status.png) [Apple Service and Repair](https://support.apple.com/repair). The public entry leads to My Support for an existing repair; it does not show a signed-in withdrawal or an empty order list. | [<img width="390" src="screenshots/04-withdraw-preview.png" alt="WarrantyDesk withdrawal preview explaining pre-shipment cancellation">](screenshots/04-withdraw-preview.png) [Release pending after withdrawal](screenshots/05-withdrawn.png) → [empty active list after closure](screenshots/06-empty.png). |
| Receive, prepare and book a return | [<img width="390" src="reference/return-preparation.png" alt="Apple guide for preparing and shipping an original iPhone">](reference/return-preparation.png) [Prepare your iPhone for Express Replacement](https://support.apple.com/en-us/102781). This shows the preparation and carrier handoff instructions; no pickup calendar is shown on the public page. | [<img width="390" src="screenshots/10-pickup.png" alt="WarrantyDesk pickup calendar and booked return window">](screenshots/10-pickup.png) [Replacement delivered](screenshots/08-delivered.png) · [Preparation](screenshots/11-preparation.png) · [Full slot refused](screenshots/09-slot-full.png) · [New pickup after rescheduling](screenshots/10b-rescheduled.png). The slot calendar implements WarrantyDesk's own courier workflow. |
| Confirm receipt and hold release | [<img width="390" src="reference/express-overview.png" alt="Apple public Express Replacement overview describing return and hold release">](reference/express-overview.png) [Express Replacement Service explains the hold release](https://support.apple.com/products/repair/express-replacement). A posted release receipt is specific to the account. | [<img width="390" src="screenshots/13-release.png" alt="WarrantyDesk timeline after the provider posted the authorisation release">](screenshots/13-release.png) [Receipt and release requested](screenshots/12-return-received.png) → actual release. The journal displays each event separately. |
| Review coverage and billing | [<img width="390" src="reference/coverage-guide.png" alt="Apple Support guide to plan coverage, expiry and proof of coverage">](reference/coverage-guide.png) [AppleCare coverage and proof of coverage guide](https://support.apple.com/en-us/102607). Signed-in billing documents and case-specific invoices are private. | [<img width="390" src="screenshots/14-billing.png" alt="WarrantyDesk registered devices, coverage and synthetic invoice documents">](screenshots/14-billing.png) [Mobile coverage](screenshots/15-mobile.png). The records come from the synthetic account's history. |

### Public substitutes for reviewer approval

Private My Support screens for an individual order, quoted amount, withdrawal, posted release or proof of coverage require an authorised Apple Account. A comparable courier slot calendar does not appear in Apple's public return instructions. The links and captures above are proposed references for those states. The exact quote, refusal, pickup and settlement evidence is taken from WarrantyDesk's verified browser walkthrough. The public references await reviewer confirmation as substitutes.
