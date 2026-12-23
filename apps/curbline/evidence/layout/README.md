# Curbline layout comparison

Output of the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill for Curbline against the original platform named in the proposal, Uber's scheduled rides (Uber Reserve) on its website: the booking pages at m.uber.com and the signed-in Trips pages at riders.uber.com. Open [`report/index.html`](report/index.html) from a checkout (GitHub shows HTML as source): it shows each Curbline page beside the Uber page, scrolled together, with the structure table and the score.

**Result: pass, average 0.76 over 5 pairs, every expected pair scored (pass mark 0.50)** ([`layout-compare.txt`](layout-compare.txt)).

| Pair | Workflow | Curbline page and state | Uber page and state | Layout |
| :-- | :-- | :-- | :-- | --: |
| `book` | W1 Book a ride: booking entry | `/`, "JFK" typed into **Pickup location**; the suggestion list open | `m.uber.com/go/home`, "JFK Terminal 4" typed into the pickup; the suggestion list open | 0.93 |
| `schedule` | W1 Book a ride: pickup time | `/reserve?from=…&to=…&date=2026-12-04&time=06:00`: **When do you want to be picked up?** | `m.uber.com/go/select-time?drop[0]=…&pickup=…`: **When do you want to be picked up?** (Uber Reserve) | 0.94 |
| `choose` | W1 Book a ride: choose a ride | `/choose?from=…&to=…&date=2026-12-04&time=06:00`: **Choose a ride**, Standard selected | `m.uber.com/go/product-selection?drop[0]=…&pickup=…`: **Choose a ride**; signed out, Uber hides the prices behind "Log in to see ride options" | 0.96 |
| `trips` | W2 Trips | `/trips`: Maya's two upcoming rides as large cards with their route maps, then **Past**: the newest past ride as a large card with its map, the next six two across with the car's photo | `riders.uber.com/trips`, signed in: an empty upcoming card, then **Past**: the newest ride as a large card with its map, the others two across with a car picture | 0.29 |
| `trip` | W3/W8 Trip detail of a finished ride | `/trips/bk-77`: Maya's last completed ride, Thursday, November 12 (Garfield Pl & 7th Ave to One Bryant Park) | `riders.uber.com/trips/<trip>`, signed in: a completed ride's page (back button, **Your trip**, date and driver, route map, rating, trip details, route) | 0.68 |

Remaining differences, from the worst rows of each structure table:

- **`trips`, 0.29.** The two pages are laid out alike (see the pictures in the report): one wide column from x = 64, a large card with a route map, then cards two across. The score is low for three reasons, none of them a difference in layout:
  - **Pictures:** the skill counts no pictures on Uber's saved page (picture share "-"), although its illustration, map thumbnail and car pictures show in the screenshot.
  - **List:** the skill does not detect Uber's two-across cards as a list, so the list rows Curbline has (1152 px wide, two cells) have nothing to agree with.
  - **Data state:** Uber's account had no upcoming ride (an empty-state card), while Maya has two. Curbline's page therefore holds more text inside cards, and the 5th-percentile left edge of the text ("content starts at") falls on card text (203) instead of the headings (64).
- **`trip`, content starts at 315 vs 104 and content width 268 vs 651.** Both pages are one centred 650 px column with a back button at the left (see the pictures). On Uber's page the back button's text is among the leftmost 5% of its few text lines, and its route lines run long. Curbline's page has more short lines, so the 5th and 95th percentiles fall inside the column.
- **`schedule`, content width 301 vs 510:** Uber's "From …" and "To …" labels on the map are page elements, so its text reaches into the map; Curbline draws those labels on its canvas map, so only the panel's text counts.
- **`choose`, picture share 43% vs 52%, list row height 123 vs 130:** Uber's map column is wider (640 vs 604 px) and its car pictures are larger; Curbline's chosen row also holds the fare breakdown and the price hold, which Uber shows only after sign-in.
- **All pairs, top bar 64 vs 60 px:** Curbline's bar has a 4 px underline for the current section inside its height.

## How it was measured

```sh
# from the repository root; DIR holds the signed-in pages saved as MHTML, outside the repository
python3 apps/curbline/scripts/layout-measure.py --signed-in DIR
python3 apps/curbline/scripts/layout-measure.py --reference --signed-in DIR   # also re-measures the live pages
```

[`scripts/layout-measure.py`](../../scripts/layout-measure.py) starts Curbline on the shared Web Host, opens its access link once so every page is measured in that session, puts each page in the state above, evaluates the skill's `FACTS` and saves its picture with the skill's own `load`, `shoot` and `shot_name`, then runs `layout_compare.py`. The skill measures pages by URL; the booking pair's state, a pickup being typed with the suggestions open, has no URL of its own on either side, so it is reached with Playwright steps, as the skill describes for a form state. Each page's steps are recorded under `state` in [`reference.json`](reference.json) and [`candidate.json`](candidate.json). Without `--reference` the committed live references are kept.

- **App commit:** `76f948799d61c9ca8204b9e25f961984f26cb9df`; the App's code, GUI and data files as committed (only README text edited after).
- **Host and browser:** the shared Web Host (`runtime/web/server.cjs`, runtime 1.6.0), sandbox profile; Playwright 1.56.0 for Python with its Chromium 141.0.7390.37, headless.
- **Viewport:** 1280 × 900, device scale 1, the desktop viewport of the GUI evidence. Settle time 2500 ms after load and after typing.
- **Run:** the household pack (`examples/packs/household`, New York) at 2026-12-03 19:00 America/New_York, Maya's account. Booking trip: Garfield Pl & 7th Ave (Park Slope) to JFK Terminal 8, Friday, December 4, 6:00 AM.
- **Live references (`book`, `schedule`, `choose`):** pages of m.uber.com, signed out, measured 2026-12-02. The trip is JFK Terminal 4 to 30 Rockefeller Plaza, the nearest real match to Curbline's airport ride; the page URLs carry only those two public places. Uber's own cookie notice was dismissed with its **Got it** button. The browser reports a Midtown Manhattan location so Uber's map shows the trip's city.
- **Signed-in references (`trips`, `trip`):** riders.uber.com pages saved as MHTML ("Save as, Webpage, Single File") on 2026-12-05 from the contributor's own Uber account, with its trip history: the Trips page and one completed ride's page. As the skill requires, the MHTML files are not committed; they are kept on the contributor's machine. The pages were saved with Chrome's page translation on, so their wording is partly translated. The layout facts measure structure, not wording.
- **Masking:** after the facts of a signed-in page are measured, every text line and every picture (the map included) is blurred before its screenshot is taken, so no name, address, route, date or price of that account appears in [`shots-ref/`](shots-ref/) or the report. `reference.json` names these pages by file name only (`file://trips.mhtml`, `file://trip-detail.mhtml`), and records `masked` for them.
- **Full-length panels (`trips`, `trip`, both sides):** Uber's signed-in pages keep their content in a panel that scrolls inside a window-high frame, so only the first screen would be measured. The `unroll` step lays such panels out at full length before measuring, on Uber's page and on Curbline's alike, as the GUI evidence capture does for Curbline's panels.
- **Pictures:** [`shots-ref/`](shots-ref/) and [`shots-app/`](shots-app/), the first 2400 px of each page at the window's width, as the skill saves them.

## Pages with no original to measure (N/A)

These Uber pages need an account state the contributor does not have, a real booking, or do not exist on Uber's website. The skill's rule is N/A with the reason, not a substitute page; the help articles in [`../gui/reference/pages/`](../gui/reference/pages/) support manual review only. They are omitted from both measurement lists. Lyft's web booking (ride.lyft.com) asks for a phone number before any page, so no Lyft page is measured.

| Curbline page | Uber page | Why N/A |
| :-- | :-- | :-- |
| Get a ride with nothing typed (`/`) | m.uber.com/go/home, empty | Measured, but the skill leaves it unscored: Uber's empty form has no content column, card grid or list (only placeholders), so the pair could never be scored. The booking pair uses the same page with a pickup being typed instead. |
| Confirm your reservation (`/confirm`) | Request / Reserve with payment | Reaching it books a real ride on the account. |
| Trip detail of an upcoming ride, change, flight, share, cancel (`/trips/<ride>`, `/change`, `/flight`, `/share`, `/cancel`) | A reserved trip's details, Edit, Cancel, Share | Needs a real upcoming reservation; the contributor's account had none (its Trips page shows the empty upcoming card). |
| Receipt and help (`/trips/<ride>/receipt`, `/help`) | A past trip's receipt and help | Not part of this round's request (Trips, trip detail and Activity). They open from the completed trip's page, which is the `trip` pair; they can be saved and measured the same way if wanted. |
| Activity (`/activity`) | None | Uber's website has no Activity or notifications page: its account menu has Help, Wallet, Trips, Manage account and Promotions. In Uber's app, "Activity" is the trips list, which the `trips` pair covers. |
