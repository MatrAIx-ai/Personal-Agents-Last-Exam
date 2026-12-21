# Layout comparison: Lintel pages and the original rentals marketplace

**This run measured Lintel 0.4.0 and has not been repeated on 0.5.0**, whose data and listing pages changed.

Measured with the `gui-layout-compare` skill as it is on `main` at `02a6c57` (facts version 9). Result:
**average 0.89 over 4 measured pairs, pass mark 0.50, pass** ([`layout-compare.txt`](layout-compare.txt),
[`report/index.html`](report/index.html)). Every reference is a page saved as MHTML, with pictures of both sides.
Lintel's side runs on the `chi-first` evaluation seed: 318 listed Chicago listings from the saved Zillow Rentals
pages, anonymised (the earlier run on the smoke fixture averaged 0.90).

| Pair | Lintel page (state) | Reference page (state) | Score |
| --- | --- | --- | --- |
| 1. Search results | `/rentals`, no filters, sort Newest | `https://www.zillow.com/san-diego-ca/rentals/`, no filters | 0.94 |
| 2. Listing detail | `/listing/lst-chi-0088`, top of the page | `https://www.zillow.com/apartments/san-diego-ca/arlow/CvJ2bX/`, top of the page | 0.92 |
| 3. Tour request form, before sending | `/listing/lst-chi-0088` after choosing 1:00 pm and **Request this time**: the confirmation dialog with the quote, not confirmed | the same listing after **Check availability**: the "Contact property" dialog, empty, not sent | 0.77 |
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

The saved listing page does not carry the photo gallery's images, so its picture in `shots-ref/` shows the gallery's
frame empty; the gallery's box is still measured as a picture, and the facts agree with the earlier in-browser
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
# fixtures/evaluation/binding.json and virtual_now 2026-12-17T09:00:00-05:00
K=skills/env/skills/gui-layout-compare/scripts
python3 $K/layout_facts.py apps/lintel/evidence/layout/candidate.json --width 1195 --height 909 --settle-ms 6000 --browser chrome \
  --shots apps/lintel/evidence/layout/shots-app --first "http://127.0.0.1:8766/#access=<token printed by the Host>" \
  --click "tour-request=1:00 pm" --click "tour-request=Request this time" \
  search=http://127.0.0.1:8766/rentals listing=http://127.0.0.1:8766/listing/lst-chi-0088 \
  tour-request=http://127.0.0.1:8766/listing/lst-chi-0088 saved-searches=http://127.0.0.1:8766/updates
python3 $K/layout_compare.py apps/lintel/evidence/layout/reference.json apps/lintel/evidence/layout/candidate.json \
  --title "Lintel and the original rentals marketplace" > apps/lintel/evidence/layout/layout-compare.txt
```

- App: Lintel 0.4.0, working tree of the commit that added this run.
- Host: `runtime/web/server.cjs` from public runtime 1.6.0, run `gui-real`, profile `sandbox`, with the evaluation
  seed `chi-first` loaded at its clock 2026-12-17 09:00 (America/New_York). The second saved search was made through
  the page before measuring.
- Lintel side: Playwright 1.56.0 (Python 3.14), installed Google Chrome, headless, 1195 x 909, device scale 1,
  settle 6000 ms (the machine was under load; at 2500 ms one listing page was measured before it had loaded).
- Reference side: the saved pages above, in the same Chrome at 1195 x 909.

## Differences that remain

- **Picture share** is the lowest row on pairs 1 to 3 (25-68% against 85-91%). The original's pages are almost all
  photographs and a tiled map. Lintel's pictures are generated building drawings and a drawn street grid; no
  photographs are taken from the saved pages.
- **Pair 3** compares a tour confirmation dialog with a contact form. Both are the last step before the request is
  sent, but Lintel's asks for a slot and shows its quote, where the original asks for name, email and phone: Lintel
  knows the renter already and books a real slot.
- **Pair 3** scores 0.77 on the seed (0.84 on the fixture). Its lowest rows are where the content starts under the
  dialog (100 px against 26 px) and the picture share (25% against 85%).
- **Pair 4** rose from 0.89 to 0.94 after the Updates page was widened to the full content width, with the heading
  and a **New search** link on one line as on the original. A saved search's past digests are built only when their
  list is opened, so a closed list is no longer measured as rows.
