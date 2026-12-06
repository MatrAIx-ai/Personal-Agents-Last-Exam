# Layout comparison: Northlake pages and MyChart

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. One run holds all 21 pairs. Result: **average 0.86 over the 16 scored pairs, pass mark 0.50; 5 pairs unscored by the skill's own rule ("the reference shows no content column, card grid or list"), so the skill reports the run as `incomplete`** (`layout-compare.txt`; the side-by-side report with both pictures of every pair is `report/index.html`). Nothing is set aside: the five unscored pairs are measured, in the facts files and in the report, and the reasons their reference pages have no measurable structure are given below.

The reference is MyChart (Epic's patient portal) as one health system deploys it. Its pages are behind sign-in, so the author captured them in their own account, in an ordinary Chrome window, on 2026-12-03 (the host name of that health system is replaced by `mychart.HEALTH-SYSTEM.example` in every file here, so the files say which product was measured, not where the author is a patient): the layout facts were measured on the live pages (`reference.json`), and the pictures in `shots-ref/` are **masked copies**: each whole picture is pixelated to 10 px blocks before it leaves the author's machine, so no name, medical record number, date of birth, address, e-mail, phone number, amount, provider name, test name or date is legible, while the bars, columns, cards and rows stay visible. `../reference/captures.json` records, per picture, the source page, capture date, who captured it and what was masked. The unmasked originals are not committed and no MHTML was saved.

| Pair | Northlake page | MyChart page (signed in, 1280 px) | Score | Facts compared (of 13) |
| --- | --- | --- | --- | --- |
| home | `/` | Home: welcome banner, shortcut tiles, Your Updates feed, Explore More, care team | 0.95 | 7 |
| messages | `/messages` | Message Center: folder rail, conversation list | 0.99 | 8 |
| conversation | `/messages/thr-billing-0928` | One conversation: participants rail, message bubbles | 1.00 | 4 |
| send-message | `/messages/new` | Message Center with the New message chooser open | 0.72 | 11 |
| visits | `/visits` | Appointments and Visits: upcoming, past visits by period | 0.94 | 3 |
| visit | `/visits/appt-5102` | Visit Details: appointment card with directions | 1.00 | 3 |
| provider-finder | `/providers` | Find a Provider: hero, search card, common searches | 0.85 | 6 |
| provider-results | `/providers?specialty=Internal%20Medicine` | Provider results: filters, provider cards | 0.63 | 12 |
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

- **scheduling** (`/schedule`): two option tiles under a heading on both sides; the tiles are not a card grid or a list to the facts function.
- **schedule-step** (`/providers/prov-okafor`): the original's first scheduling step is a form with two acknowledgment buttons; Northlake shows the provider header and the open times instead, because the identity step belongs to the patient and the agent sees `identity_required`.
- **test-result** (`/results/res-2026-08-xray`): one result card beside an information tile on both sides.
- **letters** (`/letters`): the original's page is an empty state; Northlake lists two letters.
- **care-team** (`/care-team`): one provider card on the original, six here.

## References measured one screen tall

Ten reference measurements have `scroll_h` equal to the 723 px viewport of the window they were measured in (five of them the unscored pairs above): **messages**, **conversation**, **send-message**, **visit**, **insurance**, **care-team**, **letters**, **schedule-step**, **scheduling**, **test-result**. Each may be the whole page (the facts function measures the document, not the window) or a page whose rest was not reached. They were not re-measured this round: the only reference is the author's own patient account, and the review of 2026-12-05 asked that the route not depend on it again. They are flagged here rather than silently kept.

## Commands

Candidate at the evidence viewport, 1280 × 900 CSS px, settle 1200 ms, Chrome 158 (Google Chrome on macOS 15), facts version 9. The reference was measured in a Chrome window 1280 px wide whose viewport was 723 px tall.

Candidate (starts the Host on a fresh sandbox run of the committed fixture, run `layout-sandbox`, and measures all 21 pages in that session through the access link, with a picture of each):

```sh
node apps/northlake-portal/evidence/layout/candidate.cjs apps/northlake-portal/evidence/layout/candidate.json
```

Score and report, over all 21 pairs in one run (the five unscored pairs are not moved out):

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/northlake-portal/evidence/layout/reference.json apps/northlake-portal/evidence/layout/candidate.json \
  --title "Northlake and MyChart" --report apps/northlake-portal/evidence/layout/report > apps/northlake-portal/evidence/layout/layout-compare.txt
```

Reference: the product refuses scripted clients and needs a patient account, so `layout_facts.py` cannot be pointed at it from a clean machine. The measurements were taken by evaluating the skill's own FACTS function on each page in the author's signed-in Chrome window and recording the result in `reference.json` (`pairs.json` maps each pair to its source page); a reviewer with a MyChart account of their own reproduces them the same way, or with `layout_facts.py --browser chrome` in a signed-in Chrome profile. Each reference entry carries a `shot` field naming its masked picture in `shots-ref/`, so the report shows both sides of every pair.

## How these files were produced

`measure.cjs` is a driver for the installed Chrome over the DevTools protocol that evaluates the skill's own FACTS function, read from `layout_facts.py` at run time, and writes the same JSON shape; `candidate.cjs` runs it against the Host. It exists because Playwright is not installed on the authoring machine (no npm or pip package is needed for it). `candidate.json` and `shots-app/` come from it.
