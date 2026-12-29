# Layout measurement against the reference product

How closely Fernshelf's pages reproduce the structure of the reference product's pages (Immich's public demo: v4.0.1 at the run of 2026-12-29, v3.4.2 at the earlier ones), measured with the repository skill [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) (facts version 9, run unchanged). Each pair is one screenshot pair of [`../reference-pairs.md`](../reference-pairs.md), where every pair's score sits in its **Layout** column with the worst rows cited where a difference is kept.

| Run | Pairs | Average | Result |
| --- | ---: | ---: | --- |
| Desktop 1280×900 | 14 of 14 | 0.78 | pass, complete; lowest P04 0.48, explained below |
| Phone 390×844 | 3 | 0.68 | pass |

**This round (2026-12-29), after the review of 29 December.** The page changed (viewer pictures up to 1280 px, a shade behind the viewer's top bar, tiles with their own proportions in cards and dialogs, places corrected), so both sides were measured again on 2026-12-29: desktop 10:19:26–10:24:12 Pacific (reference 10:19:26–10:22:00, Fernshelf 10:22:02–10:24:12), phone 10:24:12–10:25:30 (reference 10:24:12–10:25:00, Fernshelf 10:25:01–10:25:30), on commit `8f3c25e`, the final page commit of this round. The demo now reports server **v4.0.1** (`GET /api/server/version`, read in the same run); the URLs are the same.

| Pair | 2026-12-28 | 2026-12-29 | Why it moved |
| --- | ---: | ---: | --- |
| P01 photos grid | 0.67 | 0.67 | — |
| P02 filters | 0.67 | 0.67 | — |
| P03 search results | 0.88 | 0.88 | — |
| P04 viewer + Info | 0.48 | 0.48 | — |
| P05 storage | 0.56 | 0.56 | — |
| P06 add to album | 0.72 | 0.74 | reference: the chooser list starts at 32 px again (48 px on 2026-12-28) |
| P07 albums | 0.93 | 0.93 | — |
| P08 album page | 0.96 | 0.96 | — |
| P09 add items | 0.77 | 0.77 | — |
| P10 create link | 0.94 | 0.94 | — |
| P11 change role | 0.87 | 0.87 | — |
| P12 sharing | 0.61 | 0.61 | — |
| P13 delete album | 0.96 | 0.96 | — |
| P16 trash | unscored | 0.87 | the demo's trash held photos at 10:13:46 (checked before the run), during the run (10:19–10:22) and at 10:25:30 (checked after): two per row, 283 px, as on 2026-12-08 |
| P18 phone photos | 0.93 | 0.85 | reference: the demo's first day on a phone is now one block 423 px tall (264 px before), picture share 44 % (29 %) |
| P19 phone info | 0.59 | 0.59 | — |
| P20 phone album | 0.60 | 0.60 | — |
| **Desktop average** | 0.77 over 13 of 14 (incomplete) | **0.78 over 14 (complete)** | |
| **Phone average** | 0.71 over 3 | **0.68 over 3** | |

Every Fernshelf fact is as on 2026-12-28 (only P18's page height, which the tool does not score, changed); every change of score is on the reference side. The changed parts of the page do not move a measured fact: in the viewer pair (P04, Info open) the picture element already took the same box before (the fitted photograph), only its pixels are sharper now; tiles in cards and dialogs are not among the measured states.

**The round of 2026-12-28, after the reviewer's list of 28 December.** Measured on 2026-12-28: desktop 01:55:48–02:00:40 Pacific (reference 01:55:48–01:58:22, Fernshelf 01:58:42–02:00:40), phone 02:00:55–02:02:10 (reference 02:00:55–02:01:43, Fernshelf 02:01:43–02:02:10), each side's pairs in the order of the tables below (each pair's URL is in `reference.json`), on commit `fd7215d`, the final page commit of this round (one shared rule against double clicks, the scroll place and focus kept when the viewer closes, writes checked against their own subject, covers drawn with the albums list, Refresh in the phone's top bar with the brand mark hidden there). Each side on a fresh run of the reference library (a second fresh run for the phone pairs). Nothing was created, changed or deleted on the demo. Per pair, before (2026-12-11) → now: P01 0.67 → 0.67, P02 0.67 → 0.67, P03 0.88 → 0.88, P04 0.48 → 0.48, P05 0.56 → 0.56, P06 0.74 → 0.72, P07 0.93 → 0.93, P08 0.96 → 0.96, P09 0.77 → 0.77, P10 0.94 → 0.94, P11 0.87 → 0.87, P12 0.61 → 0.61, P13 0.63 → 0.96, P16 0.59 → unscored; P18 0.93 → 0.93, P19 0.59 → 0.59, P20 0.74 → 0.60. Every Fernshelf value of every pair is the same as on 2026-12-11 except the phone top bar (Refresh shown, brand mark hidden), which no measured fact reads; every change of score comes from the reference side:

- **P16 trash: unscored.** The demo's trash showed no content column, card grid or list at 01:58 (the tool's message: "the reference shows no content column, card grid or list"); it was opened once more at 02:03 to see whether that had changed, and it had not. Ours shows the trash in rows of four, as before. Kept as measured, so the desktop run is incomplete (13 of 14 scored).
- **P13 delete album 0.63 → 0.96.** The reference album `cebb37e1…` ("2017'04 - April's Pictures") now holds 14 photographs on six days; its page behind the Confirm dialog reads as four cards across (292 px), close to ours (four across, 305 px).
- **P20 phone album 0.74 → 0.60.** The same reference album: its tiles are now about 124 × 93 px in rows of three, so its cards are 374 × 130 and no picture reaches the tool's 100 px on both sides (picture share none; it was 19 % with 172 px cards). Ours is unchanged (232 × 94, 13 %).
- **P06 add to album 0.74 → 0.72.** The reference's chooser list now starts at 48 px (was 32 px); ours 30 px as before.

The 2026-12-11 measurement follows as it was recorded.

Measured on 2026-12-11: desktop 00:13–00:19 Pacific (reference 00:13:00–00:16:12, Fernshelf 00:16:12–00:18:33), phone 00:06:32–00:07:45 (reference 00:06:32–00:07:19, Fernshelf 00:07:19–00:07:45), each side's pairs in the order of the tables below; each pair's URL is in `reference.json`), on commit `f9df6c9`, the final page commit of this round: the viewer is drawn as Immich's (the photo's actions are icon buttons over the photo; the picture element is the fitted photograph, centred in the whole area), the desktop grid's row height is 235 px (Immich's measured row height; it was 224 px), and P04 opens a portrait photograph, as the reference does. P08–P10 use a re-chosen reference album (below). A first desktop run at 00:01–00:04 on the old album gave 0.70 (P08 0.67, P10 0.74); the committed desktop run is the second. The previous committed run follows. Measured on 2026-12-08, 18:59–19:05 Pacific (reference states: desktop 18:59–19:02, phone 19:04–19:05; each pair's URL is in `reference.json`), on commit `32f3265`, the final page commit: the grid now lays out its rows as Immich's timeline (a row is filled at the row height and scaled down to fit; a wide photograph shares its row; no tile is drawn larger than its picture file), and the last days before the clock are two ordinary winter walks instead of two bus interiors. Earlier committed runs the same day: 17:39 (page of `230e589`, library to 2026-12-31) desktop 0.73 over 14 and phone 0.63 over 3; 07:01 (pages of `5cfcf76`, November library) desktop 0.77 over 13 of 14 and phone 0.63; before that 0.62 / 0.33 and, on 2026-12-01/02, 0.58 over 15 / 0.70 over 3. Nothing was created, changed or deleted on the demo; its trash held items at both evening runs.

| Pair | 07:01 (November library) | 17:39 (December library, old rows) | 2026-12-08 18:59 | 2026-12-11 (this round) | Why it moved |
| --- | ---: | ---: | ---: | ---: | --- |
| P01 photos grid | 0.81 | 0.60 | 0.58 | 0.67 | 235 px rows: the newest day fills rows of three, read as three cards across (309 × 232) |
| P02 filters | 0.81 | 0.60 | 0.59 | 0.67 | the same grid behind the panel |
| P03 search results | 0.69 | 0.69 | 0.85 | 0.88 | — |
| P04 viewer + Info | 0.50 | 0.49 | 0.49 | 0.48 | portrait photo (state match); picture share 53 % vs 61 % (Immich adds a map); content column still the reference's hidden ⋮ menu |
| P05 storage | 0.77 | 0.78 | 0.56 | 0.56 | — |
| P06 add to album | 0.87 | 0.97 | 0.70 | 0.74 | the grid behind the chooser (235 px rows) |
| P07 albums | 0.92 | 0.93 | 0.93 | 0.93 | — |
| P08 album page | 0.82 | 0.82 | 0.87 | 0.96 | reference album re-chosen: `51a75ac6…`, seven photographs on two days, unchanged since 2026-01-22 (the old album `1e7afa79…` was back to three photos: 0.67 at the 00:01 run) |
| P09 add items | 0.75 | 0.75 | 0.71 | 0.77 | picker rows at 235 px (the picker's timeline is the same on both albums) |
| P10 create link | 0.84 | 0.84 | 0.87 | 0.94 | the re-chosen album behind the dialog |
| P11 change role | 0.91 | 0.91 | 0.84 | 0.87 | — |
| P12 sharing | 0.62 | 0.60 | 0.60 | 0.61 | — |
| P13 delete album | 0.65 | 0.65 | 0.59 | 0.63 | — |
| P16 trash | unscored | 0.59 | 0.91 | 0.59 | demo trash shows no rows of tiles at this run; ours four per row (the demo's trash changes by the hour; kept as measured) |
| P18 phone photos | 0.82 | 0.84 | 0.90 | 0.93 | — |
| P19 phone info | 0.59 | 0.59 | 0.59 | 0.59 | — |
| P20 phone album | 0.47 | 0.47 | 0.00 at 18:59 (Reunion 2026), **0.60** at 19:42 (Christmas trip north) | 0.74 | — |

- **P20 phone album: state matched (0.00 → 0.60), phone run 0.497 → 0.70.** The reference album spans three days (three day sections, 14 items); at 18:59 ours was Reunion 2026, one afternoon of 12. P20 now opens "Christmas trip north" (24–26 December, 8 items, three day sections), in `scripts/layout_states.py`, the capture script (frame `phone-05-album`) and the composite alike; nothing else changed (same page commit, same tiles; no description line, which Fernshelf albums do not have). The phone run was measured again for all three pairs on 2026-12-08 19:42–19:43 Pacific; the desktop run is unchanged (no desktop page or state changed). Facts read from `phone/reference.json` and `phone/candidate.json`:
  - Reference: no top bar, no content column (fewer than 12 text pieces), cards 1 across, 374 × 130 (its three day sections, stacked), picture share 0: its tiles are about 124 × 93, and the tool counts a picture only when it is at least 100 px on both sides, so 93 px tiles do not count.
  - Ours at 18:59 (Reunion 2026): no top bar, no content column, no cards (tiles about 125 × 94, under the 150 px card width), picture share 0 (94 px tall) — hence 0.00.
  - Ours at 19:42 (Christmas trip north): no top bar, no content column, cards 1 across, 232 × 94 (the three wide photographs of 26 December, equal width at the row height), picture share 13 % (pictures at least 100 px on both sides). Score 0.60; worst rows card width (232 vs 374) and height (94 vs 130).
- **P01 and P02.** The full-width, cropped and enlarged strips the previous run showed are gone; no tile is drawn larger than its picture (checked in the browser test on every view at both widths). The remaining gap is the content: the reference's first screen is a day of portrait thumbnails, ours two days of landscape walk photographs.
- **P04 viewer with Info: state matched (0.49 → 0.48).** What was compared before: Immich's viewer on a portrait photograph (3082 × 4535) with Info open, against ours on the landscape photograph "From our seats, the whole pitch". What is compared now: the same reference against our portrait "Christmas lights in Mount Pleasant" (2120 × 2970), opened from the Photos grid as Immich's is from its timeline; it is in the shared album Christmas trip north, so "who can see this" shows its two members and its link. This is a state match of the same kind as P20's three-day album. Facts: reference side rail 360 right, content column 14 / 192, picture share 61 %; ours side rail 360 right, no content column, picture share 53 %. The reference's content column is the 12 entries of Immich's closed ⋮ menu (laid out at x 48 in a clipping box 0 px tall, which the tool does not count as cutting them away) plus its "Go back" tooltip; we add no text for the tool, so content start and width stay 0. Picture share: both viewers' picture elements are the fitted photograph (ours 642 × 900 since this round; before, the element was the whole area with the photo letterboxed inside it); Immich's page adds a map at the foot of its panel, which the plan does not have. No further tuning was done.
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
| App | `fernshelf` 1.0.0 at commit `8f3c25e` (final pages of the round of 2026-12-29; on 2026-12-28 `fd7215d`, on 2026-12-11 `f9df6c9`); host started from the repository root, so `runtime/registrations/fernshelf.json` is in use and the pictures show |
| Host | the repository's shared Web Host `runtime/web/server.cjs`, public runtime 1.6.0, on Node v22.23.1 |
| Run | a fresh run `layout`, profile `sandbox`, of the reference library: account `fernshelf-maya` (the fictional Maya Fenwick), clock 2026-12-31 09:00 −08:00. Pairs P09, P08 and P10 share one scratch album "Gig Harbor" made in that run, filled from the picker filtered by that place, as `npm run evidence:capture` does |
| Browser | Chromium headless shell 1217 through Python Playwright 1.59, Python 3.12; locale en-US, time zone America/Los_Angeles, device scale 1 |
| Viewport | desktop 1280×900 on both sides; phone 390×844 with mobile emulation and touch on both sides |
| Settle time | Immich: network idle, then 3 s (4.5 s for search results), then until every picture in the window is loaded and decoded (count recorded as `pictures_loaded`), then 1 s. Fernshelf: the page's own `#app[aria-busy=false]`, then a scroll through the whole page (or the open dialog) and back, and a wait until every picture box holds a decoded picture (a state with a picture box that does not is not measured), then 0.8 s |
| Reference | https://demo.immich.app, server v4.0.1 on 2026-12-29 and v3.4.2 before (`GET /api/server/version` read in the same run), signed in with the "Login as demo user" link its login page publishes; measured 2026-12-29 10:19–10:25 Pacific (2026-12-28 01:55–02:02 and 2026-12-11 00:06–00:19 before). Nothing was created, changed or deleted on the demo: dialogs were opened, measured and cancelled |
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
  --title "Fernshelf and Immich demo (desktop 1280x900)" > layout-compare.txt          # writes report/
python3 -I skills/env/skills/gui-layout-compare/scripts/layout_compare.py phone/reference.json phone/candidate.json \
  --title "Fernshelf and Immich demo (phone 390x844)" --report phone/report > phone/layout-compare.txt
```

## Pages measured

Every state has its own address (`#/photos`, `#/albums/<id>`, `#/photos/<id>` …), reached by the clicks named here.

| Pair | Immich page (state) | Fernshelf state | Score |
| --- | --- | --- | ---: |
| p01-photos-grid | https://demo.immich.app/photos | Photos (the first view) | 0.67 |
| p02-search-filters | https://demo.immich.app/photos | Photos → Filters, Place: Kenmore, Washington chosen | 0.67 |
| p03-search-filtered | https://demo.immich.app/search?query=%7B%22personIds%22%3A%5B%22019e7328-da48-4906-a308-36e2645a97d6%22%5D%7D (one person, 11 photographs) | Photos → Filters, Place: Kenmore, Washington → Search (the results page, 11 photographs) | 0.88 |
| p04-photo-who-can-see | https://demo.immich.app/photos/a37649fb-4a2c-4ef4-967a-d1fec6689ba0 (a portrait, Info open) | Photos → the portrait "Christmas lights in Mount Pleasant" in the viewer, Info open at "who can see this" | 0.48 |
| p05-storage | https://demo.immich.app/user-settings?isOpen=user-usage-info | Storage | 0.56 |
| p06-add-to-album | https://demo.immich.app/photos | Photos, the third tile ticked → Add to album | 0.74 |
| p07-albums | https://demo.immich.app/albums | Albums | 0.93 |
| p08-album-page | https://demo.immich.app/albums/51a75ac6-c945-4e45-87fe-ab753ec5063f (“2019'06 - June's Pictures”, 7 photographs on two days, unchanged since 2026-01-22) | "Gig Harbor" (made by P09) → Add items, filtered by "Gig Harbor", every photo picked and added (7 photos, 1 day) | 0.96 |
| p09-add-items-picker | https://demo.immich.app/albums/51a75ac6-c945-4e45-87fe-ab753ec5063f | Albums → New album "Gig Harbor" → Add items, filtered by "Gig Harbor", every photo picked | 0.77 |
| p10-create-link-form | https://demo.immich.app/albums/51a75ac6-c945-4e45-87fe-ab753ec5063f | "Gig Harbor" with its 7 photos → Share → Create link | 0.94 |
| p11-change-role | https://demo.immich.app/albums/c7e09884-c687-4ca3-8820-a5be692b1f37 | Reunion 2026 → Share → the role of Kofi Darrow → Contributor chosen | 0.87 |
| p12-sharing | https://demo.immich.app/sharing | Sharing | 0.61 |
| p13-delete-album-confirm | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | Reunion 2026 → ⋮ → Delete album, "Also end access" ticked | 0.96 |
| p16-trash | https://demo.immich.app/trash | Trash | 0.87 |
| p18-phone-photos | https://demo.immich.app/photos | Photos at 390 px | 0.85 |
| p19-phone-photo-info | https://demo.immich.app/photos/11b84a96-f89e-4059-988f-67cb50a807dd | the stacked photo it-2611-0942 in the viewer → Info, at 390 px | 0.59 |
| p20-phone-album | https://demo.immich.app/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d | menu → Albums → Christmas trip north (three days), at 390 px | 0.60 |
