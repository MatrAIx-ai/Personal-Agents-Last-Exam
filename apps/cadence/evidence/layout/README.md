# Layout comparison: Cadence pages and ClassPass

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. Result: **average 0.75 over six pairs, pass mark 0.50** (`layout-compare.txt`; the side-by-side report with both pictures of every pair is `report/index.html`). The home pair is unscored by the skill's own rule and is recorded below with that sentence; the pairs behind sign-in have no public reference page.

| Pair | Cadence page | ClassPass page (public) | Reference picture | Score |
| --- | --- | --- | --- | --- |
| search | `/search` (studio search beside the map) | https://classpass.com/search (studio results for the browser's location, signed out; measured 2026-12-02 with the map loaded) | the whole page: 803 px tall at this width | 0.92 |
| studio | `/studio/studio-sui-yoga-soho-new-york` | https://classpass.com/studios/barre3-kirkland (measured 2026-12-06) | full height, 5174 px | 0.94 |
| classes | `/classes` (class list for the day beside the map) | https://classpass.com/search/new-york/fitness-classes, Classes view, signed in (measured 2026-12-06 in the author's window; numbers only) | none kept: the page shows the account | 0.56 |
| reservations | `/reservations?tab=past` (the past list) | https://classpass.com/profile/past, signed in (measured 2026-12-06 in the author's window; numbers only) | none kept: the page shows the account | 0.47 |
| plan | `/plan` | https://classpass.com/plans (measured 2026-12-06) | full height, 3066 px | 0.66 |
| how-it-works | `/how-it-works` | https://classpass.com/how-classpass-works (measured 2026-12-06) | full height, 4736 px | 0.95 |

The search reference is one screen tall by construction, not by truncation: the original's document is 803 px high at this width (viewport 779 px) and its result list scrolls inside a box 599 px tall that holds 3218 px of rows (measured on the live page on 2026-12-03), so a taller window would not add page height; the list rows are not reported as list rows or cards by the facts function on either side, which is why that pair compares five structures. The reference pages are public and need no account; the studio chosen is one the search page listed first on the capture date, and any studio page gives the same structures. Worst rows, from `layout-compare.txt`: the search content column is narrower (694 against 1114 px) because the original's text reaches under its map through the map's own attribution line while Cadence's drawn map carries only a short note, and its picture share is lower (40% against 52%) because the original's first screen is one map tile plus eleven studio photos while Cadence's holds ten studio marks; the studio page's content column is narrower (673 against 861) and its schedule rows shorter (73 against 158 px) because Cadence lists two weeks of classes as compact rows where the original shows one day of taller rows with a day switcher; the plan page shows the three plans as cards where the original lists them as rows under a hero, so the card facts are present on one side only. Intentional, and explained beside the pairs in `../README.md`. A fresh measurement of the search page on 2026-12-06 (the same driver, a clean profile) rendered the page without its map, with the cookie notice over the list and the map column empty while its scripts waited for consent; that half-loaded page is not the product, so the 2026-12-02 measurement with the map loaded is kept for this pair, and its picture is the whole page. The other three references were re-measured on 2026-12-06 with `measure.cjs --headed` and carry full-height pictures and a `shot` field, so the report shows both sides of every pair.

## Pairs without a scored reference

- **Home** (`/`): unscored by the skill's own rule. `layout_compare.py` reports "the reference shows no content column, card grid or list" for the ClassPass home, a hero-only landing page, so the pair is not a page the candidate can be marked against; an unscored pair in the facts files would make the run incomplete, so its facts are kept beside them in `reference-home-unscored.json` and `candidate-home-unscored.json`, its pictures are `shots-ref/home-…jpg` and `shots-app/home-…jpg`, and the Cadence home follows the same shape (header, promotion strip, picture tiles around a headline, two buttons, footer). This is a different case from the pairs behind sign-in below.
- **Class** (`/class/<id>`) and the reservation steps: ClassPass shows class-level search, class pages and the reservation itself only to a signed-in member (`/classes` redirects to `/search`, and a studio page's "See pricing" control opens the sign-up walkthrough). Their rows and the reservation card follow the studio page's schedule rows, which the studio pair measures.
- **Reservation** (`/reservation/<id>`) and **waitlist** (`/waitlist`): behind sign-in on the original; no public page shows a member's waitlist. The class list and the past reservations are now measured signed in (above): the author ran the skill's FACTS function in an ordinary signed-in Chrome window and copied the numbers into `reference.json`; no picture of those pages is kept, because they show the account (name, credits, bookings), so the report shows the Cadence side only for those two pairs. The reservations pair scores low by design: the original's profile pages sit in a two-column profile layout with tall rows; Cadence keeps its one-column list.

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

