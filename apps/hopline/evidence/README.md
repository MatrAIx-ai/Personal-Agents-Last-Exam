# Hopline delivery evidence

This index follows [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and [`docs/gui-standard.md`](../../../docs/gui-standard.md). Review evidence lives here and is not part of the App's runtime assets.

| Evidence | Where | How to reproduce |
| :--- | :--- | :--- |
| GUI layout comparison (gui-layout-compare) | [`layout/`](layout/), [`layout/report/index.html`](layout/report/index.html) (open from a checkout), [`layout/README.md`](layout/README.md) | `node apps/hopline/evidence/layout/serve.cjs --events apps/hopline/evidence/layout/disruption.json`, then `sh apps/hopline/evidence/layout/measure.sh "<access URL>"` |
| GUI reference screenshots (MBTA) | [`reference/`](reference/), [`reference/manifest.json`](reference/manifest.json) | `node apps/hopline/evidence/reference/capture.cjs` (network access; public pages only, no account) |
| GUI implementation sequence | [`gui/`](gui/), [`gui/manifest.json`](gui/manifest.json) | `npm run gui:evidence` (from `apps/hopline`; Playwright at the repository root) |
| Environment dataset coverage | [`coverage.md`](coverage.md), [`coverage.json`](coverage.json) | `npm run coverage`; `npm run check` fails if stale |

## GUI evidence: how it was made

**The pages:** one page per workflow, each at its own address (`gui/`, served by the shared Web Host as a single-page App). They follow the layout of the MBTA rider site and MyCharlie with Hopline's own name and the fictional Ashford network; the App README lists them.

**Pictures:** where MBTA shows photographs (the home page's top picture and banner, its two feature cards, the line pages), Hopline shows photographs of buses, trains, platforms, a station elevator and a ticket machine from Wikimedia Commons, used under CC BY and CC BY-SA. [`gui/assets/CREDITS.md`](../gui/assets/CREDITS.md) and `credits.json` give each one's author, licence, source and changes, and the footer links to a Photo credits page. Two pictures stay drawn because MBTA's are graphics too: the card pictures (MyCharlie draws its card as a flat illustration, R8b) and the phone in the alerts panel (mbta.com shows a phone graphic there, R4).

**Layout measurement:** [`layout/README.md`](layout/README.md) has the commands, the App commit, the Host and browser versions, the viewport, the synthetic state, each page's URL on both sides and the capture time. **Average 0.82 over 7 pairs (pass mark 0.50) → pass.** Per pair: home 0.90, trip planner 0.85, trip planner results 0.95, station 0.70, access alerts 0.86, line 0.75, line alerts 0.73. The `line` and `station` warnings are explained in the layout README. Pages with no MBTA page to measure are N/A there and below.

**Implementation run:**
- **Source:** every screenshot in `gui/` is written by [`tests/gui.browser.cjs`](../tests/gui.browser.cjs) while it runs its checks. Each step's *observed* result in `gui/manifest.json` is the check that passed just before its screenshot, so a screenshot exists only for a passing step. The same run without `--evidence` is `npm run gui`.
- **App commit:** `5019e4af7a6a6f7c582f84f4a7840b46d47653e6`, with no local changes outside `evidence/` (recorded as `worktree_modified: false`).
- **Host and browser:** the shared Web Host (`runtime/web/server.cjs`), profile `sandbox`, in Chromium 141.0.7390.37 (Playwright, headless).
- **Viewport:** 1280 × 900, then 390 × 844 for the narrow layout. Browser time zone `America/New_York`.
- **Account:** the synthetic smoke fixture `hopline-dana` (Dana Brooks), with virtual time Mon Nov 16, 2026, 05:30 EST.
- **State checks:** every write is checked in Core state through Infra `env.snapshot`. The outage and a service alert are applied through Infra `env.apply_event`, and the independent update is an Agent MCP call (`hopline.saved.add`) from a separate client.
- **Every control:** the same run visits all 39 page addresses directly and reloads each one, opens every link found on them, checks that every button has a click handler or submits a form that has one, checks that every picture loads, checks back and forward, and fails on any console error or warning, uncaught error, failed request or HTTP error in any tab. The counts are in `gui/manifest.json`.

**Reference captures:**
- **Layout references:** the live MBTA pages measured in `layout/` on 2026-12-03 (pictures in `layout/report/shots/`).
- **Earlier screenshots:** public mbta.com, mycharlie.mbta.com and alerts.mbta.com pages in `reference/`, captured on 2026-12-01 at 1280 × 900. Two manual captures, R8b and R8c, are described below.
- **Use:** they show the workflow and layout each Hopline page follows. Hopline uses its own name and no MBTA logo, photo or branding.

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

Each row puts the MBTA page or state next to the Hopline step it follows. **Layout** is the page's score in [`layout/report/index.html`](layout/report/index.html), or N/A with the reason. Steps run in the order listed: starting state → action → intermediate or confirmation state → outcome, with the refused, cancel and stale cases where they apply.

### Home

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| [mbta.com](https://www.mbta.com/) (measured live; picture in the layout report) | <img src="gui/H1-home.png" width="400"><br>**H1** Header, Routes / Trip Planner / Alerts tabs over a picture, line status, quick links, features | 0.90 |

### G1 Plan a trip

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| No saved trips on mbta.com | <img src="gui/G1-1-saved-trips.png" width="400"><br>**G1-1** My Hopline › Saved trips | N/A: no MBTA equivalent |
| <img src="reference/R1-trip-planner-empty.png" width="400"><br>**R1** [Trip Planner](https://www.mbta.com/trip-planner), empty form | `/trip-planner`, empty (measured; picture in the layout report) | 0.85 |
| <img src="reference/R2-trip-planner-results.png" width="400"><br>**R2** Wood Island → Government Center, accessible routes | <img src="gui/G1-2-itineraries.png" width="400"><br>**G1-2** "Plan this trip": the form filled from the commute, itinerary cards with legs beside the map | 0.95 |
| <img src="reference/R2a-trip-planner-unresolved.png" width="400"><br>**R2a** Refused: "Please select an origin location" | <img src="gui/G1-3-refused-unknown-place.png" width="400"><br>**G1-3** A link with an unknown origin: refused (`place_not_found`), nothing planned. A typed name that matches no place is refused under the form before planning, as on MBTA | same page as G1-2 |

**Intentional differences:**
- **Elevator outages:** MBTA's planner warns that "wheelchair-accessible directions are not adjusted for temporary elevator outages". Hopline's step-free plan is computed against current facility status and lists each avoided facility under "Avoided because of" (G2-4). That is the approved scope.
- **Map:** Hopline's map is drawn from the network's routes (the dataset has no coordinates); it marks A and B and the route of the open itinerary.
- **Cancel:** the byte-identical cancel is now on the lost-card page (G5-1 → Cancel) and the remove dialog (G7, Escape); planning is a read and changes nothing.

### G2 Elevator outage

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| <img src="reference/R3-station-page.png" width="400"><br>**R3** [Government Center](https://www.mbta.com/stops/place-gover): "Elevators 4 of 4 working" | <img src="gui/G2-1-station-before.png" width="400"><br>**G2-1** Central: departures by line beside the map, "Elevators 2 of 2 working" | 0.70 |
| R3 with a closure alert on top (as MBTA shows its Green Line suspension) | <img src="gui/G2-2-station-outage.png" width="400"><br>**G2-2** After the Infra event and Refresh: the closure alert, "1 of 2 working", EL-12 expected back Tue, Nov 17, 6:00 PM (estimate) | same page |
| <img src="reference/R4-access-alerts.png" width="400"><br>**R4** [Alerts › Access](https://www.mbta.com/alerts/access) by station | <img src="gui/G2-3-access-alerts.png" width="400"><br>**G2-3** Alerts › Access: outages by station | 0.86 |
| <img src="reference/R2-trip-planner-results.png" width="400"><br>**R2** MBTA: "accessible directions are not adjusted for temporary elevator outages" | <img src="gui/G2-4-plan-avoids-outage.png" width="400"><br>**G2-4** The commute planned again: Bus 40 only; "Avoided because of: EL-12 at Central is out of service, expected back … (estimate)" | same page as G1-2 |
| T-Alerts sends text or email (R6); no web inbox | <img src="gui/G2-5-notice.png" width="400"><br>**G2-5** Notices: one notice for the affected commute | N/A: no MBTA web page |
| — | <img src="gui/G2-6-notice-read.png" width="400"><br>**G2-6** "Mark as read" | N/A |

**Difference:** an outage's expected return is shown, and labelled as an estimate, until a restoration event arrives. An expired estimate is never treated as a restoration (business test *W3 core example: an estimate that passes is not a restoration*).

### Lines (G2 and G8)

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| <img src="reference/R5-line-alerts.png" width="400"><br>**R5** [Blue Line alerts](https://www.mbta.com/schedules/Blue/alerts) | <img src="gui/L1-line-alerts.png" width="400"><br>**L1** Blue Line › Alerts after Infra publishes an alert: Service (with its versions) and Elevator & Escalator | 0.73 |
| [Blue Line](https://www.mbta.com/schedules/Blue/line) (measured live) | `/schedules/rt-blue/line`: stations and departures, change direction, service hours, fares, alerts by message (measured; picture in the layout report) | 0.75 |

### G3 Add value · G4 Monthly pass · G5 Lost card · G6 Autoreload

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| <img src="reference/R8b-mycharlie-signed-in-no-card.png" width="400"><br>**R8b** [MyCharlie dashboard](https://mycharlie.mbta.com/charliecards), signed in with no card | <img src="gui/G3-1-cards.png" width="400"><br>**G3-1** My cards: a tile per card | N/A: card pages need a registered card (see below) |
| <img src="reference/R7-charliecard.png" width="400"><br>**R7** [CharlieCard](https://www.mbta.com/fares/charliecard): stored value | <img src="gui/G3-2-card.png" width="400"><br>**G3-2** Dad's card (Lee): balance, pending, fares, actions, weekly cap, reduced fare, autoreload, passes, recent activity | N/A |
| <img src="reference/R8-mycharlie.png" width="400"><br>**R8** [MyCharlie](https://mycharlie.mbta.com/), signed out | <img src="gui/G3-3-add-value-form.png" width="400"><br>**G3-3** Add value: amounts, other amount, payment method | N/A |
| <img src="reference/R13-mycharlie-2023-news.png" width="400"><br>**R13** value can no longer be added online | <img src="gui/G3-4-pending-receipt.png" width="400"><br>**G3-4** Receipt: $20.00 pending until the payment settles; the same after a reload | N/A |
| <img src="reference/R9-subway-fares.png" width="400"><br>**R9** [Subway fares](https://www.mbta.com/fares/subway-fares): Monthly LinkPass | <img src="gui/G4-1-pass-refused.png" width="400"><br>**G4-1** Refused: the pass costs $90.00 and the settled balance is $24.15; no pass | N/A |
| <img src="reference/R12-online-services.png" width="400"><br>**R12** [Online Services](https://www.mbta.com/fares/charliecard-and-charlieticket-online-services): a requested replacement gets the balance | <img src="gui/G5-1-report-lost-confirm.png" width="400"><br>**G5-1** Report lost: what will happen; Cancel returns with byte-identical state | N/A |
| — | <img src="gui/G5-2-replacement.png" width="400"><br>**G5-2** The replacement card: "Replacement for Dad's card (Lee)", the balance and the pending load | N/A |
| <img src="reference/R8c-mycharlie-auto-pay-none.png" width="400"><br>**R8c** [MyCharlie Auto-pay](https://mycharlie.mbta.com/auto-pay): "You have not set up automatic payments." | <img src="gui/G6-1-autoreload-form.png" width="400"><br>**G6-1** Autoreload off; rule fields disabled until "On" | N/A |
| — | <img src="gui/G6-2-autoreload-on.png" width="400"><br>**G6-2** On: below $5.00 add $20.00; the card says so | N/A |
| <img src="reference/R10-reduced-fares.png" width="400"><br>**R10** [Reduced fares](https://www.mbta.com/fares/reduced) | The reduced-fare page submits an application (checked in the run, no screenshot) | N/A |

**Differences:**
- **Payment methods:** MyCharlie charges a real payment card. Hopline offers the payment methods the account has already used, and a load stays pending until a `payment.settled` event arrives.
- **Autoreload:** MBTA's Auto-pay is a subscription on the account. Hopline's autoreload is a rule on each card (threshold, amount, payment method).
- **Balance and passes online:** MBTA has no online balance check (R12), no online reloading (R13) and no online pass loading (R8b). Hopline keeps the approved tools, so G3 and G4 follow the fare rules (R9) rather than a current MBTA page.
- **Physical cards:** replacement cards are not shipped (excluded in the proposal).

### G7 Save a place

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| No reference: mbta.com has no saved places | <img src="gui/G7-1-save-place-form.png" width="400"><br>**G7-1** Add a place: name and place; nothing saved yet | N/A: no MBTA equivalent |
| — | <img src="gui/G7-2-saved.png" width="400"><br>**G7-2** "Library" listed. The run also saves a regular trip and removes it through the confirmation dialog (Escape first changes nothing) | N/A |

### G8 Subscriptions, and a stale second tab

| MBTA reference | Hopline | Layout |
| :---: | :---: | :---: |
| <img src="reference/R6-t-alerts.png" width="400"><br>**R6** [T-Alerts](https://alerts.mbta.com/), signed out | <img src="gui/G8-1-subscriptions.png" width="400"><br>**G8-1** My alerts: a card per subscription with Edit, Pause and Delete | N/A: needs a T-Alerts account |
| <img src="reference/R11-t-alerts-faq.png" width="400"><br>**R11** [T-Alerts FAQ](https://www.mbta.com/about-t-alerts): "Pause", then "Resume" | <img src="gui/G8-2-paused.png" width="400"><br>**G8-2** "Pause": paused, the button becomes "Resume" | N/A |
| — | <img src="gui/G8-3-stale-tab.png" width="400"><br>**G8-3** A second tab opened before the pause clicks its stale "Pause": "This record changed…", no second revision | N/A |

T-Alerts' source (cited above) gives each subscription card Edit, Pause or Resume, and Delete; Hopline's cards have the same three. The run also edits a subscription, creates one from a station page ("Get alerts for this station") and one from the form, and deletes one through the confirmation dialog.

### Empty states, reload, independent update and narrow layout

| Step | Screenshot | Checked |
| :--- | :--- | :--- |
| E1 Alerts › Access before any outage | [E1-access-alerts-empty](gui/E1-access-alerts-empty.png) | "No elevator, escalator or ramp outages" |
| E2 Notices, before the outage | [E2-notices-empty](gui/E2-notices-empty.png) | "No notices" |
| R1 Agent write over MCP, then Refresh | [R1-agent-write-refresh](gui/R1-agent-write-refresh.png) | absent before Refresh, listed after |
| R2 Reload | [R2-reload](gui/R2-reload.png) | the pause and the edited threshold persist |
| M1 390 × 844 | [M1-mobile](gui/M1-mobile.png) | no horizontal scroll on seven pages |

MyCharlie's dashboard without a registered card (R8b) is MBTA's empty state for cards.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- |
| G1 Plan a trip | Web pages delivered after approval (the approved plan was MCP only); App `5019e4a` | R1, R2, R2a; [layout planner 0.85, results 0.95 → pass](layout/report/index.html) | G1-1 … G1-3 | `W2 core example…`, `W2 planning rules…` (`npm test`); `hopline.trips.plan` in `npm run integration` | Read only; state unchanged (G1-3) | Passed |
| G2 Elevator outage | as above | R2, R3, R4, R5; [layout station 0.70, access 0.86, line 0.75, line alerts 0.73 → pass](layout/report/index.html) | G2-1 … G2-6, L1 | `W2 core example: EL-12 out; step-free gives Bus 40 direct…`, `W3 core example: an estimate that passes…`, `W4 core example: the EL-12 outage…` | Mail delivery: `examples/mail-integration/run.cjs` (real Mail 1.3.0), see README "Mail delivery" | Passed |
| G3 Add value | as above | R7, R8, R8b, R12, R13; layout N/A (card pages need a registered card) | G3-1 … G3-4 | `W5 core example: a load is pending until settled…` | pending load on `cd-lee` | Passed. Card pages not captured (need a registered card) |
| G4 Monthly pass | as above | R9; R8b and R13 say passes are no longer loaded online; layout N/A | G4-1 | `W5 passes: month boundaries…insufficient_balance…` | no pass created | Passed |
| G5 Lost card | as above | R8, R8b, R12, R13; layout N/A | G5-1, G5-2 | `W5 core example: report_lost moves $13.60…` | `cd-lee~r1`; pending load moved | Passed. Replacement page not captured (needs a registered card) |
| G6 Autoreload | as above | R8, R8c; layout N/A | G6-1, G6-2 | `incomplete windows…no rule turns autoreload off`, `W5 core example: autoreload creates…` | `cd-dana.autoreload` set | Passed |
| G7 Save a place | as above | N/A: no public equivalent | G7-1, G7-2 | `W4 core example: a saved place used by a commute…` | saved `Library` | Passed |
| G8 Subscriptions, stale tab | as above | R5, R6, R11; T-Alerts source; layout N/A (needs an account) | G8-1 … G8-3 | `W4 subscriptions: create, pause (no notices), revisions…` | `sub-1` paused; stale click has no effect | Passed |
| Home | as above | [layout home 0.90 → pass](layout/report/index.html) | H1 | `npm run gui` | — | Passed |
| Every control, reload, independent update, narrow layout | as above | R8b for the empty state; otherwise N/A | E1, E2, R1, R2, M1; sweep of 39 pages in `gui/manifest.json` | `npm run gui` (84 checks) | Agent `hopline.saved.add` committed | Passed |
| Environment dataset coverage | Packs `hopline-scenario-packs` (generator 1.2.0) | — | — | `npm run coverage`, `npm run check` | [`coverage.md`](coverage.md) | Passed |
