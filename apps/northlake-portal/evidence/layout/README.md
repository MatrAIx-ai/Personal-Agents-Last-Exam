# Layout comparison: Northlake pages and MyChart

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. Result: **average 0.82 over 16 pairs, pass mark 0.50, every pair scored → pass** (`layout-compare.txt`; the side-by-side report is `report/index.html`, which opens from a checkout).

The reference is MyChart (Epic's patient portal) as one health system deploys it. Its pages are behind sign-in, so the author captured them in their own account, in an ordinary Chrome window, on 2026-12-03: the layout facts were measured on the live pages (`reference.json`), and the pictures in `shots-ref/` are **masked copies**: each whole picture is pixelated to 10 px blocks before it leaves the author's machine, so no name, medical record number, date of birth, address, e-mail, phone number, amount, provider name, test name or date is legible, while the bars, columns, cards and rows stay visible. `../reference/captures.json` records, per picture, the source page, capture date, who captured it and what was masked. The unmasked originals are not committed and no MHTML was saved.

| Pair | Northlake page | MyChart page (signed in, first screen at 1280 px) | Score |
| --- | --- | --- | --- |
| home | `/` | Home: welcome banner, shortcut tiles, Your Updates feed, Explore More, care team | 0.95 |
| messages | `/messages` | Message Center: folder rail, conversation list | 0.62 |
| conversation | `/messages/thr-billing-0928` | One conversation: participants rail, message bubbles | 1.00 |
| send-message | `/messages/new` | Message Center with the New message chooser open | 0.45 |
| visits | `/visits` | Appointments and Visits: upcoming, past visits by period | 0.94 |
| visit | `/visits/appt-5102` | Visit Details: appointment card with directions | 1.00 |
| provider-finder | `/providers` | Find a Provider: hero, search card, common searches | 0.85 |
| provider-results | `/providers?specialty=Internal%20Medicine` | Provider results: filters, provider cards | 0.63 |
| billing | `/billing` | Billing Summary: account card and links | 1.00 |
| billing-account | `/billing/account` | Billing account, Overview tab | 0.75 |
| billing-details | `/billing/account?tab=details` | Billing account, Details tab: visit accounts | 0.92 |
| test-results | `/results` | Test Results: filters and results by month | 0.64 |
| medications | `/medications` | Medications | 1.00 |
| health-summary | `/health-summary` | Health Summary dashboard | 0.63 |
| insurance | `/insurance` | Insurance Summary | 0.77 |
| personal-info | `/profile` | Personal Information | 0.97 |

Worst rows, from `layout-compare.txt`: the **send-message** pair differs because the original keeps the conversation list measurable under its floating chooser while Northlake's chooser dialog covers part of the list; the **messages** pair's folder rail is a named column on the original and a plain column here, which changes which texts count as the content column; the **health-summary** cards are taller than the original's (321 against 207 px) because each Northlake card lists real records instead of an empty state; **provider-results** cards are taller because each carries the next available time and the network badge. Intentional, and explained beside the pairs in `../README.md`.

## Pairs with no measured reference (N/A)

The skill reports these five pairs unscored ("the reference shows no content column, card grid or list"), and an unscored pair would make the run incomplete, so they are kept out of the measurement lists; their facts are in `reference-unscored.json` and `candidate-unscored.json`, and their pictures in `shots-ref/` and `shots-app/`:

- **scheduling** (`/schedule`): two option tiles under a heading on both sides.
- **schedule-step** (`/providers/prov-okafor`): the original's first scheduling step is a form with two acknowledgment buttons; Northlake shows the provider header and the open times instead, because the identity step belongs to the patient and the agent sees `identity_required`.
- **test-result** (`/results/res-2026-08-xray`): one result card beside an information tile on both sides.
- **letters** (`/letters`): the original's page is an empty state; Northlake lists two letters.
- **care-team** (`/care-team`): one provider card on the original, six here.

## Commands

Candidate at the evidence viewport, 1280 × 900 CSS px, settle 1200 ms, Chrome 158 (Google Chrome on macOS 15), facts version 9. The reference was measured in a Chrome window 1280 px wide whose viewport was 723 px tall.

Candidate (starts the Host on a fresh sandbox run of the committed fixture, run `layout-sandbox`, and measures every page in that session through the access link):

```sh
node apps/northlake-portal/evidence/layout/candidate.cjs apps/northlake-portal/evidence/layout/candidate.json
```

`candidate.cjs` measures all 21 pages into one file. The five N/A pairs above are then moved into `candidate-unscored.json`, so that the scoring run holds only the 16 pairs with a measurable reference (an unscored pair would make the run incomplete):

```sh
python3 - <<'EOF'
import json
L = 'apps/northlake-portal/evidence/layout/'; NA = ['care-team', 'letters', 'schedule-step', 'scheduling', 'test-result']
c = json.load(open(L + 'candidate.json'))
json.dump({k: c[k] for k in NA}, open(L + 'candidate-unscored.json', 'w'), indent=2)
json.dump({k: v for k, v in c.items() if k not in NA}, open(L + 'candidate.json', 'w'), indent=2)
EOF
```

Score and report:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/northlake-portal/evidence/layout/reference.json apps/northlake-portal/evidence/layout/candidate.json \
  --title "Northlake and MyChart" --report apps/northlake-portal/evidence/layout/report > apps/northlake-portal/evidence/layout/layout-compare.txt
```

Reference: the product refuses scripted clients and needs a patient account, so `layout_facts.py` cannot be pointed at it from a clean machine. The measurements were taken by evaluating the skill's own FACTS function on each page in the author's signed-in Chrome window and recording the result in `reference.json` (`pairs.json` maps each pair to its source page); a reviewer with a MyChart account of their own reproduces them the same way, or with `layout_facts.py --browser chrome` in a signed-in Chrome profile.

## How these files were produced

`measure.cjs` is a driver for the installed Chrome over the DevTools protocol that evaluates the skill's own FACTS function, read from `layout_facts.py` at run time, and writes the same JSON shape; `candidate.cjs` runs it against the Host. It exists because Playwright is not installed on the authoring machine (no npm or pip package is needed for it). `candidate.json` and `shots-app/` come from it.
