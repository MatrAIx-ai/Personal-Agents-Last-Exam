# Layout comparison: CivicDesk pages and Regulations.gov

Measured with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`, facts version 9): each page is asked, in a real browser, how it is laid out (top bar, side rail, columns, content column, card grid, list rows, picture share), and the two sides are scored from 0 to 1. Result: **average 0.90 over 8 pairs, pass mark 0.50, every pair scored → pass** (`layout-compare.txt`; the side-by-side report is `report/index.html`, which opens from a checkout; the earlier fictional build scored 0.97). Remeasured on the real-data build of 2026-12-08: the CivicDesk pages now show real dockets (the EPA oil and natural gas reconsideration, docket `EPA-HQ-OAR-2025-0163`, and Dana's posted comment on OSHA's walking-working surfaces rule).

| Pair | CivicDesk page | Regulations.gov page (public, captured 2026-12-02) | Score |
| --- | --- | --- | --- |
| home | `/` | https://www.regulations.gov/ | 0.90 |
| search | `/search` | https://www.regulations.gov/search/docket?sortBy=lastModifiedDate&sortDirection=desc | 0.91 |
| docket | `/docket/EPA-HQ-OAR-2025-0163` | https://www.regulations.gov/docket/NOAA-NOS-2026-1718 | 0.61 |
| docket-documents | `/docket/EPA-HQ-OAR-2025-0163/document` | https://www.regulations.gov/docket/NOAA-NOS-2026-1718/document | 1.00 |
| document | `/document/EPA-HQ-OAR-2025-0163/EPA-HQ-OAR-2025-0163-0001` | https://www.regulations.gov/document/NOAA-NOS-2026-1718-0001 | 0.92 |
| comment-form | `/commenton/EPA-HQ-OAR-2025-0163` | https://www.regulations.gov/commenton/NOAA-NOS-2026-1718-0001 | 1.00 |
| comment | `/comment/OSHA-2025-0072-0046` | https://www.regulations.gov/comment/DEA-2026-2014-0942 (an anonymous public submission) | 0.96 |
| my-comments | `/comments` | https://www.regulations.gov/search/comment?sortBy=postedDate&sortDirection=desc | 0.93 |

The reference docket, document and comment form are one open NOAA rulemaking chosen for being open for comment on the capture date; any open docket gives the same page structures. The pages are public and need no account; the posted comment chosen is anonymous, so no name appears in its picture. The CivicDesk docket in the pairs is itself live on Regulations.gov (https://www.regulations.gov/docket/EPA-HQ-OAR-2025-0163), so the two docket pages can also be compared record for record: same docket ID, title, agency, posting date and, after the schedule's real extension event, the same December 18 closing.

Worst rows, from `layout-compare.txt`: the docket pair (0.61) differs on one fact only, columns: the measurement reads the reference docket page as a single column and CivicDesk's page, whose left column of information boxes and right column of summary text are both tall at this viewport, as two; the live docket page of the same EPA rule (https://www.regulations.gov/docket/EPA-HQ-OAR-2025-0163, measured in an ordinary Chrome window on 2026-12-08) also reads as a single column with its three-line agency summary, so the gap is the length of the real Federal Register abstract, now shown shortened with a full-summary expander. The search and my-comments result cards are taller than the original's (159 and 157 px against 116 and 153) and have more text columns per row (8 against 4 and 5) because each CivicDesk card also carries the comment period and its status badge, which the original shows only on document results; the my-comments content column is wider (1121 against 854) because the original's comment results leave their right third empty. Intentional, and explained beside the pairs in `../README.md`.

## Pairs with no measured reference (N/A)

- **Review step** (`/commenton/<id>/review`): Regulations.gov has no review page; its form submits directly. CivicDesk's acknowledgment gate needs one. Compare it with the form pair.
- **Submitted confirmation** (`/comment/<id>?submitted=1`): the original's confirmation appears only after a real submission to a federal agency, which cannot be made for evidence. Compared instead as the comment pair, with the success notice added at the top.
- **Guidance** (`/guidance`): a help page; the original's help pages are a separate site and not a workflow page.

## Commands

Both sides at the evidence viewport, 1280 × 900 CSS px, settle 1200 ms, Chrome 158.0.8127.89 (Google Chrome on macOS 15), facts version 9.

Reference (live pages; a Regulations.gov session is needed, see below):

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/civicdesk/evidence/layout/reference.json --width 1280 --height 900 --shots apps/civicdesk/evidence/layout/shots-ref \
  home=https://www.regulations.gov/ 'search=https://www.regulations.gov/search/docket?sortBy=lastModifiedDate&sortDirection=desc' \
  docket=https://www.regulations.gov/docket/NOAA-NOS-2026-1718 docket-documents=https://www.regulations.gov/docket/NOAA-NOS-2026-1718/document \
  document=https://www.regulations.gov/document/NOAA-NOS-2026-1718-0001 comment-form=https://www.regulations.gov/commenton/NOAA-NOS-2026-1718-0001 \
  comment=https://www.regulations.gov/comment/DEA-2026-2014-0942 'my-comments=https://www.regulations.gov/search/comment?sortBy=postedDate&sortDirection=desc'
```

Candidate (starts the Host on a fresh sandbox run of the committed fixture, run `layout-sandbox`, and measures every page in that session through the access link):

```sh
node apps/civicdesk/evidence/layout/candidate.cjs apps/civicdesk/evidence/layout/candidate.json
```

Score and report:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/civicdesk/evidence/layout/reference.json apps/civicdesk/evidence/layout/candidate.json \
  --title "CivicDesk and Regulations.gov" --report apps/civicdesk/evidence/layout/report > apps/civicdesk/evidence/layout/layout-compare.txt
```

## How these files were produced

`measure.cjs` is a driver for the installed Chrome over the DevTools protocol that evaluates the skill's own FACTS function, read from `layout_facts.py` at run time, and writes the same JSON shape; `candidate.cjs` runs it against the Host. It exists because Playwright is not installed on the authoring machine (no npm or pip package is needed for it). `candidate.json` and `shots-app/` come from it.

Regulations.gov is served through a CDN that refuses a headless browser, so the reference measurements were taken in an ordinary Chrome window on the pages above, by evaluating the same FACTS function on each page and recording the result in `reference.json`; the pictures in `shots-ref/` are the window captures of those pages at 1280 px wide (viewport height 723 px, so they show the first screen rather than the first 2400 px). Re-running `layout_facts.py` on a machine with Playwright, in a browser the site accepts (`--browser chrome` with a signed-in Chrome profile, or an MHTML saved from a live session with Chrome's "Save as, Webpage, Single File"), reproduces the facts and replaces the pictures with full-height ones. No MHTML is committed.
