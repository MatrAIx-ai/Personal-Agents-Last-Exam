# Curbline GUI evidence

Evidence for `docs/submission-evidence.md` §1: implementation screenshots of every workflow, reference screenshots of the products the page follows, and the side-by-side pairing.

## Implementation screenshots

`node apps/curbline/examples/web/capture.cjs` (from the repository root) wrote everything under `phone/` and `desktop/`, plus [`manifest.json`](manifest.json).

- **Commit:** `3f02ebf2880be0294d295f88496f8739164e770a`, clean working tree.
- **Browser:** Chromium 141.0.7390.37, through the repository's pinned Playwright 1.56.1.
- **Viewports:** phone 390 × 844 (device scale 1.5, touch), desktop 1280 × 900.
- **Host:** the shared Web Host (`runtime/web/server.cjs`), sandbox profile, Agent connection only.
- **Data:** the household pack at 2026-12-03 19:00. The empty states use the minimal fixture.

The captures are full-page. In use, the header and the phone's bottom bar stay on screen while scrolling; here each is drawn once, at the top and at the end of the page.

For each screenshot, the manifest records its workflow, its step (start, action, intermediate, confirmation, refused, result or empty), a description, and for writes the App state read back through a separate Infra connection. The run fails if a raw ID, cents value or ISO time appears on any page. Between steps, Infra only moves the clock and applies events (the pack's own dispatch events for Jon's ride, and one flight delay), as a task's scenario script would.

| # | Workflow | Step | State |
| --: | :-- | :-- | :-- |
| 01–04 | W1 Book a ride | home, pickup search, trip filled in, vehicle classes | start → action → intermediate |
| 05–06 | W1 | class selected, confirm page | intermediate → confirmation |
| 07 | W1 | card declined (`payment_declined`) | refused |
| 08 | W1 | price expired after 10 minutes (`quote_expired`) | refused |
| 09–10 | W1 | new price, booked | confirmation → result |
| 11 | W1 | pickup less than 30 minutes away (`pickup_too_soon`) | refused |
| 12 | W1 | five riders: only XL fits | intermediate |
| 13–14 | W2 Trips | upcoming, past | start → result |
| 15–17 | W3 Trip detail and change | detail, change preview, changed | start → confirmation → result |
| 18–19 | W4 Share | share form, shared | action → result |
| 20 | W5 Cancel | free-cancellation preview | confirmation |
| 21–22 | W5 | $10.00 fee preview, cancelled with the fee on the receipt | confirmation → result |
| 23 | W6 Stale page | write after Infra changed the run (`stale_version`) | refused |
| 24–25 | W7 Flight change | needs attention (shift over 6 hours), proposed time confirmed | intermediate → result |
| 26–31 | W8 During and after the ride | driver assigned, driver arrived, receipt, tipped, help form, help sent | intermediate → result |
| 32 | W9 Activity | messages | result |
| 40–41 | Empty states | no upcoming rides, no messages | empty |

## Management requests to the GUI backend

`manifest.json` → `admin_probe`, from the same run:

- `GET /api/tools` lists 22 business tools and no management tools.
- `POST /api/call` with `env.snapshot`, `env.reset`, `env.load_seed`, `env.advance_time`, `env.apply_event`, `env.event_status`, `curbline.reset` or `curbline.admin.seed` returns HTTP 403 "Business operation not permitted".
- A wrong CSRF token returns 403. No session cookie returns 401.
- Afterwards the run is unchanged: same clock, no zone price changed, same bookings.

## Reference screenshots

Captured by hand by the contributor on their own phone on 2026-12-01, from the iOS apps, which need a signed-in account. Personal details are covered by grey boxes.

| File | Product and screen | Source | Masked |
| :-- | :-- | :-- | :-- |
| [`reference/lyft-01-home.png`](reference/lyft-01-home.png) | Lyft app, home: "Where are you going?", **Schedule ahead**, **Change rider**, saved places | Lyft iOS app (lyft.com), signed in | The name in the greeting; the "You are here" map, which shows the capturer's location |
| [`reference/uber-01-home.png`](reference/uber-01-home.png) | Uber app, home: "Where to?" with **Later** (scheduled rides / Uber Reserve) | Uber iOS app (uber.com), signed in; the app's language was Chinese | Recent addresses; the city card, which shows the capturer's city |

## Side by side

| Workflow | Curbline | Reference | Notes |
| :-- | :-- | :-- | :-- |
| Booking entry | [`phone/01-home.jpg`](phone/01-home.jpg), [`phone/03-trip-filled.jpg`](phone/03-trip-filled.jpg) | [`reference/lyft-01-home.png`](reference/lyft-01-home.png), [`reference/uber-01-home.png`](reference/uber-01-home.png) | Destination search first; scheduling ahead and choosing the rider sit next to it, as in both apps. Recent places stand in for Uber's recent addresses and Lyft's saved places. Curbline shows the date, time and counts on the same page, because every Curbline ride is scheduled. |
| Choose a ride | [`phone/04-vehicle-classes.jpg`](phone/04-vehicle-classes.jpg) | Pending | |
| Confirm | [`phone/06-confirm.jpg`](phone/06-confirm.jpg) | Pending | |
| Booked | [`phone/10-booked.jpg`](phone/10-booked.jpg) | Pending | |
| Trips | [`phone/13-upcoming.jpg`](phone/13-upcoming.jpg), [`phone/14-past.jpg`](phone/14-past.jpg), [`phone/40-empty-upcoming.jpg`](phone/40-empty-upcoming.jpg) | Pending | |
| Trip detail, change and cancel | [`phone/15-detail.jpg`](phone/15-detail.jpg), [`phone/16-change-preview.jpg`](phone/16-change-preview.jpg), [`phone/21-cancel-fee-preview.jpg`](phone/21-cancel-fee-preview.jpg) | Pending | |
| Receipt, tip and help | [`phone/28-receipt.jpg`](phone/28-receipt.jpg), [`phone/30-help-form.jpg`](phone/30-help-form.jpg) | Pending | |

**Pending:** the reference screens after the home screen will be captured by hand in English on the same accounts and added here. They are the scheduled-time picker, the vehicle class list with prices, the reservation confirmation, the booked screen, the trips list (upcoming, past and empty), a reserved trip's detail with its change or cancel option, the cancellation dialog with its fee, a past trip's receipt with tip, and the help entry point. If a screen cannot be captured (for example, one that only appears during a live trip), this table will name it, give the reason and propose a substitute.
