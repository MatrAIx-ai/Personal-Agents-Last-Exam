# TransitWallet browser evidence

Haixiang Tang · Environment PR #149.

The proposed GUI uses the shared Web Host with a fixed Agent MCP connection. It adds browser controls to the approved reservation workflow. The approved proposal and shared runtime are unchanged. The UI uses original TransitWallet styling, synthetic routes and USD wallet terms. TfL is the workflow reference.

## Re-review on 2026-12-29

[Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/149#issuecomment-8176482742) · [Browser checks](browser.cjs) · [Account and replay checks](../transitwallet-history-2025-2026.md)

- The two 1457 × 800 street images came from OpenStreetMap Share → Image. [Sources, bounds, scale, export date and attribution](../../../apps/transitwallet/contribution/dataset.json) accompany the local images. The planner needs no live map requests.
- At 390 × 844, Refresh keeps the pickup draft. Schedule brings the results into view. The return link preserves all three filters. The Civic departure reads 8:05 AM UTC-06:00 even in a Honolulu browser. All 12 extra services retain their original instants.
- A test lets Core commit a hold and discards the reply. The warning remains visible and retry produces one booking. Success and error messages stay in view on long pages.
- Operator messages in the three compact accounts identify the provider. The guide lists all six pages.

## Run the browser checks

From the repository root, with Node 18 or later:

```sh
npm ci
npx playwright install chromium
node docs/validation/transitwallet-gui/browser.cjs
```

The script assembles the App in an isolated registry, starts the unchanged shared Host, opens Chromium and writes screenshots and `browser-checks.json` under `.artifacts/transitwallet-gui/`. Use `TRANSITWALLET_CHROMIUM` to point to a compatible Chromium binary already installed on the machine.

To open the same initial synthetic account manually, run this command and open its access link:

```sh
node - <<'NODE'
const {prepare} = require('./runtime/prepare.cjs');
const {start} = require('./runtime/web/server.cjs');
const isolated = prepare('apps/transitwallet');
start({app: 'transitwallet', registry: isolated.registry, stateDir: isolated.root + '/state'})
  .then(host => {
    console.log(host.accessUrl);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
      await host.close();
      isolated.cleanup();
    });
  }).catch(error => {
    isolated.cleanup();
    console.error(error.message);
    process.exitCode = 1;
  });
NODE
```

## Account history and navigation

The default package opens Nia's delivered history with 12 additional February departures. The independent workflow fixture starts after the first five captures. The browser runs in Pacific/Honolulu. ISO offsets are retained when displaying local service times, including UTC for the historical timetable.

| Reference | Web Host capture | Check |
| --- | --- | --- |
| [Live TfL planner, Level 1](../../../apps/transitwallet/evidence/layout/shots-ref/planner.jpg) · [source](https://tfl.gov.uk/plan-a-journey/) | [Planner](screenshots/planner.png) | 0.5590. Browse all rides or filter by stops and travel day. |
| [Booking form](reference/dial-a-ride-plan.png) | [Where to?](screenshots/search.png) | Pickup, destination and day narrow twelve scheduled services to one. Passenger count filters capacity. Each booking is for one rider. |
| [Route choice](reference/dial-a-ride-choice.png) | [Ride details](screenshots/ride.png) | Back restores the filter. Forward and reload preserve the ride. The Chicago street images are area context for the fictional network. [Map credit and licence](https://www.openstreetmap.org/copyright) |
| [Oyster statement](reference/oyster-52.png) | [Wallet](screenshots/wallet.png) | Direct link and date range with the balance carried from earlier entries. |
| [Oyster account](reference/oyster-50.png) | [Notifications](screenshots/notices.png) | An incoming operator notice joins the existing 42 records. |
| Private operational states | [Lift update](screenshots/lift.png), [boarding failure](screenshots/failure.png), [expired hold](screenshots/expired.png) | The current timetable and the departure snapshot have separate roles. No journey is required for a booking to appear in history. |

[Layout report · 0.5590 · pass](../../../apps/transitwallet/evidence/layout/report/index.html) · [measurements, sources and exclusions](../../../apps/transitwallet/evidence/layout/README.md). Open the HTML report from a checkout. The live originals were measured on 2026-12-28. See [the local image catalogue](../../../apps/transitwallet/contribution/assets.catalog.json) for sources and checksums. Rebuild the default with `node datasets/transitwallet/2025-2026/package-seed.cjs` after generating the history, then regenerate its package digest.

The replacement-run audit checks all nine alternatives, including the seven in the review. Each uses the same operator, stops and fare as the displaced departure. Regenerating the payment history changes the closing balances to $255.00 for Nia, $349.50 for Sam and $300.50 for Jo. Jo's request on 5 November precedes the booking and describes a contingency for the outbound service on 9 November.

## Ordered implementation screenshots

The [browser report](screenshots/browser-checks.json) records Chromium, viewport, the package hash, the synthetic clock and the persisted revision at each step. Desktop viewport is 1280 × 900. The mobile history image uses 390 × 844. Measurements, source replies and outcomes are observations from the isolated App; browser actions use real business calls. Five direct `env.*` requests were rejected by the business Host.

| Flow | Before → action → outcome |
| --- | --- |
| Free hold and payment | [Empty home](screenshots/01-empty.png) → [inspect service and boarding width](screenshots/02-service.png) → [free hold](screenshots/03-free-hold.png) → [preview the exact fare](screenshots/04-fare-quote.png) → [confirmed booking](screenshots/05-paid.png). The script checks that only confirmation debits the ledger and that the booking remains after reload. |
| Boarding and measurements | [Pending boarding help](screenshots/06-assistance-pending.png) → [provider confirmation after refresh](screenshots/07-assistance-confirmed.png) → [measurement acknowledgement](screenshots/10-measurement-pending.png). The separate Infra connection supplies the exact request match; the browser is limited to business operations. The script checks cancellation retains the request timeline. |
| Cancellation and wallet | [Refund and fee preview](screenshots/08-refund-quote.png) → [cancel and inspect posted refund](screenshots/09-wallet-refund.png). The script reads back the refund and cancellation of related boarding help. |
| Rejections and fit | [No capacity](screenshots/11-capacity.png) · [insufficient funds](screenshots/12-funds.png) · [booking closed](screenshots/13-closed.png) · [width warning before reservation](screenshots/14-width-warning.png) → [operator-recorded boarding failure](screenshots/15-failed-board.png). Booking and actual boarding have separate outcomes. |
| Completed trip | [Actual departure and late arrival](screenshots/16-completed-late-arrival.png) · [mobile history](screenshots/17-mobile.png). A past scheduled departure without an operator event remains awaiting departure. |

## TfL reference comparison

Haixiang Tang · references captured or checked on 2026-11-30. The implementation captures use Chromium 159.0.8154.110, the shared Web Host, and synthetic account `wallet-nia`. The [browser report](screenshots/browser-checks.json) records the starting revision, tested package hash and per-state versions. Click the images to view them at full size.

- **Level 1** is a live reference screenshot captured for this review.
- **Level 2** is a published screenshot or form. The row gives the reason the live state could not be captured.
- **Level 3 — no reference image** uses the official instructions. The row describes which layout or controls informed the implementation.

The [reviewer’s evidence guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/149#issuecomment-7298643661) accepts the published TfL Go image if a further browser attempt cannot reach the planner, and accepts the published Dial-a-Ride scheduling and Oyster examples. A fresh Chrome tab stopped at TfL’s verification screen on 2026-11-30. An earlier request returned HTTP 403. Neither attempt reached route results. The December 28 visit reached the live planning form shown above.

| Workflow | Reference, source and reason for using it | Implementation and corresponding placement |
| --- | --- | --- |
| Empty upcoming trips | **Level 3 — no reference image.** [TfL Dial-a-Ride Scheduled Rides instructions](https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/dial-a-ride/how-to-use-the-london-dial-a-ride-web-portal), checked 2026-11-30. The live list is member-only; a public empty-state image was unavailable. | [<img src="screenshots/01-empty.png" width="390" alt="TransitWallet has no upcoming bookings">](screenshots/01-empty.png) The main area is modelled on the Scheduled Rides list described by TfL, with an empty message in place of upcoming rows and a booking action below. |
| Inspect a route and check boarding fit | **Level 2.** [<img src="reference/tfl-go-step-free.png" width="390" alt="TfL Go route choices and step-free mode">](reference/tfl-go-step-free.png) [TfL Go panel material, PDF page 29](https://content.tfl.gov.uk/csopp-20210224-public.pdf#page=29), captured 2026-11-30. The live Planner did not pass the verification screen in Chrome. | [<img src="screenshots/02-service.png" width="390" alt="Ride details with times, price and boarding fit">](screenshots/02-service.png) Route options lead into a view with the journey facts together. The [width warning](screenshots/14-width-warning.png) sits with the relevant equipment fit and service width. TfL Go uses step-free access; TransitWallet checks a dated offer's boarding width. |
| Choose a departure, hold, preview and confirm | **Level 2.** [<img src="reference/dial-a-ride-choice.png" width="250" alt="Dial-a-Ride journey choice and arrival information">](reference/dial-a-ride-choice.png) [Publisher’s London Dial a Ride listing](https://play.google.com/store/apps/details?id=ridewithvia.tfldialaride&hl=en_GB) · [booking entry image](reference/dial-a-ride-plan.png), captured 2026-11-30. The live booking screen requires a Dial-a-Ride membership. | [<img src="screenshots/04-fare-quote.png" width="390" alt="Exact fare and confirmation action in the booking dialog">](screenshots/04-fare-quote.png) The option and travel timing appear before the action. [Free hold](screenshots/03-free-hold.png) → quote → [confirmed booking](screenshots/05-paid.png). TfL's example is free; a separately funded reservation wallet and quote confirmation are TransitWallet features. |
| Request boarding help and view provider confirmation | **Level 2.** [<img src="reference/passenger-assist-p16.png" width="390" alt="Public Network Rail guide showing Passenger Assistance request and pre-booked screens">](reference/passenger-assist-p16.png) [Network Rail St Pancras accessible station guide, PDF page 16](https://www.networkrail.co.uk/wp-content/uploads/2022/11/London-St-Pancras-accessible-station-guide.pdf#page=16) · [TfL Elizabeth line policy linking to Passenger Assistance, PDF page 6](https://content.tfl.gov.uk/elizabeth-line-accessible-travel-policy.pdf#page=6) · [policy capture](reference/elizabeth-line-assistance.png), captured 2026-11-30. No private provider-confirmed request was available for live capture. | [<img src="screenshots/07-assistance-confirmed.png" width="390" alt="Boarding assistance timeline showing provider confirmation">](screenshots/07-assistance-confirmed.png) The route heads the request, and its status belongs to the trip. [Pending](screenshots/06-assistance-pending.png) becomes confirmed only when the provider reply arrives. |
| View equipment and request a measurement | **Level 2.** [<img src="reference/dial-a-ride-mobility-form-p10.png" width="390" alt="TfL's blank form groups mobility aids and make and model fields">](reference/dial-a-ride-mobility-form-p10.png) [TfL Dial-a-Ride mobility-aid form, PDF page 10](https://content.tfl.gov.uk/dial-a-ride-application-form.pdf#page=10), captured 2026-11-30. The form is published blank; a private member equipment record was unavailable. | [<img src="screenshots/10-measurement-pending.png" width="390" alt="Equipment detail and pending measurement request">](screenshots/10-measurement-pending.png) Equipment information is grouped before related actions. The measurement request, width revision and request history are TransitWallet-specific. |
| Cancel a booking | **Level 3 — no reference image.** [TfL cancellation instructions, PDF page 24](https://tfl.gov.uk/cdn/static/cms/documents/dail-a-ride-app-accessible.pdf#page=24) · [Web portal guide](https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/dial-a-ride/how-to-use-the-london-dial-a-ride-web-portal), checked 2026-11-30. The booked ride is private, and a matching published cancellation image was unavailable. | [<img src="screenshots/08-refund-quote.png" width="390" alt="Cancellation preview with refund, retained fee and confirm button">](screenshots/08-refund-quote.png) The cancellation control is modelled on TfL's booking list and ride-specific Cancel action. TransitWallet adds a visible fee/refund preview above the final confirmation, then records the [refund](screenshots/09-wallet-refund.png). |
| Read the balance and ledger | **Level 2.** [<img src="reference/oyster-50.png" width="390" alt="Published redacted Oyster account page with card balances">](reference/oyster-50.png) [TfL redacted Oyster account guide, PDF pages 50 and 52](https://foi.tfl.gov.uk/FOI-3904-2425/Book%202%20Ways%20to%20Pay%20-%20March%202025_Redacted.pdf#page=50), captured 2026-11-30. Personal account balances and transactions are behind sign-in. | [<img src="screenshots/09-wallet-refund.png" width="390" alt="Balance and fare and refund postings">](screenshots/09-wallet-refund.png) The balance is prominent and the transaction area groups dates, labelled trips, debits and refunds. [Published transaction example, PDF page 52](reference/oyster-52.png). |
| Reject a booking when full or closed | **Level 3 — no reference image.** [TfL availability guidance, PDF page 22](https://tfl.gov.uk/cdn/static/cms/documents/dail-a-ride-app-accessible.pdf#page=22), checked 2026-11-30. The member-only live availability and a matching published refusal screen were unavailable. | [<img src="screenshots/11-capacity.png" width="390" alt="Booking refused with no places available">](screenshots/11-capacity.png) The availability and deadline are on the service detail, modelled on Dial-a-Ride's available-ride selection. Both capacity and [closed-window denial](screenshots/13-closed.png) leave the user on the failed offer. |
| Reject a paid confirmation for insufficient funds | **Level 3 — no reference image.** [TfL Conditions of Carriage, PDF page 9](https://tfl.gov.uk/cdn/static/cms/documents/tfl-conditions-of-carriage.pdf#page=9), checked 2026-11-30. TfL describes sufficient credit as a condition of travel; the live account/reader state and a matching online rejection screen were unavailable. | [<img src="screenshots/12-funds.png" width="390" alt="Confirmation refused because the wallet cannot cover the fare">](screenshots/12-funds.png) The fare and wallet amount are placed together, modelled on TfL's wallet balance and journey charge presentation. The reason is displayed in the same confirmation dialog. |
| Show an unsuccessful boarding outcome | **Level 3 — no reference image.** [London Overground accessible travel guidance, PDF page 12](https://content.tfl.gov.uk/making-rail-accessible-helping-older-and-disabled-customers.pdf#page=12), checked 2026-11-30. The guide documents boarding limits; a private journey and a corresponding published failure screen were unavailable. | [<img src="screenshots/15-failed-board.png" width="390" alt="Journey history shows a boarding failure and its reason">](screenshots/15-failed-board.png) The history row is modelled on the date and name placement in TfL's journey history publication, with the recorded boarding outcome and reason on that trip. |
| Read completed trip history on desktop or mobile | **Level 2.** [<img src="reference/oyster-52.png" width="390" alt="TfL Oyster journey history list with dated rows">](reference/oyster-52.png) [TfL redacted Oyster journey history, PDF page 52](https://foi.tfl.gov.uk/FOI-3904-2425/Book%202%20Ways%20to%20Pay%20-%20March%202025_Redacted.pdf#page=52), captured 2026-11-30. The live journey history is account-specific. | [<img src="screenshots/16-completed-late-arrival.png" width="390" alt="Completed trip with scheduled and actual travel times">](screenshots/16-completed-late-arrival.png) The trip and dates sit together. TransitWallet records scheduled and actual times, including a late arrival. [Mobile history](screenshots/17-mobile.png) retains the same information. |


Run `node docs/validation/transitwallet-gui/check-evidence.cjs` after rebuilding the readback reports. It checks account consistency, screenshot files and package hashes across the App verifier, business workflow, repository runtime, independent runtime and standalone replay. Layout acceptance is reported separately.
