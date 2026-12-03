# Layout comparison: Cadence pages and ClassPass

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. Result: **average 0.97 over 4 pairs, pass mark 0.50, every pair scored → pass** (`layout-compare.txt`; the side-by-side report is `report/index.html`, which opens from a checkout).

| Pair | Cadence page | ClassPass page (public, captured 2026-12-02) | Score |
| --- | --- | --- | --- |
| search | `/search` (studio search beside the map) | https://classpass.com/search (studio results for the browser's location, signed out) | 0.91 |
| studio | `/studio/studio-haven` | https://classpass.com/studios/barre3-kirkland | 1.00 |
| plan | `/plan` | https://classpass.com/plans | 1.00 |
| how-it-works | `/how-it-works` | https://classpass.com/how-classpass-works | 0.96 |

The search reference is one screen tall by construction, not by truncation: the original's document is 803 px high at this width (viewport 779 px) and its result list scrolls inside a box 599 px tall that holds 3218 px of rows (measured on the live page on 2026-12-03), so a taller window would not add page height; the list rows are not reported as list rows or cards by the facts function on either side, which is why that pair compares five structures. The reference pages are public and need no account; the studio chosen is one the search page listed first on the capture date, and any studio page gives the same structures. Worst rows, from `layout-compare.txt`: the search content column is narrower (694 against 1114 px) because the original's text reaches under its map through the map's own attribution line while Cadence's drawn map carries only a short note, and its picture share is lower (40% against 52%) because the original's first screen is one map tile plus eleven studio photos while Cadence's holds ten studio marks; the studio page's content column is wider (673 against 615) because its schedule rows are shown for two weeks rather than one day. Intentional, and explained beside the pairs in `../README.md`.

## Pairs with no measured reference (N/A)

- **Home** (`/`): the ClassPass home is a hero-only landing page with no content column, card grid or list, so the skill reports the pair unscored (`layout_compare.py`: "the reference shows no content column, card grid or list") and an unscored pair would make the run incomplete. The pair is kept out of the facts files; its reference facts are in `reference-home-unscored.json`, its pictures are `shots-ref/home-…jpg` and `shots-app/home-…jpg`, and the Cadence home follows the same shape: a header, a promotion strip, a hero of picture tiles around a headline, two buttons, a footer.
- **Classes** (`/classes`), **class** (`/class/<id>`) and the reservation steps: ClassPass shows class-level search, class pages and the reservation itself only to a signed-in member (`/classes` redirects to `/search`, and a studio page's "See pricing" control opens the sign-up walkthrough). Their rows and the reservation card follow the studio page's schedule rows, which the studio pair measures.
- **Reservations** (`/reservations`, `/reservation/<id>`) and **waitlist** (`/waitlist`): behind sign-in on the original; no public page shows a member's upcoming classes or waitlist.

## Commands

Both sides at 1280 CSS px wide, settle 1200 ms, Chrome 158 (Google Chrome on macOS 15), facts version 9. The candidate is measured at the evidence viewport, 1280 × 900; the reference in a Chrome window 1280 px wide whose viewport was 779 px tall (the screen does not allow a taller window), which affects none of the measured structures on these pages.

Reference, as `reference.json` was actually produced: ClassPass is served through a CDN that answers a plain client with 403, so `layout_facts.py` cannot reach it from a clean machine. The author opened each page in an ordinary Chrome window 1280 px wide, evaluated the skill's own FACTS function (copied from `layout_facts.py`) on the page, and stored the four results in `reference.json`; `shots-ref/` holds the window captures of the same pages at that width (viewport height 779 px, so first screens rather than full pages). A reviewer repeats it the same way, or, with Playwright installed and a browser session the site accepts, with the skill's command:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/cadence/evidence/layout/reference.json --width 1280 --height 900 --shots apps/cadence/evidence/layout/shots-ref \
  search=https://classpass.com/search studio=https://classpass.com/studios/barre3-kirkland plan=https://classpass.com/plans how-it-works=https://classpass.com/how-classpass-works
```

Candidate (starts the Host on a fresh sandbox run of the committed fixture, run `layout-sandbox`, and measures every page in that session through the access link):

```sh
node apps/cadence/evidence/layout/candidate.cjs apps/cadence/evidence/layout/candidate.json
```

Score and report:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/cadence/evidence/layout/reference.json apps/cadence/evidence/layout/candidate.json \
  --title "Cadence and ClassPass" --report apps/cadence/evidence/layout/report > apps/cadence/evidence/layout/layout-compare.txt
```

## How these files were produced

`measure.cjs` is a driver for the installed Chrome over the DevTools protocol that evaluates the skill's own FACTS function, read from `layout_facts.py` at run time, and writes the same JSON shape; `candidate.cjs` runs it against the Host. It exists because Playwright is not installed on the authoring machine (no npm or pip package is needed for it). `candidate.json` and `shots-app/` come from it.

