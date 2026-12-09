# Layout measurement against the reference product

How closely Fernshelf's pages reproduce the structure of the reference product's pages (Immich v3.4.2's public demo), measured with the repository skill [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) (facts version 9, run unchanged). Each pair is one screenshot pair of [`../reference-pairs.md`](../reference-pairs.md), where every pair's score sits in its **Layout** column with the worst rows cited where a difference is kept.

| Run | Pairs | Average | Result |
| --- | ---: | ---: | --- |
| Desktop 1280×900 | 14 of 14 | 0.73 | pass, complete (P16 scored for the first time: the demo's trash held items); lowest P04 0.49 and P16 0.59, explained below |
| Phone 390×844 | 3 | 0.63 | pass; lowest P20 0.47 |

Measured on 2026-12-08, 17:39–17:45 Pacific (reference states: desktop 17:40–17:42, phone 17:44–17:45; each pair's URL is in `reference.json`), on commit `230e589`, the final page commit: the library now runs to the clock 2026-12-31 09:00, and the page itself is the one measured before (only the list of preview files changed). The previous committed run (07:01–07:07 Pacific the same day, pages of `5cfcf76`, the November library) gave desktop 0.77 over 13 of 14 (incomplete, P16 unscored) and phone 0.63 over 3; the run before it (commit `4a2dc47`'s pages) desktop 0.62 and phone 0.33; the run of 2026-12-01/02 desktop 0.58 over 15 and phone 0.70 over 3. **The demo changes during the day:** its trash was empty at 07:01 and held items at 17:42; the albums used for P08–P10, P13 and P20 are the ones chosen in the morning (`1e7afa79…`, `cebb37e1…`). Nothing was created, changed or deleted on the demo.

| Pair | Before (07:01 run, November library) | After (17:39 run, library to 2026-12-31) | Why it moved |
| --- | ---: | ---: | --- |
| P01 photos grid | 0.81 | 0.60 | the newest days now open the grid (see below) |
| P02 filters | 0.81 | 0.60 | the same grid behind the panel |
| P03 search results | 0.69 | 0.69 | — |
| P04 viewer + Info | 0.50 | 0.49 | — (the reference side's hidden-menu text, as before) |
| P05 storage | 0.77 | 0.78 | — |
| P06 add to album | 0.87 | 0.97 | the chooser lists 13 albums now, so its album rows (374 × 84, as Immich's 374 × 80) outnumber the grid's day blocks behind it as the tool's card group |
| P07 albums | 0.92 | 0.93 | one more album card (picture share 36 % on both sides) |
| P08 album page | 0.82 | 0.82 | — |
| P09 add items | 0.75 | 0.75 | — |
| P10 create link | 0.84 | 0.84 | — |
| P11 change role | 0.91 | 0.91 | — |
| P12 sharing | 0.62 | 0.60 | the new shared album is the first card |
| P13 delete album | 0.65 | 0.65 | — |
| P16 trash | unscored (demo trash empty) | 0.59 | the demo's trash held items |
| P18 phone photos | 0.82 | 0.84 | — |
| P19 phone info | 0.59 | 0.59 | — |
| P20 phone album | 0.47 | 0.47 | — |

- **P01 and P02 fell from 0.81 to 0.60, with the page unchanged.** Why: the tool now finds no card group on our side (worst rows: cards across, width and height, none of ours against Immich's 3 × 160 × 283). With the clock on 2026-12-31 the grid opens on 30 and 29 December (one wide bus photograph each) and 26 December (four photographs, three of them 2.4:1 or wider), so no three tiles of one width are on the first screen; on the November library it opened on a day of similar photographs. What a user sees: each very wide photograph fills a row on its own, cropped to the row height, where Immich's justified layout would fit two of them into one lower row. That is a real difference of the grid's row rule (ours never lowers a row below its target height), kept in this round: changing the row rule changes every view's layout and every capture, and the pair stays above the mark. The data was not re-picked for the measurement.
- **P16 trash (0.59).** Scored for the first time: the demo's trash held items at 17:42 (two per row, 283 px tall). Worst rows: list rows (Immich lays the trash out as full-width timeline rows; our deletion days sit side by side, one to four tiles each, which the tool reads as neither cards nor rows) and picture share 48 % vs 39 %. The composite is in `../reference/p16-trash.jpg`.
- **P12 sharing (0.60).** The new shared album "Christmas trip north" is the first card; worst rows: card size (180 × 231 vs 252 × 356) and our list of who sees what below the cards (Immich has none).
- **P03 search results (0.69).** P03 compares Fernshelf's results for one place filter, Place: Kenmore, Washington (11 photographs, unchanged by the December weeks), with the demo's search for one person (11 photographs). Worst rows: card width (181 vs 352) and picture share.
- **P04 viewer with Info (0.49).** Both sides have the same 360 px info column (agreement 100 %). Worst rows: content start and width, which exist on the reference only because the 12 entries of Immich's closed ⋮ menu are laid out (invisible to the eye) in its main area, with the "Go back" tooltip; when the pointer is elsewhere the reference has no text column and the pair is unscored.
- **P20 phone album (0.47).** Worst rows: cards across and width (Immich's three day sections stacked; Reunion 2026 is one afternoon, so one section of two-across tiles) and picture share (Immich's phone tiles are under the tool's 100 px picture size; ours are 106 px tall).
- **N/A (left out of both lists):** P14 Requests (neither product has removal requests); P15 stack versions and P17 compare copies (checked 2026-12-08: the demo holds no stack among its assets and its duplicate finder shows none).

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
| App | `fernshelf` 1.0.0 at commit `230e589` (final pages and library; later commits change no measured state); host started from the repository root, so `runtime/registrations/fernshelf.json` is in use and the pictures show |
| Host | the repository's shared Web Host `runtime/web/server.cjs`, public runtime 1.6.0, on Node v22.23.1 |
| Run | a fresh run `layout`, profile `sandbox`, of the reference library: account `fernshelf-maya` (the fictional Maya Fenwick), clock 2026-12-31 09:00 −08:00. Pairs P09, P08 and P10 share one scratch album "Gig Harbor" made in that run, filled from the picker filtered by that place, as `npm run evidence:capture` does |
| Browser | Chromium headless shell 1217 through Python Playwright 1.59, Python 3.12; locale en-US, time zone America/Los_Angeles, device scale 1 |
| Viewport | desktop 1280×900 on both sides; phone 390×844 with mobile emulation and touch on both sides |
| Settle time | Immich: network idle, then 3 s (4.5 s for search results), then until every picture in the window is loaded and decoded (count recorded as `pictures_loaded`), then 1 s. Fernshelf: the page's own `#app[aria-busy=false]`, then a scroll through the whole page (or the open dialog) and back, and a wait until every picture box holds a decoded picture (a state with a picture box that does not is not measured), then 0.8 s |
| Reference | https://demo.immich.app, server v3.4.2 (`GET /api/server/version` read in the same run), signed in with the "Login as demo user" link its login page publishes; measured 2026-12-08 17:39–17:45 Pacific. Nothing was created, changed or deleted on the demo: dialogs were opened, measured and cancelled |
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
| p01-photos-grid | https://demo.immich.app/photos | Photos (the first view) | 0.81 |
| p02-search-filters | https://demo.immich.app/photos | Photos → Filters, Place: Kenmore, Washington chosen | 0.81 |
| p03-search-filtered | https://demo.immich.app/search?query=%7B%22personIds%22%3A%5B%22019e7328-da48-4906-a308-36e2645a97d6%22%5D%7D (one person, 11 photographs) | Photos → Filters, Place: Kenmore, Washington → Search (the results page, 11 photographs) | 0.69 |
| p04-photo-who-can-see | https://demo.immich.app/photos/a37649fb-4a2c-4ef4-967a-d1fec6689ba0 | search "pitch" → the photo "From our seats, the whole pitch" in the viewer, Info open at "who can see this" | 0.50 |
| p05-storage | https://demo.immich.app/user-settings?isOpen=user-usage-info | Storage | 0.77 |
| p06-add-to-album | https://demo.immich.app/photos | Photos, the third tile ticked → Add to album | 0.87 |
| p07-albums | https://demo.immich.app/albums | Albums | 0.92 |
| p08-album-page | https://demo.immich.app/albums/1e7afa79-add2-4a7c-9139-00caea345068 (7 photos, 2 days) | "Gig Harbor" (made by P09) → Add items, filtered by "Gig Harbor", every photo picked and added (7 photos, 1 day) | 0.82 |
| p09-add-items-picker | https://demo.immich.app/albums/1e7afa79-add2-4a7c-9139-00caea345068 | Albums → New album "Gig Harbor" → Add items, filtered by "Gig Harbor", every photo picked | 0.75 |
| p10-create-link-form | https://demo.immich.app/albums/1e7afa79-add2-4a7c-9139-00caea345068 | "Gig Harbor" with its 7 photos → Share → Create link | 0.84 |
| p11-change-role | https://demo.immich.app/albums/c7e09884-c687-4ca3-8820-a5be692b1f37 | Reunion 2026 → Share → the role of Kofi Darrow → Contributor chosen | 0.91 |
| p12-sharing | https://demo.immich.app/sharing | Sharing | 0.62 |
| p13-delete-album-confirm | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | Reunion 2026 → ⋮ → Delete album, "Also end access" ticked | 0.65 |
| p16-trash | https://demo.immich.app/trash (empty at this run) | Trash | unscored |
| p18-phone-photos | https://demo.immich.app/photos | Photos at 390 px | 0.82 |
| p19-phone-photo-info | https://demo.immich.app/photos/11b84a96-f89e-4059-988f-67cb50a807dd | the stacked photo it-2611-0942 in the viewer → Info, at 390 px | 0.59 |
| p20-phone-album | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | menu → Albums → Reunion 2026, at 390 px | 0.47 |
