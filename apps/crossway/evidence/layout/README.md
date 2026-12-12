# Crossway layout comparison

Output of the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`) for Crossway's ten pages against
the live E-ZPass New York site. Open [`report/index.html`](report/index.html) for the two pictures of each scored pair
side by side with its structure table; [`layout-compare.txt`](layout-compare.txt) is the same result as text.

## Every page

One row per Crossway page. A page is scored when the live site shows its counterpart to a visitor without an
account; a page that exists on the live site only after sign-in is N/A, with the address it has there and where that
address leads without a session (pictures in [`signin/`](signin/), log in [`signin/redirects.json`](signin/redirects.json)).
Rohan Pandey, who builds Crossway, has no E-ZPass New York account and no Tolls by Mail bill, so none of those pages
can be opened. Help and FAQ pages about a step are not used in place of the step's page.

| Page | Crossway route | Live page on e-zpassny.com | Layout score or N/A |
| --- | --- | --- | --- |
| Home | `/` | https://www.e-zpassny.com/ (public) | **Unscored.** Measured on both sides ([`home/`](home/): both facts files, both pictures, the tool's output), but the live page has none of the three structures the tool scores: no content column (11 pieces of text below its 243 px top bar and alert band, where the tool needs 12), no card grid (its four quick links, two links and two buttons, are each 348 x 40 px inside one white panel: under the 80 px card height, and not of one kind) and no list rows (they are narrower than 520 px). `layout_compare.py` reports "unscored: the reference shows no content column, card grid or list". Left to manual review with the two pictures. |
| Account overview | `/account` | `/ezpass/dashboard` (signed in) | N/A: shown only after sign-in, and Rohan has no E-ZPass account. Without a session the address leads to `/ezpass/sign-in?from=/ezpass/dashboard`, the Log in page ([`signin/sign-in.jpg`](signin/sign-in.jpg)). |
| Toll activity | `/account/tolls` | `/ezpass/dashboard/transactions` (signed in) | N/A: shown only after sign-in, and Rohan has no E-ZPass account. Leads to `/ezpass/sign-in` ([`signin/sign-in.jpg`](signin/sign-in.jpg)). |
| Statements | `/account/statements` | `/ezpass/dashboard/statements` (signed in) | N/A: shown only after sign-in, and Rohan has no E-ZPass account. Leads to `/ezpass/sign-in?from=/ezpass/dashboard/statements` ([`signin/sign-in.jpg`](signin/sign-in.jpg)). |
| Vehicles and tags | `/account/vehicles` | `/ezpass/dashboard/vehicles` and `/ezpass/dashboard/transponders` (signed in) | N/A: shown only after sign-in, and Rohan has no E-ZPass account. Both lead to the Log in page (`?from=` the page) ([`signin/sign-in.jpg`](signin/sign-in.jpg)). The public sign-up form also asks for vehicles, but only after personal and payment details, so it cannot be reached either. |
| Add funds | `/account/add-funds` | the payment and replenishment pages of the account dashboard, `/ezpass/dashboard/edit-replenishment-amount` (signed in) | N/A: shown only after sign-in, and Rohan has no E-ZPass account. Leads to `/ezpass/sign-in` ([`signin/sign-in.jpg`](signin/sign-in.jpg)). |
| Violation notices | `/notices` | `/tbm/dashboard/bills` and `/tbm/dashboard/toll-bill-details/[id]` (a Tolls by Mail account) | N/A: a Tolls by Mail account opens only after a real toll bill number and plate are entered on `/tbm/pay-toll`, and Rohan has no toll bill. Without them the address leads back to the public home page ([`signin/tbm-home.jpg`](signin/tbm-home.jpg)). The entry page itself is the scored **pay** pair below. |
| Pay notices | `/pay` | https://www.e-zpassny.com/tbm/pay-toll ("Manage & Pay Toll Bill/Violation", public) | **0.66** |
| Disputes | `/disputes` | `/tbm/dashboard/dispute/[id]` and `/tbm/dashboard/inquiry` (Tolls by Mail account); `/ezpass/dashboard/transactions/dispute/[id]` and `/ezpass/dashboard/inquiry/create` (E-ZPass account) | N/A: both kinds of account need sign-in (above). `/tbm/dashboard/inquiry` leads to the home page ([`signin/tbm-home.jpg`](signin/tbm-home.jpg)) and `/ezpass/dashboard/inquiry/create` to `/ezpass/sign-in` ([`signin/sign-in.jpg`](signin/sign-in.jpg)). The public FAQ about disputes is a help page and is not scored. |
| Rates and policies | `/rates` | https://www.e-zpassny.com/ezpass/plans ("E-ZPass Plans", public) | **0.75** |
| | | | **Average over the 2 scored pairs 0.70, pass mark 0.50: pass.** |

Before the second GUI round the same two pairs scored 0.17 (pay) and 0.32 (rates), average 0.25, on the old pages
with a side navigation. The third round (real photographs, a real data anchor) measured them at 0.66 and 0.72, average 0.69. This round (real New York plaza names and rates, the review's should-fixes) measures them again at 0.66 and 0.75, average 0.70: pay is unchanged, and on rates the table rows are taller (55 pixels, was 36) because the real plaza names take two lines, which is closer to the original's 140-pixel plan paragraphs.

## How it was measured

- **App:** commit `6a79d723390946fd4a9e7b39614f2730d26c2e2e` (app version 0.4.0), served by the shared business Web
  Host `runtime/web/server.cjs` (blob `3a19fa296b8987d85f331974422df14b0b47e856`, runtime 1.6.0), run id `layout` in
  a fresh state directory, profile `sandbox`, seed `dani` (`fixtures/minimal.json`) at its clock, Nov 2, 2026, 9:00 AM
  EST. The account holder is invented; no real person's data is shown.
- **Browser:** Google Chrome 158.0.8127.108 through Playwright 1.56.0 (Python 3.11.11), viewport 1280x900, settle
  time 4000 ms, full-page captures, the same on both sides.
- **Captured:** 2026-12-10 07:40 UTC (pay and rates) and 07:41 UTC (home), both sides in the same run; the reference
  pages were the live pages, and the reference facts came out identical to the 2026-12-06 run. The sign-in redirects
  were recorded on 2026-12-06 at 02:10 to 02:12 UTC and were not taken again.
- **Raw material** (measurement folders with the original picture names, the per-page sign-in captures, earlier runs)
  stays outside the repository in `~/dev/PersonalAgentEval/gui-raw/crossway/layout8/` (this run) and `layout5/` (the
  sign-in captures and earlier runs).

Commands, from a folder outside the repository, with the Host started from the repository root as
`node runtime/web/server.cjs --app crossway --registry apps/crossway/web-registry.json --run layout --state-dir DIR --profile sandbox --port 4318`
(it prints the access URL):

```sh
S=skills/env/skills/gui-layout-compare/scripts   # in the repository
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots-ref \
  pay=https://www.e-zpassny.com/tbm/pay-toll rates=https://www.e-zpassny.com/ezpass/plans
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first "http://127.0.0.1:4318/#access=<token>" pay=http://127.0.0.1:4318/pay rates=http://127.0.0.1:4318/rates
python3 $S/layout_compare.py reference.json candidate.json --title "Crossway and the E-ZPass New York public pages" > layout-compare.txt

python3 $S/layout_facts.py home-reference.json --width 1280 --height 900 --settle-ms 4000 --shots shots-ref \
  home=https://www.e-zpassny.com/
python3 $S/layout_facts.py home-candidate.json --width 1280 --height 900 --settle-ms 4000 --shots shots-app \
  --first "http://127.0.0.1:4318/#access=<token>" home=http://127.0.0.1:4318/
python3 $S/layout_compare.py home-reference.json home-candidate.json \
  --title "Crossway home and the E-ZPass New York home page" --report home-report > home-compare.txt
```

The home pair is kept in its own files so that the unscorable live home page does not mark the scored run
incomplete. The comparison scored no page for it (0 pairs: the live home page has no content column, card grid or
list the tool scores), so its empty result and report page are not kept (removed after the 2026-12-12 review); the two facts
files and both pictures stay in [`home/`](home/). The `shot` paths inside the facts files name the measurement
folders; the report has its own copies of the pictures in `report/shots/`, and the home pictures are
`home/reference-home.jpg` and `home/candidate-home.jpg`.

The sign-in redirects were recorded with a short Playwright script (kept in the raw folder): for each address, a new
session opens https://www.e-zpassny.com/ first (a first visit without the site's cookies lands on `/cookies-disabled`),
then the address, waits for the network to settle and 4 s, and records the address it landed on, the page title and
headings, and a 1280x900 picture. The seven E-ZPass account pages all landed on the same Log in page (identical
pictures, kept once as `signin/sign-in.jpg`); the two Tolls by Mail account pages landed on the home page
(`signin/tbm-home.jpg`).

## What the rows say

- **pay:** the two search cards (by notice number, by plate) sit where the original's do, at the same column width
  and top bar, each with a picture above its form as on the original. The list row facts count against it: Crossway
  shows the account's open notices under the cards, because a signed-in holder has them, where the public page shows
  nothing until a search.
- **rates:** the same frame and content width. The original's rows are text paragraphs (one plan each); Crossway's
  are table rows of rates by plaza and class, so row height and cells per row differ.
- **home:** the pictures show the same order (header with menus, a dark alert band, a bridge photograph with the
  welcome line and four quick links in a white panel, a grey reminder band, a strip below, a grey footer). Where the
  original has its phone app and QR code strip, Crossway has "Your account at a glance" with a photograph of a tolling
  gantry.
