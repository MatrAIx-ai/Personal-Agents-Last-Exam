# Gustline layout comparison with weather.gov

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill, as `docs/gui-standard.md` §3 asks, against live weather.gov pages (not screenshots or archives). [`report/index.html`](report/index.html) shows each Gustline page beside the weather.gov page it follows, with the score and the structure table. GitHub shows it as source, so open it from a checkout.

**Result: average 0.89 over 4 pairs, pass mark 0.50 → pass.** Every expected pair is scored, none failed, and each pair compares nine to twelve of the thirteen structures.

| Pair | Gustline page | weather.gov page (live) | Structures compared | Score | Worst rows and why |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `place` | `/forecast/pl-dunes` (no hazard) | <https://forecast.weather.gov/MapClick.php?lat=38.5449&lon=-121.7405> (Davis, CA) | 12 | 0.92 | Row height 52 vs 30 px: Dune Flats' detailed-forecast lines wrap to two lines, and weather.gov's fit on one. Picture share is 5% vs 10%, see below. |
| `hazard` | `/forecast/pl-school` (Smoke Advisory in effect) | `MapClick.php?lat=31.2071&lon=-88.6000` (a point with hazards in effect, see below) | 12 | 0.95 | Picture share is 5% vs 10%. Both pages have one photograph per forecast period, 86 px square. weather.gov's right column adds five product images (radar, satellite, the hourly graph and two forecast maps). Gustline has no such images, so it has the map, air-quality and sun panels instead. Card height is 216 vs 191 px, because Gustline's right-column panels hold a little more text. |
| `graph` | `/forecast/pl-school/graph` | `MapClick.php?lat=38.5449&lon=-121.7405&unit=0&lg=english&FcstType=graphical` | 10 | 0.69 | List rows appear on Gustline's side only (820 × 192 px, three cells). Gustline draws each chart on its own canvas inside a bordered box, and three such boxes make a list. weather.gov's charts are images without boxes. Every structure on both pages agrees at 84–100%. See "Warnings". |
| `tabular` | `/forecast/pl-school/tabular` | `MapClick.php?lat=38.5449&lon=-121.7405&unit=0&lg=english&FcstType=digital` | 9 | 1.00 | Row height 30 vs 34 px. |

## Warnings

- **`graph` is more alike `tabular` (0.70 vs 0.69).** weather.gov's graph and tabular pages share the same header, element form and 48-hour controls, and differ only in charts versus tables. Gustline's graph page has its charts in boxes that the measure counts as a list, and weather.gov's tabular page has a list (its table rows). So the graph page matches the tabular reference on the list rows, and the difference is 0.01. The pair does show the same page.
- **`place` is more alike `hazard` (0.92 vs 0.92).** Both references are weather.gov point-forecast pages; one has a hazards box and one does not. A Gustline point forecast is equally like either, which is expected.

## Pages measured for information only: [`text-pages/`](text-pages/)

On four weather.gov pages the measure finds almost no structure. It finds no content column, card grid or list on the weather.gov side, only the top bar and the text's edges, or for the hazard text nothing at all. A score on so few rows says little, and an unscored reference would leave the run incomplete. So these four pages are measured in a separate run, reported here and compared by screenshot in `../README.md`, but not counted in the result above.

| Pair | Gustline page | weather.gov page | Structures on weather.gov's page | Score |
| :--- | :--- | :--- | :---: | :---: |
| `home` | `/` | <https://www.weather.gov/> | 3 (the text's edges and the pictures; no top bar, column, card grid or list is found, because the 990 px home template has no full-width bar) | 0.55 |
| `discussion` | `/forecast/pl-school/discussion` | `product.php?site=STO&issuedby=STO&product=AFD` | 3 (top bar and the text's edges) | 0.34. The measure takes Gustline's discussion, a `<pre>` inside a panel, as having no text edges. |
| `observations` | `/obhistory/pl-school` | `data/obhistory/KEDU.html` | 6 (top bar, text edges, table rows) | 1.00 |
| `alert` | `/alerts/aqa-77` | `showsigwx.php?warnzone=MSZ076&warncounty=MSC041&…` | none (unscored: "the reference shows no content column, card grid or list") | — |

## How it was run

- **Commands:** [`measure.sh`](measure.sh), from the repository root, after starting the pages with [`serve.cjs`](serve.cjs). `serve.cjs` copies the App and starts a fresh run of the minimal fixture with the profile `sandbox`. That is the synthetic account `gustline-ana` at the virtual time 2026-10-09 09:30 PDT, with no events applied:

  ```sh
  node apps/gustline/evidence/layout/serve.cjs --port 4318 &
  PYTHON=python3 sh apps/gustline/evidence/layout/measure.sh "http://127.0.0.1:4318/#access=…" "31.2071,-88.6000" "https://forecast.weather.gov/showsigwx.php?warnzone=MSZ076&warncounty=MSC041&firewxzone=MSZ076&local_place1=4%20Miles%20NW%20Leakesville%20MS&product1=Dense+Fog+Advisory&lat=31.2071&lon=-88.6"
  ```

- **The hazard pair** needs a weather.gov point inside a hazard in effect when the script runs. This run used a point 4 miles north-west of Leakesville, Mississippi (31.2071 N, 88.6000 W), inside a Flood Warning and a Dense Fog Advisory on 2026-12-05, the same hazard as the reference captures `../reference/r-w4-*.jpg`.
- **Versions:** App commit `1d7457c`; runtime 1.6.0 public Web Host; Python 3.11.17 with Playwright 1.56.0 and its Chromium (141.0.7390.37); Node 22.23.2.
- **Viewport and settle time:** 1280 × 900 on both sides; 3,000 ms on weather.gov and 1,500 ms on Gustline.
- **Captured:** 2026-12-05 05:57 UTC (weather.gov), and Gustline in the same minutes.
- **Not committed:** no MHTML was saved. The facts files are enough to rerun the scoring (`layout_compare.py reference.json candidate.json`).
