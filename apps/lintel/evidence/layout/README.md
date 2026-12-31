# Layout comparison: Lintel pages and the original rentals marketplace

This run measured Lintel 0.8.0 on 2026-12-31. The reference is the one measured on 2026-12-16; measuring the same
saved pages again on 2026-12-31 gave the same facts, at device scale 1 and at 2.

Measured with the `gui-layout-compare` skill as it is on `main` at `a5d737b` (facts version 9). Result:
**average 0.75 over 4 measured pairs, pass mark 0.50, pass** ([`layout-compare.txt`](layout-compare.txt),
[`report/index.html`](report/index.html)). Every reference is a page saved as MHTML, with pictures of both sides.
Lintel's side runs on the `chi-first` evaluation seed: 580 listed Chicago homes from the saved Zillow Rentals pages.
The run on 0.4.0 averaged 0.89; the difference is the listing page, explained under
[Why the listing score fell](#why-the-listing-score-fell). 0.7.0 averaged 0.77. 0.8.0 no longer draws a picture for a
building without a photograph, and this run was made as a reviewer's checkout runs, without the photographs that load
only on the collector's machine. With them the same run averages 0.77 (search 0.94, listing 0.53, tour form 0.67, saved searches 0.94).

| Pair | Lintel page (state) | Reference page (state) | Score |
| --- | --- | --- | --- |
| 1. Search results | `/rentals`, no filters, sort Newest | `https://www.zillow.com/san-diego-ca/rentals/`, no filters | 0.91 |
| 2. Listing detail | `/listing/lst-chi-0053`, top of the page | `https://www.zillow.com/apartments/san-diego-ca/arlow/CvJ2bX/`, top of the page | 0.46 |
| 3. Tour request form, before sending | `/listing/lst-chi-0053` after choosing 1:00 pm and **Request this time**: the confirmation dialog with the quote, not confirmed | the same listing after **Check availability**: the "Contact property" dialog, empty, not sent | 0.67 |
| 4. Saved searches and matches | `/updates` with the account's saved search from the seed and one more saved from `/rentals?min_bedrooms=1&pets=cats` with **Save search** | `https://www.zillow.com/myzillow/SavedSearches`, a fresh account the user created holding only two made-up searches; no message went to a landlord or agent | 0.94 |
| 5. Application (documents, fee, submit) | `/plan/applications/app-000004` | N/A: an application on the original goes to a real landlord | N/A, left out of both measurement lists; the page is built from the same top bar, tabs, panels and buttons as pairs 1 to 3 |
| 6. Lease, renewal, landlord offers, notice to vacate | `/plan/lease`, `/plan/renewal`, `/plan/offers`, `/plan/notice` | N/A: these screens exist only for a tenant with a real lease | N/A, left out of both measurement lists; built from the same components |

Pairs 5 and 6 are unmeasured. The pairs are the six recorded on PR #39 on 8 December.

**References.** Headless Chrome gets the original's bot check (below), so the reference pages were saved by a person
on 2026-12-16 from an ordinary signed-out Chrome window as **Webpage, Single File** (MHTML), kept outside the
repository, and measured with `file://` URLs at 1195 x 909 with `--shots`:

```sh
K=skills/env/skills/gui-layout-compare/scripts
python3 $K/layout_facts.py reference.json --width 1195 --height 909 --browser chrome --settle-ms 2500 --shots shots-ref \
  search=file:///PATH/search.mhtml listing=file:///PATH/listing.mhtml \
  tour-request=file:///PATH/tour-form.mhtml saved-searches=file:///PATH/saved-searches.mhtml
```

The saved listing page shows its photographs only at device scale 2, the scale it was saved at, and the tool measures at
1, so its picture in `shots-ref/` shows the gallery's frame empty; the gallery's box is still measured as a picture, and the facts agree with the earlier in-browser
measurement (top bar 152 px, two columns, pictures 85%). The tour form was saved with the "Contact property" dialog
open and nothing typed. Pair 4's account holds only the two made-up searches; the account holder's initials are masked
in its picture, and no email address appears on the page.

## Earlier in-browser measurement

Headless Chrome (Playwright 1.56 with the installed Chrome) was refused by the original's bot check on
2026-12-16 ("Press & Hold", HTTP 403) for every page, so the script's own run produced no reference. The check was
not bypassed. The skill's bot-check pattern does not match this page's wording ("Access to this page has been
denied"), so its run failed with a script error rather than the `measurement_error` it gives for a bot check.

Before the pages were saved, reference facts were measured on 2026-12-16 in the user's own Chrome,
signed out, on the live pages, by evaluating the skill's `FACTS` function (unchanged, from `scripts/layout_facts.py`)
in the page. That window's viewport was 1195 x 909 CSS px, so the Lintel pages were measured at the same size. For
pair 3 the **Check availability** button was clicked to open the form; nothing was typed or sent. The saved
pages above replaced that measurement; no MHTML or page text of the original is kept in the repository.

## Commands

From the repository root. The Host runs on the sandbox profile; an Infra client on the same run and state directory
then loads one evaluation seed with `env.load_seed` (the seed, `binding.json` and the seed's clock from
`clocks.json`):

```sh
node runtime/web/server.cjs --app lintel --registry apps/lintel.registry.json --run gui-real --state-dir .state --port 8766
# Infra client on run gui-real and .state: env.snapshot, then env.load_seed with fixtures/evaluation/chi-first.json,
# fixtures/evaluation/binding.json and virtual_now 2026-12-17T09:00:00-06:00
K=skills/env/skills/gui-layout-compare/scripts
python3 $K/layout_facts.py apps/lintel/evidence/layout/candidate.json --width 1195 --height 909 --settle-ms 3000 --browser chrome \
  --shots apps/lintel/evidence/layout/shots-app --first "http://127.0.0.1:8766/#access=<token printed by the Host>" \
  --click "tour-request=1:00 pm" --click "tour-request=Request this time" \
  search=http://127.0.0.1:8766/rentals listing=http://127.0.0.1:8766/listing/lst-chi-0053 \
  tour-request=http://127.0.0.1:8766/listing/lst-chi-0053 saved-searches=http://127.0.0.1:8766/updates
python3 $K/layout_compare.py apps/lintel/evidence/layout/reference.json apps/lintel/evidence/layout/candidate.json \
  --title "Lintel and the original rentals marketplace" > apps/lintel/evidence/layout/layout-compare.txt
```

- App: Lintel 0.8.0, working tree of the commit that added this run.
- Host: `runtime/web/server.cjs` from public runtime 1.6.0, run `gui-real`, profile `sandbox`, with the evaluation
  seed `chi-first` loaded at its clock 2026-12-17 09:00 (America/Chicago). The second saved search was made through
  the page before measuring.
- Lintel side: Playwright 1.56.0 (Python 3.14), installed Google Chrome, headless, 1195 x 909, device scale 1,
  settle 3000 ms.
- Reference side: the saved pages above, in the same Chrome at 1195 x 909.

## Why the listing score fell

The listing page went from 0.92 to 0.54 and the tour form over it from 0.77 to 0.67. Lintel 0.6.0 shows every home in
the building in a table, as the original does, and the tool sees that table on Lintel's side only. The original's
page scrolls inside a wrapper with `overflow: hidden` one screen tall, and the tool drops whatever such a wrapper
cuts off, so nothing below the original's first screen is measured. Lintel's page has no such wrapper and is measured
to 2400 px. Three facts then score 0 (`list row width`, `list row height`, `cells per row`), and with the longer text
`content starts at` skips the icon rail's labels on Lintel's page but not on the original's.
On the tour form, the same table now outnumbers the rows of Lintel's dialog, so its 5 cells are compared with the 1 of
the original's form, and the longer page lowers the picture share from 25% to 18%.

To check this, the tool's own `FACTS` function was run on the saved listing page a second time with that clipping
lifted. The scores above do not use it:

| Fact | Lintel 0.6.0 | Original, as measured | Original, clipping lifted |
| --- | --- | --- | --- |
| list row width | 671 | none | 637 |
| list row height | 65 | none | 105 |
| cells per row | 5 | none | 5 |
| content starts at | 100 | 19 | 135 |

The page and the tool were left as they are.

The listing was saved again on 2026-12-22 with its gallery loaded, and on 2026-12-31 with all 12 photographs open. The original now opens a listing as a panel over a
search page, and the save of 2026-12-22 scores 0.29 against Lintel's listing page because it is a different layout. The save of
2026-12-16, a full page, stays the reference.

## The same pages in a taller window

The wrapper is as tall as the window, so a taller window shows the tool more of the original. Both sides were measured
again at 1195 x 2400 with the same saved pages, seed and commands (`--height 2400`): **average 0.87**
([`tall/layout-compare.txt`](tall/layout-compare.txt)).

| Pair | 1195 x 909 | 1195 x 2400 |
| --- | --- | --- |
| 1. Search results | 0.91 | 0.94 |
| 2. Listing detail | 0.46 | 0.81 |
| 3. Tour request form | 0.67 | 0.78 |
| 4. Saved searches | 0.94 | 0.94 |

In the listing pair the home table is then found on both sides. On pair 3 the tall window measures
mostly the listing behind the dialog, so the 909 px run is the better measure of the form itself.

## Differences that remain

- **Picture share** is 55% against 91% on pair 1, and nothing against 85% on pairs 2 and 3. The original's pages are almost
  all photographs and a tiled map. Lintel's repository has licensed photographs of 20 buildings and says so on the rest,
  and it draws its map from public Census streets. With the collector's local photographs it is 68% on pair 1 and 57% on
  pair 2.
- **Pair 3** compares a tour confirmation dialog with a contact form. Both are the last step before the request is
  sent, but Lintel's asks for a slot and shows its quote, where the original asks for name, email and phone: Lintel
  knows the renter already and books a real slot.
