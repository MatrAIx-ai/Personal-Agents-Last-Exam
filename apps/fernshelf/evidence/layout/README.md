# Layout measurement against the reference product

How closely Fernshelf's pages reproduce the structure of the reference product's pages (Immich v3.4.2's public demo), measured with the repository skill [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) (facts version 9, run unchanged). Each pair is one screenshot pair of [`../reference-pairs.md`](../reference-pairs.md), where every pair's score sits in its **Layout** column with the worst rows cited where a difference is kept.

| Run | Pairs | Average | Result |
| --- | ---: | ---: | --- |
| Desktop 1280×900 | 13 scored of 14 | 0.77 | incomplete (P16 unscored: the demo's trash was empty), above the 0.50 mark; lowest P04 0.50, explained below |
| Phone 390×844 | 3 | 0.63 | pass; lowest P20 0.47 |

Measured on 2026-12-08, 07:01–07:07 Pacific, on commit `a13d2e7` (pages of `5cfcf76`) (the library re-read for truth and the pages built as Immich's; later commits change only evidence and docs). The previous committed run on the same day (commit `4a2dc47`'s pages) gave desktop 0.62 over 13 (incomplete, P04 unscored) and phone 0.33 over 3 (fail); the run of 2026-12-01/02 gave desktop 0.58 over 15 and phone 0.70 over 3. **The demo changed since 2026-12-01, and during 2026-12-08:** every timeline thumbnail now loads (the earlier capture had grey placeholder blocks, which the tool counted as a card grid); the demo holds no stack and no duplicate (P15 and P17 are N/A); album `1e7afa79…` used for P08–P10 held three photos in the morning and seven (on two days) from about noon; the trash held five items in the morning, two later, and none at this run. Two reference passes against one candidate on that day also differed (P01 0.60 and 0.94 before this round's changes), mostly because a reference was taken before its thumbnails had loaded. This run therefore waits on the reference side until every picture in the window reports loaded and decoded (up to 30 s) before it takes the facts, and records the count in `reference.json` (`pictures_loaded`): all 17 reference states reported every picture loaded.

Why the scores moved, pair by pair, with the elements behind each fact on each side: `PAIRS.md` of this round's working notes (kept outside the package) and [`../reference-pairs.md`](../reference-pairs.md). In short: the album bar and the tile marks are icons, as Immich's (icon glyphs written as text had made our pages read as text columns); every tile is one kind of element (`fs-tile` first, ordinary and contribution tiles alike); day headings carry the date alone; a confirmation is a toast that goes on navigation, not a banner in the page; while selecting, the selection bar replaces the top bar; on a phone the info panel is a 360 px column beside the photo, its heading part of the panel; and the states were matched: the scripted album is one day out (seven photographs of one phone, as the reference album's seven), Reunion 2026 is one afternoon of one phone at one match, and P03 compares a search by one person on both sides.

- **P16 is retained but unscored.** The tool's own message: "unscored: the reference shows no content column, card grid or list". The demo's trash was empty at this run ("Trashed photos and videos will show up here."); it held five items in the morning (trial score 0.95). Nothing can be put in the demo's trash without changing the shared demo. The composite is in `../reference/p16-trash.jpg`.
- **P03 search results (0.69).** P03 compares Fernshelf's results for one place filter, Place: Kenmore, Washington (11 photographs), with the demo's search for one person (11 photographs). The person filters of the library return at most 8 (Dana), so the place filter matching the reference's count was used. The two places that return 11 are Kenmore and Vancouver; the first by name was taken. The Fernshelf side of P02 and P03 was measured again at 08:14 Pacific on the same pages; the reference side of every pair is the 07:01–07:07 capture. Worst rows: card width (181 vs 352) and picture share 56 % vs 85 %.
- **P16 checked again.** The demo's trash was checked again every 15 minutes from 08:12 to 09:29 Pacific; it stayed empty, so P16 stays retained and unscored.
- **P04 viewer with Info (0.50).** Both sides have the same 360 px info column (agreement 100 %). Worst rows: content start and width, which exist on the reference only because the 12 entries of Immich's closed ⋮ menu are laid out (invisible to the eye) in its main area, with the "Go back" tooltip; when the pointer is elsewhere the reference has no text column and the pair is unscored, which is why P04 was unscored in the previous run.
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
| App | `fernshelf` 1.0.0 at commit `a13d2e7` (pages of `5cfcf76`, final library; later commits change no measured state); host started from the repository root, so `runtime/registrations/fernshelf.json` is in use and the pictures show |
| Host | the repository's shared Web Host `runtime/web/server.cjs`, public runtime 1.6.0, on Node v22.23.1 |
| Run | a fresh run `layout`, profile `sandbox`, of the reference library: account `fernshelf-maya` (the fictional Maya Fenwick), clock 2026-11-20 09:00 −08:00. Pairs P09, P08 and P10 share one scratch album "Gig Harbor" made in that run, filled from the picker filtered by that place, as `npm run evidence:capture` does |
| Browser | Chromium headless shell 1217 through Python Playwright 1.59, Python 3.12; locale en-US, time zone America/Los_Angeles, device scale 1 |
| Viewport | desktop 1280×900 on both sides; phone 390×844 with mobile emulation and touch on both sides |
| Settle time | Immich: network idle, then 3 s (4.5 s for search results), then until every picture in the window is loaded and decoded (count recorded as `pictures_loaded`), then 1 s. Fernshelf: the page's own `#app[aria-busy=false]`, then a scroll through the whole page (or the open dialog) and back, and a wait until every picture box holds a decoded picture (a state with a picture box that does not is not measured), then 0.8 s |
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
