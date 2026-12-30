# Layout evidence (`gui-layout-compare`)

Vouchfile's web pages compared with Interfolio Dossier, the reference product of the approved design, with the repository's `gui-layout-compare` skill.

**Result: average 0.91 over 15 pairs, pass** (pass mark 0.50; every requested pair is scored). Scores and structure tables: [`layout-compare.txt`](layout-compare.txt). Side by side: [`report/index.html`](report/index.html), to be opened from a checkout, since GitHub shows an HTML file as source. The pairs with their pages are listed in [`../README.md`](../README.md).

## Pairs below 0.95, and why

| Pair | Score | Lowest rows (Vouchfile / Interfolio) and why |
| --- | ---: | --- |
| `request_new` | 0.52 | List rows none / 1170 x 245 px. Interfolio's form has further sections (request method, document title, recommendation type, supporting materials) that the approved design has no fields for, and the measurement reads the sections as a list. Picture share none / 6%: Interfolio's message field is an editor in a frame, Vouchfile's a plain text field |
| `material_history` | 0.76 | Text starts at 30 / -131 px: 30 px is the list behind the open document, whose rows outnumber the few lines of the history. Vouchfile's list behind it has 21 materials, Interfolio's 9. Picture share none / 30%: Interfolio draws the document on a canvas, Vouchfile writes out its text |
| `delivery_new` | 0.77 | Content width 832 / 1116 px: Interfolio offers three ways of sending, Vouchfile one card for each program that takes a delivery, and this account has one. Picture share none / 4%: drawings |
| `letter_history` | 0.86 | Text starts at 40 / -173 px, as `material_history`: 18 requests behind the open letter, 6 in Interfolio |
| `material_view` | 0.90 | Picture share none / 26%, as `material_history` |
| `letter_not_confidential` | 0.91 | Picture share 2% / 34%: Interfolio shows a letter that is not confidential; Vouchfile never shows a letter's content, by the approved design |
| `home` | 0.93 | Cells per row 2 / 4: the open programs and notices, where Interfolio has links to its help |

The tool notes for `delivery_new`, `letter_history`, `letter_not_confidential`, `material_history` and `request_new` that they are as alike another reference page. The pictures show that each pair is the same page: these pages share one shell, and an open letter or document lies over the list it was opened from, which the measurement still sees.

**N/A.** Interfolio's Deliveries page with sent deliveries, a delivery's own page and the steps of choosing its contents: a free account has none, sending one needs the paid Dossier Deliver plan, and the only free deliveries go to real job postings, which were not used.

## Reference pages

- **Account.** A free Interfolio Dossier account of the author, set up for this comparison with made-up people and files after the default seed `tavish`: four documents, one of them archived, and six letter requests to the seed's six writers, all played by the author. Three letters were uploaded, two requests were only accepted, one was left unanswered, as in the seed (three uploaded, two viewed, one requested).
- **Capture.** 2026-12-30, between 06:49 and 06:55 UTC, on the live signed-in pages in the Claude desktop app's browser, viewport 1440 x 900. The page's structure was read with the skill's `FACTS` (facts version 9, minified without other change). The values were copied into [`reference.json`](reference.json). No page was saved, so there is no MHTML file.
- **Pictures.** Pictures of the window at 1280 x 800, scaled from 1440 x 900. Black boxes cover the account holder's name, degree and university, and the mailbox addresses; nothing else was changed. The measurements were made on the unmasked pages.
- **Differences in the data.** The seed holds two years: 18 requests and 13 deliveries, where the Interfolio account has six and none. Dates differ: the reference requests were all made on the day of the capture. `add_file`, `archive_confirm` and `material_view` were captured before Statement of purpose was archived, so the list behind them has one more row than `materials`. The letter of Renata Oyelaran-Smith in the reference picture is headed "Confidential letter", an error of the seed at that time, since corrected.

## How the Vouchfile pages were measured

`npm run evidence:layout` (`scripts/layout-capture.cjs`, `scripts/layout_capture.py`) starts the public Web Host with only Vouchfile on a new run of the seed `tavish` (clock 2027-01-01 00:00 New York), opens each page in Google Chrome 159.0.8154.112 through Playwright at 1440 x 900, waits 1200 ms, measures it with the same `FACTS`, and runs `layout_compare.py reference.json candidate.json`. Node.js v22.24.0. The `url` of a Vouchfile page is its path, because the Host's port changes on every run. Pages were measured at the commit that holds these files.
