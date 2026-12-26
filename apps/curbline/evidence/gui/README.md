# Curbline GUI evidence

Evidence for `docs/submission-evidence.md` §1: implementation screenshots of every workflow, reference screenshots of the products the page follows, and the side-by-side pairing.

## Implementation screenshots

`node apps/curbline/examples/web/capture.cjs` (from the repository root) wrote everything under `phone/` and `desktop/`, plus [`manifest.json`](manifest.json).

- **Commit:** `76f948799d61c9ca8204b9e25f961984f26cb9df`; the App's code, GUI and data files as committed (only README text edited after).
- **Browser:** Chromium 141.0.7390.37, through the repository's pinned Playwright 1.56.1.
- **Viewports:** phone 390 × 844 (device scale 1.5, touch), desktop 1280 × 900.
- **Host:** the shared Web Host (`runtime/web/server.cjs`), sandbox profile, Agent connection only.
- **Data:** the household pack at 2026-12-03 19:00. The empty states use the minimal fixture.

## Pictures

The car pictures and the portraits of drivers and account people are real photographs from Wikimedia Commons, each under CC0, public domain, CC BY or CC BY-SA: 22 car photos (one per vehicle body and paint colour in the data) and 34 portraits, no photo used twice. Each one's Commons file page, author, licence and crop are listed in [`gui/public/img/CREDITS.md`](../../gui/public/img/CREDITS.md). The GUI ships only the crops; the downloaded originals stay outside the repository. `node scripts/gui-assets.cjs --check` (part of `npm run check`) fails if a picture lacks a credit or a free licence, or if a vehicle, driver or person in the data has no picture. The map is drawn from the fictional Ashford area's districts, as the places are fictional.

Each page has its own address, recorded per screenshot in the manifest (`url`). After each screenshot the capture reloads the page, so every state shown is also what its address returns. The captures are full-page: in use the header and the phone's bottom bar stay on screen and on desktop the panel scrolls beside a window-high map; here the panel is laid out at full length and each bar is drawn once.

For each screenshot, the manifest records its workflow, its step (start, action, intermediate, confirmation, refused, result or empty), the address, a description, and for writes the App state read back through a separate Infra connection. The run fails on a script error or console error, and if a raw ID, cents value or ISO time appears on any page. Between steps, Infra only moves the clock and applies events (the pack's own dispatch events for Jon's ride, and one flight delay), as a task's scenario script would.

| # | Workflow | Page (address) | Step | State |
| --: | :-- | :-- | :-- | :-- |
| 01–03 | W1 Book a ride | Get a ride (`/`) | start, pickup search, both places chosen | start → action |
| 04 | W1 | When do you want to be picked up? (`/reserve`) | Fri, Dec 4, 6:00 AM, one bag | action |
| 05–06 | W1 | Choose a ride (`/choose`) | classes with pictures and prices; Comfort selected | intermediate |
| 07 | W1 | Confirm your reservation (`/confirm`) | old card chosen | confirmation |
| 08 | W1 | Confirm | card declined (`payment_declined`) | refused |
| 09 | W1 | Confirm | Infra moved the clock: `stale_version`, with **Refresh** | refused |
| 10 | W1 | Confirm | price held until 7:10 PM, now 7:11 PM (`quote_expired`), with **Get a new price** | refused |
| 11–12 | W1 | Confirm → trip page (`/trips/<ride>?booked=1`) | new price; reserved | confirmation → result |
| 13 | W1 | Choose a ride | pickup less than 30 minutes away (`pickup_too_soon`) | refused |
| 14 | W1 | Choose a ride | five riders: only XL fits | intermediate |
| 15–16 | W2 Trips | `/trips`, `/trips/past` | upcoming rides with route maps, then the latest past rides; every past ride (cards as on Uber's Trips page) | start → result |
| 17–19 | W3 Trip detail and change | `/trips/<ride>`, `/change` | detail, change preview, changed | start → confirmation → result |
| 20–21 | W4 Share | `/trips/<ride>/share` | share form, shared | action → result |
| 22 | W5 Cancel | `/trips/<ride>/cancel` | free cancellation | confirmation |
| 23–24 | W5 | `/trips/<ride>/cancel` | $10.00 fee shown first; cancelled with the fee | confirmation → result |
| 25 | W6 Stale page | `/trips/<ride>/share` | write after Infra changed the run (`stale_version`) | refused |
| 26–27 | W7 Flight change | `/trips/<ride>` | needs attention (shift over 6 hours); proposed time confirmed | intermediate → result |
| 28–30 | W8 During and after the ride | `/trips/<ride>` | driver assigned (photo, car photo, plate, car on the map), arrived; completed, shown as Uber's one-column trip page | intermediate → result |
| 31–33 | W8 | `/trips/<ride>/receipt` | receipt, 18% tip, expense saved as Work | result |
| 34–35 | W8 | `/trips/<ride>/help` | fare review form, request sent | action → result |
| 36 | W9 Activity | `/activity` | messages | result |
| 50–51 | Empty states | `/trips`, `/activity` | no upcoming rides, no messages | empty |

## Every control, reload, back and forward

`node apps/curbline/examples/web/controls.cjs` opens each of 20 pages by its address and reloads it, then operates every visible control from the same state (Infra resets the run before each one) and records what it did; after a link it checks Back and Forward. Results: [`controls.md`](controls.md), [`controls.json`](controls.json). **Result: 20 pages, 348 controls; 0 dead, 0 failed, 0 pages with console errors; every reload and every Back/Forward returned the same page.**

## Layout against the original

The `gui-layout-compare` skill's output is in [`../layout/`](../layout/README.md): **pass, average 0.76 over 5 scored pairs** at 1280 × 900: live m.uber.com pages for booking 0.93, pickup time 0.94 and choose a ride 0.96, and signed-in riders.uber.com pages (saved as MHTML, text and pictures blurred in the screenshots) for Trips 0.29 and a finished trip's page 0.68; the layout README explains the low Trips score. Confirm and the pages of an upcoming reservation need a real booking (N/A). Uber's website has no Activity page (N/A).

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

`node apps/curbline/examples/web/pairs.cjs` builds each image in [`pairs/`](pairs/): the first screenful of a Curbline phone capture on the left, the original screens it follows on the right. The measured desktop pairs, Curbline beside the live m.uber.com page with scores, are in [`../layout/report/index.html`](../layout/report/index.html).

| Workflow | Pair | Curbline | Uber | Lyft | What Curbline follows, and how it differs |
| :-- | :-- | :-- | :-- | :-- | :-- |
| Booking entry | [`1-booking-entry.jpg`](pairs/1-booking-entry.jpg) | `01-home` | `uber-02` | `lyft-01` | Pickup and drop-off first, the pickup time and the rider beside them, the map behind. Every Curbline ride is scheduled, so the time button opens the scheduling page rather than offering "Pickup now". |
| Pickup time | [`2-pickup-time.jpg`](pairs/2-pickup-time.jpg) | `04-when` | `uber-04` | `lyft-02` | Day and time before prices, with the 30-day, wait-time and 60-minute cancellation promises. Curbline's second tab is **Flight arrival** (airport pickups) where Uber has **Dropoff by**. |
| Choose a ride | [`3-choose-a-ride.jpg`](pairs/3-choose-a-ride.jpg) | `05-vehicle-classes` | `uber-07` | `lyft-03` | One row per class with its picture, seats and price, the chosen row outlined, payment and a full-width **Choose …** button. Curbline adds bags, the fare breakdown and the time the price is held. |
| Terms and confirm | [`4-rules-and-confirm.jpg`](pairs/4-rules-and-confirm.jpg) | `07-confirm` | `uber-03` | `lyft-02` | Price locked at booking, free cancellation up to an hour before, waiting rules, shown before reserving. |
| Booked | [`5-booked.jpg`](pairs/5-booked.jpg) | `12-booked` | `uber-08` | `lyft-04` | Confirmation with the day, time and price, opening the trip. |
| Flight pickups | [`6-flight.jpg`](pairs/6-flight.jpg) | `26-needs-attention` | `uber-05`, `uber-06` | `lyft-05` | The ride is tied to a flight and follows it. Curbline takes the flight number as text; when the flight moves too far it asks the rider to confirm. |
| Trip status | [`7-trip-status.jpg`](pairs/7-trip-status.jpg) | `28-driver-assigned`, `29-driver-arrived` | `uber-09` | — | Driver photo, car and plate, arrival estimate, "arrived", then completed, with the car on the map. |

### Screens with no public original

These screens appear only inside a signed-in account with trip history, so they are N/A in the layout measurement ([`../layout/`](../layout/README.md#pages-with-no-original-to-measure-na)). For manual review only, each is listed with the official help article that describes the screen and its rules, captured in full in [`reference/pages/`](reference/pages/); a help page does not stand in for the business page in layout scoring.

| Curbline screen | Original screen | Substitute (official description) |
| :-- | :-- | :-- |
| Trips: upcoming and past, empty state (`15`, `16`, `50`) | Uber Activity → Upcoming / Past; Lyft Trip tab | [`uber-help-using-reserve.jpg`](reference/pages/uber-help-using-reserve.jpg), [`lyft-help-scheduled-rides.jpg`](reference/pages/lyft-help-scheduled-rides.jpg) ("open the Trip tab, tap Details") |
| Trip detail, change, share and cancel with fee preview (`17`–`24`) | Reserved trip → Manage / Details → Edit or Cancel | [`uber-help-cancel-or-modify-reservation.jpg`](reference/pages/uber-help-cancel-or-modify-reservation.jpg), [`lyft-help-cancel-and-no-show.jpg`](reference/pages/lyft-help-cancel-and-no-show.jpg) (fee within an hour of pickup) |
| Receipt, tip, expense and help (`31`–`35`) | Past trip → Receipt, Tip, Help | [`uber-help-trip-receipt.jpg`](reference/pages/uber-help-trip-receipt.jpg), [`lyft-help-tip-your-driver.jpg`](reference/pages/lyft-help-tip-your-driver.jpg), [`lyft-help-ride-history.jpg`](reference/pages/lyft-help-ride-history.jpg) |

If the reviewer wants the original screens themselves, the contributor can save them from a signed-in session after taking a reserved ride, measure them with the skill, and add masked screenshots here.
