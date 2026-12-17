# Gustline layout comparison with weather.gov

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill, as `docs/gui-standard.md` §3 asks. [`report/index.html`](report/index.html) shows each Gustline page beside the weather.gov page it follows, with the score and the structure table. GitHub shows it as source, so open it from a checkout.

**Result: average 0.89 over 4 pairs, pass mark 0.50 → pass.** Every expected pair is scored, none failed, and each pair compares nine to twelve of the thirteen structures.

Both sides hold real weather. The weather.gov pages were saved from live weather.gov on 2026-12-14, 23:02 UTC. The Gustline pages show the commuter-week evaluation pack: Priya's account in River City, which stands for Sacramento, with its real events up to 7:30 am PST on 10 December 2026, under the real Dense Fog Advisory (see `../data/`).

| Pair | Gustline page | weather.gov page (saved from live) | Structures compared | Score | Worst rows and why |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `place` | `/forecast/pl-maple-gran` | `MapClick.php?lat=38.5600&lon=-121.4700` (Sacramento, no hazard in effect) | 12 | 0.99 | Card height 245 vs 191 px. Gustline's right-column panels (hourly-graph thumbnail, air quality, sun) hold more lines than weather.gov's "About this forecast". |
| `hazard` | `/forecast/pl-home-ash` (Dense Fog Advisory in effect) | `MapClick.php?lat=40.1164&lon=-88.2434` (Champaign, IL, inside a Winter Weather Advisory at capture time) | 12 | 0.98 | The same card height. |
| `graph` | `/forecast/pl-home-ash/graph` | `MapClick.php?lat=38.5600&lon=-121.4700&unit=0&lg=english&FcstType=graphical` | 10 | 0.64 | List rows appear on Gustline's side only (820 × 192 px, three cells). Gustline draws each chart on its own canvas inside a bordered box, and three such boxes make a list. weather.gov's charts are images without boxes. Every structure both pages have agrees at 84–100%. See "Warnings". |
| `tabular` | `/forecast/pl-home-ash/tabular` | `…&FcstType=digital` | 9 | 0.96 | — |

## Warnings

- **`graph` is more alike `tabular` (0.69 vs 0.64).** weather.gov's graph and tabular pages share the same header, element form and 48-hour controls, and differ only in charts versus tables. Gustline's graph page has its charts in boxes that the measure counts as a list, and weather.gov's tabular page has a list (its table rows). So the graph page matches the tabular reference on the list rows, by 0.01. The pair does show the same page.
- **`hazard` is as alike `place` (0.98 vs 0.98), and `place` as alike `hazard` (0.99 vs 0.99).** Both references are weather.gov point-forecast pages, one with a hazards box and one without. A Gustline point forecast is equally like either, which is expected.

## Pages measured for information only

The pages below are not counted in the result above. On each, weather.gov's own page gives the measure fewer than eight of the thirteen structures, or none. A score on so few rows says little.

### At phone width: [`phone/`](phone/)

| Pair | Gustline page | weather.gov page | Viewport | Structures compared | Score |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `phone` | `/forecast/pl-home-ash` | `MapClick.php?lat=38.5600&lon=-121.4700` | 390 × 844 | 3 | 0.46 (information only) |

At 390 px, weather.gov's point forecast shows no columns, cards or list to the measure. Only the top bar, the content edges and the pictures are left: its period tiles are a single scrolling strip, and the detailed forecast is plain text. The lowest row is the top bar, 112 vs 83 px: Gustline's banner and the folded menu button against weather.gov's single banner row. The pages are compared by screenshot as well: `../reference/r-w2-1-point-forecast-phone.jpg` and `../implementation/i-w2-8-point-forecast-phone.jpg`.

### Text pages: [`text-pages/`](text-pages/)

| Pair | Gustline page | weather.gov page | Structures on weather.gov's page | Score |
| :--- | :--- | :--- | :---: | :---: |
| `home` | `/` | <https://www.weather.gov/> | 3. The text's edges and the pictures; the 990 px home template has no full-width bar, column, card grid or list. | 0.51 |
| `discussion` | `/forecast/pl-home-ash/discussion` (the real NWS Sacramento discussion) | `product.php?site=STO&issuedby=STO&product=AFD` | 3 (top bar and the text's edges) | 1.00 |
| `observations` | `/obhistory/pl-home-ash` | `data/obhistory/KSAC.html` | 6 (top bar, text edges, table rows) | 0.75 |
| `alert` | `/alerts/al-sto-2026-fgy-33` | the hazards page for the Champaign point (`showsigwx.php?warnzone=ILZ045&…`) | none | unscored: "the reference shows no content column, card grid or list" |
| `alerts` | `/alerts?place=pl-home-ash` (watches and warnings for one place) | the same hazards page: it is itself the list of the products in effect for one point | none | unscored, for the same reason |

weather.gov's hazards page is a run of product texts with no structure the measure can read, so neither Gustline page can be scored against it. Both pairs are compared by screenshot in `../README.md`.

## How it was run

- **References:** `scripts/capture-references.cjs`, run on 2026-12-14 at 23:02 UTC with `HAZARD_POINT=40.1164,-88.2434`, saved each weather.gov page as a JPEG in `../reference/` and as MHTML (Chrome's single-file snapshot, CDP `Page.captureSnapshot`). **The MHTML files are kept outside the repository**, on the contributor's machine, in `PALE-raw/gustline-reference-mhtml/`. `../reference/references.json` gives each file's name and SHA-256. The facts files name each reference as `file://MHTML/<file>`, its name in that folder. The measurement below can be rerun on exactly those pages.
- **Gustline pages:** [`serve.cjs`](serve.cjs) copies the App and starts a fresh run (profile `sandbox`). It loads the commuter-week pack with its real events up to the time given, replayed through Gustline's own handlers and loaded with one `env.load_seed`:

  ```sh
  node apps/gustline/evidence/layout/serve.cjs --pack commuter-week --until 2026-12-10T07:30:00-08:00 --port 4318 &
  MHTML=/path/to/gustline-reference-mhtml PYTHON=python3 sh apps/gustline/evidence/layout/measure.sh "http://127.0.0.1:4318/#access=…"
  ```

- **Commands:** [`measure.sh`](measure.sh): the layout run, the phone run and the text-pages run.
- **Versions:** App commit `ce3333d` (the pages measured are that commit's); runtime 1.6.0 public Web Host; Python 3.11.17 with Playwright 1.56.0 and its Chromium; Node 22.23.2.
- **Viewport and settle time:** 1280 × 900 on both sides (390 × 844 for `phone`); 3,000 ms on weather.gov and 1,500 ms on Gustline.
- **Not committed:** the MHTML files (see above) and the per-run picture folders (`shots-*`). The report keeps its own pictures.
