# Layout comparison of pages 1 and 2 (gui-layout-compare)

Measured layout evidence for the GUI reference comparison of `docs/submission-evidence.md` section 1, made with the
repository's skill `skills/env/skills/gui-layout-compare` (`SKILL.md`, facts version 9). Every pair the original shows
without sign-in or purchase was measured, both sides in a real browser at 390 x 844 and in the same state, and scored
from 0 to 1.

**Result: four pairs, all scored; average 0.97 against the pass mark 0.50, pass; every pair scores 0.94 or more.** Open
[`report/index.html`](report/index.html) from a checkout (GitHub shows HTML as source). The other five pairs are N/A,
with their reasons below. This is a layout result, not App acceptance.

Both sides were measured by day on 2026-12-02: the reference pages from 15:32 UTC (8:32 AM in Denver, with the cafés
open) and Mochadillo's pages from 15:58 UTC, at the App's clock, Thursday 7:40 AM, when its first store is open. A night
measurement of the reference, with the cafés closed, is not like for like; see "The night measurement".

| Pair | Score | Worst rows (candidate vs reference, agreement) |
| --- | --- | --- |
| stores | 0.96 | picture share 35% vs 58% (60%); content width 341 vs 318 (93%); the card grid agrees: 1 across, 390 vs 386 px wide (99%), 172 vs 174 px tall (99%) |
| menu | 1.00 | card height 250 vs 278 (90%); content width 268 vs 262 (98%) |
| category | 0.94 | card height 544 vs 1242 (44%); picture share 30% vs 29% (95%) |
| item | 1.00 | content width 326 vs 303 (93%); picture share 11% vs 11% (98%); see the note on the field rows below |

## Files

- `reference.json`: the facts of the four reference pages measured on 2026-12-02 from 15:32 UTC, with every `shot` field removed, so it holds geometry, colours, type sizes and page URLs only.
- `candidate.json` and `shots-app/`: the facts and pictures of Mochadillo's four pages.
- `layout-compare.txt`: the comparison as `layout_compare.py` prints it.
- `report/`: the side-by-side report page. `report/shots/` holds Mochadillo's four pictures only. The reference panes read "no picture: measured without --shots".
- `reference-states.py`: the script that reaches the four reference states on the live site and measures them.

**Reference pictures.** The pictures of the reference pages are third-party material and are not in the repository, until the owner decides otherwise. The pictures of this measurement, and nine earlier public captures of the same pages (2026-12-02, phone emulation, no sign-in), are kept outside the repository, each with its source URL, capture time and SHA-256, ready to attach to the PR conversation, which the submission evidence contract allows. To make a report with both sides' pictures, measure the live pages again into a folder outside the repository (the reference side of step 2, with `--shots DIR`). Then run step 3 with that facts file and `--report` in a folder outside the repository.

**MHTML.** None was used: the four references are live public pages measured without sign-in. An MHTML of a signed-in session, for the rewards, cards or history pairs, would stay outside the repository, on the owner's machine. Only its facts would be committed, with its location stated here.

**Naming the references.** The reference is named only in the README's provenance section (`../../README.md`, References), as the approved proposal requires. Here the reference pages are given by path on the origin of reference C: in `reference.json`, in the table of pairs below and in the report's URL cells; the commands take that origin as `BASE_URL`. The prose uses the proposal's letters, as the rest of the package does.

## Run and versions

| Item | Value |
| --- | --- |
| App | mochadillo 1.0.0 (`apps/mochadillo`). The pages measured ran the GUI and App code that `../gui-sequences.json` records in `app_revision` (git object IDs of the package's entries but `evidence/` and `README.md`): `gui` `791f46471351783f5917a5804a45f54239f01d8b`, `gui/src` `f45ddc1099ef1f99d2b5fdcd4df27dde5c96c5e4` and `src` `c3771611ab89b7738946ea009a15c6dca2383006`. `git ls-tree <head> apps/mochadillo/ apps/mochadillo/gui/` prints the same IDs at the commit that holds this evidence. |
| Host | the public Web Host `runtime/web/server.cjs` (runtime 1.6.0, profile `sandbox`), started by `examples/web-demo.cjs --seed default` on Node 22.23.5 |
| Run measured | the evaluation dataset `data/default-seed.json` (2,218 records, SHA-256 `7c2d8e4c533b42fc306dcd3cd94cdaef41f4220e81b650fa9a632a3ffb35c44b`), served read-only through a temporary copy of the package at its clock, Thursday, December 3, 2026, 7:40 AM (`America/Denver`). All four pages share one browser context opened with the access link (`--first`), so no pickup store is chosen. |
| Browser | Chromium 141.0.7390.37, headless, from Python Playwright 1.56.0 (`--browser chromium`), the same on both sides |
| Viewport | 390 x 844 CSS px, device scale 1, on both sides. Mochadillo models a phone app: the owner decided on a phone layout designed for 390 x 844, like the two reference mobile apps (proposal section 1). The reference side is the reference's public web pages, which follow the same phone width. |
| Settle time | candidate: 2,500 ms after each load (`--settle-ms 2500`). Reference: 4,000 ms after each load (`reference-states.py` default), plus up to 15 s for the network to go idle and 7,000 ms after the store search. |
| Measured | reference on 2026-12-02 from 15:32:13 to 15:32:47 UTC; candidate from 15:58:07 UTC |

## Pairs

Candidate URLs start with the address the Host prints, `http://127.0.0.1:<port>/`. Reference: public pages of the site of reference C (README.md, References; proposal section 1), given here by path on that origin, measured live without sign-in on 2026-12-02 from 15:32 UTC.

| Pair | Mochadillo page and state | Reference page and state |
| --- | --- | --- |
| stores | `#page=menu&view=stores`: the store locator at 7:40 AM. Mode Any, no filter or search, no store chosen; the first card, Larch & 3rd, is selected, open now, and offers Pick up here. The town map, with a pin per store and the count of stores, sits over the cards. | /store-locator?map=39.72777,-104.993345,11z&place=Denver%2C%20CO: the store locator after a search for "Denver, CO", pickup, no café chosen. The cafés were open; the first card is selected and carries the order button. |
| menu | `#page=menu`: the menu home, no store chosen, pickup ASAP | /menu: the menu page, no café chosen |
| category | `#page=menu&category=espresso`: the espresso drinks category, no store chosen | /menu/coffee-espresso/hot-coffee-espresso: a category of hot espresso drinks, no café chosen |
| item | `#page=item&id=itm-mocha`: the mocha, hot, Medium, as the recipe makes it (with whipped cream), no store chosen | /menu/product/496/hot: a hot mocha drink with its default build, no café chosen |

**How the reference states were reached.** `reference-states.py` takes the site's base URL and the search text as arguments. It reads the page names and paths from `reference.json`. It opens every page in one anonymous browser context and never signs in. It works in two steps:

- First the store locator: the cookie banner is accepted for this session only, the search text "Denver, CO" goes into the search box, and the result is measured.
- Then the menu, the category and the item open at their paths.

The titles it printed were those of the store locator, the menu, the hot coffee and espresso category and the mocha drink, and the pictures kept outside the repository show those pages, not a sign-in or error page.

## N/A pairs

These pairs have no measured page, so they are left out of both facts files:

- **cart/checkout:** the original needs an account to order ahead. On 2026-12-02 at about 06:00 UTC, without sign-in, the only cafe found open (open 24 hours) answered that an account is required to order ahead there; the 15 other cafes searched in that city were closed. A closed cafe answers that ordering ahead is unavailable.
- **order status:** it needs a real paid order.
- **rewards and offers, gift cards and payment, order history and saved orders:** these are signed-in account pages, waiting for the owner's MHTML.

`../README.md` section 6 gives, for these pages, each proposal source and why it gives no screenshot pair, and compares the states with no public screenshot by rule text.

## Commands

From the repository root, with Python 3.9 or newer, `pip install playwright` and `python3 -m playwright install chromium`, and Node 18 or newer.

Step 2, the candidate side. Start the Host on the evaluation dataset; it prints the access link `http://127.0.0.1:<port>/#access=<token>`:

```sh
node apps/mochadillo/examples/web-demo.cjs --seed default
```

Then, in a second shell, with the printed link:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/mochadillo/evidence/layout/candidate.json \
  --width 390 --height 844 --browser chromium --settle-ms 2500 --shots apps/mochadillo/evidence/layout/shots-app \
  --first "http://127.0.0.1:<port>/#access=<token>" \
  stores="http://127.0.0.1:<port>/#page=menu&view=stores" menu="http://127.0.0.1:<port>/#page=menu" \
  category="http://127.0.0.1:<port>/#page=menu&category=espresso" item="http://127.0.0.1:<port>/#page=item&id=itm-mocha"
```

Step 2, the reference side, by day in Denver (about 13:00 to 03:00 UTC, when the cafés are open, as Mochadillo's first store is at its clock). `BASE_URL` is the origin of reference C (README.md, References), on which the paths in the table of pairs lie; `OUT.json` and `DIR` must be outside the repository (the script refuses a `--shots` folder inside it). The second command writes the facts without their pictures and keeps only each page's path, so the file names no site:

```sh
python3 apps/mochadillo/evidence/layout/reference-states.py BASE_URL "Denver, CO" OUT.json --shots DIR
python3 -c "import json,sys; from urllib.parse import urlsplit; d=json.load(open(sys.argv[1]))
for v in d.values():
    v.pop('shot', None); u = urlsplit(v['url']); v['url'] = u.path + ('?' + u.query if u.query else '')
open(sys.argv[2], 'w').write(json.dumps(d, indent=1) + '\n')" \
  OUT.json apps/mochadillo/evidence/layout/reference.json
```

Step 3, the scores and the report page:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/mochadillo/evidence/layout/reference.json \
  apps/mochadillo/evidence/layout/candidate.json --title "Mochadillo pages 1 and 2 beside the reference web pages (390 x 844)" \
  --report apps/mochadillo/evidence/layout/report > apps/mochadillo/evidence/layout/layout-compare.txt
```

The last line of `layout-compare.txt` reads `average 0.97 over 4 page(s), pass mark 0.50  ->  pass`.

## The worst rows

- **stores 0.96.**
  - Picture share 35% vs 58%: the reference's map element runs on under its list panel, so it covers 58% of the window while only its top, about 270 px, shows above the list. Ours is the town map at the same place, 390 x 267 px from y 194.
  - Content width 341 vs 318. The top bar (72 px), the content start (18 px) and the card grid agree: both pages show three store cards under the map, one across, 390 and 386 px wide, with a median height of 172 and 174 px.
  - Like the reference's, the selected card alone carries the order button (Pick up here), and the hold time is in the store details. Above the map, the search box and the Filter button (open at a time, open only) sit where the reference has its search box and Filter; the mode toggle stands where the reference has its pickup and delivery toggle.
- **menu 1.00** (similarity 0.980).
  - Card height 250 vs 278: the measured blocks are the groups of category rows, 358 px wide on both pages. Like the reference's first group of new drinks, ours starts with This season, a row per season of the menu.
  - Content width 268 vs 262.
  - Picture share is on neither page: the round category pictures are 72 px on both, under the facts' 100 px threshold.
- **category 0.94.**
  - Card height 544 vs 1242: the measured blocks are the sections. Ours hold fewer items (this season 1, hot 8, iced 3, out of season 1), and our names take one or two lines where the reference's take up to four.
  - Picture share 30% vs 29%: our round item pictures are 132 px, about the reference's size.
- **item 1.00** (similarity 0.987).
  - Content width 326 vs 303. The top bar (108 px), the content start (24 px), the cards (1 across, 358 x 81) and the picture share (11%) agree.
  - **Note:** the score rests on how the option rows are built. Each option row (and the leave-out, quantity and label boxes) sits in a field-row wrapper, 358 x 81 px around an outlined box of 63 px, whose padding carries the space between rows. The visible pitch is about 81 px, like the reference's rows, whose own 73 px fields sit in 81 px wrappers. Without the wrappers the 63 px boxes are under the facts' 80 px minimum for a card, our page has no card grid, and the build's own measurement before the wrappers scored the pair 0.57. A reviewer may rule whether this is structure or a measurement artefact.

## The night measurement

`reference-states.py` was first run on 2026-12-02 at about 04:54 UTC, at night in Denver with the cafés closed. Closed cafés' cards are taller, so fewer than three fit under the map, and that measurement has no card grid. Its menu, category and item facts are the same as by day; the store locator's content width was 323 px.

Against that night measurement the stores pair scores 0.52, since the three card facts are only on Mochadillo's page and agree 0, and the average is 0.87, still a pass. It is not the like-for-like pair: Mochadillo's pages show 7:40 AM with the first store open. A reviewer who measures the reference at night should expect that lower stores score.
