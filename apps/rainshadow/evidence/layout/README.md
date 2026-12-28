# Rainshadow: layout comparison with the National Weather Service

Rainshadow's pages measured against the live pages of the one product they mirror, the National Weather Service's site (weather.gov and forecast.weather.gov), with the repository's `gui-layout-compare` skill, `skills/env/skills/gui-layout-compare` at `main` 43bb3f3 (unchanged since a53babc), in the same states and at the same window size on both sides. It is a layout result, not acceptance; it compares structure, not branding or pixels. Each pair is a screenshot pair of the GUI evidence, and [`../README.md`](../README.md#layout) gives each pair's score beside its screenshots and names the reference captures each pair uses.

| Run | Pairs counted | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960: the three product pairs | 3 of 3 | 0.91 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 1 of 1 | 0.83 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |
| gap pages laid out as NWS's point forecast, 1360x960: recorded, not counted | 2 | 0.79 | not counted | [`layout-compare-gaps.txt`](layout-compare-gaps.txt) |
| the same gap page on a phone, 390x844: recorded, not counted | 1 | 0.77 | not counted | [`layout-compare-phone-gaps.txt`](layout-compare-phone-gaps.txt) |
| fewer than 8 structures, 1360x960: recorded, not counted | 7 | 0.66 | not counted | [`layout-compare-under-8.txt`](layout-compare-under-8.txt) |

**What counts.** The average counts the pairs of pages that NWS has a page for and that the tool compares on at least 8 of its 13 structures: `office` (9) beside weather.gov/mtr, `place` (12) beside the point forecast and `table` (9) beside the tabular forecast. Their average is **0.91** (office 0.90, place 0.91, table 0.92). Recorded and not counted, as the review of 8 December asked, are the two gap pages, air quality and a watch, which NWS has no page for and which are laid out as its point forecast (`air` 0.59 and `watch` 0.98, and `air` 0.77 on a phone), and the seven pairs on which the tool compares fewer than 8 structures. Four of the seven are the same kind of page on both sides: the front page (`home` 0.95, 3 structures: both are a map in one column, with no bar, rail, card or row the tool can find), the station's three days of reports (`history` 0.97, 6), the hourly graph (`graph` 0.99, 7) and the answer to a search (`search` 0.45, 3: NWS's has a blue band in place of the site's banner). On the other three, weather.gov has a page of links to other sites, and Rainshadow shows the records themselves in a table, with the same links or the reason they are missing below it: `maps` 0.47, `alerts` 0.40, `current` 0.40; the tool notes for them that another reference page has more of their structure. The phone run checks the layout at phone width; NWS's phone page is one column of panels, so the tool compares 6 structures there. The report pages show each counted pair side by side with its table; GitHub shows HTML as source, so open them from a checkout.

**Since the previous measurement.** That run averaged four product pairs at 0.75: places 0.66, place 0.99, table 0.80, alerts 0.55. Two of them were pages of Rainshadow's laid out as an office's page, the saved places and the alerts. After the review of 27 December an office has a page of its own, the saved places have moved to My Rainshadow, which has no NWS page to be measured against, and the alerts page follows weather.gov/alerts. `place` (0.91) is lower than before (0.99): the right-hand column now has three blocks, the map, About this Forecast and Additional Resources, whose middle height is the map's (418 px, 243 before; 191 on NWS's page), and with the small pictures of Additional Resources more of the page is picture (17 %, 4 % before and on NWS's page). `table` (0.92) is higher: its element boxes have NWS's three groups. `history` was not measured before.

## Pages

Every Rainshadow page has an address of its own, so each is measured by its address on the Host (`http://127.0.0.1:4317`), opened in the browser context of the access link. The reference pages are the live pages at the addresses listed, measured on 4 December 2026 for the pages of the earlier rounds and on 28 December (UTC; the evening of 27 December in California) for the pages new in this one; times are UTC. The point forecast is paired with `place`, `air` and `watch`; it was measured once and its facts are used for each.

| Run | Name | Workflow | Score | Structures | Rainshadow's page (evidence step) | Reference page | Measured | Reference picture: window offsets |
| --- | --- | --- | ---: | ---: | --- | --- | --- | --- |
| computer | `office` | the site; W3 | 0.90 | 9 | `/mtr`, the San Francisco Bay Area office ([office 1](../README.md#seq-office)) | [NWS San Francisco Bay Area office](https://www.weather.gov/mtr/) | 4 Dec 02:34:38 | 0, 949 |
| computer | `place` | W2 | 0.91 | 12 | `/places/pl-san-francisco-airport`, San Francisco Airport's point forecast (the page of [forecast 1](../README.md#seq-forecast), for the reference's own city) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), Coastal Flood Advisory in effect | 4 Dec 02:33:51 | 0, 960, 1505 |
| computer | `table` | W2 | 0.92 | 9 | `/places/pl-san-francisco-airport/table` (the page of [pages 3](../README.md#seq-pages)) | [NWS Tabular Forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=digital) | 4 Dec 02:34:25 | 0, 564 |
| phone | `place` | W2 | 0.83 | 6 | `/places/pl-san-francisco-airport` (the page of [phone 1](../README.md#seq-phone)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), on a phone | 4 Dec 02:35:12 | 0, 844, 1688 |
| gap, not counted | `air` | W2 (gap) | 0.59 | 12 | `/places/pl-oakland-airport/air` ([pages 5](../README.md#seq-pages)) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 4 Dec 02:33:51 | 0, 960, 1505 |
| gap, not counted | `watch` | W4 (gap) | 0.98 | 12 | `/watches/w-0034`, the account's open watch "Mom's walk" (the page of [watch 1](../README.md#seq-watch), whose watch is made during the run) | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 4 Dec 02:33:51 | 0, 960, 1505 |
| gap on a phone, not counted | `air` | W2 (gap) | 0.77 | 7 | `/places/pl-oakland-airport/air` | the same page on a phone | 4 Dec 02:35:12 | 0, 844, 1688 |
| under 8 | `home` | the site; W3 | 0.95 | 3 | `/`, the front page ([home 1](../README.md#seq-home)) | [weather.gov](https://www.weather.gov/) | 28 Dec 03:20:52 | 0, 485 |
| under 8 | `history` | W2 | 0.97 | 6 | `/places/pl-oakland-airport/history` ([pages 4](../README.md#seq-pages)) | [NWS observations for the past three days, KOAK](https://forecast.weather.gov/data/obhistory/KOAK.html) | 28 Dec 03:21:50 | 0, 960 |
| under 8 | `graph` | W2 | 0.99 | 7 | `/places/pl-san-francisco-airport/graph` (the page of [pages 1](../README.md#seq-pages)) | [NWS Hourly Weather Forecast Graph, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=graphical) | 4 Dec 02:34:15 | 0, 691 |
| under 8 | `search` | W1 | 0.45 | 3 | `/search?q=Airport` ([home 5](../README.md#seq-home)) | [NWS City, State / Zipcode Search, "Springfield"](https://forecast.weather.gov/zipcity.php?inputstring=Springfield) | 4 Dec 02:34:54 | 0, 429 |
| under 8 | `maps` | the site | 0.47 | 6 | `/forecast/graphical` ([site 3](../README.md#seq-site)) | [NWS National Forecast Maps](https://www.weather.gov/forecastmaps/) | 28 Dec 03:20:50 | 0, 880 |
| under 8 | `alerts` | W3 | 0.40 | 5 | `/alerts` (the page of [alert 1](../README.md#seq-alert), without a state chosen) | [NWS Active Alerts](https://www.weather.gov/alerts) | 28 Dec 03:20:32 | 0 |
| under 8 | `current` | the site | 0.40 | 5 | `/current` ([site 2](../README.md#seq-site)) | [NWS Current Conditions](https://www.weather.gov/current) | 28 Dec 03:20:33 | 0 |

The lowest rows and why the pages differ are in [`../README.md`](../README.md#layout).

## What was measured, and how

- **App.** `rainshadow` 1.0.0, measured on the package whose digest without `evidence/` is `4157c6945bfb9423aeb43c7988899c46d96566985dfc5154c8609a899a2947ff`, the package the evidence sequences show (see [`../README.md`](../README.md)).
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`) on loopback, started with `node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317`, which serves a copy of the package on a fresh copy of the default seed.
- **Run and account**: sandbox profile, the default seed `datasets/full-window/seeds/2026-12.json` (real records; the account `rainshadow-maya` is synthetic), clock 2026-12-17T20:00:00-07:00. The pages show each place's times in its own zone, whatever the browser's. Nothing is written: every page is only opened.
- **Rainshadow's browser.** `layout_facts.py` itself: Google Chrome for Testing 158.0.8127.107, headless, through Python Playwright 1.63.0 (`channel="chrome"`), device scale 1. At 390 px the tool keeps a desktop user agent; the App lays its pages out by the window's width.
- **The references' browser.** Chrome 156 in the Claude desktop app (its built-in browser pane) on a Mac: 156.0.8078.100 on 4 December, 156.0.8078.159 on 28 December (UTC). The window was emulated at 1360x960, and at 390x844 for the phone run, where the pane posed as a touch phone (user agent Android 14, Pixel 8, Chrome 156 Mobile), as a phone sees NWS's pages.
- **Window sizes.** 1360x960, the viewport of the evidence sequences, and 390x844, that of the phone sequence; the same on both sides.
- **Settle.** 1200 ms, the tool's default, on both sides, after the tool's own load steps (`load()` in `layout_facts.py`): DOMContentLoaded, network idle, fonts ready.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` at 43bb3f3 on both sides; the copy run in the browser pane was checked against the file by its SHA-256 (`0f17f4cbbd8b95d7…`).

## Commands

Rainshadow's pages, by address (step 2):

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317      # in a second terminal; prints the access link
cd apps/rainshadow/evidence/layout
T=../../../../skills/env/skills/gui-layout-compare/scripts
A="http://127.0.0.1:4317/#access=…"; B=http://127.0.0.1:4317; SF=$B/places/pl-san-francisco-airport; OAK=$B/places/pl-oakland-airport
python3 $T/layout_facts.py candidate.json --width 1360 --height 960 --shots shots-app --first "$A" office=$B/mtr place=$SF table=$SF/table
python3 $T/layout_facts.py candidate-gaps.json --width 1360 --height 960 --shots shots-app --first "$A" air=$OAK/air watch=$B/watches/w-0034
python3 $T/layout_facts.py candidate-under-8.json --width 1360 --height 960 --shots shots-app-under-8 --first "$A" \
  home=$B/ history=$OAK/history graph=$SF/graph search="$B/search?q=Airport" maps=$B/forecast/graphical alerts=$B/alerts current=$B/current
python3 $T/layout_facts.py candidate-phone.json --width 390 --height 844 --shots shots-app-phone --first "$A" place=$SF
python3 $T/layout_facts.py candidate-phone-gaps.json --width 390 --height 844 --shots shots-app-phone --first "$A" air=$OAK/air
```

`--first` opens the access link once; every page then shares its browser context, as a person who followed the link and then an address would see it.

The reference pages (step 2), from any machine that can reach them:

```sh
SF="https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194"
python3 $T/layout_facts.py reference.json --width 1360 --height 960 --shots shots-ref \
  office=https://www.weather.gov/mtr/ place="$SF" table="$SF&unit=0&lg=english&FcstType=digital"
python3 $T/layout_facts.py reference-gaps.json --width 1360 --height 960 --shots shots-ref air="$SF" watch="$SF"
python3 $T/layout_facts.py reference-phone.json --width 390 --height 844 --shots shots-ref-phone place="$SF"
python3 $T/layout_facts.py reference-phone-gaps.json --width 390 --height 844 --shots shots-ref-phone air="$SF"
python3 $T/layout_facts.py reference-under-8.json --width 1360 --height 960 --shots shots-ref-under-8 \
  home=https://www.weather.gov/ history=https://forecast.weather.gov/data/obhistory/KOAK.html graph="$SF&unit=0&lg=english&FcstType=graphical" \
  search="https://forecast.weather.gov/zipcity.php?inputstring=Springfield" maps=https://www.weather.gov/forecastmaps/ alerts=https://www.weather.gov/alerts current=https://www.weather.gov/current
```

The workspace that built this evidence cannot reach these sites, so the same steps ran in the browser pane instead: for each page the window size, the page loaded, network idle, fonts ready, 1200 ms, then `FACTS`, as `load()` and `measure()` do, once per page; a page paired with several of Rainshadow's carries the same facts under each name. The pictures were taken in the pane, a page taller than the window joined from two or three screens at the offsets above.

Scores and report pages (step 3):

```sh
python3 $T/layout_compare.py reference.json candidate.json --title "Rainshadow beside the National Weather Service (1360x960): the three product pairs" --report report > layout-compare.txt
python3 $T/layout_compare.py reference.json candidate.json --json --no-report > layout-compare.json
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Rainshadow beside the National Weather Service on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --json --no-report > layout-compare-phone.json
python3 $T/layout_compare.py reference-gaps.json candidate-gaps.json --title "Gap pages laid out as NWS's point forecast, recorded and not counted (1360x960)" --no-report > layout-compare-gaps.txt
python3 $T/layout_compare.py reference-phone-gaps.json candidate-phone-gaps.json --title "Gap pages laid out as NWS's point forecast on a phone, recorded and not counted (390x844)" --no-report > layout-compare-phone-gaps.txt
python3 $T/layout_compare.py reference-under-8.json candidate-under-8.json --title "Pages on which the tool compares fewer than 8 of its 13 structures, recorded and not counted (1360x960)" --no-report > layout-compare-under-8.txt
```

## Pairs not measured (N/A)

They are left out of the measurement lists, as the skill asks, and [`../README.md`](../README.md) says so beside each of them.

- **NWS's product page** (`showsigwx.php`, the Coastal Flood Advisory, beside [alert 2](../README.md#seq-alert), [alert 5](../README.md#seq-alert), [watch 3](../README.md#seq-watch) and [phone 6](../README.md#seq-phone)) is one block of preformatted text. Measured live at 02:34:56 and, at phone width, 02:35:25 UTC on 4 December 2026 with the tool's `FACTS`, it has fewer than 12 runs of text below its banner, so the tool finds no content column, card grid or list on it: its facts are in [`na-reference.json`](na-reference.json). A notice, printed the same way, is not measured either.
- **NWS's answer to a search that finds nothing** ([home 4](../README.md#seq-home)) holds one line; measured live on 2 December 2026, the tool found no content column on it.
- **NWS's Area Forecast Discussion** ([office 3](../README.md#seq-office), [forecast 2](../README.md#seq-forecast)) is a text product's page, paired for its version links.
- **Sections of pages measured whole**: the point forecast's first screen, its tiles, a point with several hazards, its detailed forecast beside the map, and a point with no hazards (`place`), the office's first screen and its hazard map (`office`), the front page's first screen (`home`), the search answer's first screen (`search`), and the phone point page's first two screens (phone `place`).
- **Pages with no NWS page**: My Rainshadow (the saved places, the lists of watches and notices, the settings).
- **Steps with no reference page**: the addresses (`routes`), the pages of the national centers' products, the other steps of the sequences and the Task-like policy.

## Files

- `reference.json`, `reference-phone.json`, `reference-gaps.json`, `reference-phone-gaps.json`, `reference-under-8.json`: the reference pages' facts; `candidate.json`, `candidate-phone.json`, `candidate-gaps.json`, `candidate-phone-gaps.json`, `candidate-under-8.json`: Rainshadow's; `na-reference.json`: the facts of NWS's product page, which the tool cannot score.
- `layout-compare.txt`, `layout-compare.json`, `layout-compare-phone.txt`, `layout-compare-phone.json`, `layout-compare-gaps.txt`, `layout-compare-phone-gaps.txt`, `layout-compare-under-8.txt`: the scores, each structure's values and agreement.
- `report/`, `report-phone/`: the report pages with their pictures.
- `shots-ref/`, `shots-ref-phone/`, `shots-ref-under-8/`, `shots-app/`, `shots-app-phone/`, `shots-app-under-8/`: the pictures the facts files name; the emblems, the wordmark and the seal on NWS's pages are blurred.

No MHTML was saved: the references were measured live, and nothing of them is kept outside the repository. The facts files and the report pages hold the public pages' addresses and the loopback address of the local Host only, without its access token. The reference pages carry no personal data, and Rainshadow's pages show the real records of the default seed with the account's synthetic labels.
