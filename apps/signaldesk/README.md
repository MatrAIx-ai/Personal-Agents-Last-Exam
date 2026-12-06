# SignalDesk

SignalDesk runs a fictional three-line mobile account in the PALE local reference runtime. From the repository root, use Node 18+:

```sh
node runtime/web/server.cjs --app signaldesk --registry apps/signaldesk/registry.json
npm run app:verify -- --app apps/signaldesk --output .artifacts/signaldesk.json
node --test apps/signaldesk/tests/business.test.cjs
```

Open the local access link printed by the server once to establish a session. Navigate to `/`, `/catalog`, `/plan`, `/passes` or `/statement`. Reload and history navigation restore the view, month selections and expanded details. Under Roaming passes, check a country and choose an eligible product to open the order form. Confirmations and pending previews use the same MCP account as the other views. The Account page shows line usage. Compare plans lists monthly prices and allowances. Manage plan and Roaming passes let the owner preview terms, confirm or discard the change, then inspect the receipt under Statements & notices. Rates are synthetic USD cents. All dates and monthly boundaries use UTC. Mobile data amounts use decimal MB.

## Time and accounting

Infra sets Core time and injects the two declared events. The seed starts the task at 2026-01-01 with synthetic activity dating back to 2025-01-01. A read projects all due effects on a copy. A successful write or event settles them once. At equal times the monthly plan change precedes pass expiry and activation. Charge IDs identify their cycle or pass. The task chooses the order of external events with the same instant. Usage events represent usage at event time. Domestic and hotspot usage draw on the shared pool. Hotspot also has a per-line ceiling. Covered roaming consumes the line's monthly inclusion followed by its covered active pass. Usage outside an allowance is recorded without an extra purchase.

## Fixtures and access

Run `node apps/signaldesk/fixtures/build.cjs VARIANT` to print one full seed. Variants are `ordinary`, `pending`, `near-limit`, `scheduled`, `active-expired`, `member` and `year-end`. When loading a variant with Infra, use its settled_at as virtual_now and set bundle.dataset.expected_counts.records to the inventory count for that variant. The near-limit fixture opens after the January 17 streaming spike. Load the member seed with `fixtures/member-policies.json` through Infra. Seed replacement and reset follow Core semantics. The member can inspect their line and applicable plan terms. Only an owner can change household service. Infra validates external account updates against the bound owner.

Use `examples/scenario.json` for usage posting. A second example under `examples/account-update.json` cancels the pending change in the pending fixture. A preview records the target, price, dates and current terms. Confirm with the version returned by the preview. Plan and pass reviews can coexist. A second preview in the same workflow replaces its previous terms. Refresh before confirming after work on the other workflow. A clock advance or external account event requires a fresh preview.

The installed package needs only Node built-ins for business tests. Integration and GUI require the public Core and shared Web Host. The local registry pins the package and initial time. Third-party services, live carrier data and real payments are outside the simulation. Code and generated fixtures use the included MIT license. Workflow design references are the public Google Fi and T-Mobile guides linked in the approved proposal.

## Reproduce the browser checks

For a checkout without installed npm packages, set `SIGNALDESK_BROWSER` to a local Chrome or Chromium executable and run `node apps/signaldesk/tests/offline-browser.cjs`. This Node-only smoke test opens all five direct routes in headless Chrome and checks each rendered workflow. The more extensive interaction and screenshot suite uses the repository's pinned playwright-core. With the npm cache populated, `npm ci --offline` and an existing browser suffice. The separate live reference capture requires network access and Python Playwright, as documented in the [layout report](evidence/layout/README.md).

These checks use PALE runtime 1.6.0 and Core API 1.2.0 with the public Host from upstream `a53babc328865678d04ca6d971ae7e4e0a3273ca`. Run these commands from the repository root:

```sh
npm ci
npx playwright install chromium
node apps/signaldesk/tests/browser.cjs
```

Alternatively set `SIGNALDESK_BROWSER` to an installed Chromium or Chrome executable. The test starts a loopback Web Host with temporary state, clicks through all five workflows, inspects the same run through MCP, then closes the browser and removes the temporary state. It also exercises a clock-only advance, two reset/replays, competing writes and a restricted member session.

## Data and reuse

The catalog in `src/catalog.cjs` defines the three plans, two pass products, prices, units and six coverage destinations. These are invented terms. Synthetic traffic is generated by `fixtures/usage-history.cjs`; `fixtures/build.cjs` adds household lines, monthly charges and scenario-specific records. The default seed can be reproduced with `node apps/signaldesk/fixtures/build.cjs ordinary`. The dataset manifest counts every business record in the start snapshot. Prices, household names and usage records are fixture data.

Original interface art consists of seven local SVG illustrations (five page illustrations and two landscapes) plus a SignalDesk site icon. They are authored with the App under its MIT license and served as static Web Host files. The App has no runtime photo, CDN or carrier-account dependency. The dated review captures live under `evidence/`. The account and travel history uses twelve individual itineraries, varied UTC departure times, separate booking lead times and irregular plan-change request dates.

Public workflow references reviewed for the proposal on 2026-11-21: [Google Fi plan changes](https://support.google.com/fi/answer/9462005?hl=en), [Google Fi group roles](https://support.google.com/fi/answer/7131470?hl=en), and [T-Mobile data passes](https://www.t-mobile.com/support/plans-features/data-passes). Reference captures in the evidence directory document the comparison. All in-App content is synthetic. The service launcher, shared schema copies and manifest structure follow the MIT-licensed PALE reference package. Playwright 1.56.1 is the repository's Apache-2.0 development dependency.

## Open the two-year snapshot

From the repository root, start a separate local run. In a second terminal, load the delivered snapshot into that same run, then open the Host link or refresh the account page.

```sh
node runtime/web/server.cjs --app signaldesk --registry apps/signaldesk/registry.json --state-dir .state/signaldesk-demo --run year-end
node apps/signaldesk/examples/load-year-end.cjs .state/signaldesk-demo year-end
```

The smoke fixture opens at midnight on January 1, 2026. Its 380 synthetic records include the new monthly charge and only prior traffic. The year-end fixture opens on December 31, 2026 and contains 725 synthetic records. Its 544 usage entries span 413 dates and 24 months. Twelve travel passes cover six destinations, and the 36 charge entries reflect plan changes and pass activations. Both fixtures have zero real subscriber records. The generator replays the same household through the same billing rules up to each cutoff. Reset restores the loaded snapshot and its clock.

[Counts and date coverage by collection](fixtures/inventory.json) · [GUI evidence, reproduction and remaining reference gaps](evidence/README.md)

For the deduplicated UTC date counts and monthly source distribution, run `node apps/signaldesk/fixtures/date-coverage.cjs` against the two delivered JSON seeds. Static line identities have no occurrence date. The report excludes and lists invalid or out-of-window timestamps.
