# Layout measurement against the reference product

How closely Fernshelf's pages reproduce the structure of the reference product's pages (Immich v3.4.2's public demo), measured with the repository skill [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) (facts version 9, run unchanged). Each pair is one screenshot pair of [`../reference-pairs.md`](../reference-pairs.md), where every pair's score sits in its **Layout** column with the worst rows cited where a difference is kept.

| Run | Pairs | Average | Result |
| --- | ---: | ---: | --- |
| Desktop 1280×900 | 15 | 0.58 | pass |
| Phone 390×844 | 3 | 0.70 | pass |

The Fernshelf side was measured again on 2026-12-02 after every item got a preview picture (the reference facts and pictures are those of 2026-12-01, unchanged); before that change the same pairs measured desktop 0.56 over 15 and phone 0.72 over 3. Measured the same way on 2026-12-01 before the current layout (library views with a photo panel beside them, the album inside the app frame with its members and links on the page, no top bar across the window): desktop 0.36 over 16 of 17 pairs (incomplete: the empty trash cannot be scored), phone 0.63 over 3.

Not measured (N/A, left out of both measurement lists, as the skill asks): **P14 Requests**, because neither product has removal requests and a substitute page is not that step's page; **P16 Trash**, because the demo's trash is empty, an empty state has no content column, grid or list and cannot be scored, and filling it would mean deleting photos from a shared demo.

## Files

| File | What it is |
| --- | --- |
| `reference.json`, `candidate.json` | the measured facts of the 15 desktop pairs on each side (names are the pairs' numbers and slugs) |
| `layout-compare.txt` | the comparison: each pair's score and its structure rows, candidate value, reference value and agreement |
| `report/index.html` | the side-by-side report page with both pictures of every pair (opens from a checkout; it loads nothing from elsewhere) |
| `phone/reference.json`, `phone/candidate.json`, `phone/layout-compare.txt`, `phone/report/` | the same for the three phone pairs |

Real people's faces in the reference pictures of both reports are blurred (pixelated, then blurred, in boxes chosen by looking at each picture). No MHTML was used or committed: both sides were measured live. The raw reference pictures are not committed.

## How it was measured

| | |
| --- | --- |
| App | `fernshelf` 1.0.0 at commit `46925d4` (the page, fixture, images and preview pictures measured; the page and its data are unchanged in later commits); host started from the repository root, so `runtime/registrations/fernshelf.json` is in use and the pictures show |
| Host | the repository's shared Web Host `runtime/web/server.cjs`, public runtime 1.6.0, on Node v22.23.1 |
| Run | a fresh run `layout`, profile `sandbox`, of the reference library: account `fernshelf-maya` (the fictional Maya Fenwick), clock 2026-11-20 09:00 −08:00. Pairs P08, P09 and P10 create a scratch album "Coast weekend" in that run, as `npm run evidence:capture` does |
| Browser | Chromium 147.0.7727.15 (headless shell) through Python Playwright 1.59.0, Python 3.12; locale en-US, time zone America/Los_Angeles, device scale 1 |
| Viewport | desktop 1280×900 on both sides; phone 390×844 with mobile emulation and touch on both sides |
| Settle time | Immich: network idle, then 3 s (4.5 s for search results). Fernshelf: the page's own `#app[aria-busy=false]`, then a scroll through the whole page (or the open dialog) and back, and a wait until every picture box holds a decoded picture (a state with a picture box that does not is not measured), then 0.8 s |
| Reference | https://demo.immich.app, server v3.4.2 (`GET /api/server/version` read in the same run), signed in with the "Login as demo user" link its login page publishes; measured 2026-12-01, 22:12–22:18 Pacific. Nothing was created, changed or deleted on the demo: dialogs were opened, measured and cancelled |
| States | reached by [`../../scripts/layout_states.py`](../../scripts/layout_states.py) (Python standard library and Playwright only) on both sides, following `scripts/capture-workflows.cjs` on the App side; facts are taken with the skill's own `FACTS` and pictures with its `shoot` |

Commands, from the repository root (`PLAYWRIGHT_BROWSERS_PATH` pointing at a Playwright browser download):

```sh
node runtime/web/server.cjs --app fernshelf --registry apps/fernshelf/web.registry.json \
  --run layout --profile sandbox --state-dir DIR --port PORT            # prints the access URL A
python3 -I apps/fernshelf/scripts/layout_states.py ref        reference.json        shots-ref        --width 1280 --height 900
python3 -I apps/fernshelf/scripts/layout_states.py cand       candidate.json        shots-app        --width 1280 --height 900 --access "$A"
python3 -I apps/fernshelf/scripts/layout_states.py ref-phone  phone/reference.json  phone/shots-ref  --width 390  --height 844
python3 -I apps/fernshelf/scripts/layout_states.py cand-phone phone/candidate.json  phone/shots-app  --width 390  --height 844 --access "$A"
# faces in shots-ref and phone/shots-ref blurred here, before the report copies the pictures
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Fernshelf and Immich v3.4.2 demo (desktop 1280x900)" > layout-compare.txt          # writes report/
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py phone/reference.json phone/candidate.json \
  --title "Fernshelf and Immich v3.4.2 demo (phone 390x844)" --report phone/report > phone/layout-compare.txt
```

## Pages measured

Fernshelf is a single-page App: every state is the access URL's page (`http://127.0.0.1:PORT/`) reached by the clicks named here.

| Pair | Immich page (state) | Fernshelf state | Score |
| --- | --- | --- | ---: |
| p01-photos-grid | https://demo.immich.app/photos | Photos (the first view) | 0.63 |
| p02-search-filters | https://demo.immich.app/photos, search box → Advanced filters | Photos → Filters, Person: Dana chosen | 0.63 |
| p03-search-filtered | https://demo.immich.app/search?query=%7B%22query%22%3A%22beach%22%7D | Photos → Filters, Person: Dana → Search | 0.35 |
| p04-photo-who-can-see | https://demo.immich.app/photos/a37649fb-4a2c-4ef4-967a-d1fec6689ba0 (Info open) | search "hall" → the photo "Everyone on the hall steps" in the viewer, info panel at "who can see this" | 0.49 |
| p05-storage | https://demo.immich.app/user-settings?isOpen=user-usage-info | Storage | 0.55 |
| p06-add-to-album | https://demo.immich.app/photos, one photo selected → Add to album | Photos, the third tile ticked → Add to album | 0.31 |
| p07-albums | https://demo.immich.app/albums | Albums | 0.92 |
| p08-album-page | https://demo.immich.app/albums/cccdd9f7-6a0f-4ed1-9dc0-ad8774ff9798 | Albums → New album "Coast weekend" → Add items, three photos added | 0.35 |
| p09-add-items-picker | https://demo.immich.app/albums/cccdd9f7-6a0f-4ed1-9dc0-ad8774ff9798 → Add photos | Albums → New album "Coast weekend" → Add items, three photos picked | 0.47 |
| p10-create-link-form | https://demo.immich.app/albums/cccdd9f7-6a0f-4ed1-9dc0-ad8774ff9798 → Share → Create link | "Coast weekend" with three photos → Share → Create link | 0.35 |
| p11-change-role | https://demo.immich.app/albums/c7e09884-c687-4ca3-8820-a5be692b1f37 → Share (Options) | Albums → Reunion 2026 → Share → the role of Kofi Darrow → Contributor chosen | 0.90 |
| p12-sharing | https://demo.immich.app/sharing | Sharing | 0.62 |
| p13-delete-album-confirm | https://demo.immich.app/albums/cccdd9f7-6a0f-4ed1-9dc0-ad8774ff9798 → ⋮ → Delete album | Albums → Reunion 2026 → ⋮ → Delete album, "Also end access" ticked | 0.79 |
| p15-stack-versions | https://demo.immich.app/photos/11b84a96-f89e-4059-988f-67cb50a807dd (Info open) | the stacked photo "Dana and Iris at the cake table (cropped)" in the viewer, info panel at the version list | 0.50 |
| p17-compare-copies | https://demo.immich.app/utilities/duplicates | Storage → the first photo under Duplicate copies (the Duplicates page) | 0.82 |
| p18-phone-photos | https://demo.immich.app/photos (390×844) | Photos at 390 px | 0.91 |
| p19-phone-photo-info | https://demo.immich.app/photos/11b84a96-f89e-4059-988f-67cb50a807dd (Info open, 390×844) | the stacked photo in the viewer → Info, at 390 px | 0.47 |
| p20-phone-album | https://demo.immich.app/albums/cccdd9f7-6a0f-4ed1-9dc0-ad8774ff9798 (390×844) | menu → Albums → Reunion 2026, at 390 px | 0.71 |
