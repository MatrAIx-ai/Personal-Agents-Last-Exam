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

Public references retrieved on 2026-11-30. Capture and comparison by Haixiang Tang. The historic wallet and journey-history screenshots are from TfL's published, redacted guide. The Contactless/Oyster capture shows the public entry page before sign-in.

| Reference | TransitWallet workflow |
| --- | --- |
| [Journey Planner access options](https://tfl.gov.uk/plan-a-journey/). The indexed public page describes full step-free versus step-free-to-platform options. A full result screenshot could not be acquired because the route returned HTTP 403 in the capture session. | [Service detail](screenshots/02-service.png) shows ride-level boarding width and fit, along with the fare and deadline. |
| [Dial-a-Ride official portal guide](https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/dial-a-ride/how-to-use-the-london-dial-a-ride-web-portal). TfL's guide describes choosing a ride, viewing scheduled rides, receiving confirmation and cancelling. The public guide route returned HTTP 403 during screenshot capture. The actual scheduled-rides portal requires a Dial-a-Ride membership. | [Upcoming reservations](screenshots/05-paid.png), [boarding request timeline](screenshots/07-assistance-confirmed.png) and [refund preview](screenshots/08-refund-quote.png). |
| [Public Contactless and Oyster page](https://contactless.tfl.gov.uk/) · [captured entry page](reference/oyster-public-entry.png) · [published My Account / balances, p. 50](reference/oyster-50.png) · [published journey/payment history, p. 52](reference/oyster-52.png) · [TfL FOI source](https://foi.tfl.gov.uk/FOI-3904-2425/Book%202%20Ways%20to%20Pay%20-%20March%202025_Redacted.pdf). | [Wallet and transaction history](screenshots/09-wallet-refund.png) · [Trip history](screenshots/16-completed-late-arrival.png). The reservation wallet displays the funded balance and trip-linked fare and refund postings. |

The last comparison uses public references. A full reference set still needs the missing Planner results and assistance/scheduled-rides screenshots from an authorized session, or reviewer acceptance of the public guide as an alternative. No private account or payment data was used.
