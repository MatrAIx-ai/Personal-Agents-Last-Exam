# SignalDesk

SignalDesk runs a fictional three-line mobile account in the PALE local reference runtime. From the repository root, use Node 18+:

```sh
node runtime/web/server.cjs --app signaldesk --registry apps/signaldesk/registry.json
npm run app:verify -- --app apps/signaldesk --output .artifacts/signaldesk.json
node --test apps/signaldesk/tests/business.test.cjs
```

Open the local access link printed by the server once to establish a session. Navigate to `/`, `/catalog`, `/plan`, `/passes` or `/statement`. Reload and history navigation restore the view, month selections and expanded details. Under Roaming passes, check a country and choose an eligible product to open the order form. Confirmations and pending previews use the same MCP account as the other views. The Account page shows line usage. Compare plans lists monthly prices and allowances. Manage plan and Roaming passes let the owner preview terms, confirm or discard the change, then inspect the receipt under Statements & notices. Prices use USD cents. All dates and monthly boundaries use UTC. Mobile data amounts use decimal MB.

## Revised scope · travel simulation pending review

[Requested exception](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7971653941) following [Jasonya’s review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7858135926). Google Fi remains the reference. The approved proposal includes two pass products and reconciled charges. This revision separates those fictional products and activation entries from the plan statements. The exception is awaiting maintainer agreement.

- Visit Roaming passes to run the SignalDesk-only simulation. Regional and World, their prices, coverage and activation entries are synthetic. Only the simulated household consumes these allowances.
- The statement tool returns a chronological ledger in `charges`. Each row has `kind` equal to `plan` or `simulated_pass`. The plan-only `monthly_totals_cents` and downloaded monthly statements exclude passes. Use `simulated_pass_totals_cents` for simulation totals. Each activation still settles exactly once. The catalog keeps a compatibility list of simulated products outside its dated observations.
- Daily line activity, the pending-switch notice and the downloadable text statement expose existing account data. The approved next-cycle scheduling, fixed household permissions, six destinations and shared pool remain simulation rules. See the [account comparisons](evidence/account.md) for source steps, tests and differences.

## Time and accounting

Infra sets Core time and injects the two declared events. The default seed opens at the upstream clock on November 18, 2026 (17:00 UTC), with account history from January 1, 2025. January 1, 2026 remains available as an early task scenario. A read projects all due effects on a copy. A successful write or event settles them once. At equal times the monthly plan change precedes pass expiry and activation. Charge IDs identify their cycle or pass. The task chooses the order of external events with the same instant. Usage events represent usage at event time. Domestic and hotspot usage draw on the shared pool. Hotspot also has a per-line ceiling. Covered roaming consumes the line's monthly inclusion followed by its covered active pass. Usage outside an allowance is recorded without an extra purchase.

## Fixtures and access

Run `node apps/signaldesk/fixtures/build.cjs VARIANT` to print one full seed. Variants are `default`, `ordinary`, `pending`, `near-limit`, `scheduled`, `active-expired`, `member` and `year-end`. When loading a variant with Infra, use its settled_at as virtual_now and set bundle.dataset.expected_counts.records to the inventory count for that variant. The near-limit fixture opens after the January 17 streaming spike. Load the member seed with `fixtures/member-policies.json` through Infra. Seed replacement and reset follow Core semantics. The member can inspect their line and applicable plan terms. Only an owner can change household service. Infra validates external account updates against the bound owner.

Use `examples/scenario.json` for usage posting. A second example under `examples/account-update.json` cancels the pending change in the pending fixture. A preview records the target, price, dates and current terms. Confirm with the version returned by the preview. Plan and pass reviews can coexist. A second preview in the same workflow replaces its previous terms. Reload the page before confirming after work on the other workflow. A clock advance or external account event requires a fresh preview.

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

SignalDesk uses a local [monthly catalogue](src/observations.json) extracted from public Google Fi pages. [Collection notes](evidence/data.md) cover the approved scope change, source dates, anonymisation, missing phone prices, modelling choices and counting rules. The [source log](evidence/public-sources.json) contains URLs and hashes. Raw HTML stays outside this package. The runtime makes no external requests.

On Compare plans, switch between one and six people to see published monthly group rates. Only the three-line quote can start a change for this account. The Monthly price archive shows historical plan terms, mobile calling abroad and phone list prices. The optional `month` argument of `signaldesk.catalog` selects a published month visible to the current clock. The live plans and their effective date stay current when browsing history. The Flexible tariff is reference-only. The account, traffic, statements and pass workflow remain simulated.

[Photo credits](evidence/data.md#photographs) apply to the five static interface photos. They ship with the Web Host frontend and are independent of account assets. The site icon and app code use the included MIT licence. Rights to review captures remain with their publishers. The shared service launcher, schema copies and manifest structure follow the PALE reference package. Playwright is a development dependency.

## Open the two-year snapshot

From the repository root, start a separate local run. In a second terminal, load the delivered snapshot into that same run, then open the Host link or refresh the account page.

```sh
node runtime/web/server.cjs --app signaldesk --registry apps/signaldesk/registry.json --state-dir .state/signaldesk-demo --run year-end
node apps/signaldesk/examples/load-year-end.cjs .state/signaldesk-demo year-end
```

The ordinary smoke fixture exercises January 2026. The default and year-end seeds include collected catalogue records alongside synthetic account activity. The same clock-bounded catalogue feeds the browser and MCP. The [startup report](evidence/data/real-data-report.html) and [year-end report](evidence/data/year-end-report.html) account for every stored record.

[Counts and date coverage by collection](fixtures/inventory.json) · [GUI evidence, reproduction and remaining reference gaps](evidence/README.md)

For the deduplicated UTC date counts and monthly source distribution, run `node apps/signaldesk/fixtures/date-coverage.cjs` against the two delivered JSON seeds. Static line identities have no occurrence date. The report excludes and lists invalid or out-of-window timestamps.
