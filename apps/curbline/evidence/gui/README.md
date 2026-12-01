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

All references are in [`reference/`](reference/). [`reference/sources.json`](reference/sources.json) records, for each image, the page it came from, the original asset URL, the capture date and any masking. Captured 2026-12-01.

- **Official public material** (12 images): product images and frames of product videos from the pages listed below, used without changes other than cropping one phone out of a group and putting three frames side by side. They show Uber and Lyft's own demo accounts, so nothing is masked.
- **Captured by hand** (2 images): the home screens of the contributor's own Uber and Lyft apps. Personal details are covered by grey boxes.

| File | Product and screen | Source page |
| :-- | :-- | :-- |
| [`uber-01-home.png`](reference/uber-01-home.png) | Uber home: "Where to?" with **Later** (app in Chinese; recent addresses and city card masked) | Contributor's app, signed in |
| [`uber-02-home-english.png`](reference/uber-02-home-english.png) | Uber home in English: "Where to?" with **Later**, saved places | [Uber newsroom: holiday travel features](https://www.uber.com/us/en/newsroom/airport-travel/) |
| [`uber-03-reserve-terms.png`](reference/uber-03-reserve-terms.png) | Uber Reserve sheet: price locked at booking, driver waits, Reserve terms | [Uber Reserve: how it works](https://www.uber.com/us/en/ride/how-it-works/reserve/) (product video, 3 s) |
| [`uber-04-choose-time.png`](reference/uber-04-choose-time.png) | Reserve: Choose a time | same video, 6 s |
| [`uber-05-which-airline.png`](reference/uber-05-which-airline.png), [`uber-06-find-flight.png`](reference/uber-06-find-flight.png) | Airport reservation: Which airline? / Find your flight | same page, second product video |
| [`uber-07-choose-a-ride.png`](reference/uber-07-choose-a-ride.png) | Choose a ride: classes with prices, card, **Choose UberX** | [Uber newsroom: app redesign](https://www.uber.com/us/en/newsroom/were-redesigning-the-uber-app-just-for-you/) (app animation, 1 s) |
| [`uber-08-reservation-confirmed.png`](reference/uber-08-reservation-confirmed.png) | Your reservation is confirmed, with **Manage** | Reserve product video, 11 s |
| [`uber-09-trip-status.png`](reference/uber-09-trip-status.png) | Trip status: pickup in 5 min with car and plate; your driver is here; ride completed | App redesign animation, 6, 10 and 14 s |
| [`lyft-01-home.png`](reference/lyft-01-home.png) | Lyft home: Where are you going?, **Schedule ahead**, **Change rider** (name and map masked) | Contributor's app, signed in |
| [`lyft-02-choose-pickup-time.png`](reference/lyft-02-choose-pickup-time.png) | Schedule a ride: Choose a pickup time; "cancel or edit for free up to 1 hour before pickup" | [Lyft: on-time pickup promise](https://www.lyft.com/rider/scheduled-rides/on-time-pickup-promise) |
| [`lyft-03-choose-ride-type.png`](reference/lyft-03-choose-ride-type.png) | Choose a ride type: classes with seats and prices, card, **Select** | same page |
| [`lyft-04-ride-scheduled.png`](reference/lyft-04-ride-scheduled.png) | Your ride is scheduled, with **Trip details** | same page |
| [`lyft-05-airport-pickup.png`](reference/lyft-05-airport-pickup.png) | Airport pickup: preorder when you land, classes with prices, pickup spot | [Lyft blog: airport travel](https://www.lyft.com/blog/posts/lyft-makes-airport-travel-simple) |

Full-page captures of each source page are in [`reference/pages/`](reference/pages/), with their URL and HTTP status in `sources.json`. In the Uber Reserve page capture the product videos show as black, because the open-source Chromium build used has no H.264 decoder. The frames above were taken from the same video files.

## Side by side

Each image in [`pairs/`](pairs/) shows the Curbline phone screen (the first screenful of the full-page capture) on the left and the original screens it follows on the right.

| Workflow | Pair | Curbline | Uber | Lyft | What Curbline follows, and how it differs |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Booking entry | [`1-booking-entry.jpg`](pairs/1-booking-entry.jpg) | `01-home` | `uber-02` | `lyft-01` | Destination search first, scheduling and the rider next to it, recent or saved places below. Every Curbline ride is scheduled, so the date and time sit on this page rather than behind **Later** / **Schedule ahead**. |
| Pickup time | [`2-pickup-time.jpg`](pairs/2-pickup-time.jpg) | `03-trip-filled` | `uber-04` | `lyft-02` | Day and time chosen before prices. Curbline uses the browser's date and time inputs instead of a wheel picker. |
| Choose a ride | [`3-choose-a-ride.jpg`](pairs/3-choose-a-ride.jpg) | `04-vehicle-classes` | `uber-07` | `lyft-03` | One row per class with seats and price, the chosen row outlined, a full-width **Choose …** button. Curbline adds bags and the fare breakdown with the time the price is held; it has no map. |
| Terms and confirm | [`4-rules-and-confirm.jpg`](pairs/4-rules-and-confirm.jpg) | `06-confirm` | `uber-03` | `lyft-02` | Price locked at booking, free cancellation up to an hour before, waiting rules, shown before reserving. |
| Booked | [`5-booked.jpg`](pairs/5-booked.jpg) | `10-booked` | `uber-08` | `lyft-04` | Confirmation with the day, time and price, and a way into the trip (**Manage** / **Trip details** / **View trip**) or to book another. |
| Flight pickups | [`6-flight.jpg`](pairs/6-flight.jpg) | `24-needs-attention` | `uber-05`, `uber-06` | `lyft-05` | The ride is tied to a flight and follows it. Curbline takes the flight number as text; when the flight moves too far it asks the rider to confirm, rather than picking an airline from a list. |
| Trip status | [`7-trip-status.jpg`](pairs/7-trip-status.jpg) | `26-driver-assigned`, `27-driver-arrived` | `uber-09` | — | Driver, car and plate, arrival estimate, "driver is here", then completed. Curbline shows them in the trip page's timeline. |

### Screens with no public original, and the substitutes

These screens appear only inside a signed-in account with trip history. No official page or video we found shows them. Each is paired with the official help article that describes the screen and its rules, captured in full in [`reference/pages/`](reference/pages/).

| Curbline screen | Original screen | Substitute (official description) |
| :-- | :-- | :-- |
| Trips: upcoming and past, empty state (`13`, `14`, `40`) | Uber Activity → Upcoming / Past; Lyft Trip tab | [`uber-help-using-reserve.jpg`](reference/pages/uber-help-using-reserve.jpg), [`lyft-help-scheduled-rides.jpg`](reference/pages/lyft-help-scheduled-rides.jpg) ("open the Trip tab, tap Details") |
| Trip detail, change and cancel with fee preview (`15`–`22`) | Reserved trip → Manage / Details → Edit or Cancel | [`uber-help-cancel-or-modify-reservation.jpg`](reference/pages/uber-help-cancel-or-modify-reservation.jpg), [`lyft-help-cancel-and-no-show.jpg`](reference/pages/lyft-help-cancel-and-no-show.jpg) (fee within an hour of pickup) |
| Receipt, tip and help (`28`–`31`) | Past trip → Receipt, Tip, Help | [`uber-help-trip-receipt.jpg`](reference/pages/uber-help-trip-receipt.jpg), [`lyft-help-tip-your-driver.jpg`](reference/pages/lyft-help-tip-your-driver.jpg), [`lyft-help-ride-history.jpg`](reference/pages/lyft-help-ride-history.jpg) |

If the reviewer wants the original screens themselves, the contributor can capture them by hand after taking a reserved ride. They will be masked like the home screens and added here.
