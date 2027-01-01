# Rainshadow: layout comparison with the National Weather Service

Rainshadow's pages measured against the live pages of the one product they mirror, the National Weather Service's site (weather.gov and forecast.weather.gov), with the repository's `gui-layout-compare` skill, `skills/env/skills/gui-layout-compare` at `main` 43bb3f3, at the same window size on both sides. It is a layout result, not acceptance; it compares structure, not branding or pixels, and it does not replace the page-by-page list in [`../README.md`](../README.md#side).

| Run | Pairs | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960: three pairs with pictures of both | 3 | 0.92 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 1 | 0.83 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |
| [the pages of the side-by-side session](#side), 1440x722 | 30 | 0.79 | pass (pass mark 0.50); 0.90 over the 11 pairs that the tool compares on 8 structures or more | [`layout-compare-side.txt`](layout-compare-side.txt), [`layout-compare-side.json`](layout-compare-side.json) |
| a watch, which NWS has no page for, beside its point forecast: recorded, not counted | 1 | 0.81 | not counted | [`layout-compare-gaps.txt`](layout-compare-gaps.txt) |

Earlier rounds also measured the pages of the air quality forecast laid out as a point forecast, and seven pairs with few structures on the live pages of 28 December. The first page is gone with AirNow; the seven are measured again in the session's run, on the live pages of 31 December, and beside the pages they are copies of.

## Pages with pictures of both sides

| Run | Name | Workflow | Score | Structures | Rainshadow's page | Reference page | Measured (UTC) | Reference picture: window offsets |
| --- | --- | --- | ---: | ---: | --- | --- | --- | --- |
| computer | `office` | the site; W3 | 0.87 | 9 | `/mtr`, the San Francisco Bay Area office | [NWS San Francisco Bay Area office](https://www.weather.gov/mtr/) | 4 Dec 02:34:38 | 0, 949 |
| computer | `place` | W2 | 0.90 | 12 | `/places/pl-san-francisco-airport`, San Francisco Airport's point forecast | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), Coastal Flood Advisory in effect | 4 Dec 02:33:51 | 0, 960, 1505 |
| computer | `table` | W2 | 1.00 | 9 | `/places/pl-san-francisco-airport/table` | [NWS Tabular Forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194&unit=0&lg=english&FcstType=digital) | 4 Dec 02:34:25 | 0, 564 |
| phone | `place` | W2 | 0.83 | 6 | `/places/pl-san-francisco-airport` | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194), on a phone | 4 Dec 02:35:12 | 0, 844, 1688 |
| no NWS page, not counted | `watch` | W4 | 0.81 | 12 | `/watches/w-0034`, the account's open watch "Mom's walk" | [NWS point forecast, San Francisco CA](https://forecast.weather.gov/MapClick.php?lat=37.7749&lon=-122.4194) | 4 Dec 02:33:51 | 0, 960, 1505 |

<a id="side"></a>

## The pages of the side-by-side session

Measured on 31 December 2026 on the live pages in the window in which the two sites were compared, and on Rainshadow's in the same window. No picture of the live pages was kept for this run beside the captures in [`../reference/`](../README.md#reference-products). A score of 1.00 is as alike as two real pages of one type.

| Name | Score | Structures | Rainshadow | weather.gov | Measured (UTC) | Lowest row, Rainshadow / weather.gov | Why |
| --- | ---: | ---: | --- | --- | --- | --- | --- |
| `home` | 0.90 | 3 | `/` | [www.weather.gov/](https://www.weather.gov/) | 11:58:01 | picture share 19% / 28% (68%) |  |
| `office` | 0.86 | 9 | `/mtr` | [www.weather.gov/mtr/](https://www.weather.gov/mtr/) | 11:58:05 | picture share 34% / 19% (57%) |  |
| `alerts` | 0.29 | 5 | `/alerts` | [www.weather.gov/alerts](https://www.weather.gov/alerts) | 11:58:08 | list row width 753 / – (0%) | weather.gov's page is a list of links alone; the list of alerts below it is ours |
| `current` | 0.40 | 5 | `/current` | [www.weather.gov/current](https://www.weather.gov/current) | 11:58:12 | list row width 753 / – (0%) | weather.gov's page is a list of links alone; the table of reports below it is ours |
| `maps` | 0.41 | 6 | `/forecastmaps` | [www.weather.gov/forecastmaps/](https://www.weather.gov/forecastmaps/) | 11:58:30 | cards across 1 / – (0%) | the maps are drawn, and those not held are boxes of their size |
| `climate` | 0.81 | 6 | `/wrh/climate?wfo=mtr` | [www.weather.gov/wrh/climate](https://www.weather.gov/wrh/climate?wfo=mtr) | 11:58:36 | picture share – / 17% (0%) | the first chart of the live page is a picture of another tab |
| `viewer` | 0.87 | 2 | `/wrh/TextProduct?product=afdmtr` | [www.weather.gov/wrh/TextProduct](https://www.weather.gov/wrh/TextProduct?product=afdmtr) | 11:58:41 | content width 955 / 655 (69%) |  |
| `history` | 0.95 | 3 | `/places/pl-san-francisco-airport/history` | [www.weather.gov/wrh/timeseries](https://www.weather.gov/wrh/timeseries?site=KSFO) | 11:58:49 | content width 963 / 812 (84%) |  |
| `local` | 0.94 | 8 | `/wrh/LocalWeather?zone=CAZ006` | [www.weather.gov/wrh/LocalWeather](https://www.weather.gov/wrh/LocalWeather?zone=CAZ006) | 11:58:55 | cells per row 8 / 5 (62%) |  |
| `safety` | 1.00 | 9 | `/safety` | [www.weather.gov/safety/](https://www.weather.gov/safety/) | 11:59:00 | picture share 21% / 21% (97%) |  |
| `information` | 1.00 | 6 | `/informationcenter` | [www.weather.gov/informationcenter](https://www.weather.gov/informationcenter) | 11:59:03 | picture share 16% / 17% (91%) |  |
| `education` | 1.00 | 9 | `/education` | [www.weather.gov/education/](https://www.weather.gov/education/) | 11:59:07 | picture share 28% / 29% (96%) |  |
| `news` | 1.00 | 5 | `/news` | [www.weather.gov/news](https://www.weather.gov/news) | 11:59:11 | content starts at 245 / 252 (97%) |  |
| `about` | 1.00 | 6 | `/about` | [www.weather.gov/about/](https://www.weather.gov/about/) | 11:59:15 | every row agrees |  |
| `briefing` | 0.79 | 9 | `/briefing` | [www.weather.gov/briefing/](https://www.weather.gov/briefing/) | 11:59:20 | picture share 8% / 39% (19%) | the charts that were not archived are boxes, and the outlooks stand in the centers' words |
| `notices` | 1.00 | 5 | `/notification` | [www.weather.gov/notification/](https://www.weather.gov/notification/) | 11:59:24 | list row height 30 / 31 (97%) |  |
| `marine` | 0.99 | 9 | `/marine` | [www.weather.gov/marine/](https://www.weather.gov/marine/) | 11:59:51 | picture share 19% / 24% (79%) |  |
| `fire` | 0.96 | 6 | `/fire` | [www.weather.gov/fire/](https://www.weather.gov/fire/) | 11:59:57 | picture share 21% / 38% (57%) |  |
| `winter` | 0.34 | 6 | `/safety/winter` | [www.weather.gov/safety/winter](https://www.weather.gov/safety/winter) | 12:00:01 | cards across – / 3 (0%) | the live page's slide show is cut into tiles, which the tool counts as cards, and counts no picture; the pages look alike |
| `aviation` | 0.57 | 9 | `/aviation` | [www.weather.gov/aviation/](https://www.weather.gov/aviation/) | 12:00:06 | list row width 960 / – (0%) | the live page's slide show is cut into tiles, which the tool counts as cards; the pages look alike |
| `wrn` | 0.95 | 9 | `/wrn` | [www.weather.gov/wrn/](https://www.weather.gov/wrn/) | 12:00:35 | picture share 3% / 6% (64%) |  |
| `products` | 0.86 | 2 | `/products` | [forecast.weather.gov/product_types.php](https://forecast.weather.gov/product_types.php?site=MTR) | 12:01:04 | content width 488 / 370 (76%) |  |
| `product` | 0.83 | 2 | `/products?office=MTR&type=AFD` | [forecast.weather.gov/product.php](https://forecast.weather.gov/product.php?site=MTR&issuedby=MTR&product=AFD) | 12:01:21 | content width 565 / 775 (73%) |  |
| `place` | 0.91 | 11 | `/places/pl-san-francisco-airport` | [forecast.weather.gov/MapClick.php](https://forecast.weather.gov/MapClick.php?lat=37.6196&lon=-122.3656) | 12:01:27 | card height 450 / 191 (42%) |  |
| `table` | 1.00 | 8 | `/places/pl-san-francisco-airport/table` | [forecast.weather.gov/MapClick.php](https://forecast.weather.gov/MapClick.php?lat=37.6196&lon=-122.3656&unit=0&lg=english&FcstType=digital) | 12:01:32 | card height 219 / 190 (87%) |  |
| `graph` | 0.93 | 6 | `/places/pl-san-francisco-airport/graph` | [forecast.weather.gov/MapClick.php](https://forecast.weather.gov/MapClick.php?lat=37.6196&lon=-122.3656&unit=0&lg=english&FcstType=graphical) | 12:01:38 | content starts at 209 / 245 (85%) |  |
| `glossary` | 0.63 | 5 | `/about/glossary?letter=w` | [forecast.weather.gov/glossary.php](https://forecast.weather.gov/glossary.php?letter=w) | 12:01:42 | content starts at 240 / 8 (3%) | the live page is a bare one, as wide as the window |
| `search` | 0.41 | 3 | `/search?q=Springfield` | [forecast.weather.gov/zipcity.php](https://forecast.weather.gov/zipcity.php?inputstring=Springfield) | 12:01:45 | top bar height – / 120 (0%) | the live page is a bare one: a blue band across the window and the list; here the band stands under the menu, and each town has the forecast point nearest to it |
| `print` | 0.33 | 5 | `/places/pl-san-francisco-airport/print` | [forecast.weather.gov/MapClick.php](https://forecast.weather.gov/MapClick.php?lat=37.6196&lon=-122.3656&unit=0&lg=english&FcstType=text&TextType=1) | 12:01:49 | list row width 772 / – (0%) | the periods are paragraphs here and one block with line breaks there; they look alike |
| `zone` | 0.88 | 11 | `/places/pl-san-francisco-airport/zone` | [forecast.weather.gov/MapClick.php](https://forecast.weather.gov/MapClick.php?zoneid=CAZ006) | 12:01:54 | card height 450 / 191 (42%) |  |

## What was measured, and how

- **App.** `rainshadow` 1.0.0, on the package whose digest without `evidence/` is `53a429745a2d6c08ca5510b6dc40f366999f054161de31b3ee2e77e484555ee3`, the package the evidence sequences show (see [`../README.md`](../README.md)).
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`) on loopback, started with `node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317`, which serves a copy of the package on a fresh copy of the default seed.
- **Run and account.** Sandbox profile, the default seed `datasets/full-window/seeds/2026-12.json` (real records; the account `rainshadow-maya` is synthetic), clock 2026-12-17T20:00:00-07:00. Nothing is written: every page is only opened.
- **Rainshadow's browser.** `layout_facts.py` itself: Google Chrome for Testing 158.0.8127.107, headless, through Python Playwright 1.63.0 (`channel="chrome"`), device scale 1.
- **The references' browser.** For the pages with pictures, Chrome 156 in the Claude desktop app on a Mac on 4 December, the window emulated at 1360x960, and at 390x844 as a touch phone. For the session, the account owner's Chrome 159 on the same Mac, its window of 1440x722 CSS pixels left as it was.
- **Settle.** 1200 ms, the tool's default, after its own load steps; 5000 ms for the session's pages here, because the maps are drawn after the page has come.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` at 43bb3f3 on both sides; the copy run in the live pages was checked by its SHA-256 (in the session without its comments: `b93bc4d62dac083b…`).

## Commands

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317      # in a second terminal; prints the access link
cd apps/rainshadow/evidence/layout
T=../../../../skills/env/skills/gui-layout-compare/scripts
A="http://127.0.0.1:4317/#access=…"; B=http://127.0.0.1:4317; SF=$B/places/pl-san-francisco-airport
python3 $T/layout_facts.py candidate.json --width 1360 --height 960 --shots shots-app --first "$A" office=$B/mtr place=$SF table=$SF/table
python3 $T/layout_facts.py candidate-gaps.json --width 1360 --height 960 --shots shots-app --first "$A" watch=$B/watches/w-0034
python3 $T/layout_facts.py candidate-phone.json --width 390 --height 844 --shots shots-app-phone --first "$A" place=$SF
python3 $T/layout_facts.py candidate-side.json --width 1440 --height 722 --settle-ms 5000 --first "$A" NAME=$B/ADDRESS …      # the names and addresses of the table above
python3 $T/layout_compare.py reference.json candidate.json --title "Rainshadow beside the National Weather Service (1360x960): the three product pairs" --report report > layout-compare.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Rainshadow beside the National Weather Service on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-gaps.json candidate-gaps.json --title "A watch, laid out as NWS's point forecast, recorded and not counted (1360x960)" --no-report > layout-compare-gaps.txt
python3 $T/layout_compare.py reference-side.json candidate-side.json --title "The thirty pages of the side-by-side session (1440x722)" --no-report > layout-compare-side.txt
```

With `--json --no-report` the last step writes the JSON files. `--first` opens the access link once; every page then shares its browser context, as a person who followed the link and then an address would see it. The reference facts come from the same `layout_facts.py` on any machine that reaches the live pages; the workspace that built this evidence cannot, so the same script ran inside the pages in the browsers named above.

## Not measured

- NWS's page of a hazard (`showsigwx.php`) is one block of preformatted text: the tool finds no content column, card grid or list on it. Its facts are in [`na-reference.json`](na-reference.json).
- The viewers of radar, air quality and the graphical forecasts are maps that fill the window. They were compared control by control ([`../README.md`](../README.md#side)).
- My Rainshadow has no counterpart.

## Files

- `reference.json`, `reference-phone.json`, `reference-gaps.json`, `reference-side.json`: the live pages' facts; `candidate*.json`: Rainshadow's.
- `layout-compare*.txt`, `layout-compare*.json`: the scores, each structure's values and agreement.
- `report/`, `report-phone/`: the report pages with their pictures; `shots-ref/`, `shots-ref-phone/`, `shots-app/`, `shots-app-phone/`: the pictures the facts files name. The emblems, the wordmark and the seal on NWS's pages are blurred.

The facts files and the report pages hold the public pages' addresses and the loopback address of the local Host only, without its access token. The reference pages carry no personal data, and Rainshadow's pages show the real records of the default seed with the account's synthetic labels.
