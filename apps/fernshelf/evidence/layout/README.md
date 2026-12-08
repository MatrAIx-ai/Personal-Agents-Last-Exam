# Layout measurement against the reference product

How closely Fernshelf's pages reproduce the structure of the reference product's pages (Immich v3.4.2's public demo), measured with the repository skill [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) (facts version 9, run unchanged). Each pair is one screenshot pair of [`../reference-pairs.md`](../reference-pairs.md), where every pair's score sits in its **Layout** column with the worst rows cited where a difference is kept.

| Run | Pairs | Average | Result |
| --- | ---: | ---: | --- |
| Desktop 1280×900 | 13 scored of 14 | 0.62 | incomplete (P04 unscored), above the 0.50 mark |
| Phone 390×844 | 3 | 0.33 | fail (below the 0.50 mark) |

Measured on 2026-12-08 on the rebuilt library (real photographs) and the page commit. The earlier committed run (2026-12-01/02) gave desktop 0.58 over 15 and phone 0.70 over 3. **The demo changed between the two runs**: on 2026-12-08 (server v3.4.2, as before) every timeline thumbnail loads (the earlier capture had grey placeholder blocks, which the tool counted as a card grid), the albums used for P08–P10, P13 and P20 were re-chosen because the earlier ones changed (P08–P10 now `1e7afa79…`, 3 items like our "Coast weekend"; P13 and P20 the 12-item `cebb37e1…`, like Reunion 2026), the demo has no stack and no duplicate (P15 and P17 are N/A) and its trash now holds 5 items (P16 is measured). Scores of unchanged pages moved for that reason; two reference passes on the same day also differed (P01 0.60 and 0.94 against the same candidate), so single scores carry about that much noise.

- **P04 is retained but unscored.** The tool's own message: "unscored: the reference shows no content column, card grid or list". Both sides show the viewer with its Info panel open (the state both products have); Immich's full-window viewer still has no text, grid or list in its main area, so the run is incomplete for that reason. Both pictures are in the report and in `../reference/p04-viewer-info.jpg` to be judged by eye.
- **N/A (left out of both lists):** P14 Requests (neither product has removal requests); P15 stack versions and P17 compare copies (checked 2026-12-08: the demo holds no stack among its assets and its duplicate finder shows none).
- **Low pairs, kept differences.** P08 album page (0.12) and P20 phone album (0.05): our album page now has Immich's structure (title, dates and item count, no member column on a phone and none on a private album, no "From" badges, day headings with the date only), but the tool reads Immich's album as a grid of equal cards because its three (P08) and nine (P20) photographs have the same aspect ratio, while ours keep each photograph's own aspect in justified rows, as Immich does with mixed photographs; worst rows: cards across / card width (Immich only), content start / width (ours only). P10 create link (0.40): the form is now a narrow card as Immich's; the page behind it is the album page above. P03 search results (0.14): Immich's results for "beach" are one dense grid, ours for a person filter a short dated grid; worst rows as P08. Phone P18 (0.46) and P19 (0.46): rows now 106 px, the height of Immich's phone rows (the earlier 96 px fell below the tool's 100 px picture size); the info sheet covers the right of the photo as Immich's does.

## Files

| File | What it is |
| --- | --- |
| `reference.json`, `candidate.json` | the measured facts of the 14 desktop pairs on each side (names are the pairs' numbers and slugs) |
| `layout-compare.txt` | the comparison: each pair's score and its structure rows, candidate value, reference value and agreement |
| `report/index.html` | the side-by-side report page with both pictures of every pair (opens from a checkout; it loads nothing from elsewhere) |
| `phone/reference.json`, `phone/candidate.json`, `phone/layout-compare.txt`, `phone/report/` | the same for the three phone pairs |

Every photograph in the reference pictures of both reports is blurred (a CSS blur filter applied after the facts were taken), so no real person can be recognised. No MHTML was used or committed: both sides were measured live. The raw reference pictures are not committed.

## How it was measured

| | |
| --- | --- |
| App | `fernshelf` 1.0.0 at commit `4a2dc47` (the rebuilt library on real photographs and the page commit; later commits change no measured state); host started from the repository root, so `runtime/registrations/fernshelf.json` is in use and the pictures show |
| Host | the repository's shared Web Host `runtime/web/server.cjs`, public runtime 1.6.0, on Node v22.23.1 |
| Run | a fresh run `layout`, profile `sandbox`, of the reference library: account `fernshelf-maya` (the fictional Maya Fenwick), clock 2026-11-20 09:00 −08:00. Pairs P08, P09 and P10 create a scratch album "Coast weekend" in that run, as `npm run evidence:capture` does |
| Browser | Chromium headless shell 1217 through Python Playwright 1.59, Python 3.12; locale en-US, time zone America/Los_Angeles, device scale 1 |
| Viewport | desktop 1280×900 on both sides; phone 390×844 with mobile emulation and touch on both sides |
| Settle time | Immich: network idle, then 3 s (4.5 s for search results). Fernshelf: the page's own `#app[aria-busy=false]`, then a scroll through the whole page (or the open dialog) and back, and a wait until every picture box holds a decoded picture (a state with a picture box that does not is not measured), then 0.8 s |
| Reference | https://demo.immich.app, server v3.4.2 (`GET /api/server/version` read in the same run), signed in with the "Login as demo user" link its login page publishes; measured 2026-12-08. Nothing was created, changed or deleted on the demo: dialogs were opened, measured and cancelled |
| States | reached by [`../../scripts/layout_states.py`](../../scripts/layout_states.py) (Python standard library and Playwright only) on both sides, following `scripts/capture-workflows.cjs` on the App side; facts are taken with the skill's own `FACTS` and pictures with its `shoot` |

Commands, from the repository root (`PLAYWRIGHT_BROWSERS_PATH` pointing at a Playwright browser download):

```sh
node runtime/web/server.cjs --app fernshelf --registry apps/fernshelf/web.registry.json \
  --run layout --profile sandbox --state-dir DIR --port PORT            # prints the access URL A
python3 -I apps/fernshelf/scripts/layout_states.py ref        reference.json        shots-ref        --width 1280 --height 900
python3 -I apps/fernshelf/scripts/layout_states.py cand       candidate.json        shots-app        --width 1280 --height 900 --access "$A"
python3 -I apps/fernshelf/scripts/layout_states.py ref-phone  phone/reference.json  phone/shots-ref  --width 390  --height 844
python3 -I apps/fernshelf/scripts/layout_states.py cand-phone phone/candidate.json  phone/shots-app  --width 390  --height 844 --access "$A"
# layout_states.py blurs every picture of the reference page (a CSS filter) after taking its facts, before the screenshot
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Fernshelf and Immich v3.4.2 demo (desktop 1280x900)" > layout-compare.txt          # writes report/
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py phone/reference.json phone/candidate.json \
  --title "Fernshelf and Immich v3.4.2 demo (phone 390x844)" --report phone/report > phone/layout-compare.txt
```

## Pages measured

Every state has its own address (`#/photos`, `#/albums/<id>`, `#/photos/<id>` …), reached by the clicks named here.

| Pair | Immich page (state) | Fernshelf state | Score |
| --- | --- | --- | ---: |
| p01-photos-grid | https://demo.immich.app/photos | Photos (the first view) | 0.94 |
| p02-search-filters | https://demo.immich.app/photos | Photos → Filters, Person: Dana chosen | 0.95 |
| p03-search-filtered | https://demo.immich.app/search?query=%7B%22query%22%3A%22beach%22%7D | Photos → Filters, Person: Dana → Search (the results page) | 0.14 |
| p04-photo-who-can-see | https://demo.immich.app/photos/a37649fb-4a2c-4ef4-967a-d1fec6689ba0 | search "rink" → the photo "From our seats, the whole rink" in the viewer, Info open at "who can see this" | unscored |
| p05-storage | https://demo.immich.app/user-settings?isOpen=user-usage-info | Storage | 0.75 |
| p06-add-to-album | https://demo.immich.app/photos | Photos, the third tile ticked → Add to album | 0.57 |
| p07-albums | https://demo.immich.app/albums | Albums | 0.92 |
| p08-album-page | https://demo.immich.app/albums/1e7afa79-add2-4a7c-9139-00caea345068 | Albums → New album "Coast weekend" → Add items, three photos added | 0.12 |
| p09-add-items-picker | https://demo.immich.app/albums/1e7afa79-add2-4a7c-9139-00caea345068 | "Coast weekend" → Add items, three photos picked | 0.90 |
| p10-create-link-form | https://demo.immich.app/albums/1e7afa79-add2-4a7c-9139-00caea345068 | "Coast weekend" with three photos → Share → Create link | 0.40 |
| p11-change-role | https://demo.immich.app/albums/c7e09884-c687-4ca3-8820-a5be692b1f37 | Reunion 2026 → Share → the role of Kofi Darrow → Contributor chosen | 0.77 |
| p12-sharing | https://demo.immich.app/sharing | Sharing | 0.62 |
| p13-delete-album-confirm | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | Reunion 2026 → ⋮ → Delete album, "Also end access" ticked | 0.50 |
| p16-trash | https://demo.immich.app/trash | Trash | 0.44 |
| p18-phone-photos | https://demo.immich.app/photos | Photos at 390 px | 0.46 |
| p19-phone-photo-info | https://demo.immich.app/photos/11b84a96-f89e-4059-988f-67cb50a807dd | the stacked photo it-2611-0942 in the viewer → Info, at 390 px | 0.46 |
| p20-phone-album | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | menu → Albums → Reunion 2026, at 390 px | 0.05 |
