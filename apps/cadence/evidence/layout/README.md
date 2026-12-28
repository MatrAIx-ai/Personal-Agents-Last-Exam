# Layout comparison: Cadence pages and ClassPass

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. Result: **average 0.87 over the four pairs that have a public, pictured reference, pass mark 0.50** (`layout-compare.txt`; the side-by-side report with both pictures of every pair is `report/index.html`). The home pair is unscored by the skill's own rule and is recorded below with that sentence; the pages behind sign-in have no reference and are N/A.

| Pair | Cadence page | ClassPass page (public) | Reference picture | Score |
| --- | --- | --- | --- | --- |
| search | `/search` (studio search beside the map) | https://classpass.com/search (studio results for the browser's location, signed out; measured 2026-12-02 with the map loaded) | the whole page: 803 px tall at this width | 0.96 |
| studio | `/studio/studio-velloway` | https://classpass.com/studios/barre3-kirkland (measured 2026-12-06) | full height, 5174 px | 0.90 |
| plan | `/plan` | https://classpass.com/plans (measured 2026-12-06) | full height, 3066 px | 0.66 |
| how-it-works | `/how-it-works` | https://classpass.com/how-classpass-works (measured 2026-12-06) | full height, 4736 px | 0.95 |

The search reference is one screen tall by construction, not by truncation: the original's document is 803 px high at this width (viewport 779 px) and its result list scrolls inside a box 599 px tall that holds 3218 px of rows (measured on the live page on 2026-12-03), so a taller window would not add page height; the list rows are not reported as list rows or cards by the facts function on either side, which is why that pair compares five structures. The reference pages are public and need no account; the studio chosen is one the search page listed first on the capture date, and any studio page gives the same structures. Worst rows, from `layout-compare.txt`: the search content column is narrower (779 against 1114 px) because the original's text reaches under its map through the map's own attribution line while Cadence's map picture carries only its credit line, and its picture share is a little lower (48% against 52%): the original's first screen is one map tile plus eleven studio photos, Cadence's one map picture plus ten studio photographs; the studio page shows one day of the schedule with a day switcher, as the original does, in a narrower content column with shorter rows (see `layout-compare.txt` for the figures of this run); the plan page shows its three plans as cards in a carousel, as the original shows its four, but the facts function reports a card grid on Cadence's side only (it does not report the original's carousel as cards), so the three card facts are present on one side only. Intentional, and explained beside the pairs in `../README.md`. A fresh measurement of the search page on 2026-12-06 (the same driver, a clean profile) rendered the page without its map, with the cookie notice over the list and the map column empty while its scripts waited for consent; that half-loaded page is not the product, so the 2026-12-02 measurement with the map loaded is kept for this pair, and its picture is the whole page. The other three references were re-measured on 2026-12-06 with `measure.cjs --headed` and carry full-height pictures and a `shot` field, so the report shows both sides of every pair.

## Pairs without a scored reference

- **Home** (`/`): unscored by the skill's own rule. `layout_compare.py` reports "the reference shows no content column, card grid or list" for the ClassPass home, a hero-only landing page, so the pair is not a page the candidate can be marked against; an unscored pair in the facts files would make the run incomplete, so its facts are kept beside them in `reference-home-unscored.json` and `candidate-home-unscored.json`, its pictures are `shots-ref/home-…jpg` and `shots-app/home-…jpg`, and the Cadence home follows the same shape (header, promotion strip, picture tiles around a headline, two buttons, footer). This is a different case from the pairs behind sign-in below.
- **Class** (`/class/<id>`) and the reservation steps: ClassPass shows class-level search, class pages and the reservation itself only to a signed-in member (`/classes` redirects to `/search`, and a studio page's "See pricing" control opens the sign-up walkthrough). Their rows and the reservation card follow the studio page's schedule rows, which the studio pair measures.
- **Class search** (`/classes`), **reservations** (`/reservations`), **reservation** (`/reservation/<id>`) and **waitlist** (`/waitlist`): behind sign-in on the original; no public page shows a member's classes, bookings or waitlist. The class list and the past reservations were measured in the author's signed-in account in the round of 2026-12-06, with no picture kept. The review of 2026-12-08 asked for both to be taken out: those pages hold bookings with real studios, and a lived-in account carries them. They are removed from `reference.json` and from the measured pages and are N/A for that reason.

## Commands

Both sides at 1280 CSS px wide, facts version 9. The reference was measured with Chrome 158 (Google Chrome on macOS 15) and a settle of 1200 ms. The candidate is measured by `candidate.cjs`, which sets a settle of 6000 ms, last on 2026-12-27 with Chrome 159.0.8154.113 at commit `b3cfd07c` (the four scores came out as before), at the evidence viewport, 1280 × 900; the reference in a Chrome window 1280 px wide whose viewport was 779 px tall (the screen does not allow a taller window), which affects none of the measured structures on these pages.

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

