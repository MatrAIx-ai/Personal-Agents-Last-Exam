# Gustline layout comparison with weather.gov

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill, as `docs/gui-standard.md` §3 asks. [`report/index.html`](report/index.html) shows each Gustline page beside the weather.gov page it follows, with the score and the structure table. GitHub shows it as source, so open it from a checkout.

**Result: average 1.00 over 4 pairs, pass mark 0.50 → pass.** Every expected pair is scored, none failed, and each pair compares nine to twelve of the thirteen structures.

Both sides hold real weather. The weather.gov pages were saved from live weather.gov on 2026-12-23 at 17:57 UTC. The Gustline pages show the commuter-week evaluation pack: Priya's account in Sacramento, with its real events up to 7:30 am PST on 10 December 2026, under the real Dense Fog Advisory (see `../data/`).

| Pair | Gustline page | weather.gov page (saved from live) | Structures compared | Score | Lowest row |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `place` | `/forecast/pl-maple-gran` (Davis CA, no hazard in effect) | `MapClick.php?lat=38.5600&lon=-121.4700` (Sacramento) | 12 | 1.00 | Picture share 7% vs 5% |
| `hazard` | `/forecast/pl-home-ash` (Sacramento CA, Dense Fog Advisory in effect) | `MapClick.php?lat=31.0467&lon=-86.3850` (Lockhart, AL, inside a Flood Watch at capture time) | 12 | 1.00 | Picture share 6% vs 6% (91%) |
| `tabular` | `/forecast/pl-home-ash/tabular` | `…&FcstType=digital` | 9 | 1.00 | — |
| `office` | `/office/pl-home-ash` | `www.weather.gov/sto/` | 9 | 0.99 | Link-list row height 64 vs 42 px |

The `place` and `hazard` references are both weather.gov point forecasts, one with a hazards box and one without, so each Gustline point forecast is as alike the other reference as its own; that is expected.

## Pages measured for information only

The pages below are not counted in the result above: on each, weather.gov's page gives the measure fewer than eight of the thirteen structures, or none, and a score on so few rows says little. They are compared by screenshot in `../README.md` as well.

| Pair | Gustline page | weather.gov page | Structures compared | Score |
| :--- | :--- | :--- | :---: | :---: |
| `phone` (390 × 844, [`phone/`](phone/)) | `/forecast/pl-home-ash` | `MapClick.php?lat=38.5600&lon=-121.4700` | 4 | 0.73. The one disagreeing row is picture share: the reference's map tiles did not load in its MHTML snapshot, so its map box is empty |
| `home` | `/` | `www.weather.gov/` | 3 | 1.00 |
| `discussion` | `/forecast/pl-home-ash/discussion` | `product.php?site=STO&issuedby=STO&product=AFD` | 3 | 1.00 |
| `fire` | `/forecast/pl-home-ash/fire` | `product.php?site=STO&issuedby=STO&product=FWF` | 3 | 1.00 |
| `graph` | `/forecast/pl-home-ash/graph` | `…&FcstType=graphical` | 7 | 1.00 |
| `glossary` | `/glossary?letter=F` | `glossary.php?letter=f` | 5 | 0.92 |
| `radio` | `/nwr` | `www.weather.gov/nwr/station_listing` | 2 | 0.99 |
| `observations` | `/obhistory/pl-home-ash` | `data/obhistory/KSAC.html` | 6 | 0.75. weather.gov's table starts lower on the page (303 vs 132 px) and is narrower (691 vs 1,038 px rows) |
| `alert`, `alerts` | `/alerts/al-sto-2026-fgy-33`, `/alerts?place=pl-home-ash` | the hazards page of the Lockhart point; `wwatxtget.php?cwa=STO&wwa=all` | none | unscored: weather.gov's hazards pages are runs of product text with no column, card grid or list the measure can read |

([`text-pages/`](text-pages/) holds these runs.)

## How it was run

- **References:** `scripts/capture-references.cjs`, run on 2026-12-23 at 17:57 UTC, saved each weather.gov page as a JPEG in `../reference/` and as MHTML (Chrome's single-file snapshot, CDP `Page.captureSnapshot`). **The MHTML files are kept outside the repository**, on the contributor's machine, in `PALE-raw/gustline-reference-mhtml/`. `../reference/references.json` gives each file's name and SHA-256. The facts files name each reference as `file://MHTML/<file>`, its name in that folder, so the measurement can be rerun on exactly those pages.
- **Gustline pages:** [`serve.cjs`](serve.cjs) copies the App and starts a fresh run (profile `sandbox`). It loads the commuter-week pack with its real events up to the time given, replayed through Gustline's own handlers and loaded with one `env.load_seed`:

  ```sh
  node apps/gustline/evidence/layout/serve.cjs --pack commuter-week --until 2026-12-10T07:30:00-08:00 --port 4318 &
  MHTML=/path/to/gustline-reference-mhtml PYTHON=python3 sh apps/gustline/evidence/layout/measure.sh "http://127.0.0.1:4318/#access=…"
  ```

- **Commands:** [`measure.sh`](measure.sh): the layout run, the phone run and the information-only run.
- **Versions:** runtime 1.6.0 public Web Host; Python 3.11.17 with Playwright 1.56.0 and its Chromium; Node 22.23.2.
- **Viewport and settle time:** 1280 × 900 on both sides (390 × 844 for `phone`); 3,000 ms on weather.gov and 1,500 ms on Gustline.
- **Not committed:** the MHTML files (see above) and the per-run picture folders (`shots-*`). The report keeps its own pictures.
