# TransitWallet browser evidence

Haixiang Tang · Environment PR #149 · App revision `3ec0ddc8e4088de607f00509a25355e6435b853b`.

The proposed GUI uses the shared Web Host with a fixed Agent MCP connection. It adds browser controls to the approved reservation workflow. The approved proposal and shared runtime are unchanged. The UI uses original TransitWallet styling, synthetic routes and USD wallet terms. TfL is the workflow reference.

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

## Ordered implementation screenshots

The [browser report](screenshots/browser-checks.json) records Chromium, viewport, the package hash, the synthetic clock and the persisted revision at each step. Desktop viewport is 1280 × 900. The last image uses 390 × 844. Measurements, source replies and outcomes are observations from the isolated App; browser actions use real business calls. Five direct `env.*` requests were rejected by the business Host.

| Flow | Before → action → outcome |
| --- | --- |
| Free hold and payment | [Empty home](screenshots/01-empty.png) → [inspect service and boarding width](screenshots/02-service.png) → [free hold](screenshots/03-free-hold.png) → [preview the exact fare](screenshots/04-fare-quote.png) → [confirmed booking](screenshots/05-paid.png). The script checks that only confirmation debits the ledger and that the booking remains after reload. |
| Boarding and measurements | [Pending boarding help](screenshots/06-assistance-pending.png) → [provider confirmation after refresh](screenshots/07-assistance-confirmed.png) → [measurement acknowledgement](screenshots/10-measurement-pending.png). The separate Infra connection supplies the exact request match; the browser is limited to business operations. The script checks cancellation retains the request timeline. |
| Cancellation and wallet | [Refund and fee preview](screenshots/08-refund-quote.png) → [cancel and inspect posted refund](screenshots/09-wallet-refund.png). The script reads back the refund and cancellation of related boarding help. |
| Rejections and fit | [No capacity](screenshots/11-capacity.png) · [insufficient funds](screenshots/12-funds.png) · [booking closed](screenshots/13-closed.png) · [width warning before reservation](screenshots/14-width-warning.png) → [operator-recorded boarding failure](screenshots/15-failed-board.png). Booking and actual boarding have separate outcomes. |
| Completed trip | [Actual departure and late arrival](screenshots/16-completed-late-arrival.png) · [mobile history](screenshots/17-mobile.png). A past scheduled departure without an operator event remains awaiting departure. |

## TfL reference comparison

Haixiang Tang captured these public references on 2026-11-30. The TfL Go image is a page from TfL's February 2021 public presentation. The Dial-a-Ride images are the publisher's mobile screenshots. The Oyster account images are published, redacted examples. These references are review evidence and are stored outside the App's runtime assets.

The implementation captures use the shared Web Host from public runtime 1.6.0, Chromium 141.0.7390.37 and synthetic account `wallet-nia`. The [browser report](screenshots/browser-checks.json) identifies the App revision and viewport. Open each image at its linked size to inspect the text.

| Workflow | Original platform or proposed public substitute | TransitWallet implementation |
| --- | --- | --- |
| Check accessibility and choose a route | [<img src="reference/tfl-go-step-free.png" width="390" alt="TfL Go step-free and route options on a published TfL slide">](reference/tfl-go-step-free.png) [TfL Go screenshots, public panel slides, PDF page 29](https://content.tfl.gov.uk/csopp-20210224-public.pdf#page=29). | [<img src="screenshots/02-service.png" width="390" alt="TransitWallet ride details with equipment fit and booking deadlines">](screenshots/02-service.png) [Width mismatch before reservation](screenshots/14-width-warning.png). TransitWallet compares the equipment width against a dated offer's boarding width. |
| Find and reserve a ride | [<img src="reference/dial-a-ride-choice.png" width="250" alt="London Dial a Ride publisher screenshot showing a selectable journey option">](reference/dial-a-ride-choice.png) [Via's official London Dial a Ride listing](https://play.google.com/store/apps/details?id=ridewithvia.tfldialaride&hl=en_GB) · [Pickup and scheduling entry](reference/dial-a-ride-plan.png). | [<img src="screenshots/04-fare-quote.png" width="390" alt="TransitWallet confirmation dialog showing the exact fare">](screenshots/04-fare-quote.png) [Empty account](screenshots/01-empty.png) → [free hold](screenshots/03-free-hold.png) → [confirmed booking](screenshots/05-paid.png). Fare and hold states are specific to TransitWallet. |
| Request boarding help | [<img src="reference/elizabeth-line-assistance.png" width="390" alt="TfL Elizabeth line policy page listing advance Passenger Assist channels">](reference/elizabeth-line-assistance.png) [Elizabeth line policy, PDF page 6](https://content.tfl.gov.uk/elizabeth-line-accessible-travel-policy.pdf#page=6). | [<img src="screenshots/07-assistance-confirmed.png" width="390" alt="TransitWallet assistance request timeline with a separate provider confirmation">](screenshots/07-assistance-confirmed.png) [Pending request and current measurement](screenshots/06-assistance-pending.png). The browser marks the request pending until a provider reply is recorded. |
| Review or cancel a booking | [<img src="reference/dial-a-ride-plan.png" width="250" alt="London Dial a Ride publisher screenshot showing the scheduling entry">](reference/dial-a-ride-plan.png) [TfL web portal guide, scheduled rides and cancellation](https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/dial-a-ride/how-to-use-the-london-dial-a-ride-web-portal). The publisher image illustrates scheduling. The guide supplies the cancellation instructions. | [<img src="screenshots/08-refund-quote.png" width="390" alt="TransitWallet cancellation preview showing refund and retained fee">](screenshots/08-refund-quote.png) [Posted refund](screenshots/09-wallet-refund.png). TransitWallet displays a cancellation fee where the offer has one. |
| Review balance or trip history | [<img src="reference/oyster-52.png" width="390" alt="Published redacted Oyster journey and payment history example">](reference/oyster-52.png) [TfL FOI guide, PDF page 52](https://foi.tfl.gov.uk/FOI-3904-2425/Book%202%20Ways%20to%20Pay%20-%20March%202025_Redacted.pdf#page=52) · [Account balance, p. 50](reference/oyster-50.png) · [Public entry page](reference/oyster-public-entry.png). | [<img src="screenshots/09-wallet-refund.png" width="390" alt="TransitWallet balance and posted fare and refund transactions">](screenshots/09-wallet-refund.png) [Completed trip](screenshots/16-completed-late-arrival.png) · [Boarding failed for oversized equipment](screenshots/15-failed-board.png). The booking wallet records USD postings and the host stores its own realised trip outcome. |

### Public substitutes for reviewer approval

Direct access to the [TfL Journey Planner](https://tfl.gov.uk/plan-a-journey/) returned HTTP 403, so this package pairs the corresponding view with the publicly published TfL Go screenshots. The Dial-a-Ride guide returned HTTP 403 during capture and the member portal requires a registered account. The proposed substitute uses the publisher's booking screenshots and the guide's documented scheduled-ride steps. There is no public screenshot of cancelling a member's booked ride in the evidence. The published redacted Oyster account and history examples stand in for its private registered-account pages. These alternatives are awaiting review.
