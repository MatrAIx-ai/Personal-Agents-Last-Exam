# Rainshadow: layout comparison with the National Weather Service

Rainshadow's pages measured against the live pages of the one product they mirror, the National Weather Service's forecast site (forecast.weather.gov and the forecast offices' pages on weather.gov), with the repository's `gui-layout-compare` skill, `skills/env/skills/gui-layout-compare` at `main` 4d815e7 (unchanged since a53babc), in the same states and at the same window size on both sides. It is a layout result, not acceptance; it compares structure, not branding or pixels. Each pair is a screenshot pair of the GUI evidence, and [`../README.md`](../README.md#layout) gives each pair's score beside its screenshots and names the reference captures each pair uses.

| Run | Pairs counted | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960: the four product pairs | 4 of 4 | 0.83 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 1 of 1 | 0.98 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |
| gap pages laid out as NWS's point forecast, 1360x960: recorded, not counted | 2 | 0.94 | not counted | [`layout-compare-gaps.txt`](layout-compare-gaps.txt) |
| the same gap page on a phone, 390x844: recorded, not counted | 1 | 0.74 | not counted | [`layout-compare-phone-gaps.txt`](layout-compare-phone-gaps.txt) |
| fewer than 8 structures, 1360x960: recorded, not counted | 2 | 0.72 | not counted | [`layout-compare-under-8.txt`](layout-compare-under-8.txt) |

**What counts.** The average counts the four product pairs, the pages of Rainshadow's that have an NWS page of their own, each compared on at least 8 of the tool's 13 structures: W1 Places and preferences, `places` (10) beside an NWS office's page; W2 Forecast evidence, `place` (12) beside the point forecast and `table` (9) beside the tabular forecast; W3 Alerts, `alerts` (10) beside the office's hazard map. Their average is **0.83** (places 0.74, place 0.97, table 0.84, alerts 0.75). Recorded and not counted, as the review of 8 December asked: the two gap pages, air quality and a watch, which NWS has no page for and which are laid out as its point forecast (`air` 0.89 and `watch` 0.99, and `air` 0.74 on a phone, beside the point forecast); and, as before, the two pairs on which the tool compares fewer than 8 structures, the hourly graph beside NWS's graph page (7: neither page has list rows or columns) and the search answer beside NWS's (3: NWS's answer is a list of links, and on Rainshadow's, with three matches, the tool takes the banner, the menu and the search box for one bar and finds no content column). The phone run checks the layout at phone width; NWS's phone page is one column of panels, so the tool compares 6 structures there. The report pages show each counted pair side by side with its table; GitHub shows HTML as source, so open them from a checkout.

**Since the measurement of 3 December.** That run averaged the four product pairs at 0.85 (places 0.77, place 0.99, table 0.87, alerts 0.76). The pages were then rebuilt after the review: the banner, footer and type of NWS's pages, the point forecast's periods, pictures and map, the hourly graph, and Your places laid out as an office's page. The four pairs now average 0.83: Your places (0.74) has the office's middle column of rows and its row of pictures across the page, and keeps its two differences from the office's page, a top bar (NWS's office page is 990 px wide, too narrow for the tool's bar across 85 % of the window) and an earlier content start; the table's 24-hour blocks stay shorter than NWS's (card height 99 / 190).

## Pages

Every Rainshadow page has an address of its own, so each is measured by its address on the Host (`http://127.0.0.1:4317`), opened in the browser context of the access link. The reference pages are the live pages at the addresses listed; a reference page paired with several of Rainshadow's pages (the point forecast with `place`, `air` and `watch`; the office's page with `places` and `alerts`) was measured once. Times are UTC: the reference pages on 4 December 2026 from 02:33:51 to 02:35:25, Rainshadow's pages on 11 December 2026 from 01:37:30 to 01:38:39.

| Run | Name | Workflow | Score | Structures | Rainshadow's page (evidence step) | Reference page | Measured | Reference picture: window offsets |
| --- | --- | --- | ---: | ---: | --- | --- | --- | --- |
| computer | `places` | W1 | 0.74 | 10 | `/`, Your places as an office's page ([place 1](../README.md#seq-place)) | [NWS San Francisco Bay Area office](https://www.weather.gov/mtr/) | 02:34:38 | 0, 949 |
| computer | `place` | W2 | 0.97 | 12 | `/places/pl-marrowby`, Mom's house with its coastal flood advisory ([forecast 2](../README.md#seq-forecast)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), Coastal Flood Advisory in effect | 02:33:51 | 0, 960, 1505 |
| computer | `table` | W2 | 0.84 | 9 | `/places/pl-wren-lake/table` ([pages 3](../README.md#seq-pages)) | [NWS Tabular Forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=digital) | 02:34:25 | 0, 564 |
| computer | `alerts` | W3 | 0.75 | 10 | `/alerts` ([alert 1](../README.md#seq-alert)) | [NWS San Francisco Bay Area office](https://www.weather.gov/mtr/): its hazard map | 02:34:38 | 0, 949 |
| phone | `place` | W2 | 0.98 | 6 | `/places/pl-marrowby` ([phone 3](../README.md#seq-phone)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), on a phone | 02:35:12 | 0, 844, 1688 |
| gap, not counted | `air` | W2 (gap) | 0.89 | 12 | `/places/pl-wren-lake/air` ([pages 4](../README.md#seq-pages)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 02:33:51 | 0, 960, 1505 |
| gap, not counted | `watch` | W4 (gap) | 0.99 | 12 | `/watches/w-0029`, the fixture's watch “Saturday hike” ([watch 4](../README.md#seq-watch) shows a watch made during the run) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 02:33:51 | 0, 960, 1505 |
| gap on a phone, not counted | `air` | W2 (gap) | 0.74 | 7 | `/places/pl-wren-lake/air` ([phone 14](../README.md#seq-phone)) | the same page on a phone | 02:35:12 | 0, 844, 1688 |
| under 8 | `graph` | W2 | 0.86 | 7 | `/places/pl-wren-lake/graph` ([pages 1](../README.md#seq-pages)) | [NWS Hourly Weather Forecast Graph, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=graphical) | 02:34:15 | 0, 691 |
| under 8 | `search` | W1 | 0.57 | 3 | `/search?q=Quill` ([place 5](../README.md#seq-place)) | [NWS City, State / Zipcode Search, "Springfield"](https://forecast.weather.gov/zipcity.php?inputstring=Springfield) | 02:34:54 | 0, 429 |

The lowest rows and why the pages differ are in [`../README.md`](../README.md#layout). No page is marked as more alike another reference page than its own.

## What was measured, and how

- **App.** `rainshadow` 1.0.0, measured on the package whose digest without `evidence/` is `94f559e5d487b09f6bb50028d48f84ec493cdc1e10ad1e8601e0c2ea84d4e31f` (commit `0094475`). The pages (`gui/`), the fixture they show and the Web starter are unchanged since; only the evaluation dataset, its scripts and its tests changed after it, so the evidence sequences (see [`../README.md`](../README.md)) were recorded again on the current package and these measurements stand.
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`, as on `main` 4d815e7) on loopback, started with `node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317`, which serves a copy of the package on a fresh copy of the fixture.
- **Run and account** (synthetic): sandbox profile, `fixtures/minimal.json`, account `rainshadow-maya` (Maya Chen), clock 2026-11-20T20:00:00-07:00. The pages show each place's times in its own zone, whatever the browser's. Nothing is written: every page is only opened.
- **Rainshadow's browser.** `layout_facts.py` itself: Google Chrome for Testing 153.0.8010.12, headless, through Python Playwright 1.63.0 (`channel="chrome"`), device scale 1. At 390 px the tool keeps a desktop user agent; the App lays its pages out by the window's width.
- **The references' browser.** Chrome 156.0.8078.100 in the Claude desktop app 7.37095.0 (its built-in browser pane) on a Mac. The window was emulated at 1360x960, and at 390x844 for the phone run, where the pane posed as a touch phone (user agent Android 14, Pixel 8, Chrome 156 Mobile), as a phone sees NWS's pages.
- **Window sizes.** 1360x960, the viewport of the evidence sequences, and 390x844, that of the phone sequence; the same on both sides.
- **Settle.** 1200 ms, the tool's default, on both sides, after the tool's own load steps (`load()` in `layout_facts.py`): DOMContentLoaded, network idle (up to 20 s; every page reached it), fonts ready.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` at 4d815e7 on both sides; the copy run in the browser pane was checked against the file by its SHA-256 (`0f17f4cbbd8b95d7…`).

## Commands

Rainshadow's pages, by address (step 2):

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317      # in a second terminal; prints the access link
cd apps/rainshadow/evidence/layout
T=../../../../skills/env/skills/gui-layout-compare/scripts
A="http://127.0.0.1:4317/#access=…"; B=http://127.0.0.1:4317
python3 $T/layout_facts.py candidate.json --width 1360 --height 960 --shots shots-app --first "$A" \
  places=$B/ place=$B/places/pl-marrowby table=$B/places/pl-wren-lake/table alerts=$B/alerts
python3 $T/layout_facts.py candidate-phone.json --width 390 --height 844 --shots shots-app-phone --first "$A" place=$B/places/pl-marrowby
python3 $T/layout_facts.py candidate-gaps.json --width 1360 --height 960 --shots shots-app --first "$A" \
  air=$B/places/pl-wren-lake/air watch=$B/watches/w-0029
python3 $T/layout_facts.py candidate-phone-gaps.json --width 390 --height 844 --shots shots-app-phone --first "$A" air=$B/places/pl-wren-lake/air
python3 $T/layout_facts.py candidate-under-8.json --width 1360 --height 960 --shots shots-app-under-8 --first "$A" \
  graph=$B/places/pl-wren-lake/graph search="$B/search?q=Quill"
```

`--first` opens the access link once; every page then shares its browser context, as a person who followed the link and then an address would see it.

The reference pages (step 2), from any machine that can reach them:

```sh
SF="https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194"
python3 $T/layout_facts.py reference.json --width 1360 --height 960 --shots shots-ref \
  places=https://www.weather.gov/mtr/ place="$SF" table="$SF&unit=0&lg=english&FcstType=digital" air="$SF" \
  alerts=https://www.weather.gov/mtr/ watch="$SF"
python3 $T/layout_facts.py reference-phone.json --width 390 --height 844 --shots shots-ref-phone place="$SF" air="$SF"
python3 $T/layout_facts.py reference-under-8.json --width 1360 --height 960 --shots shots-ref-under-8 \
  graph="$SF&unit=0&lg=english&FcstType=graphical" search="https://forecast.weather.gov/zipcity.php?inputstring=Springfield"
```

The workspace that built this evidence cannot reach these sites, so the same steps ran in the browser pane instead: for each page the window size, the page loaded, network idle, fonts ready, 1200 ms, then `FACTS`, as `load()` and `measure()` do, once per page; a page paired with several of Rainshadow's carries the same facts under each name. The facts are in `reference.json`, `reference-phone.json` and `reference-under-8.json` with `measured_at` and the page title; when the gap pages were moved out of the counted runs on 11 December, the facts of `air` and `watch` were moved, unchanged, from `reference.json` into `reference-gaps.json`, and those of the phone's `air` from `reference-phone.json` into `reference-phone-gaps.json`. `layout_facts.py` keeps a desktop user agent at 390 px, while the phone references were measured as a phone sees them; to repeat the phone run, give the browser context a phone user agent and touch. The reference pictures are screenshots of the window at the offsets in the table above, stitched into the page's first 2400 px, which is what the tool's own picture covers. Before anything was saved, the NOAA and NWS emblems and the NWS wordmark in the banner, the Department of Commerce seal, the USA.gov logo, the social-media icons and the emblem inside the office's headline graphic were blurred.

Scores and report pages (step 3):

```sh
python3 $T/layout_compare.py reference.json candidate.json --title "Rainshadow beside the National Weather Service (1360x960): the four product pairs" --report report > layout-compare.txt
python3 $T/layout_compare.py reference.json candidate.json --json --no-report > layout-compare.json
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Rainshadow beside the National Weather Service on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --json --no-report > layout-compare-phone.json
python3 $T/layout_compare.py reference-gaps.json candidate-gaps.json --title "Gap pages laid out as NWS's point forecast, recorded and not counted (1360x960)" --no-report > layout-compare-gaps.txt
python3 $T/layout_compare.py reference-phone-gaps.json candidate-phone-gaps.json --title "Gap pages laid out as NWS's point forecast on a phone, recorded and not counted (390x844)" --no-report > layout-compare-phone-gaps.txt
python3 $T/layout_compare.py reference-under-8.json candidate-under-8.json --title "Pages on which the tool compares fewer than 8 of its 13 structures, recorded and not counted (1360x960)" --no-report > layout-compare-under-8.txt
```

## Pairs not measured (N/A)

They are left out of the measurement lists, as the skill asks, and [`../README.md`](../README.md) says so beside each of them.

- **NWS's product page** (`showsigwx.php`, the Coastal Flood Advisory, beside [alert 2](../README.md#seq-alert) and [phone 7](../README.md#seq-phone)) is one block of preformatted text. Measured live at 02:34:56 and, at phone width, 02:35:25 UTC on 4 December 2026 with the tool's `FACTS`, it has fewer than 12 runs of text below its banner, so the tool finds no content column, card grid or list on it: its facts are in [`na-reference.json`](na-reference.json). The alerts workflow is measured on its list (`alerts`); a notice, printed the same way, is not measured either.
- **NWS's answer to a search that finds nothing** ([place 4](../README.md#seq-place), [phone 12](../README.md#seq-phone)) holds one line; measured live on 2 December 2026, the tool found no content column on it.
- **NWS's Area Forecast Discussion** ([forecast 5](../README.md#seq-forecast)) is a text product's page, paired for its version links; Rainshadow shows an earlier issuance on its place page, measured as `place`.
- **Sections of pages measured whole**: the point forecast's first screen, its tiles and its detailed forecast beside the map (forecast 2, forecast 3; `place`), a point with no hazards (forecast 1, Phoenix; `place`), the graph page's first screen (pages 2; `graph`, under 8), the tabular forecast in °F (settings 2; `table`), the office's first screen and its hazard map (place 1, alert 1; `places`, `alerts`), the search answer's first screen (place 5; `search`, under 8), and the phone point page's first two screens (phone 3, phone 4; phone `place`).
- **Steps with no reference page**: the addresses (`routes`), the other steps of the sequences, the Task-like policy and the full-window dataset.

## Files

- `reference.json`, `reference-phone.json`, `reference-gaps.json`, `reference-phone-gaps.json`, `reference-under-8.json`: the reference pages' facts; `candidate.json`, `candidate-phone.json`, `candidate-gaps.json`, `candidate-phone-gaps.json`, `candidate-under-8.json`: Rainshadow's; `na-reference.json`: the facts of NWS's product page, which the tool cannot score.
- `layout-compare.txt`, `layout-compare.json`, `layout-compare-phone.txt`, `layout-compare-phone.json`, `layout-compare-gaps.txt`, `layout-compare-phone-gaps.txt`, `layout-compare-under-8.txt`: the scores, each structure's values and agreement.
- `report/`, `report-phone/`: the report pages with their pictures.
- `shots-ref/`, `shots-ref-phone/`, `shots-ref-under-8/`, `shots-app/`, `shots-app-phone/`, `shots-app-under-8/`: the pictures the facts files name.

No MHTML was saved: the references were measured live, and nothing of them is kept outside the repository. The facts files and the report pages hold the public pages' addresses and the loopback address of the local Host only, without its access token. The reference pages carry no personal data, and Rainshadow's pages show the fixture's synthetic account.
