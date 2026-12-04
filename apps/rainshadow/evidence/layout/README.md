# Rainshadow: layout comparison with the National Weather Service

Rainshadow's pages measured against the live pages of the one product they mirror, the National Weather Service's forecast site (forecast.weather.gov and the forecast offices' pages on weather.gov), with the repository's `gui-layout-compare` skill, `skills/env/skills/gui-layout-compare` at `main` 4d815e7 (unchanged since a53babc), in the same states and at the same window size on both sides. It is a layout result, not acceptance; it compares structure, not branding or pixels. Each pair is a screenshot pair of the GUI evidence, and [`../README.md`](../README.md#layout) gives each pair's score beside its screenshots and names the reference captures each pair uses.

| Run | Pairs scored | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960 | 6 of 6 | 0.88 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 2 of 2 | 0.88 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |
| fewer than 8 structures, 1360x960: recorded, not counted | 2 | 0.48 | not counted (the tool's verdict on the two: fail) | [`layout-compare-under-8.txt`](layout-compare-under-8.txt) |

**What counts.** The computer run counts only pairs on which the tool compares at least 8 of its 13 structures, and every workflow has at least one: W1 Places and preferences, `places` (10); W2 Forecast evidence, `place` (12), `table` (9) and `air` (12); W3 Alerts, `alerts` (10); W4 Watches and notices, `watch` (12). Air quality and watches have no page of NWS's (gaps, named in [`../README.md`](../README.md#product)), so those two pages, laid out as NWS's point forecast, are measured against it. Two pairs compare fewer structures and are recorded, not counted: the hourly graph beside NWS's graph page (7: neither page has list rows or columns) and the search answer beside NWS's (3: NWS's answer is a list of links, and on Rainshadow's, with three matches, the tool takes the banner, the menu and the search box for one 300 px bar and finds no content column). The phone run checks the layout at phone width; NWS's phone page is one column of panels, so the tool compares 6 and 7 structures there, and it is not one of the per-workflow pairs. The report pages show each pair side by side with its table; GitHub shows HTML as source, so open them from a checkout.

## Pages

Every Rainshadow page has an address of its own, so each is measured by its address on the Host (`http://127.0.0.1:4317`), opened in the browser context of the access link. The reference pages are the live pages at the addresses listed; a reference page paired with several of Rainshadow's pages (the point forecast with `place`, `air` and `watch`; the office's page with `places` and `alerts`) was measured once. Times are UTC, 4 December 2026: the reference pages from 02:33:51 to 02:35:25, Rainshadow's pages from 03:45:51 to 03:46:51.

| Run | Name | Workflow | Score | Structures | Rainshadow's page (evidence step) | Reference page | Measured | Reference picture: window offsets |
| --- | --- | --- | ---: | ---: | --- | --- | --- | --- |
| computer | `places` | W1 | 0.77 | 10 | `/`, Your places ([place 1](../README.md#seq-place)) | [NWS San Francisco Bay Area office](https://www.weather.gov/mtr/) | 02:34:38 | 0, 949 |
| computer | `place` | W2 | 0.99 | 12 | `/places/pl-marrowby`, Mom's house with its coastal flood advisory ([forecast 2](../README.md#seq-forecast)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), Coastal Flood Advisory in effect | 02:33:51 | 0, 960, 1505 |
| computer | `table` | W2 | 0.87 | 9 | `/places/pl-wren-lake/table` ([pages 3](../README.md#seq-pages)) | [NWS Tabular Forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=digital) | 02:34:25 | 0, 564 |
| computer | `air` | W2 (gap) | 0.88 | 12 | `/places/pl-wren-lake/air` ([pages 4](../README.md#seq-pages)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 02:33:51 | 0, 960, 1505 |
| computer | `alerts` | W3 | 0.76 | 10 | `/alerts` ([alert 1](../README.md#seq-alert)) | [NWS San Francisco Bay Area office](https://www.weather.gov/mtr/): its hazard map | 02:34:38 | 0, 949 |
| computer | `watch` | W4 (gap) | 1.00 | 12 | `/watches/w-0029`, the fixture's watch “Saturday hike” ([watch 4](../README.md#seq-watch) shows a watch made during the run) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 02:33:51 | 0, 960, 1505 |
| phone | `place` | W2 | 1.00 | 6 | `/places/pl-marrowby` ([phone 3](../README.md#seq-phone)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), on a phone | 02:35:12 | 0, 844, 1688 |
| phone | `air` | W2 (gap) | 0.76 | 7 | `/places/pl-wren-lake/air` ([phone 14](../README.md#seq-phone)) | the same page on a phone | 02:35:12 | 0, 844, 1688 |
| under 8 | `graph` | W2 | 0.83 | 7 | `/places/pl-wren-lake/graph` ([pages 1](../README.md#seq-pages)) | [NWS Hourly Weather Forecast Graph, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=graphical) | 02:34:15 | 0, 691 |
| under 8 | `search` | W1 | 0.14 | 3 | `/search?q=Quill` ([place 5](../README.md#seq-place)) | [NWS City, State / Zipcode Search, "Springfield"](https://forecast.weather.gov/zipcity.php?inputstring=Springfield) | 02:34:54 | 0, 429 |

The lowest rows and why the pages differ are in [`../README.md`](../README.md#layout). No page is marked as more alike another reference page than its own.

## What was measured, and how

- **App.** `rainshadow` 1.0.0 at commit `b07649d8032e4cd1d1ac299035b61ae8845afbc9`; package digest without `evidence/` `773cbec113d39811843098a644fa67a74a1c69010f2f47f76e7b26e9bff76648`, the same package as the evidence sequences.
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
  places=$B/ place=$B/places/pl-marrowby table=$B/places/pl-wren-lake/table air=$B/places/pl-wren-lake/air \
  alerts=$B/alerts watch=$B/watches/w-0029
python3 $T/layout_facts.py candidate-phone.json --width 390 --height 844 --shots shots-app-phone --first "$A" \
  place=$B/places/pl-marrowby air=$B/places/pl-wren-lake/air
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

The workspace that built this evidence cannot reach these sites, so the same steps ran in the browser pane instead: for each page the window size, the page loaded, network idle, fonts ready, 1200 ms, then `FACTS`, as `load()` and `measure()` do, once per page; a page paired with several of Rainshadow's carries the same facts under each name. The facts are in `reference.json`, `reference-phone.json` and `reference-under-8.json` with `measured_at` and the page title. `layout_facts.py` keeps a desktop user agent at 390 px, while the phone references were measured as a phone sees them; to repeat the phone run, give the browser context a phone user agent and touch. The reference pictures are screenshots of the window at the offsets in the table above, stitched into the page's first 2400 px, which is what the tool's own picture covers. Before anything was saved, the NOAA and NWS emblems and the NWS wordmark in the banner, the Department of Commerce seal, the USA.gov logo, the social-media icons and the emblem inside the office's headline graphic were blurred.

Scores and report pages (step 3):

```sh
python3 $T/layout_compare.py reference.json candidate.json --title "Rainshadow beside the National Weather Service (1360x960)" --report report > layout-compare.txt
python3 $T/layout_compare.py reference.json candidate.json --json --no-report > layout-compare.json
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Rainshadow beside the National Weather Service on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --json --no-report > layout-compare-phone.json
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

- `reference.json`, `reference-phone.json`, `reference-under-8.json`: the reference pages' facts; `candidate.json`, `candidate-phone.json`, `candidate-under-8.json`: Rainshadow's; `na-reference.json`: the facts of NWS's product page, which the tool cannot score.
- `layout-compare.txt`, `layout-compare.json`, `layout-compare-phone.txt`, `layout-compare-phone.json`, `layout-compare-under-8.txt`: the scores, each structure's values and agreement.
- `report/`, `report-phone/`: the report pages with their pictures.
- `shots-ref/`, `shots-ref-phone/`, `shots-ref-under-8/`, `shots-app/`, `shots-app-phone/`, `shots-app-under-8/`: the pictures the facts files name.

No MHTML was saved: the references were measured live, and nothing of them is kept outside the repository. The facts files and the report pages hold the public pages' addresses and the loopback address of the local Host only, without its access token. The reference pages carry no personal data, and Rainshadow's pages show the fixture's synthetic account.
