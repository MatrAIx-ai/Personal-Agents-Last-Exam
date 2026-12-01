# Homegrid delivery evidence

Delivery evidence index for PR #170, following [`docs/submission-evidence.md`](../../../docs/submission-evidence.md). The GUI was added to the approved scope at review (2026-11-24); see the README's [Scope against the proposal](../README.md#scope-against-the-proposal).

- **Pinned versions:** Homegrid 1.0.0; public runtime 1.6.0 (Core API 1.2.0); shared Web Host `runtime/web/server.cjs`; Chromium 141.0.7390.37 (Playwright); Mail 1.3.0 and Messaging for the integration example only.
- **Synthetic run:** `homegrid-sam` from `fixtures/minimal.json`, sandbox profile, `virtual_now` 2026-12-08T10:00:00-05:00. Infra snapshots check every effect; Infra events stand in for scenario events that arrive while the page is open.
- **Implementation screenshots** in [`implementation/`](implementation/) are written by `tests/gui.browser.cjs` at the commit that adds them (1280×900 full page; the mobile steps at 390×844). [`implementation/sequence.json`](implementation/sequence.json) lists every step with its caption and the 33 checks.
- **Reference screenshots** in [`reference/`](reference/) are public pages of PG&E (electricity and water utility) and Xfinity (home internet), captured signed out on 2026-12-01. [`reference/reference.json`](reference/reference.json) records for each one the source URL, the final URL, the HTTP status, the page title, the capture time, who captured it, the viewport, what was masked (nothing: no personal data is shown) and its sha256.
- **What the references cannot show:** the providers' signed-in account pages (balance, bill history, payment, usage, move) are not public, and Homegrid has no authorized account to capture them from. The references are therefore the providers' own help and product pages, which show those signed-in screens as embedded screenshots and step-by-step text (Xfinity's pay and move articles show each step of the flow; PG&E's usage page shows its usage-and-rates chart). The contributor also looked at the Xfinity account home while signed in to their own account; that capture is not committed because it shows a personal account, and only its layout (a greeting, then Balance beside Your plan) was followed.

## Reproduce

```sh
cd apps/homegrid
npm test             # App-only business tests (61)
npm run check        # generated contracts, fixtures and coverage report have not drifted
npm run integration  # runtime checks (every pack loaded with env.load_seed) and Homegrid → Messaging → Mail
node tests/gui.browser.cjs evidence/implementation   # the page in Chromium; rewrites the screenshots and sequence.json
cd ../.. && npm run app:verify -- --app apps/homegrid --output .artifacts/homegrid.json
```

The browser test needs the repository's Playwright (`npm ci && npx playwright install chromium` at the root). The reference captures can be repeated by opening each `source_url` in `reference/reference.json`.

## Workflows: reference beside implementation

Each sequence is start → action → confirmation → outcome, with the invalid and stale cases. "Observed" is what the browser test asserted in MCP state, not only on screen.

### 1. Account overview

| Reference | Implementation sequence |
| :--- | :--- |
| Xfinity account home (signed in; not committed, see above): greeting, *Balance* beside *Your plan* | [`overview-01-start`](implementation/overview-01-start.png): "Good to see you again, Sam", Balance $0.00 (paid up, last payment $191.30 on Dec 3), Your plan by address, no alerts, 12-month electricity snapshot. [`moving-07-overview-after`](implementation/moving-07-overview-after.png): after the move is ordered, the installation alert and the open orders. [`mobile-01-overview`](implementation/mobile-01-overview.png): 390 px. |

Differences: no marketing ("Deals for you") or shop sections; alerts (outages, advisories, past-due bills, installation windows, equipment to return) sit on the overview because a utility account needs them there.

### 2. Bills and statements

| Reference | Implementation sequence |
| :--- | :--- |
| [`pge-bill-layout`](reference/pge-bill-layout.jpg): what a bill contains (account summary, current charges, usage graph) and how to read each page. [`xfinity-view-bill`](reference/xfinity-view-bill.jpg): Billing & Pay → bill and transaction history, up to 24 months. [`xfinity-understand-bill`](reference/xfinity-understand-bill.jpg): the bill's sections. | [`billing-01-history`](implementation/billing-01-history.png): balance, latest bill by line, billing history newest first (12 of 23, then *Show all*), payment activity. → *View* on Nov 2026 → [`billing-02-statement`](implementation/billing-02-statement.png) (`homegrid.bills.get`): account summary, usage beside November 2025, charges by service, total $191.30. Observed: newest row Nov 30, 2026 $191.30; all 23 statements from January 2025 after *Show all*. |

Differences: one statement page instead of a PDF; no gas, rate-plan or True-Up sections (Homegrid bills electricity, water and internet on one fictional tariff per year).

### 3. Payments

| Reference | Implementation sequence |
| :--- | :--- |
| [`xfinity-pay-bill`](reference/xfinity-pay-bill.jpg): *Make a Payment* → current balance or another amount → date → saved or new method → review → confirmation; scheduled payments under *Upcoming payments*. | [`billing-03-invalid`](implementation/billing-03-invalid.png): $0.00 is refused on the page; observed: no payment written. [`billing-04-pay-form`](implementation/billing-04-pay-form.png): amount in dollars, method by name (Checking ••6789). → an Infra event lands → *Pay* → [`billing-05-stale`](implementation/billing-05-stale.png): refused as changed since the page loaded; observed: `stale_version`, still 23 payments. → *Refresh*, pay again → [`billing-06-paid`](implementation/billing-06-paid.png): "Payment of $25.00 from Checking ••6789 received"; observed: a pending $25.00 payment from `pm-checking`, still pending after a reload. Autopay: see workflow 7. |

Differences: no payment date (a Homegrid payment is made now and settles by event; scheduled payments come only from autopay) and no new payment method (methods are seeded and masked); no separate review step, since the amount and method are on the one form.

### 4. Usage

| Reference | Implementation sequence |
| :--- | :--- |
| [`pge-compare-usage`](reference/pge-compare-usage.jpg): compare this month with a previous month or the same month last year by cost; view usage by bill, month or hour; the usage-and-rates chart. | [`usage-01-electricity`](implementation/usage-01-electricity.png): electricity, 12 months, each month beside the same month a year earlier, "463 kWh … 3% less than November 2025", monthly table. → *Water*, *24 months* → [`usage-02-water-24`](implementation/usage-02-water-24.png): water from January 2025, summer peaks. Observed: 12 and 23 months drawn from the bills. |

Differences: monthly data only (bills carry monthly usage; no hourly or interval data) and no weather overlay.

### 5. Start, stop and move service

| Reference | Implementation sequence |
| :--- | :--- |
| [`pge-start-stop-transfer`](reference/pge-start-stop-transfer.jpg): stop at the current home and start at the new one in one request; start or stop dates; deposit. [`xfinity-online-move`](reference/xfinity-online-move.jpg): look up the new address → stop date → plan → installation type and a technician window → review → confirmation. | [`moving-01-start`](implementation/moving-01-start.png): services at 22 Maple St. → *Start, stop or move* → search "Linden" → 14 Linden Ct → stop Wed Dec 9 → *Review* → [`moving-02-invalid`](implementation/moving-02-invalid.png): "The earliest stop is 2026-12-10"; observed: no preview. → Fri Dec 11 → [`moving-03-review`](implementation/moving-03-review.png): six parts in plain language, internet gap 3 days, overlap 1 day, earliest window Tue Dec 15 8–12, no deposit, quote held 30 minutes. → *Place order* → [`moving-04-placed`](implementation/moving-04-placed.png); observed: six orders of move `tr-1`. → *Choose a window* → [`moving-05-windows`](implementation/moving-05-windows.png) (`homegrid.appointments.slots`): Fri, Sat and Mon full and disabled, nothing inside the lead time. → Tue Dec 15 8 AM – 12 PM → [`moving-06-booked`](implementation/moving-06-booked.png); observed: a booked appointment, still shown after a reload (`moving-07`). |

Differences: the window is chosen right after the order is placed, not inside the order form, because `orders.create` takes the reviewed quote; no contact phone number is asked; whether a technician or a self-install kit is needed comes from the address, not a choice.

### 6. Outages and water advisories

| Reference | Implementation sequence |
| :--- | :--- |
| [`pge-outage-center`](reference/pge-outage-center.jpg): search by address, *Report an outage*, *View outage map*, the current situation (customers with power, current outages). | [`outages-01-reported`](implementation/outages-01-reported.png): no known outage; *Report outage* for electricity at 22 Maple St; observed: report `investigating`. → the outage is announced (Infra event) → *Refresh* → [`outages-02-current`](implementation/outages-02-current.png): current outage with its estimate; observed: the report is now linked to `out-web-2`. → a boil-water advisory arrives → [`outages-03-advisory`](implementation/outages-03-advisory.png): shown as text (an HTML tag in the instructions stays text; observed: no script ran). |

Differences: no territory map or system-wide counts; the page shows the account's own addresses and their outage and advisory history.

### 7. Notices and settings

| Reference | Implementation sequence |
| :--- | :--- |
| [`pge-outage-alerts`](reference/pge-outage-alerts.jpg): choosing how outage alerts arrive. | [`notices-01-unread`](implementation/notices-01-unread.png): inbox, unread first, newest open → *Mark as read*; observed: one fewer unread. → *Billing* filter → [`notices-02-billing`](implementation/notices-02-billing.png). [`settings-01-saved`](implementation/settings-01-saved.png): autopay on with Checking; quiet hours from 9:30 PM and outage notices in the account only; observed: only those fields changed (`preferences.update` is partial). [`mobile-02-billing`](implementation/mobile-02-billing.png): billing at 390 px; tables scroll inside their card and the page has no horizontal overflow. |

Differences: notices are one inbox for all kinds rather than per-channel alert subscriptions; delivery is email (through Mail) or in the account.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Account, services and plans | Required; Homegrid 1.0.0 | Xfinity account home (layout only, not committed) | Workflow 1 above | `W1` tests (`npm test`); `app:verify` 65 checks | N/A | N/A | Passed |
| 2. Start, stop and transfer | Required | `pge-start-stop-transfer`, `xfinity-online-move` | Workflow 5 | `W2` tests; repeated `request_id` (runtime integration) | N/A | N/A | Passed |
| 3. Appointments, activation, equipment | Required | `xfinity-online-move` (technician window) | Workflow 5 (`moving-05`, `moving-06`) | `W3` tests; `stale_version` after an event (runtime integration) | N/A | N/A | Passed |
| 4. Outages and advisories | Required | `pge-outage-center` | Workflow 6 | `W4` tests | N/A | N/A | Passed |
| 5. Bills and payments | Required | `pge-bill-layout`, `xfinity-view-bill`, `xfinity-understand-bill`, `xfinity-pay-bill`, `pge-compare-usage` | Workflows 2, 3 and 4 | `W5` tests | N/A | N/A | Passed |
| 6. Notifications | Required | `pge-outage-alerts` | Workflow 7 | `W6` tests; held notice after `env.advance_time` (runtime integration) | See the Mail row | N/A | Passed |
| Web page | Required for every Environment (review, 2026-11-24); Web Host, Chromium 141 | As above | All seven workflows, 24 screenshots | `tests/gui.browser.cjs`: 33 checks, every effect read back from an Infra snapshot, reload, independent updates, invalid and stale cases, text escaping, 390 px | N/A | N/A | Passed |
| Mail delivery (`channel.email`) | Delivered optional connection; Mail 1.3.0, Messaging, `urn:pale:email-message:2` (byte-identical schema copy, tested) | N/A | `src/publisher.cjs` reads `pending_delivery` from an Infra snapshot, publishes, records `notification.delivery_recorded` | `examples/mail-integration/run.cjs` (`npm run integration`) | (1) a boil-water notice delivered and read back from Mail's inbox; (2) a republish is `duplicate: true` and the inbox is unchanged; (3) an ungranted recipient is `recipient_not_authorized`, inbox empty, notice `delivery_failed`; (4) a quiet-hour notice released after `env.advance_time` | N/A | Passed. Receiver delivery is shown; recipient confirmation is out of scope |
| Resets and time | Required | N/A | `env.reset` twice; `env.advance_time` | `tests/runtime.integration.cjs` | Byte-identical data and virtual time | N/A | Passed |
| Dataset coverage 2025-01-01 to 2026-12-31 | Required (§3); `contribution/dataset.json` and `examples/packs/dataset.json`, all synthetic | N/A | `npm run build`, `npm run coverage` | `dataset:` and `fixture history` business tests; every pack loaded with `env.load_seed` and read back through `homegrid.bills.list` and `homegrid.outages.list` | Seed files and their sha256 in [`coverage.md`](coverage.md) | [`coverage.md`](coverage.md), [`coverage.json`](coverage.json) | Passed: every month has records. Each seed ends at its `virtual_now` in October–December 2026; billing is still most of the dates |
| Reference captures of signed-in pages | §1 | Public help and product pages instead (see above) | N/A | N/A | N/A | N/A | **Open:** signed-in captures are not available to the contributor; a reviewed alternative is requested |
| Human review of realism and wording | Required by both `dataset.json` reviews | N/A | Sample bills, outages and advisories in [`coverage.md`](coverage.md#representative-content); notice wording from `npm run example` and the Mail example | N/A | N/A | N/A | **Pending:** the result will be recorded in both `dataset.json` files |
