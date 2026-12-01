# Hopline delivery evidence

This index follows [`docs/submission-evidence.md`](../../../docs/submission-evidence.md). Review evidence lives here and is not part of the App's runtime assets.

| Evidence | Where | How to reproduce |
| :--- | :--- | :--- |
| GUI reference screenshots (MBTA) | [`reference/`](reference/), [`reference/manifest.json`](reference/manifest.json) | `node apps/hopline/evidence/reference/capture.cjs` (network access; public pages only, no account) |
| GUI implementation sequence | [`gui/`](gui/), [`gui/manifest.json`](gui/manifest.json) | `npm run gui:evidence` (from `apps/hopline`; Playwright at the repository root) |
| Environment dataset coverage | [`coverage.md`](coverage.md), [`coverage.json`](coverage.json) | `npm run coverage`; `npm run check` fails if stale |

## GUI evidence: how it was made

**Implementation run:**
- **Source:** every screenshot in `gui/` is written by [`tests/gui.browser.cjs`](../tests/gui.browser.cjs) while it runs its checks. Each step's *observed* result in `gui/manifest.json` is the check that passed just before its screenshot, so a screenshot exists only for a passing step. The same run without `--evidence` is `npm run gui`.
- **App commit:** `c38a4f84723ed98ac7fa3a165fe2efb8067e96b7`, with no local changes outside `evidence/` (recorded as `worktree_modified: false`).
- **Host and browser:** the shared Web Host (`runtime/web/server.cjs`), profile `sandbox`, in Chromium 141.0.7390.37 (Playwright, headless).
- **Viewport:** 1280 × 900, then 390 × 844 for the narrow layout. Browser time zone `America/New_York`.
- **Account:** the synthetic smoke fixture `hopline-dana` (Dana Brooks), with virtual time Mon Nov 16, 2026, 05:30 EST.
- **State checks:** every write is checked in Core state through Infra `env.snapshot`. The outage is applied through Infra `env.apply_event`, and the independent update is an Agent MCP call (`hopline.saved.add`) from a separate client.

**Reference captures:**
- **Source:** public mbta.com, mycharlie.mbta.com and alerts.mbta.com pages, captured on 2026-12-01 between 06:34 and 06:38 UTC (01:34–01:38 EST). Two manual captures, R8b and R8c, are described below.
- **Browser and viewport:** the same Chromium build at 1280 × 900. No account was used and no personal data was entered.
- **Use:** they show the workflow each Hopline page follows. They are not a design to copy: Hopline uses its own name, layout and a fictional network (Ashford), with no MBTA branding.

### Pages behind an account, and the substitutes proposed

- **What a signed-in account shows (R8b, R8c):** I signed in to my own MyCharlie account, which has no CharlieCard registered, and captured the dashboard and the Auto-pay page on 2026-12-01.
  - The dashboard shows only "Register your first Charlie Card". It says a registered card is what allows a replacement and restoring the balance after loss, damage or theft.
  - It also says bus or metro passes can no longer be loaded onto a card online.
  - The Auto-pay page says "You have not set up automatic payments." and offers "Add automatic payment subscription".
  - Capture details: the browser toolbar is cropped off, and the pages have no personal data. The page text came through the browser's translation of the site's Chinese version, so wording can differ from MBTA's English (for example "Automatic payment" for Auto-pay).
- **The pages:** MyCharlie's card pages (add value, Auto-pay, report lost or replace) open only after a physical CharlieCard is registered to the account, which I do not have. T-Alerts subscription management also needs a signed-in account.
- **Proposed substitutes:**
  - the signed-out MyCharlie portal (R8), which lists those features and the lost-card balance transfer;
  - the public CharlieCard and fares pages (R7, R9, R10), which state the product rules;
  - the signed-out T-Alerts landing page (R6), the public line alerts (R5) and the T-Alerts FAQ (R11), which says how to pause and resume a subscription;
  - MBTA's own descriptions of the signed-in MyCharlie features: the Online Services page (R12), which says a requested replacement gets the balance transferred to the new card, and the November 7, 2023 news release (R13), which lists registering cards, protecting the balance, requesting replacements and Auto-pay, and says value can no longer be added online;
  - T-Alerts' public source code (MBTA's [`alerts_concierge`](https://github.com/mbta/alerts_concierge), MIT, pinned at commit `24ac1b0`). Each subscription card ends in Edit, Pause or Resume, and Delete ([`views/trip_card_helper.ex`](https://github.com/mbta/alerts_concierge/blob/24ac1b02948ed14270794f6ac6d208f779cfeccc/apps/concierge_site/lib/views/trip_card_helper.ex#L127-L286)). Accessibility subscriptions choose elevators and escalators at stations ([`accessibility_trip/_facilities.html.eex`](https://github.com/mbta/alerts_concierge/blob/24ac1b02948ed14270794f6ac6d208f779cfeccc/apps/concierge_site/lib/templates/accessibility_trip/_facilities.html.eex#L4-L5)). This is cited as text; no screenshot of it is included.
- **Searched for, not found:** a current public tutorial or screenshot of the signed-in card pages. Guides with screenshots of the old MyCharlie predate the November 2023 redesign and describe online reloading, which no longer exists, so they are not used.
- **Not captured:** the card pages themselves, because they need a registered physical card, and with one they would show real card numbers and history. If reviewers want them, a maintainer-held test account with a card would be needed; otherwise these substitutes are proposed for review.
- **No reference at all:** mbta.com's public pages have no saved places or saved commutes. G7 therefore has no reference.

## Workflow pairing

Each row puts the MBTA page or state next to the Hopline step it follows. Steps run in the order listed: starting state → action → intermediate or confirmation state → outcome, with the refused, cancel and stale cases where they apply.

### G1 Plan a trip

| MBTA reference | Hopline |
| :---: | :---: |
| <img src="reference/R1-trip-planner-empty.png" width="400"><br>**R1** [Trip Planner](https://www.mbta.com/trip-planner), empty form | <img src="gui/G1-1-saved-trips.png" width="400"><br>**G1-1** Start: Saved trips |
| (MBTA has no saved commute; the form is filled by hand) | <img src="gui/G1-2-commute-detail.png" width="400"><br>**G1-2** Select "Work commute" |
| R1 with From/To, Leave at 8:00 AM and "Prefer accessible routes" | <img src="gui/G1-3-plan-form.png" width="400"><br>**G1-3** "Plan this commute": the form is filled from the commute |
| <img src="reference/R2-trip-planner-results.png" width="400"><br>**R2** Wood Island → Government Center, accessible routes | <img src="gui/G1-4-itineraries.png" width="400"><br>**G1-4** One card per itinerary: times, duration, routes, step-free, transfers, walking, fare and each leg |
| <img src="reference/R2a-trip-planner-unresolved.png" width="400"><br>**R2a** Refused: "Please select an origin location" | <img src="gui/G1-5-refused-unknown-place.png" width="400"><br>**G1-5** Refused: "No place or stop with that ID." (`place_not_found`) |
| — | <img src="gui/G1-6-cancelled.png" width="400"><br>**G1-6** Escape closes the form; `env.snapshot` data is byte-identical |

**Intentional differences:**
- **Elevator outages:** MBTA's planner warns that "wheelchair-accessible directions are not adjusted for temporary elevator outages". Hopline's step-free plan is computed against current facility status, and names each closed facility in `blockers` (with `estimate_passed` once an estimate has passed). That is the approved scope.
- **No map:** maps are excluded in the proposal.
- **Leg details:** like MBTA's cards, each itinerary shows times, duration, routes, the accessibility flag, walking and fare. Hopline lists every leg in the card instead of behind "Details", with its trip ID and the elevators used. The tool's full response stays on the page under "Full response".

### G2 Elevator outage

| MBTA reference | Hopline |
| :---: | :---: |
| <img src="reference/R3-station-page.png" width="400"><br>**R3** [Government Center](https://www.mbta.com/stops/place-gover): "Elevators 4 of 4 working" | <img src="gui/G2-1-station-before.png" width="400"><br>**G2-1** Start: Central, every facility working |
| <img src="reference/R5-line-alerts.png" width="400"><br>**R5** [Blue Line alerts](https://www.mbta.com/schedules/Blue/alerts): an elevator closure "through Tuesday" | <img src="gui/G2-2-station-outage.png" width="400"><br>**G2-2** After the Infra event and Refresh: EL-12 out of service, "expected back Tue Nov 17, 18:00 EST (estimate)" |
| <img src="reference/R2-trip-planner-results.png" width="400"><br>**R2** MBTA: "accessible directions are not adjusted for temporary elevator outages" | <img src="gui/G2-3-plan-avoids-outage.png" width="400"><br>**G2-3** The step-free commute planned again: only Bus 40 direct; "Avoided because of: EL-12 at Central is out of service, expected back … (estimate)" |
| <img src="reference/R4-access-alerts.png" width="400"><br>**R4** [Access alerts](https://www.mbta.com/alerts/access) by station | <img src="gui/G2-4-notice.png" width="400"><br>**G2-4** One notice for the affected step-free commute |
| (T-Alerts sends text or email, R6) | <img src="gui/G2-5-notice-read.png" width="400"><br>**G2-5** "Mark as read" |

**Difference:** an outage's expected return is shown, and labelled as an estimate, until a restoration event arrives. An expired estimate is never treated as a restoration (business test *W3 core example: an estimate that passes is not a restoration*).

### G3 Add value · G4 Monthly pass · G5 Lost card · G6 Autoreload

| MBTA reference | Hopline |
| :---: | :---: |
| <img src="reference/R7-charliecard.png" width="400"><br>**R7** [CharlieCard](https://www.mbta.com/fares/charliecard): stored value and adding value | <img src="gui/G3-1-card.png" width="400"><br>**G3-1** Start: Dad's card (Lee): balance, pending, passes, weekly cap, reduced fare, autoreload |
| <img src="reference/R8-mycharlie.png" width="400"><br>**R8** [MyCharlie](https://mycharlie.mbta.com/), signed out | <img src="gui/G3-2-add-value-form.png" width="400"><br>**G3-2** "Add value", 2000 cents |
| <img src="reference/R8b-mycharlie-signed-in-no-card.png" width="400"><br>**R8b** [MyCharlie dashboard](https://mycharlie.mbta.com/charliecards), signed in with no card: card actions start after registering a card | (Hopline's account already has its cards; an account without cards shows "Nothing here yet", as in E1) |
| — | <img src="gui/G3-3-pending-load.png" width="400"><br>**G3-3** $20.00 pending (`le-cd-lee-6`), not spendable until settled |
| <img src="reference/R9-subway-fares.png" width="400"><br>**R9** [Subway fares](https://www.mbta.com/fares/subway-fares): Monthly LinkPass | <img src="gui/G4-1-pass-refused.png" width="400"><br>**G4-1** Refused: the settled balance does not cover the pass; no pass is created |
| <img src="reference/R12-online-services.png" width="400"><br>**R12** [Online Services](https://www.mbta.com/fares/charliecard-and-charlieticket-online-services), "Protect your card balance": a requested replacement gets the balance; R8 "No Worries Protection" | <img src="gui/G5-1-report-lost-confirm.png" width="400"><br>**G5-1** "Report lost" asks for confirmation; nothing has changed yet |
| — | <img src="gui/G5-2-replacement.png" width="400"><br>**G5-2** `cd-lee` blocked; `cd-lee~r1` holds the balance and the pending load |
| <img src="reference/R8c-mycharlie-auto-pay-none.png" width="400"><br>**R8c** [MyCharlie Auto-pay](https://mycharlie.mbta.com/auto-pay), signed in: "You have not set up automatic payments." | <img src="gui/G6-1-autoreload-off.png" width="400"><br>**G6-1** Autoreload submitted with no rule; the card shows autoreload "off". Dana's card already had it off in the fixture (since Oct 31), so this step shows the form path, not a change; business test *W5 core example: autoreload creates le-cd-lee-7…* covers a rule in use |
| <img src="reference/R10-reduced-fares.png" width="400"><br>**R10** [Reduced fares](https://www.mbta.com/fares/reduced) | G3-1 shows the card's reduced fare and application status |
| <img src="reference/R13-mycharlie-2023-news.png" width="400"><br>**R13** [MBTA news, Nov 7, 2023](https://www.mbta.com/news/2023-11-07/mbta-launch-improved-web-interface-mycharlie-users): what the signed-in MyCharlie does, and that value can no longer be added online | G3–G6 together cover the same card actions |

**Differences:**
- **Payment methods:** MyCharlie charges a real payment card. Hopline uses the account's synthetic payment methods, and a load stays pending until a `payment.settled` event arrives.
- **Autoreload:** MBTA's Auto-pay is a subscription on the account. Hopline's autoreload is a rule on each card (threshold, amount, payment method), and submitting no rule turns it off.
- **Balance online:** MBTA has no online balance check (R12) and no online reloading (R13). Hopline's card view shows the spendable balance and pending loads, and adds value through `hopline.cards.add_value`, as approved; a load stays pending until settled.
- **Physical cards:** replacement cards are not shipped (excluded in the proposal).
- **Passes online:** MyCharlie no longer loads bus or metro passes onto a card online (R8b). Hopline keeps the approved `hopline.passes.purchase` tool, so G4 follows the fare rules (R9) rather than a current MBTA online page.
- **Reduced-fare applications:** "Apply for a reduced fare" is on the card page. The browser sequence does not submit it; business test *W5 core example: a senior reduced fare…* covers the flow.

### G7 Save a place

| MBTA reference | Hopline |
| :---: | :---: |
| No reference: mbta.com's public pages have no saved places | <img src="gui/G7-1-save-place-form.png" width="400"><br>**G7-1** "Save a place or commute": a place, with commute-only fields left empty; nothing saved yet |
| — | <img src="gui/G7-2-saved.png" width="400"><br>**G7-2** "Library" is listed |

### G8 Subscriptions, and a stale second tab

| MBTA reference | Hopline |
| :---: | :---: |
| <img src="reference/R6-t-alerts.png" width="400"><br>**R6** [T-Alerts](https://alerts.mbta.com/), signed out: alerts for regular trips, at chosen times | <img src="gui/G8-1-subscription.png" width="400"><br>**G8-1** Start: route Bus 40, active, with revisions |
| <img src="reference/R11-t-alerts-faq.png" width="400"><br>**R11** [T-Alerts FAQ](https://www.mbta.com/about-t-alerts): click "Pause" on a subscription, "Resume" to receive alerts again | <img src="gui/G8-2-paused.png" width="400"><br>**G8-2** "Pause": status paused, a new revision; the button becomes "Resume" |
| — | <img src="gui/G8-3-stale-tab.png" width="400"><br>**G8-3** A second tab opened before the pause clicks its stale "Pause": "This record changed…", and no second revision |

T-Alerts' source (cited above) gives each subscription card Edit, Pause or Resume, and Delete. Hopline's subscription view has Change, Pause or Resume, and Delete. T-Alerts also has accessibility subscriptions for a station's elevators and escalators; Hopline's commute subscriptions report facility outages on the commute's step-free route (G2-4).

### Empty states, reload, independent update and narrow layout

| Step | Screenshot | Checked |
| :--- | :--- | :--- |
| E1 Alerts (0) | [E1-alerts-empty](gui/E1-alerts-empty.png) | "Nothing here yet"; `hopline.alerts.list` is empty |
| E2 Notices (0), before the outage | [E2-notices-empty](gui/E2-notices-empty.png) | no notices |
| R1 Agent write over MCP, then Refresh | [R1-agent-write-refresh](gui/R1-agent-write-refresh.png) | absent before Refresh, listed after |
| R2 Reload | [R2-reload](gui/R2-reload.png) | the pause and both saved places persist |
| M1 390 × 844 | [M1-mobile](gui/M1-mobile.png) | every section tab visible, no horizontal scroll |

MyCharlie's dashboard without a registered card (R8b) is MBTA's empty state for cards. The live alert pages have no empty state to capture on demand, so E1 and E2 are compared with R8b only in kind.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- |
| G1 Plan a trip | Web page delivered after approval (the approved plan was MCP only); App `c38a4f8` | R1, R2, R2a | G1-1 … G1-6 | `W2 core example…`, `W2 planning rules…` (`npm test`); `hopline.trips.plan` in `npm run integration` | Read only; state unchanged (G1-6) | Passed |
| G2 Elevator outage | as above | R2, R3, R4, R5 | G2-1 … G2-5 | `W2 core example: EL-12 out; step-free gives Bus 40 direct…`, `W3 core example: an estimate that passes…`, `W4 core example: the EL-12 outage…` | Mail delivery: `examples/mail-integration/run.cjs` (real Mail 1.3.0), see README "Mail delivery" | Passed |
| G3 Add value | as above | R7, R8 (signed out), R8b (signed in, no card), R12, R13 | G3-1 … G3-3 | `W5 core example: a load is pending until settled…` | ledger `le-cd-lee-6` | Passed. Card pages not captured (need a registered card) |
| G4 Monthly pass | as above | R9; R8b and R13 say passes are no longer loaded online | G4-1 | `W5 passes: month boundaries…insufficient_balance…` | no pass created | Passed |
| G5 Lost card | as above | R8 (signed out), R8b (signed in, no card), R12, R13 | G5-1, G5-2 | `W5 core example: report_lost moves $13.60…` | `cd-lee~r1`; `le-cd-lee-6` moved | Passed. Replacement page not captured (needs a registered card) |
| G6 Autoreload | as above | R8 (signed out), R8c (signed in, none set up) | G6-1 | `incomplete windows…no rule turns autoreload off`, `W5 core example: autoreload creates…` | `cd-dana.autoreload` null | Passed |
| G7 Save a place | as above | N/A: no public equivalent | G7-1, G7-2 | `W4 core example: a saved place used by a commute…` | saved `Library` | Passed |
| G8 Subscriptions, stale tab | as above | R5, R6 (signed out), R11; T-Alerts source | G8-1 … G8-3 | `W4 subscriptions: create, pause (no notices), revisions…` | `sub-1` paused; stale click has no effect | Passed |
| Reload, independent update, narrow layout | as above | R8b for the empty state; otherwise N/A | E1, E2, R1, R2, M1 | `npm run gui` (39 checks) | Agent `hopline.saved.add` committed | Passed |
| Environment dataset coverage | Packs `hopline-scenario-packs` (generator 1.2.0) | — | — | `npm run coverage`, `npm run check` | [`coverage.md`](coverage.md) | Passed |
