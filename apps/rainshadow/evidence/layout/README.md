# Rainshadow: layout comparison with the reference products

Rainshadow's pages measured against the live pages of the reference products (the National Weather Service, AirNow and EPA's EnviroFlash) with the repository's `gui-layout-compare` skill, `skills/env/skills/gui-layout-compare` at `main` a53babc, in the same states and at the same window size on both sides. It is a layout result, not acceptance; it compares structure, not branding or pixels. Each pair is one screenshot pair of the GUI evidence, and [`../README.md`](../README.md#layout) gives each pair's score beside its screenshots.

| Run | Pairs scored | Average | Result | Files |
| --- | ---: | ---: | --- | --- |
| computer, 1360x960 | 5 of 5 | 0.83 | pass (pass mark 0.50) | [`report/index.html`](report/index.html), [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |
| phone, 390x844 | 2 of 2 | 0.79 | pass (pass mark 0.50) | [`report-phone/index.html`](report-phone/index.html), [`layout-compare-phone.txt`](layout-compare-phone.txt), [`layout-compare-phone.json`](layout-compare-phone.json) |

The report pages show each pair side by side with its table; GitHub shows HTML as source, so open them from a checkout.

## Pages

Every Rainshadow page is a state of the one page at `http://127.0.0.1:4317/`, reached by the clicks listed (`measure_candidate.py`). The reference pages are the live pages at the addresses listed. Times are UTC, 2 December 2026.

| Run | Name | Score | Rainshadow: state (evidence step) | Measured | Reference page | Measured | Reference picture: window offsets |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| computer | `place` | 0.99 | Places, "Saturday hike" (Wren Lake, nothing in effect) ([forecast 1](../README.md#seq-forecast)) | 05:08:49 | [NWS point forecast, Phoenix AZ](https://forecast.weather.gov/MapClick.php?lat=33.4484&lon=-112.074), no hazards | 04:37:09 | 0, 960, 1354 |
| computer | `hourly` | 0.97 | then Hourly weather forecast graph ([pages 1](../README.md#seq-pages)) | 05:08:58 | [NWS Hourly Weather Forecast Graph, Reno NV](https://forecast.weather.gov/MapClick.php?lat=39.5296&lon=-119.8138&unit=0&lg=english&FcstType=graphical) | 04:37:19 | 0, 656 |
| computer | `air` | 0.83 | then Air quality forecast ([pages 3](../README.md#seq-pages)) | 05:09:07 | [AirNow: Reno, NV](https://www.airnow.gov/?city=Reno&state=NV&country=USA) | 04:37:25 | 0, 960, 1623 |
| computer | `search` | 0.72 | Add place, search "Quill": the results, nothing saved ([place 4](../README.md#seq-place)) | 05:09:23 | [NWS City, State / Zipcode Search, "Springfield"](https://forecast.weather.gov/zipcity.php?inputstring=Springfield) | 04:37:44 | 0, 429 |
| computer | `watch` | 0.66 | Watches, New watch: the form before anything is typed ([watch 3](../README.md#seq-watch) shows it filled in) | 05:09:15 | [EnviroFlash sign-up](https://www.enviroflash.info/signup.cfm), the empty form | 04:37:38 | 0, 574 |
| phone | `place` | 0.83 | Places, Mom's house (Marrowby, with its coastal flood advisory) ([phone 2](../README.md#seq-phone)) | 05:09:32 | [NWS point forecast, Reno NV](https://forecast.weather.gov/MapClick.php?lat=39.5296&lon=-119.8138) | 04:37:54 | 0, 844, 1688 |
| phone | `air` | 0.75 | Places, Saturday hike, Air quality forecast ([phone 12](../README.md#seq-phone)) | 05:09:41 | [AirNow: Reno, NV](https://www.airnow.gov/?city=Reno&state=NV&country=USA) | 04:38:01 | 0, 844, 1688 |

The lowest rows and why the pages differ are in [`../README.md`](../README.md#layout). For the phone `air` pair the tool notes that Rainshadow's page is a little more alike NWS's phone point page (0.78) than AirNow's (0.75) and asks to check the pair: it is the same page, a place's air quality, and the difference is that AirNow's phone page is half pictures (its dial, its photo banner and its map of monitors); the plan's air-quality data has no map.

## What was measured, and how

- **App.** `rainshadow` 1.0.0 at commit `bdca51025df0e4fa7e65734ae90f7fc633f3df5e`; package digest without `evidence/` `09292f1143cb2e5c16c63a214d1f715d39fda38bcff6a82db9bab1ce10ee7659`, the same package as the evidence sequences.
- **Host.** The public runtime 1.6.0 Web Host (`runtime/web/server.cjs`) of `main` a53babc on loopback, started with `node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317`, which serves a copy of the package on a fresh copy of the fixture.
- **Run and account** (synthetic): sandbox profile, `fixtures/minimal.json`, account `rainshadow-maya` (Maya Chen), clock 2026-11-20T20:00:00-07:00; browser time zone America/Denver. Each state is reached in a fresh browser session; none of them writes anything.
- **Rainshadow's browser.** Google Chrome for Testing 153.0.8010.12, headless, through Python Playwright 1.63.0 (`channel="chrome"`); device scale 1; the phone run is a touch window (`is_mobile`, `has_touch`), and the App lays its pages out by the window's width.
- **The references' browser.** Chrome 156.0.8078.100 in the Claude desktop app 7.37095.0 (its built-in browser pane) on a Mac. The window was emulated at 1360x960, and at 390x844 for the phone run, where the pane poses as a touch phone (user agent Android 14, Pixel 8, Chrome 156 Mobile).
- **Window sizes.** 1360x960, the viewport of the evidence sequences, and 390x844, that of the phone sequence; the same on both sides.
- **Settle.** 1200 ms, the tool's default, on both sides. Rainshadow: once the state's content has loaded (its `data-loaded` mark) and the fonts are ready. References: the tool's own load steps (`load()` in `layout_facts.py`): DOMContentLoaded, network idle (up to 20 s; every page reached it), fonts ready, then 1200 ms.
- **Facts.** Version 9, the `FACTS` script of `layout_facts.py` at a53babc on both sides; the copy run in the browser pane was checked against the file. A first measurement of the same reference pages 25 minutes earlier gave the same facts for every page.

## Commands

Rainshadow's pages (step 2). Its states need clicks and forms (a place, its graph and air-quality pages, the New watch form, a search in Add place), so `measure_candidate.py` reaches each with Playwright, then evaluates the tool's own `FACTS` and saves the tool's own picture, in the JSON shape of `layout_facts.py`:

```sh
node apps/rainshadow/examples/web.cjs --runtime runtime --port 4317      # in a second terminal; prints the access link
cd apps/rainshadow/evidence/layout
T=../../../../skills/env/skills/gui-layout-compare/scripts
python3 measure_candidate.py candidate.json shots-app $T --access "http://127.0.0.1:4317/#access=…"
python3 measure_candidate.py candidate-phone.json shots-app-phone $T --access "http://127.0.0.1:4317/#access=…" --phone --width 390 --height 844
```

The reference pages (step 2), from any machine that can reach them:

```sh
python3 $T/layout_facts.py reference.json --width 1360 --height 960 --shots shots-ref \
  place="https://forecast.weather.gov/MapClick.php?lat=33.4484&lon=-112.074" \
  hourly="https://forecast.weather.gov/MapClick.php?lat=39.5296&lon=-119.8138&unit=0&lg=english&FcstType=graphical" \
  air="https://www.airnow.gov/?city=Reno&state=NV&country=USA" \
  watch="https://www.enviroflash.info/signup.cfm" \
  search="https://forecast.weather.gov/zipcity.php?inputstring=Springfield"
python3 $T/layout_facts.py reference-phone.json --width 390 --height 844 --shots shots-ref-phone \
  place="https://forecast.weather.gov/MapClick.php?lat=39.5296&lon=-119.8138" \
  air="https://www.airnow.gov/?city=Reno&state=NV&country=USA"
```

The workspace that built this evidence cannot reach these sites, so the same steps ran in the browser pane instead: for each page the window size, the page loaded, network idle, fonts ready, 1200 ms, then `FACTS`, as `load()` and `measure()` do. The facts are in `reference.json` and `reference-phone.json` with `measured_at` and the page title. `layout_facts.py` keeps a desktop user agent at 390 px, while the phone references were measured as a phone sees them; to repeat the phone run, give the browser context a phone user agent and touch. The reference pictures are screenshots of the window at the offsets in the table above, stitched into the page's first 2400 px, which is what the tool's own picture covers; where a page keeps its header fixed while scrolling (AirNow), the header shows again at each offset. The emblems and logos (NOAA, NWS, Department of Commerce, USA.gov, AirNow, EPA, EnviroFlash) and the social-media icons are blurred, as in the other reference captures.

Scores and report pages (step 3):

```sh
python3 $T/layout_compare.py reference.json candidate.json --title "Rainshadow beside the National Weather Service, AirNow and EnviroFlash (1360x960)" > layout-compare.txt
python3 $T/layout_compare.py reference.json candidate.json --json --no-report > layout-compare.json
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --title "Rainshadow beside the National Weather Service and AirNow on a phone (390x844)" --report report-phone > layout-compare-phone.txt
python3 $T/layout_compare.py reference-phone.json candidate-phone.json --json --no-report > layout-compare-phone.json
```

## Pairs not measured (N/A)

They are left out of both measurement lists, as the skill asks, and [`../README.md`](../README.md) says so beside each of them.

- **NWS's alert page** (`showsigwx.php`, the Wind Advisory paired with [alert 1](../README.md#seq-alert) and [phone 6](../README.md#seq-phone)) is one preformatted text message. Measured live on 2 December 2026, the tool found no content column, card grid or list on it, so the pair cannot be scored; the advisory has since expired.
- **NWS's answer to a search that finds nothing** ([place 3](../README.md#seq-place)) holds one line. Measured live at 04:42 UTC on 2 December 2026, the tool found no content column on it. The search that finds places is measured instead (`search`).
- **NWS's Area Forecast Discussion** ([forecast 4](../README.md#seq-forecast)) is a text product's page, paired for its version links; Rainshadow shows an earlier issuance on its place page, measured as `place`.
- **The hazards section of NWS's point page** beside Rainshadow's alert page ([alert 3](../README.md#seq-alert)) is not the same page; the point page is measured as `place`.
- **Sections and images of pages measured whole**: NWS's graph image (forecast 2, pages 2, phone 4; its page is `hourly`), the day tiles (forecast 1, phone 3), "About this forecast" (forecast 3) and the units (settings 2) of the point page (`place`), AirNow's place search (place 4; `air`) and the first screen of AirNow's phone page beside the air-quality section of Rainshadow's place page (phone 5; the air-quality page is phone `air`).
- **Steps with no reference page**: the other steps of the sequences, the Task-like policy and the full-window dataset.

## Files

- `reference.json`, `reference-phone.json`: the reference pages' facts; `candidate.json`, `candidate-phone.json`: Rainshadow's.
- `layout-compare.txt`, `layout-compare.json`, `layout-compare-phone.txt`, `layout-compare-phone.json`: the scores, each structure's values and agreement.
- `report/`, `report-phone/`: the report pages with their pictures.
- `shots-ref/`, `shots-ref-phone/`, `shots-app/`, `shots-app-phone/`: the pictures the facts files name.
- `measure_candidate.py`: the script that reaches and measures Rainshadow's states.

No MHTML was saved: the references were measured live, and nothing of them is kept outside the repository. The facts files and the report pages hold the public pages' addresses and the loopback address of the local Host only, without its access token. The reference pages carry no personal data, and Rainshadow's pages show the fixture's synthetic account.
