# Layout measurement against the reference product

How closely Fernshelf's pages reproduce the structure of the reference product's pages (Immich v3.4.2's public demo), measured with the repository skill [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) (facts version 9, run unchanged). Each pair is one screenshot pair of [`../reference-pairs.md`](../reference-pairs.md), where every pair's score sits in its **Layout** column with the worst rows cited where a difference is kept.

| Run | Pairs | Average | Result |
| --- | ---: | ---: | --- |
| Desktop 1280×900 | 14 of 14 | 0.72 | pass, complete; lowest P04 0.49, explained below |
| Phone 390×844 | 3 | 0.70 | pass; measured again 19:42–19:43 Pacific with P20 on a three-day album (below) |

Measured on 2026-12-08, 18:59–19:05 Pacific (reference states: desktop 18:59–19:02, phone 19:04–19:05; each pair's URL is in `reference.json`), on commit `32f3265`, the final page commit: the grid now lays out its rows as Immich's timeline (a row is filled at the row height and scaled down to fit; a wide photograph shares its row; no tile is drawn larger than its picture file), and the last days before the clock are two ordinary winter walks instead of two bus interiors. Earlier committed runs the same day: 17:39 (page of `230e589`, library to 2026-12-31) desktop 0.73 over 14 and phone 0.63 over 3; 07:01 (pages of `5cfcf76`, November library) desktop 0.77 over 13 of 14 and phone 0.63; before that 0.62 / 0.33 and, on 2026-12-01/02, 0.58 over 15 / 0.70 over 3. Nothing was created, changed or deleted on the demo; its trash held items at both evening runs.

| Pair | 07:01 (November library) | 17:39 (December library, old rows) | 18:59 (final) | Why it moved in the final run |
| --- | ---: | ---: | ---: | --- |
| P01 photos grid | 0.81 | 0.60 | 0.58 | the wide-photo strips are gone (Dec 26 now 2 per row, Dec 30/29 four and five 4:3 photos); the tool still finds no run of three equal tiles: Immich's first screen is portraits 160 × 283, ours landscape walks, and our full-width day sections read as list rows |
| P02 filters | 0.81 | 0.60 | 0.59 | the same grid behind the panel |
| P03 search results | 0.69 | 0.69 | 0.85 | the 11 Kenmore results now sit in rows of equal height, as Immich's results do |
| P04 viewer + Info | 0.50 | 0.49 | 0.49 | — (the reference's hidden-menu text, as before) |
| P05 storage | 0.77 | 0.78 | 0.56 | our "largest items" tiles now have one width at one height, so the tool finds a card group there (386 × 217) that the reference page, which has no pictures, lacks; the page is otherwise the same |
| P06 add to album | 0.87 | 0.97 | 0.70 | the grid behind the chooser now has full-width day sections the tool reads as list rows (936 × 376) |
| P07 albums | 0.92 | 0.93 | 0.93 | — |
| P08 album page | 0.82 | 0.82 | 0.87 | — |
| P09 add items | 0.75 | 0.75 | 0.71 | picker tiles 243 × 182 in rows of five, against Immich's 160 × 283 portraits |
| P10 create link | 0.84 | 0.84 | 0.87 | — |
| P11 change role | 0.91 | 0.91 | 0.84 | the album page behind the dialog: equal tiles 243 × 182 vs Immich's 292 × 220 |
| P12 sharing | 0.62 | 0.60 | 0.60 | — |
| P13 delete album | 0.65 | 0.65 | 0.59 | as P11; Immich's dialog page has no text column |
| P16 trash | unscored | 0.59 | 0.91 | our trash rows now read like Immich's (equal-height rows of tiles) |
| P18 phone photos | 0.82 | 0.84 | 0.90 | — (19:42 run: 0.90) |
| P19 phone info | 0.59 | 0.59 | 0.59 | — (19:42 run: 0.59) |
| P20 phone album | 0.47 | 0.47 | 0.00 at 18:59 (Reunion 2026), **0.60** at 19:42 (Christmas trip north) | see below |

- **P20 phone album: state matched (0.00 → 0.60), phone run 0.497 → 0.70.** The reference album spans three days (three day sections, 14 items); at 18:59 ours was Reunion 2026, one afternoon of 12. P20 now opens "Christmas trip north" (24–26 December, 8 items, three day sections), in `scripts/layout_states.py`, the capture script (frame `phone-05-album`) and the composite alike; nothing else changed (same page commit, same tiles; no description line, which Fernshelf albums do not have). The phone run was measured again for all three pairs on 2026-12-08 19:42–19:43 Pacific; the desktop run is unchanged (no desktop page or state changed). Facts read from `phone/reference.json` and `phone/candidate.json`:
  - Reference: no top bar, no content column (fewer than 12 text pieces), cards 1 across, 374 × 130 (its three day sections, stacked), picture share 0: its tiles are about 124 × 93, and the tool counts a picture only when it is at least 100 px on both sides, so 93 px tiles do not count.
  - Ours at 18:59 (Reunion 2026): no top bar, no content column, no cards (tiles about 125 × 94, under the 150 px card width), picture share 0 (94 px tall) — hence 0.00.
  - Ours at 19:42 (Christmas trip north): no top bar, no content column, cards 1 across, 232 × 94 (the three wide photographs of 26 December, equal width at the row height), picture share 13 % (pictures at least 100 px on both sides). Score 0.60; worst rows card width (232 vs 374) and height (94 vs 130).
- **P01 and P02.** The full-width, cropped and enlarged strips the previous run showed are gone; no tile is drawn larger than its picture (checked in the browser test on every view at both widths). The remaining gap is the content: the reference's first screen is a day of portrait thumbnails, ours two days of landscape walk photographs.
- **P04 viewer with Info (0.49).** Both sides have the same 360 px info column. Worst rows: content start and width, which exist on the reference only because Immich's closed ⋮ menu is laid out (invisible) in its main area.
- **N/A (left out of both lists):** P14 Requests (neither product has removal requests); P15 stack versions and P17 compare copies (the demo holds no stack and its duplicate finder shows none).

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
| App | `fernshelf` 1.0.0 at commit `32f3265` (final pages and library; later commits change no measured state); host started from the repository root, so `runtime/registrations/fernshelf.json` is in use and the pictures show |
| Host | the repository's shared Web Host `runtime/web/server.cjs`, public runtime 1.6.0, on Node v22.23.1 |
| Run | a fresh run `layout`, profile `sandbox`, of the reference library: account `fernshelf-maya` (the fictional Maya Fenwick), clock 2026-12-31 09:00 −08:00. Pairs P09, P08 and P10 share one scratch album "Gig Harbor" made in that run, filled from the picker filtered by that place, as `npm run evidence:capture` does |
| Browser | Chromium headless shell 1217 through Python Playwright 1.59, Python 3.12; locale en-US, time zone America/Los_Angeles, device scale 1 |
| Viewport | desktop 1280×900 on both sides; phone 390×844 with mobile emulation and touch on both sides |
| Settle time | Immich: network idle, then 3 s (4.5 s for search results), then until every picture in the window is loaded and decoded (count recorded as `pictures_loaded`), then 1 s. Fernshelf: the page's own `#app[aria-busy=false]`, then a scroll through the whole page (or the open dialog) and back, and a wait until every picture box holds a decoded picture (a state with a picture box that does not is not measured), then 0.8 s |
| Reference | https://demo.immich.app, server v3.4.2 (`GET /api/server/version` read in the same run), signed in with the "Login as demo user" link its login page publishes; measured 2026-12-08 18:59–19:05 Pacific. Nothing was created, changed or deleted on the demo: dialogs were opened, measured and cancelled |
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
| p20-phone-album | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | menu → Albums → Christmas trip north (three days), at 390 px | 0.60 |
