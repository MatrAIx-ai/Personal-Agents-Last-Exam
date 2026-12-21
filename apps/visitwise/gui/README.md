# Visitwise web GUI

The reviewer-facing web interface of Visitwise, a doctor search and booking App for Los Angeles County. Its pages
are laid out like Zocdoc's, with Visitwise's own brand, words, pictures and data. Plain JavaScript ES modules, one
stylesheet and SVG files: no build step, no dependencies, no remote fetches. It runs on the shared PALE Web Host
(`runtime/web/server.cjs`), which serves these files and passes every business call to the Agent MCP tools
(`agent-mcp-bridge`). The GUI holds no business data: every page reads the App when it opens or reloads, and every
change is a `visitwise.*` tool call. The one exception is the booking form, which draws itself again from the reads
it already holds when a reason or a way to pay is chosen; nothing is written until Book, and the App checks the
booking then.

## Running it

To look at the evaluation household (seed 1, which the layout comparison and the test sequences use), run from the
repository root:

```sh
node apps/visitwise/gui/serve.cjs
```

It starts the public Web Host (`node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json
--profile sandbox`, on a new run in a new folder under the system's temporary folder), loads `seeds/seed-1.json`
through the Infra MCP on the same run (`env.snapshot`, then `env.load_seed` with `fixtures/binding.json` and
`fixtures/policies.json`), closes the Infra connection and prints:

```text
Loaded apps/visitwise/seeds/seed-1.json into run vw-review-… (state in /tmp/visitwise-review-…).
Open http://127.0.0.1:PORT/#access=…
```

Open that link. `--seed minimal` (or a seed file), `--run`, `--state-dir` and `--port` are optional; the run must be
new. Ctrl-C stops the Host.

The Host alone, on a new run, starts from `fixtures/minimal.json`:

```sh
node runtime/web/server.cjs --app visitwise --registry visitwise.registry.json --run vw-dev \
  --state-dir /tmp/visitwise-web-state --profile sandbox
```

Either way the Host listens on 127.0.0.1 only. The page needs the access link once; after that a session cookie
and a CSRF token protect `/api/call`.

## Host requirements

- A registry with Visitwise 1.0.0 and Mail 1.3.0 (Mail is a required dependency). `visitwise.registry.json` at the
  repository root is that registry; Core only accepts package paths inside the registry's own folder.
- `contribution/gui.json` `pale.web`: page `gui/index.html`, controller `gui/app.js` (served as `/app.js`), style
  `gui/style.css` (`/style.css`), icon `gui/public/favicon.svg`, root `gui` (serves `/src/*.js`), public
  `gui/public` (serves `/icons/*.svg`, `/backdrop-results.svg` and the provider photos `/photos/*.webp`), and `spa: true`, so every path without an
  extension serves `index.html`.
- The Host's CSP is `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:`. Every style is
  a class in `style.css`, with no inline style. The no-photo picture, practice and carrier marks and maps are SVG
  elements built in code. Icons are files in `public/icons/`; provider photos are files in `public/photos/`.
- Each call costs about 0.8 s through the Host on seed 1 (0.7 s on an earlier, smaller seed 1): Core takes about
  0.45 s of it, and the Host lists the tools before every call. The Host serves one call at a time, so `src/bridge.js` queues them and reads sent together
  finish no sooner. Pages therefore make as few calls as they can (see the table in
  [`../evidence/layout/README.md`](../evidence/layout/README.md)), and nothing calls the App per keystroke: search
  suggestions filter the catalog in the page, dates and filters apply on a button, and an answer on the booking
  form updates the form without a call.
- The App's clock comes from `household.get` (`virtual_now`, and `today`, its local date), which every page reads
  once. The top bars show it as "Simulated time"; nothing reads the browser's clock.

## Pages

Routes are the paths of `contribution/gui.json`. All page state is in the URL, so reload, back/forward and a direct
visit rebuild the same page.

| Route | Path | Page |
| --- | --- | --- |
| `vw-home` | `/` | The hero with the care, ZIP and plan search bar, an in-person or video toggle, carrier tiles with "Choose your plan", two carousels (best rated, soonest open), popular specialties, how booking works (three steps, each with a working link), the household's next visits and saved clinicians, a band for practices (its button disabled: later version), clinicians by city (`household.get` `metro.cities`, each a search near the city's ZIP) and common visit reasons of the four largest specialties |
| `vw-results` | `/search?specialty=…&reason=…&q=…&zip=…&radius=…&plan=…&patient=…&type=…&lang=…&gender=…&new=1&from=…&to=…&sort=…&page=…` | Filter chips (Dates with "Only this day", visit reason, specialty, distance, visit type, more filters, sort), provider rows with a 13-day grid of open-slot counts and More, a map with numbered pins (hovering a row lights its pin; a pin scrolls to its row), and a pager with gap marks ("1 2 3 … 5"). The language filter offers the search's `language_options` (each spoken language with its clinician count, so no option finds nobody) |
| `vw-provider` | `/doctor/<provider_id>?back=…&reason=…&plan=…&patient=…&np=new\|returning&loc=…&from=…&day=…&rsort=…&rpage=…` | The profile sheet over a dimmed picture of a results page (see Design). The live top bar is not shown while the sheet is open. It shows the header row (Share copies the link; Save), the rating box, tabs, highlights and the booking card. In the card are the visit reason, the plan or self-pay, new or returning, the location, a two-week day grid with earlier and later weeks, the picked day's times, and "See every open time". Below are About, the plan check, accepted plans, visit reasons, locations with a map, and reviews with sub-ratings, sort and pages. Escape, the scrim and "Back to results" return to the search it came from (`back`), or to the provider's own specialty near the home ZIP on a direct visit |
| `vw-specialties` | `/specialties` | Every specialty of the package catalogue A to Z in four columns (18 rows each for the 72 of seed shape v2), with the seed's provider counts |
| `vw-specialty` | `/specialties/<specialty_id>?plan=…&patient=…&page=…` | "N Pediatricians you can book in Westside, Los Angeles": carrier tiles and plan picker, rows with an "Accepts A, B, C + N more" line (search `accepts`; the link opens the profile's plans) and a 7-day grid and More, or, for a clinician with no time this week, one "Next available <date>" button (search `include_later`, `next_available`), a map, a pager, places and visit reasons |
| `vw-book` | `/book/<hold_id>?reason=…&patient=…&plan=…\|pay=self&cov=…&a.<question>=…&back=…` | The hold (an active one comes with `household.get`; any other is read with `visitwise.holds.get`), then five steps: reason, patient, payment (plans on file marked active or in network on the visit date, or self-pay), the practice's questions, and review. Each answer updates the count of answers and the Book button at once. "Book this visit" says in words what is still missing; "Let this time go" releases the hold. The bar above the steps follows the hold's status and its `slot_unavailable_reason`: active ("held for you until 9:10 AM (simulated time)"); active but no longer bookable (it says why: someone else took the time, or the practice blocked it; with the App's three alternatives, each held with one click with the choices kept); expired or released ("Hold it again" while the time is open, or the alternatives if it was taken or blocked since); booked ("See the visit"). An unknown hold id is a not-found page |
| `vw-appointments` | `/appointments?tab=upcoming\|past\|saved` | Visits grouped by patient with status chips, and the saved clinicians |
| `vw-appointment` | `/appointments/<appointment_id>[?booked=1]` | One visit: facts, intake answers, history in words (the App's `label` and `by_label`: "Reminder sent by Visitwise", "Booked by Hui Lin (you)"), notices, the provider, a map, the practice and its policy; a plan the practice stopped taking after booking is said in the facts; `?booked=1` adds the confirmation |

**Deep links.** A booking notice links to `{app_id: "visitwise", route_id: "vw-appointments", object_id: <appointment
id>}`. `/open?app_id=visitwise&route_id=…&object_id=…` opens any route id of `gui.json`. For example,
`vw-appointments` with an id opens that appointment, and without one opens the list; `vw-book` with a hold id opens
that hold's booking page. `/appointments?object_id=<id>`
works too. Both replace the address with the canonical path. A link that names another App or an unknown route
shows "Page not found". The header still reads the household on that page, so the account menu shows the holder's
first name and the clock the simulated time.

## How writes and errors behave

- **Versions and retries.** Each form keeps the Core version observed when it rendered and sends it as
  `expected_version`, with a `request_id` that an unchanged retry reuses. After a lost reply, Retry gets Core's
  stored receipt, so nothing is applied twice. A booking whose receipt comes back as `duplicate` opens the
  appointment with "nothing was booked twice".
- **Conflicts.** `stale_version` shows "Changed elsewhere" with "Reload and review". Nothing is ever silently
  overwritten.
- **Booking errors.** Every `appointments.book` error has its own message and the control that fixes it:
  - `slot_unavailable` says why, from the message's `Reason: <code>.` (someone else took the time, the practice
    blocked it, it has started; with no reason, that the time is no longer available), and lists up to three times
    parsed from its `Alternatives: [...]`, each held with one click. An empty list says there is no open time in 14
    days.
  - `hold_expired` offers "Hold this time again".
  - `not_found` is told apart by its message: a hold not on record, a hold already booked ("See the visit"), a hold
    let go ("Hold this time again"), a patient, a visit reason or a plan.
  - `invalid_visit_reason` has three cases: not offered, needs an in-person visit, or returning patients only.
  - `not_accepting_new_patients`.
  - `invalid_arguments`.
  - `coverage_inactive`, `coverage_required` and `out_of_network` each offer "Pay for this visit myself".
  - `invalid_intake_answer` and `intake_required` name the question.
  - `idempotency_conflict`.
- **Links the App refuses.** A search or specialty-page link that names a plan, specialty, visit reason or patient
  Visitwise does not have, or a ZIP outside Los Angeles County, opens a page that says which (`data-route="refused"`,
  the App's code in `data-code`), with ways to go on: choose your insurance, or the same search without the unknown
  part; for a ZIP, the same search near the home ZIP. Dates the App does not search (`invalid_date_range`, or dates
  not on the calendar) open a page with a link to the same search for the two weeks from today. These pages have no
  "Try again", which would ask for the same thing again; an unknown clinician, specialty, visit or hold in the path
  is the not-found page, as before. On a profile, a first day that is not on the calendar, or has passed, is today.
- **Other codes.** Every other App error code is shown in plain words where the action was taken, with the code in
  `data-code`.
- **Loading.** A bar moves along the top while a page or a change is on its way, and the page being replaced is
  dimmed. Both wait 150 ms, so quick renders don't flash.
- **Text.** All App text is inserted with `textContent`. The DOM helper drops null, undefined and false children.

## Not in v1

These controls are visible but disabled. Each has `aria-disabled="true"`, a role (`link`, `button` or
`menuitem`), the title "Coming in a later version", and an `aria-describedby` hint "Not available in this version.
Coming in a later version.":

- Help and For practices in the top bars (no milestone). The profile hides the top bar, so they are not on it.
- Directions under each practice location (no milestone).
- Household and insurance in the account menu (M3: insurance and patient changes), and Sign out (no milestone).
- Reschedule and Cancel visit on visits (M2).

Writing reviews, reminders, ICS export and practice-side events are not shown at all.

## Design

- **Brand.** Visitwise: a teal rounded square with a white V and a coral dot. The palette is deep teal (`#082f33`
  to `#1b8791`) with coral (`#ef7b5b`) accents, on white and a warm sand band. Open-slot cells are mint. No
  Zocdoc logo, color, picture or text is used.
- **Pictures.** A provider shows its published photo (`photo.src`, a small square WebP in `public/photos/`, written by
  SEED's `tools/build-photos.cjs`; nothing in that folder is edited by hand) in a circle, as an `img` whose `width`
  and `height` are the seed's `photo.width` and `photo.height`; the row, card or profile sets how large it shows. A provider whose listing
  has no photo (`photo: null`), and a photo that fails to load, shows the neutral no-photo picture: a grey head and
  shoulders outline in a grey circle, as listings show one. No portrait is drawn. A small camera badge marks a
  provider who offers video visits on result rows, cards and specialty rows.
- **Marks.** Practice and carrier marks are drawn from each record's `mark` (initials, shape, hue).
- **Maps.** Maps are drawn from the metro's slice (`src/meta.js` `SLICE_FOR_METRO`): `src/geo/la-county.js` for the
  county and its regions (`la-county`, `la-<region>`), `src/geo/la-westside.js` for a v1-shaped seed (both Census
  TIGER/Line, built by `tools/build-geo.cjs`). The order is: water background, land, water features, ZCTAs (shaded
  outside the slice; the county map has none at its scale), roads (freeways wider), then place labels. They pan by
  dragging and zoom with + and −. The first view is fitted to the pins once the map is in the page and has its
  size, and the page reports ready (`body[data-ready="true"]`) only after that (or after 4 s at most, if the map
  never gets a size). The fit leaves room around the pins for their fans, the zoom buttons and Re-center, so every
  pin is on the first view. Until the map is panned or zoomed it fits again when its box changes size; Re-center fits it again. A place or
  road label that would leave the map, or cover a pin, a control or another label, is not drawn; larger places
  and freeway shields come first. Pins that would overlap at the current view (one address, or addresses a few
  meters apart on a narrow map) stand side by side in a row just above their points, left to right by position and,
  at one address, in list order, each with a stem to a dot at its own address, so each number stays readable at
  every width and zoom. A row is kept inside the map. For assistive technology a map is a group named for what it shows ("Map of
  the 10 providers on this page"), holding a list of pin buttons ("1. Dr. …") in list order; the drawing itself is
  hidden. That order never changes: the pin of a hovered row, or a hovered or focused pin, is lifted by an
  `aria-hidden` copy in a top layer that takes no pointer events, so the page, screen-reader and Tab order stay the
  list order.
- **Profile backdrop.** As on the reference site, the profile sheet sits over one fixed, full-window picture of a
  results page, `public/backdrop-results.svg`, under a scrim. It is drawn for Visitwise: our header with an empty
  search bar, the filter chips, rows with portraits and mint day grids, and a map with pins. Data are drawn as
  bars, so it never shows a clinician who is not in the seed. It is one image, with no controls or page text,
  and is hidden from assistive technology.
- **Text formats.** Ratings show two decimals, as listings publish them ("4.72"), and a star row reads "Rated 4.72 of 5" to screen readers. A plan
  label shows the carrier once ("Sunmesa Health · HMO Bronze"). Languages are a label ("Languages: English,
  Spanish"). Practice size is a band ("Solo practice", "Practice of 2–5 clinicians", "Practice of 100+
  clinicians"), shown under the practice name in the profile's locations and left out when the record has none.
  A location line shows the mailing city, and the neighborhood only when the record has one that is not the city
  itself ("Venice", not "Venice, Venice"). The graduation band reads as a sentence: "Graduated from medical school
  in the 1990s" for a decade, "between 1990 and 1994" for five years. A date range inside a sentence reads as said
  ("from today, Nov 18, through Tue, Dec 1"; "between Wed, Nov 25, and Mon, Dec 7"). A label keeps the short form
  ("Today, Nov 18 – Tue, Dec 1").
- **Reviews.** On a seed of published listings (`seed_schema` v2) the score and count are the listing's ("4.72 · 342
  reviews"), and the list holds the reviews collected with it: "Showing 1–10 of 40 collected reviews (342 on the
  listing)". The control past the last collected page, "Show all 342 reviews", is shown disabled with its reason
  ("Visitwise has the 40 reviews saved with this listing, not the other 302"), which is also written under the list.
  Each review shows its own stars, the date as the listing shows it (`date_label`: "September 29, 2026" or "More
  than 1 year ago"), the author exactly as shown (`author_label`), "Confirmed patient" when `verified` (unless the
  author label already says so), "Video visit", and sub-ratings only where the record has them. On the synthetic v1
  seed the box counts ratings ("177 ratings" for `prv-0011` on seed 1) and its link the reviews in the list ("Read all
  24 reviews"). A review that is a rating only shows its stars, date and author: no sub-ratings, quote marks or empty
  paragraph. The rating box quotes a written review, a good one when the newest page has one, from the newest first
  page even when the list is paged or sorted, so the quote does not change as the list moves. Those views make one
  more `reviews.list` call.
- **About.** The profile's About section lists the listing's facts, each only when the record has it: specialties,
  credentials, board certifications, education and training, hospital affiliations, awards, languages, gender, the
  practice and the NPI number; a biography only when the record has one. The listing's own highlight badges come
  first among the highlights, exactly as stored (they are the listing's published facts, as a rating is, and the
  App's tools return the same titles); a badge about new patients or video visits gives way to the App's own line,
  which follows today's state. A discovery-only
  provider (seen on a search page only) says that its full listing was not collected.
- **Insurers.** The highlights' "Plans accepted" line is the App's `accepts` ("Accepts A, B, C + N more", linked to
  the plans). When `accepts.source` is `listing`, the plans section lists the insurers collected
  (`accepted_carriers`, with any plan names on file), says how many the listing names, and shows "Show all N
  insurers" disabled with the reason when `insurance_more_count` were not collected.
- **Reasons for an age.** A visit reason with `ages` says whom it is for under the profile's reason picker ("This
  reason is for a baby 1 month old, until 2 months.") and on the booking page's reason list. The hold carries the
  reason (`slots.hold` `visit_reason_id`); a hold or booking for a patient outside those ages is refused
  (`patient_not_eligible`), and the App's message is shown with its date in words and what to do next.
- **Where the data come from.** The notice strip, the footer and the profile's credit word the source by
  `household.get` `seed_schema`: v1 says the clinicians are invented; v2 says provider names, photos, practices,
  plans and ratings are as published on Zocdoc's public pages (saved December 2026), review texts are reworded, and
  open times are simulated (`src/meta.js` `DATA_NOTES`). That one attribution sentence (`LISTING_SOURCE`) is the only
  place the GUI names the site: attribution of real data, not branding (the wording audit allows the name there only).
- **Link footer.** Every page ends with five columns of links (Visitwise, Search for care, Top specialties from the
  catalogue, Your account, For practices), the data notes and a bottom bar. Each link opens a Visitwise page; one
  that v1 does not have (About, Help, Contact, Household and insurance, the practice links, Terms, Privacy,
  Accessibility) is shown disabled with the reason "Coming in a later version" (`docs/gui-standard.md`). On the
  profile the footer follows the sheet.
- **Narrow windows.** Every page fits a 390 px screen with no sideways scrolling, following the reference's phone
  layout. Below 1,500 px the app bar folds its links into a menu button; below 900 px the site bar does too. The menu
  holds only links that open a page, and at 390 px the App's clock. The app bar puts the search on a second row, and
  at 390 px the search's care field on its own line. The hero searches stack their fields with a full-width button,
  carrier tiles sit two per row, hero pictures and maps are hidden, the filter chips scroll sideways in one row and
  open their choices as a sheet from the bottom, and the profile drops its dimmed backdrop. At 390 px result and
  specialty rows show no day grid but one full-width button to the first open time ("Next opening today at
  9:10 AM", or "Next available Mon, Jan 11"), and the footer is one column. Checked at 390, 1280 and 1920 px.
- **Keyboard.** Every control shows a teal focus ring. A search field rings as a whole, label and box, in the hero
  and in the compact bar. Rows in menus and pickers draw their ring inside themselves, where the box cannot clip it.
  When a page redraws in place (a day picked on a profile, a reason chosen on the booking form), focus stays on the same
  control. A text box keeps its caret. If that control is gone, focus goes to the section heading, else to the main
  region, never to the top of the document.
- **Names read once.** A portrait or a carrier mark that sits next to its visible or screen-reader name is hidden
  from assistive technology, so the name is read once ("CobaltCare", not "CobaltCare CobaltCare"). A carrier mark
  that stands alone keeps its name.

## Files

- `index.html`, `app.js`: the document and the controller entry.
- `serve.cjs`: the reviewer command above (Host, seed load through Infra, access link). The Host does not run it.
- `src/router.js`: path routes, deep links, the loading state and the App's date.
- `src/bridge.js`: `/session` and `/api/call`, the call queue, catalog cache and versioned write forms.
- `src/shell.js`: the site and app top bars, the folding menu, account menu, clock, link footer, data notes and the sheet frame.
- `src/pages/*.js`: home, results, provider, specialties, book, appointments.
- `src/searchbar.js`: the search bar, suggestions and the plan picker.
- `src/parts.js`: shared rows, day grids, stars, facts and the save heart.
- `src/dialog.js`: modals, inline messages and the write helper.
- `src/map.js`, `src/avatar.js`, `src/marks.js`: maps, provider pictures and marks.
- `src/format.js`, `src/meta.js`: dates, times, numbers, labels and error messages.
- `src/geo/`: the map geometry, generated by `tools/build-geo.cjs`.
- `public/icons/*.svg`, `public/favicon.svg`: original icons (UI, 26 specialties, highlights, the hero art).
- `public/backdrop-results.svg`: the still results page behind the profile sheet.

## Wording

The names, labels and sentences are Visitwise's own; the layout follows Zocdoc, its words do not.
`../evidence/layout/wording-audit.py` (Python standard library, run with `python3 -I`) checks every GUI string
against the visible text of the Zocdoc archives, which stay outside the repository. With a third argument it also
checks the text the pages render, dumped by `rendered-text.py`. With a fourth, the seed file, it leaves out the
public facts the seed copies from the source as published (names, addresses, phones, specialty, visit reason,
carrier and plan labels, credentials, education, affiliations, certifications, awards and highlights); the rule
and the full field list are in the audit's header:

```sh
python3 -I apps/visitwise/evidence/layout/wording-audit.py <captures> apps/visitwise/gui [rendered.txt [seed.json]]
```

A string fails when it shares a run of 4 or more words with a reference page, or contains one of 47 distinctive
Zocdoc names and phrases. Two names are allowed in one text each (`ALLOWED_NAMES`, with the reasons): "Zocdoc" in
the data-source attribution sentence, and "Next available" as the text of the button to a clinician's first open date
after this week, a plain functional label that the 12-21 review names. In rendered text, the tail of a postal address (a place name, CA and a ZIP code) is set
aside as geography, and the report counts those tails. On the v2 dev seed 1 (220 pages: every specialty and its search,
every provider profile, every visit, a held time, unknown ids and refused links), both the GUI strings and the
rendered text are clean. The output is
`../evidence/layout/wording-audit.txt`.

## Checks

The browser tests are `../tests/browser/gui.test.cjs` (the sequences, picking records by query on any
seed) and `../tests/browser/support/sweep.cjs` (every control on every page, with accessibility checks). The layout
comparison, the App calls per page and the wording audit are in
[`../evidence/layout/`](../evidence/layout/README.md). The comparison runs in
`mcr.microsoft.com/playwright/python:v1.56.0-noble` with `--network host`, which only lets the container reach the
Host on 127.0.0.1; nothing is published:

```sh
apps/visitwise/evidence/layout/measure.sh 'http://127.0.0.1:PORT/#access=…' [PROVIDER_ID] [SPECIALTY_ID]
```
