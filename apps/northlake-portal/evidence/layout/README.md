# Layout comparison: Northlake pages and MyChart

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. One run holds all 21 pairs. Result: **average 0.86 over the 16 scored pairs, pass mark 0.50; 5 pairs unscored by the skill's own rule ("the reference shows no content column, card grid or list"), so the skill reports the run as `incomplete`** (`layout-compare.txt`; the side-by-side report is `report/index.html`: both pictures for each of the 16 scored pairs; the skill renders an unscored pair without pictures, and those ten pictures are in `shots-ref/` and `shots-app/`). Nothing is set aside: the five unscored pairs are measured, in the facts files and in the report, and the reasons their reference pages have no measurable structure are given below.

The reference is MyChart (Epic's patient portal) as one health system deploys it. Its pages are behind sign-in, so the author captured them in their own account, in an ordinary Chrome window, on 2026-12-03 (the host name of that health system is replaced by `mychart.HEALTH-SYSTEM.example` in every file here, so the files say which product was measured, not where the author is a patient): the layout facts were measured on the live pages (`reference.json`), and the pictures in `shots-ref/` are **masked copies**: each whole picture is pixelated to 10 px blocks before it leaves the author's machine, so no name, medical record number, date of birth, address, e-mail, phone number, amount, provider name, test name or date is legible, while the bars, columns, cards and rows stay visible. `../reference/captures.json` records, per picture, the source page, capture date, who captured it and what was masked. The unmasked originals are not committed and no MHTML was saved.

| Pair | Northlake page | MyChart page (signed in, 1280 px) | Score | Facts compared (of 13) |
| --- | --- | --- | --- | --- |
| home | `/` | Home: welcome banner, shortcut tiles, Your Updates feed, Explore More, care team | 0.95 | 7 |
| messages | `/messages` | Message Center: folder rail, conversation list | 0.99 | 8 |
| conversation | `/messages/thr-billing-0928` | One conversation: participants rail, message bubbles, one centred button under the thread | 0.99 | 4 |
| send-message | `/messages/new` | Message Center with the New message chooser open | 0.72 | 11 |
| visits | `/visits` | Appointments and Visits: upcoming, past visits by period | 0.94 | 3 |
| visit | `/visits/appt-4001` | Visit Details: appointment card with directions (a visit that offers no controls, as the reference shows none) | 1.00 | 3 |
| provider-finder | `/providers` | Find a Provider: hero, search card, common searches | 0.85 | 6 |
| provider-results | `/providers?specialty=Internal%20Medicine` | Provider results: filters, provider cards | 0.62 | 12 |
| billing | `/billing` | Billing Summary: account card and links | 1.00 | 6 |
| billing-account | `/billing/account` | Billing account, Overview tab | 0.75 | 11 |
| billing-details | `/billing/account?tab=details` | Billing account, Details tab: visit accounts | 0.92 | 9 |
| test-results | `/results` | Test Results: filters and results by month | 0.64 | 8 |
| medications | `/medications` | Medications (an empty state in the reference account: three facts compared) | 1.00 | 3 |
| health-summary | `/health-summary` | Health Summary dashboard | 0.63 | 11 |
| insurance | `/insurance` | Insurance Summary | 0.77 | 4 |
| personal-info | `/profile` | Personal Information | 0.97 | 6 |
| scheduling | `/schedule` | Schedule an Appointment: option tiles under a heading | unscored | — |
| schedule-step | `/providers/prov-okafor` | First scheduling step: a form with two acknowledgment buttons | unscored | — |
| test-result | `/results/res-2026-08-xray` | One test result: a result card beside an information tile | unscored | — |
| letters | `/letters` | Letters (an empty state in the reference account) | unscored | — |
| care-team | `/care-team` | Care Team: one provider card | unscored | — |

How to read the scores: a pair is compared on the facts present on at least one side, so a page with little structure is compared on few facts and its score rests on little. Pairs compared on fewer than eight facts: **billing** (6), **conversation** (4), **home** (7), **insurance** (4), **medications** (3), **personal-info** (6), **provider-finder** (6), **visit** (3), **visits** (3). The medications reference is an empty state (the account holds no medications), so its 1.00 says only that the frame agrees. The worst scored pairs, from `layout-compare.txt`: **health-summary** (the original's dashboard cards sit in a wider grid than the three columns here), **provider-results** and **test-results** (both list rows of different heights and cell counts), **send-message** (the original keeps its conversation list fully measurable under the floating chooser; the chooser here covers part of it).

## Pairs the skill cannot score

For these five the skill finds no content column, card grid or list on the reference page and reports the pair `unscored`; they stay in the run and in the report. Two of them are empty states in the reference account, which cannot be filled from that account, and no public MyChart sandbox shows the portal's pages (Epic's developer sandbox signs test patients in only to authorize an app).

- **scheduling** (`/schedule`): option tiles under a heading on both sides (two on the original, four here; see the next section); the tiles are not a card grid or a list to the facts function.
- **schedule-step** (`/providers/prov-okafor`): the original's first scheduling step is a form with two acknowledgment buttons; Northlake shows the provider header and the open times instead, because the identity step belongs to the patient and the agent sees `identity_required`.
- **test-result** (`/results/res-2026-08-xray`): one result card beside an information tile on both sides.
- **letters** (`/letters`): the original's page is an empty state; Northlake lists two letters.
- **care-team** (`/care-team`): one provider card on the original, six here.

## What a person sees side by side

Set beside the reference pictures at 1280 px, these are the differences a reader notices, and what was done about each. "Matched" means the page was changed to follow the product; the others are kept on purpose, with the reason.

| Pair | The original | Northlake | Status and reason |
| --- | --- | --- | --- |
| home, send-message, provider-finder, scheduling, billing-account, billing-details, health-summary | Coloured icon tiles (red, purple, green, orange squares) on Explore More, the New-message options, the common searches, the scheduling options, the five billing tabs and the Health Summary card heads | The same places draw coloured tiles: a rounded square in one of eight colours with a white glyph | Matched on 2026-12-08. The glyphs and the colour given to each tile are Northlake's own drawings, so an icon does not always carry the colour its counterpart has in the product. |
| provider-results (and every provider picture) | Photographs of the providers | Drawn portraits, one per provider | Kept. Northlake's providers are invented people; a photograph would show a real person under an invented name, so each provider has a drawing whose shape and colours come from the provider ID. |
| scheduling | Two option tiles | Four: the same two (follow up with a provider you have seen, find a provider) and two more, Physical therapy visit and Primary care visit | Kept. A health system configures this list for its own visit types. The two added tiles are the visit types this patient's records hold (a physical therapy plan of care, a primary care provider) and each opens the provider search already filtered to that specialty, so they are entries to real pages, not decoration. |
| conversation | The thread ends in one centred button; the reply box opens on demand | The thread ends in one centred Reply button; the box, the file input and Send open when it is pressed | Matched on 2026-12-08. |
| home and care-team | Care Team cards carry no Schedule button and no mail icon | Neither the Care Team cards nor the care-team rail on Home carries a message control; both open the provider page | Matched on 2026-12-08 (the Home rail carried a mail icon per provider until then). |
| send-message | The page behind the New-message window is dimmed; the window offers four options | The page behind the window is dimmed; the window offers four options | Dimming matched on 2026-12-13; the number of options on 2026-12-27. The fifth option, "Refill a medication", is removed from the window; the Medications page keeps its own Request a refill button on each medication. The four labels are Northlake's own: the masked reference shows four tiles, not their wording. |
| billing-account | The insurance card draws two progress bars for what has been met | The insurance card draws two progress bars | Matched in form on 2026-12-13, with different quantities, and still so. The record holds no deductible and no out-of-pocket limit, so a bar toward a limit would have no end. Each bar measures this year's charges on file: what the patient has paid of their share, and what the plan has covered of the amount billed. Plan limits come with the plan records (item 1 of the review of 2026-12-27, which names them together). |
| provider-results | The title and the search box sit on a light-blue band across the page | The same band, in light blue (`#dbe6f3`) | Matched on 2026-12-13 (the band was a faint grey until then). |
| provider-results | A Sort by control at the right of the results heading | The same control in the same place, with four orders: Best match, Name (A to Z), Highest rated, Soonest available | Matched on 2026-12-27 (the page printed "Sort by: Best match" as text until then). The four orders are Northlake's own, from fields the directory holds; the masked reference shows the control, not its options. Best match is the order the search tool returns. |
| visit | The card holds the visit's facts on the left and directions on the right, and is followed by one centred button | The same card, followed by one centred button, Back to Appointments and Visits | Matched on 2026-12-27 for a visit that offers no controls, as the reference visit shows none: the card holds no History list and no "Manage this visit" section any more. The pair now compares a completed visit (`/visits/appt-4001`), the same state as the reference. A scheduled visit adds Reschedule, Cancel appointment and the wait-list control under its facts in the left column, because they are the actions the tasks use; the form a control opens appears under the card. What changed after a visit was scheduled (a move, a cancellation, a reminder) is one plain line each under "Changes to this visit", in place of the History list. Measured the same way, a scheduled visit (`/visits/appt-5102`) reads as two columns where the reference reads as one and scores 0.61; that figure is not in the average, because the reference is not a visit with controls. |
| provider-finder | Eight common-search tiles | Eight: one per specialty the Northlake providers cover (five), then three saved searches (Accepting new patients, In network with your plan, Providers you have seen) | The number was matched on 2026-12-27. Each tile opens the provider search with that filter set, and each returns providers. The eight labels are Northlake's own: the masked reference shows eight tiles, not their wording, and the directory covers five specialties until the dataset grows. |
| letters, medications | Empty states: the reference account holds no letters and no medications | Two letters and three medications | Kept. Only the frame can be compared; the records exist so the record pages have something to show and the tasks something to read. |

## References measured one screen tall

Ten reference measurements have `scroll_h` equal to the 723 px viewport of the window they were measured in (five of them the unscored pairs above): **messages**, **conversation**, **send-message**, **visit**, **insurance**, **care-team**, **letters**, **schedule-step**, **scheduling**, **test-result**. Each may be the whole page (the facts function measures the document, not the window) or a page whose rest was not reached. They were not re-measured this round: the only reference is the author's own patient account, and the review of 2026-12-05 asked that the route not depend on it again. They are flagged here rather than silently kept.

## Commands

Candidate at the evidence viewport, 1280 × 900 CSS px, settle 1200 ms, Chrome 159 (Google Chrome on macOS 15), facts version 9. The reference was measured in a Chrome window 1280 px wide whose viewport was 723 px tall.

Candidate (starts the Host on a fresh sandbox run of the committed fixture, run `layout-sandbox`, and measures all 21 pages in that session through the access link, with a picture of each):

```sh
node apps/northlake-portal/evidence/layout/candidate.cjs apps/northlake-portal/evidence/layout/candidate.json
```

Score and report, over all 21 pairs in one run (the five unscored pairs are not moved out):

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/northlake-portal/evidence/layout/reference.json apps/northlake-portal/evidence/layout/candidate.json \
  --title "Northlake and MyChart" --report apps/northlake-portal/evidence/layout/report > apps/northlake-portal/evidence/layout/layout-compare.txt
```

Reference: the product refuses scripted clients and needs a patient account, so `layout_facts.py` cannot be pointed at it from a clean machine. The measurements were taken by evaluating the skill's own FACTS function on each page in the author's signed-in Chrome window and recording the result in `reference.json` (`pairs.json` maps each pair to its source page); a reviewer with a MyChart account of their own reproduces them the same way, or with `layout_facts.py --browser chrome` in a signed-in Chrome profile. Each reference entry carries a `shot` field naming its masked picture in `shots-ref/`, so the report shows both sides of every scored pair.

## How these files were produced

`measure.cjs` is a driver for the installed Chrome over the DevTools protocol that evaluates the skill's own FACTS function, read from `layout_facts.py` at run time, and writes the same JSON shape; `candidate.cjs` runs it against the Host. It exists because Playwright is not installed on the authoring machine (no npm or pip package is needed for it). `candidate.json` and `shots-app/` come from it.
