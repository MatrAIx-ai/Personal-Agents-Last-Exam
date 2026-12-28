# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

## 1. App and domains

- **Authors / GitHub handles (required):** Haoyang Su (`@Hoyant-Su`)
- **Reference app or website / URL (required):** TreasuryVault — an independent simulated U.S. Savings Bonds and Marketable Treasury Bills personal account workspace (`apps/treasuryvault`, `app_id: "treasuryvault"`, tools `treasuryvault.*`) grounded in real 2025–2026 Treasury auction schedules, CUSIPs, issue/maturity dates, and average interest rates from the Official U.S. Treasury Fiscal Data Public API (`https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/auctions_query` and `/v2/accounting/od/avg_interest_rates`) and published Series I Savings Bond and Marketable Treasury Bill rules from TreasuryDirect (`https://www.treasurydirect.gov/savings-bonds/i-bonds/`, `/savings-bonds/cashing-a-bond/`, `/marketable-securities/treasury-bills/`, and `/marketable-securities/reinvesting-a-marketable-security/`). *TreasuryVault is a simulated research environment and is not affiliated with or endorsed by the U.S. Department of the Treasury, Bureau of the Fiscal Service, or TreasuryDirect; public auction and interest-rate statistics are U.S. Government public domain.*
- **Primary domain (required):** Money & insurance
- **Secondary domains (optional):** None

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):**

`treasuryvault` (**TreasuryVault**) is an independent, fictional personal U.S. savings-bond and T-bill ladder account web app and MCP plugin (`apps/treasuryvault`, tools `treasuryvault.*`, events `treasuryvault.*`). Every page displays a visible footer notice: *"TreasuryVault is a simulated savings-bond and T-bill account workspace for research and is not affiliated with or endorsed by the U.S. Department of the Treasury or TreasuryDirect. Public Treasury auction schedules and interest rates are sourced from the U.S. Treasury Fiscal Data API (U.S. Government public domain)."* TreasuryVault never uses Treasury seals or TreasuryDirect branding; real 2025–2026 Treasury Bill CUSIPs, auction dates, issue dates, maturity dates, investment rates, and semiannual Series I bond rates come directly from `https://api.fiscaldata.treasury.gov` and `treasurydirect.gov`, while the account holder's personal holdings, pending auction orders, reinvestment ladders, linked bank accounts, and redemptions are private synthetic records seeded per task.

Core reusable workflows (entities, state transitions, and confirm/modify/cancel/error paths):

1. **Auction calendar, CUSIP lookup & Series I rate table (read-only):** Browse real 2025–2026 Marketable Treasury Bill auctions (`4`, `6`, `8`, `13`, `17`, `26`, and `52`-week terms; Cash Management Bills explicitly flagged as unavailable in direct accounts), inspect historical/current Series I bond fixed and semiannual inflation rates (including `5.51%` composite / `1.40%` fixed for `2026-11-01` – `2027-04-30`), and inspect individual holding accrual and penalty status as of `ctx.virtual_now`.
2. **Series I Savings Bond purchases & redemptions:** Entity `savings_bond` (`pending_issue` -> `locked_12m` -> `penalty_window_5y` -> `penalty_free` -> `redeemed`, or `pending_issue` -> `cancelled`).
   - Account holders buy electronic-only Series I Savings Bonds (`$25.00` minimum up to `$10,000.00` total electronic purchase cap per calendar year per account holder; paper tax-refund I bonds ended `2025-01-01`), cancel a scheduled future purchase before its issue date, or redeem an eligible holding (full or partial `>= $25.00` leaving `>= $25.00` remaining).
   - Enforces statutory holding rules strictly on `ctx.virtual_now`: blocks redemption during the mandatory **12-month lockup** (`LOCKUP_PERIOD_ACTIVE`), applies the **3-month interest penalty** automatically when redeemed between 12 months and 5 years (recording exact `penalty_cents` on the redemption receipt), and pays full accrued interest at `>= 5 years`.
   - Error paths: exceeding `$10,000` annual electronic I-bond cap (`ANNUAL_LIMIT_EXCEEDED`), amount below `$25.00` (`BELOW_MINIMUM_PURCHASE`), redeeming before 12 months (`LOCKUP_PERIOD_ACTIVE`), partial redemption leaving `< $25.00` (`REMAINING_BELOW_MINIMUM`), or using an unverified linked bank account (`BANK_NOT_VERIFIED`).
3. **Marketable Treasury Bill non-competitive tenders & auction lifecycle:** Entity `tbill_holding` (`scheduled_auction` -> `active` -> `matured`, or `scheduled_auction` -> `cancelled`, or `active` -> `transfer_requested`).
   - Account holders place non-competitive bids on upcoming real T-Bill CUSIPs in `$100` increments (`$100` minimum; `$10,000,000` non-competitive cap), edit or cancel a pending tender before the auction close cutoff, or view discount purchase price vs. par face-value payout upon maturity.
   - Error paths: amount not a multiple of `$100` (`INVALID_INCREMENT`), attempting to buy a Cash Management Bill (`CMB_UNAVAILABLE_DIRECT`), cancelling after auction close (`AUCTION_CUTOFF_PASSED`), or requesting external brokerage transfer before the **45-day hold** on reinvested/new securities (`HOLD_PERIOD_ACTIVE`).
4. **Automatic T-Bill reinvestment ladder management:** Entity `reinvestment_schedule` (`active` -> `completed` / `cancelled`).
   - Account holders schedule, adjust remaining reinvestment count (`0–24` cycles), or cancel automatic same-term reinvestments on maturing T-Bills (`4-week` -> `4-week`, `52-week` -> `52-week`, etc.; TIPS explicitly excluded from direct reinvestment).
   - Editing or cancelling a reinvestment must occur before the app's published pre-maturity lock cutoff (`4 business days` before maturity date, matching TreasuryDirect's pre-auction scheduling lock). Error paths: attempting to reinvest into a mismatched term (`TERM_MISMATCH`), attempting to edit/cancel inside the 4-business-day lock window (`REINVESTMENT_LOCKED`), or attempting to reinvest TIPS (`SECURITY_NOT_REINVESTABLE`).
5. **Linked bank accounts & tax-statement inspection:** Entity `linked_bank` (`pending_verification` -> `verified` -> `removed`).
   - Account holders inspect linked checking/savings accounts, add a new bank funding source (verified via external event `treasuryvault.bank.verified`), change the default maturity-payout destination (cannot delete a bank currently tied to an active pending tender or scheduled maturity payout: `BANK_IN_USE`), and inspect annual `1099-INT` interest-income summaries by tax year (`2025` / `2026`).

### Published TreasuryDirect Rules vs. TreasuryVault App Rules

Every policy carries explicit effective dates across `2025-01-01` through `2026-12-31` and is grounded in primary `treasurydirect.gov` pages read on `2026-12-28`, or explicitly marked as a TreasuryVault **App rule**:

| Rule | Value | Effective Dates | Source Page | Date Read | Basis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Series I electronic-only issuance | Electronic-only as of `2025-01-01` (paper tax-refund I bonds discontinued) | `2025-01-01` – `2026-12-31` | `https://www.treasurydirect.gov/savings-bonds/i-bonds/` | `2026-12-28` | Official TreasuryDirect |
| Series I current composite & fixed rate (Nov 2026 – Apr 2027) | `5.51%` composite (`1.40%` fixed rate); semiannual resets May 1 & Nov 1; 30-year earning life | `2026-11-01` – `2026-12-31` (prior 2025–2026 6-month brackets stored from official historical table) | `https://www.treasurydirect.gov/savings-bonds/i-bonds/i-bonds-interest-rates/` | `2026-12-28` | Official TreasuryDirect |
| Series I electronic purchase minimum & annual cap | `$25.00` minimum (penny increments); `$10,000.00` calendar-year electronic limit per SSN | `2025-01-01` – `2026-12-31` | `https://www.treasurydirect.gov/savings-bonds/i-bonds/` | `2026-12-28` | Official TreasuryDirect |
| Series I lockup & early-redemption penalty | Cannot cash before `12 months`; cashing before `5 years` forfeits last `3 months` of interest | `2025-01-01` – `2026-12-31` | `https://www.treasurydirect.gov/savings-bonds/cashing-a-bond/` | `2026-12-28` | Official TreasuryDirect |
| Marketable T-Bill terms & increments | `4, 6, 8, 13, 17, 26, and 52 weeks`; `$100` minimum in `$100` increments; `$10M` non-competitive max; Cash Management Bills excluded | `2025-01-01` – `2026-12-31` | `https://www.treasurydirect.gov/marketable-securities/treasury-bills/` | `2026-12-28` | Official TreasuryDirect |
| Marketable security reinvestment & 45-day hold | Bills must reinvest into the **same term**; TIPS not reinvestable; reinvested securities carry a `45-day` hold before external transfer | `2025-01-01` – `2026-12-31` | `https://www.treasurydirect.gov/marketable-securities/reinvesting-a-marketable-security/` | `2026-12-28` | Official TreasuryDirect |
| Non-competitive tender & reinvestment modification cutoff | Tender edit/cancel closes at `11:00 America/New_York` on auction day; reinvestment schedule changes close `4 business days` before maturity | `2025-01-01` – `2026-12-31` | `https://www.treasurydirect.gov/marketable-securities/reinvesting-a-marketable-security/` | `2026-12-28` | **App rule** — standardizes TreasuryDirect's pre-auction reinvestment lock into a deterministic timestamp cutoff |

**Personal-agent value and reuse across distinct tasks:** Cash-reserve and bond-ladder decisions hinge on strict statutory calendars, calendar-year limits, and tax/penalty tradeoffs:
- Raising `$6,500` cash for a tuition or home-repair bill announced in Mail by deciding whether to cancel an upcoming 8-week T-Bill reinvestment before the 4-business-day cutoff instead of prematurely redeeming a 2-year-old Series I bond (saving the 3-month interest penalty) while respecting a 12-month lockup on a newer bond.
- Maximizing the `$10,000` calendar-year 2026 Series I bond cap across two partial purchases in March and November (capturing the real `1.40%` fixed / `5.51%` composite Nov 2026 bracket) without tripping `ANNUAL_LIMIT_EXCEEDED`, while rotating a maturing 13-week T-Bill onto a newly verified checking account.
- Auditing `2025` and `2026` `1099-INT` taxable-interest receipts after staggered T-Bill maturities and a partial I-bond redemption.

**Overlap check (verified 28 December 2026 against `proposals/proposal-list.md`):** Zero existing proposals cover TreasuryDirect, U.S. Savings Bonds, Series I bond lockups/caps, or Marketable Treasury Bill auction reinvestment ladders (`#6` Bank+Brokerage, `#462` Robinhood, `#187` Tillbrook cover equities/checking, not TreasuryDirect).

## 3. Potential app connections

- **Internal personal apps (required):**
  - **Mail (`examples/apps/mail`, `app_id: "mail"`, version `1.3.0`, `contract_revision: "0.4.0"`, optional delivered integration):** Receives plain-text transaction confirmations (I-bond purchases/redemptions, T-Bill auction settlement receipts, reinvestment cancellations, bank verification approvals) via the shared Messaging router (`channel: "channel.email"`, `envelope: "cloudevents/1.0"`, `event_type: "org.pale.mail.notification.v1"`, `schema_id: "urn:pale:email-message:2"`, `payload_schema_id: "urn:pale:email-payload:1"`, `mcp_tool: "env.apply_event"`, `operation: "mail.receive_notification"`, `content.asset_ids: []`). Runs completely standalone without Mail.
  - **Calendar (`examples/apps/calendar`, `app_id: "calendar"`, version `1.3.0`, optional separate Agent tool use only):** Calendar has no messaging receiver; an Agent may independently read/write Calendar reminders for T-Bill maturity dates, 4-business-day reinvestment cutoffs, and May 1 / Nov 1 I-bond rate resets.
  - **Contacts / Notes / Tasks:** None required in v1.
- **Other apps and websites (required):** None required.

### Integration details

- **Operations and access (required):**
  - **Agent MCP tools (`service.cjs --role agent`, `tools.json`):**
    - Reads (never mutate state): `treasuryvault.auction.search`, `treasuryvault.ibond.rates`, `treasuryvault.holding.list`, `treasuryvault.holding.get`, `treasuryvault.reinvestment.list`, `treasuryvault.bank.list`, `treasuryvault.tax.summary`.
    - Writes (all require `expected_version` and `request_id`): `treasuryvault.ibond.purchase`, `treasuryvault.ibond.cancel_pending`, `treasuryvault.ibond.redeem`, `treasuryvault.tbill.place_tender`, `treasuryvault.tbill.cancel_tender`, `treasuryvault.reinvestment.set`, `treasuryvault.reinvestment.cancel`, `treasuryvault.tbill.request_transfer`, `treasuryvault.bank.add`, `treasuryvault.bank.set_default`, `treasuryvault.bank.remove`.
  - **Agent Web GUI (`pale.web` v1 via `runtime/web/server.cjs`):** Independent TreasuryVault interface (Portfolio Summary, I Bonds, T-Bill Auctions & Ladder, Reinvestment Manager, Linked Banks & 1099-INT) calling only Agent MCP tools via `/api/call` with CSRF protection, zero Infra controls, and double-click guards on purchase, redemption, and transfer confirmations.
  - **Infra MCP operations (`service.cjs --role infra`):** `env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`.
  - **Reviewer view (`gui/src/view.js`):** Separate read-only host reviewer projection.
- **State and lifecycle (required):**
  - **Isolation:** Isolated per `(run_id, app_id)` in shared PALE Core (`core_api_version: "1.2.0"`), bound to one account (`fixtures/binding.json` `owner_person_id`).
  - **Commit evidence & concurrency:** Every write returns `{ status: "committed", version, receipt, ... }` (or `duplicate: true` on `request_id` replay) and rejects stale `expected_version` with `version_conflict`. Reads never mutate state; all time-based holding statuses (`locked_12m` -> `penalty_window_5y` -> `penalty_free`, T-Bill maturity, 45-day hold expiry, calendar-year I-bond cap reset on Jan 1) derive deterministically from `ctx.virtual_now` in `America/New_York`.
  - **Reset boundary:** `reset_scope: "app_instance"` restores only `treasuryvault` state/assets without affecting Mail or Calendar.
- **Events and notifications (required):**
  - **Messaging direction:** Send-only (`publishes` on `channel.email`; `receives: []`).
  - **Accepted external events (`env.apply_event`, 3 handlers; explicit UTC offsets; domain selectors):**
    1. `treasuryvault.auction.settled`: Publishes auction clearing discount/investment rate for a real CUSIP (`cusip`) and settles all pending tenders on that CUSIP (`scheduled_auction` -> `active`), calculating exact purchase price and discount.
       Example: `{"event_id":"evt-tv-auc-1","at":"2026-11-19T13:00:00-05:00","operation":"treasuryvault.auction.settled","payload":{"cusip":"912797MN4","high_discount_rate_pct":4.12,"investment_rate_pct":4.21,"issue_date":"2026-11-24"}}`
       Effect: Settles matching tenders (including Agent-placed tenders without knowing `holding_id`) and sends a `channel.email` settlement receipt. Unknown CUSIP records `no_matching_cusip` in `event_outcomes[]`.
    2. `treasuryvault.bank.verified`: Confirms micro-deposit/routing verification for a newly added linked bank account, matching dynamically via **`match_by`** (`{"routing_last4": "0210", "account_last4": "4812"}`) so prewritten events verify an Agent-added bank without knowing its generated `bank_id`.
       Example: `{"event_id":"evt-tv-bank-1","at":"2026-11-18T10:00:00-05:00","operation":"treasuryvault.bank.verified","payload":{"match_by":{"routing_last4":"0210","account_last4":"4812"},"decision":"verified","note":"Micro-deposit verification succeeded."}}`
       Effect: Transitions matched bank to `verified` (or `rejected`) and emails Mail. No-match records `no_matching_bank`; multiple matches resolve deterministically to earliest added (`created_at` ascending, tie-break `bank_id` ascending) in `event_outcomes[]`.
    3. `treasuryvault.ibond.rate_announced`: Publishes a May 1 or Nov 1 Series I rate bracket (`effective_from`, `fixed_rate_pct`, `semiannual_inflation_pct`, `composite_rate_pct`).
       Example: `{"event_id":"evt-tv-rate-1","at":"2026-11-01T09:00:00-05:00","operation":"treasuryvault.ibond.rate_announced","payload":{"effective_from":"2026-11-01","effective_until":"2027-04-30","fixed_rate_pct":1.40,"semiannual_inflation_pct":2.04,"composite_rate_pct":5.51}}`
       Effect: Appends/updates the official rate schedule and recalculates accrued values on subsequent reads.
  - **Virtual-time rules:** All lockups (`12 months`, `5 years`, `45 days`), calendar-year `$10,000` I-bond purchase totals, auction `11:00` cutoffs, and `4-business-day` reinvestment locks run purely on `ctx.virtual_now` in `America/New_York`.
  - **Example outbound Mail payload (`urn:pale:email-payload:1`):**
    `{"channel":"channel.email","recipient":{"kind":"person_ref","id":"person-claire"},"source_object":{"app_id":"treasuryvault","account_id":"acct-claire","object_type":"tbill_holding","object_id":"hld-308"},"content":{"title":"TreasuryVault T-Bill Settled (CUSIP 912797MN4)","body":{"format":"text/plain","text":"Your $5,000.00 8-Week T-Bill tender (CUSIP 912797MN4) settled at 4.12% discount rate for issue on 2026-11-24."},"asset_ids":[]},"extensions":[]}`
- **Shared data and dependencies (required):**
  - **Shared IDs:** Reuses `fixtures/binding.json` (`account_id`, `owner_person_id`, `people[]`).
  - **Media & assets:** Lightweight, clean data-table UI requiring zero proprietary logos; if a header banner image is included during M2, it will be a single verified Wikimedia Commons `CC0` / Public Domain photograph (`<= 150 KiB`) attributed in `NOTICE` and `contribution/assets.catalog.json`, with `ASSET_MISSING` handling tested via `ctx.assets.read()`.
  - **Standalone guarantee:** Runs offline with only `apps/treasuryvault/`, pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`), and optional `examples/apps/mail` (`1.3.0`).

## 4. Construction plan and effort

### Page-to-Reference-Page Map

| TreasuryVault Page | Reference Page | Notes |
| :--- | :--- | :--- |
| Series I Rates & Rules | `https://www.treasurydirect.gov/savings-bonds/i-bonds/i-bonds-interest-rates/` | Public rate history and statutory rules rendered under independent TreasuryVault branding |
| T-Bill Auction Schedule & Results | `https://www.treasurydirect.gov/marketable-securities/treasury-bills/` | Public auction calendar, CUSIP terms, and investment rates from Fiscal Data API |
| Portfolio, Purchases, Reinvestments & Linked Banks | `N/A` (authenticated TreasuryDirect account) | Independent personal bond/bill workspace with confirmation double-click guards |

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build `apps/treasuryvault/` MCP plugin (`plugin.cjs`, `service.cjs`, `tools.json`, JSON schemas) and independent `pale.web` GUI (`gui/index.html`, `gui/src/app.js`, `gui/src/view.js`) covering all 5 views with non-affiliation notice and double-click guards. | All 18 MCP operations pass schema and business tests; headless Chromium verification at `1440px` and `390px` passes with 0 console errors and ordered `evidence/gui/` captures. | 2.5–3.0 |
| Data and image collection | Collect `>= 240` real 2025–2026 Treasury Bill auction records across all 24 months (`4`–`52` week terms, real CUSIPs, auction/issue/maturity dates, investment rates) and monthly average interest rates directly from `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/auctions_query` and `/v2/accounting/od/avg_interest_rates`, plus real 2025–2026 semiannual Series I bond rate brackets from `treasurydirect.gov`. | `evidence/data/real-data.json` manifest, `pale-env:env-real-data` table covering 24/24 months of real Treasury auction data with exact CUSIP preservation. | 1.0 |
| Synthetic data and assets | Build `fixtures/minimal.json` (~50 records) and `fixtures/full-window.json` (`>= 400` total records combining real 2025–2026 Treasury auctions/rates with synthetic personal I-bond lots, rolling T-Bill ladder holdings, reinvestment schedules, linked banks, and 2025/2026 `1099-INT` summaries, zero PII). | `scripts/check_real_data.py` and `examples/coverage-report.cjs` pass with 24/24 months covered and clean `real`/`synthetic` provenance separation. | 1.0 |
| App integrations | Implement send-only `channel.email` publisher verified against pinned `examples/apps/mail` (`1.3.0`) via `examples/mail-integration.cjs`. | End-to-end delivery verified for I-bond redemption, T-Bill settlement, and bank verification, including retry deduplication, unauthorized-recipient rejection, and `stop_run: true` on `unknown_outcome`. | 0.5–1.0 |
| Dynamic event acceptance | Verify prewritten `treasuryvault.auction.settled` (matching Agent-placed tenders by `cusip`) and `treasuryvault.bank.verified` (`match_by` routing/account last4) reach Agent-created records, including no-match and multiple-match App-state outcomes. | Dedicated `node:test` cases passing 100% against persisted snapshots and Core audit logs. | 0.5 |
| Validation and reset | Complete `tests/business.test.cjs` covering all 5 workflows, integer-cent interest/penalty math, `$10,000` annual cap, `12m`/`5y`/`45d` lockups, `4-business-day` reinvestment cutoff, version conflicts, idempotency, and `env.reset` isolation; run `cli.cjs verify` standalone and `--with examples/apps/mail`. | 100% pass on `cli.cjs verify`, `tests/business.test.cjs`, GUI audit, and `env-real-data`, indexed with exact `package_sha256`. | 1.0–1.5 |

- **Milestones, owners and dependencies (required):**
  1. **M1 — Design approval (Owner: `@Hoyant-Su`, waiting on `/approve-plan`):** Confirm TreasuryVault scope, Fiscal Data API schema, published vs. app rules, and dynamic selectors.
  2. **M2 — 24-month Treasury Fiscal Data capture (Days 1–2 after approval):** Capture real 2025–2026 CUSIP auctions and interest-rate series and generate `env-real-data` manifest.
  3. **M3 — Core MCP plugin, integer-cent math, fixtures & Mail integration (Days 3–5):** Implement all 18 operations, 3 event handlers, 24-month evaluation dataset, and Mail integration checks.
  4. **M4 — Web GUI, Chromium verification & submission (Days 6–8):** Build `pale.web` GUI, verify desktop/mobile layouts and `cli.cjs verify`, and submit via `/submit-implementation`.
  5. **Platform dependencies:** None blocking v1.
- **Resources and total effort (required):** Total 6.5–8.0 person-days by `@Hoyant-Su`. Cost: `$0` (zero-auth U.S. Treasury Fiscal Data Public API). Footprint: `<= 1.5 MiB` committed package. Compute: CPU-only Node.js (`>= 18`).
- **Scope boundary and open questions (required):**
  - **Excluded/deferred from v1:** Real ACH/Fedwire banking transfers, competitive institutional auction bidding, TIPS/FRN auction pricing formulas, and Calendar push notifications.
  - **Open questions:** Confirm whether default seed should include 2025–2026 T-Bills across all 7 terms (`4, 6, 8, 13, 17, 26, 52` weeks) or focus on the 4 highest-frequency retail ladder terms (`4, 8, 13, 26` weeks).
- **License and external dependencies (required):**
  - **Code:** MIT.
  - **Public financial data:** Official U.S. Treasury Fiscal Data Public API (`https://api.fiscaldata.treasury.gov`), U.S. federal government public domain (`17 U.S.C. § 105`).
  - **Runtime dependencies:** Pinned PALE runtime (`1.6.0` / `core_api_version: 1.2.0`) and optional `examples/apps/mail` (`1.3.0`); zero network calls at run time.
