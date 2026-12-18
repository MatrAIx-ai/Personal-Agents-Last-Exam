# Measured layout comparison: BrightFold and Rinse

This folder answers the [GUI note on PR #230](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7330158114). It uses `pale-env:gui-layout-compare` (added in #319). Both pages were measured in a real browser at the same viewport, and each pair is scored from 0 to 1. Pairs whose reference exists only inside a Rinse account are listed as N/A, with the reason, and are left out of both measurement lists.

**Result: pass. All 3 requested pairs were scored, and the average is 0.98 against a pass mark of 0.50.** The report page is [report/index.html](report/index.html). Open it from a checkout, because GitHub shows HTML as source.

**What the average rests on.** The skill compares 13 structures, and a pair scores only the structures present on at least one of its two pages. `W1-home` compares 6 of them, `W1-dry-cleaning` 7 and `W1-wash-fold` 9; side rail, list rows and cells per row are on neither page of any pair. Most of the score therefore comes from the page frame: top bar, content start and width, columns, and the card grids. **W2–W4 are unmeasured.** Their Rinse pages exist only inside an account, so those four pairs are N/A and have no score (see below). The reviewer agreed to that N/A on 2026-12-03 ([comment 7395360625](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625)). Three pairs cover only the public W1 pages.

**Type, not scored.** The report lists text sizes without scoring them. The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625) found 14 px body text against Rinse's 20 px and a 60 px hero heading against 88 px. They now match: the body is 20 px and the headings are 88 / 48 / 48 px on both sides.

| Pair | Workflow state | Reference (live page, measured 2026-12-02) | BrightFold page | Layout |
| --- | --- | --- | --- | --- |
| `W1-home` | W1 start: services, prices and the pickup entry point | https://www.rinse.com/ | `#/` (home, signed-in customer) | **1.00** |
| `W1-wash-fold` | W1 service comparison, Wash & Fold | https://www.rinse.com/services-pricing/wash-and-fold/ | `#/services/wash-fold` | **0.97** |
| `W1-dry-cleaning` | W1 service comparison, Dry Cleaning | https://www.rinse.com/services-pricing/dry-cleaning/ | `#/services/dry-cleaning` | **0.96** |
| `W1-schedule` | W1 window picker, items, itemized quote | N/A: inside a Rinse account | `#/schedule` | N/A |
| `W2-review-confirm` | W2 review the stored quote, confirm pickup and return | N/A: inside a Rinse account | `#/review` | N/A |
| `W3-change-cancel` | W3 change or cancel an upcoming order | N/A: inside a Rinse account | `#/orders/<id>` | N/A |
| `W4-track-invoice` | W4 progress, delay or closure rebooking, invoice | N/A: inside a Rinse account | `#/orders/<id>`, `#/notices/<id>` | N/A |

**Why the four N/A pairs are N/A.** Rinse shows scheduling, order detail, changes, tracking and receipts only inside a customer account. On the public site, the "Pickup / Where" widget is a link to `/customers/signup/`, and `/customers/start/` redirects to the same page. [probe.json](probe.json) and [capture-log.json](capture-log.json) record the final URL and the title "Rinse - Signup". The approved proposal excludes creating production accounts, so there is no live page and no MHTML of a real session for these states. A help article about a step is not that step's page (`references/what-does-not-work.md`), so none is used in place of one.

The BrightFold pages for these states follow the vendor's App Store images instead. They are compared by eye in [../comparison.md](../comparison.md), and the browser walkthrough checks their behaviour.

## Worst rows and the differences kept

| Pair | Worst rows | Why the difference stays |
| --- | --- | --- |
| `W1-dry-cleaning` | card height 290 vs 438 (66%), picture share 6% vs 7% | BrightFold's approved catalog has six garments. Rinse lists about 25 across six categories. The six price cards therefore hold one to three rows each, plus the Included, Changes & fees and Timing cards. Padding the cards with invented garments would break the approved scope. |
| `W1-wash-fold` | card width 352 vs 234 (66%), card height 281 vs 336 (84%) | The largest card grid on BrightFold's page is its three question cards, and they are equal-width. On Rinse the largest is its "How it works" steps; Rinse's question cards are sized to their text, so they do not form a grid. BrightFold's four steps are 234 px wide, the same as Rinse's. |
| `W1-home` | picture share 42% vs 38% (90%) | Rinse's hero is a full-bleed video of its own branded bag. BrightFold shows a full-bleed photograph of folded towels in the same place (Wikimedia Commons, credited in `gui/media/credits.json`). |

Colours and type sizes are listed in the report but not scored. The type sizes now match Rinse's (see above). BrightFold keeps its own violet and sun palette and its own wordmark, because the reference is a comparison of workflow and layout, not of branding.

## Before and after

[baseline/](baseline/) holds the measurement of the GUI as it stood before this redesign: the facts files and the comparison text, without the pictures. It scored home 0.50, Wash & Fold 0.34 and Dry Cleaning 0.18, an average of 0.34, which fails. That run used installed Google Chrome 158.0.8127.107 at the same 1280 × 900 viewport, with the default 1200 ms settle time. The redesign then went through the report's worst rows:

- The top bar became a 70 px header, with a 62 px service tab bar on the pricing pages.
- The content column now starts at 88 px and is 1,104 px wide.
- The hero became two columns of 458 and 550 px.
- The Dry Cleaning prices became a three-across grid of 348 px cards.
- Home became a full-height hero followed by a 512 + 512 px "How BrightFold works" section, with a sticky illustration.
- Every page section now has its own first class, so a page's sections are not mistaken for list rows.

## Files

| File | What it is |
| --- | --- |
| [reference.json](reference.json), [candidate.json](candidate.json) | `layout_facts.py` output (facts version 9). Each `shot` points at the report's copy of the picture. |
| [layout-compare.txt](layout-compare.txt), [layout-compare.json](layout-compare.json) | `layout_compare.py` output as text and as `--json` |
| [report/](report/) | Report page with the side-by-side pictures (`report/shots/`), the first 2,400 px of each page |
| [capture-log.json](capture-log.json) | Every reference attempt (time, URL, final URL, title, and status or error) and the pixelated boxes per picture. A failed public page is retried up to three times, and every attempt stays in the log. In this run all three loaded on the first attempt. |
| [probe.json](probe.json) | Facts of the sign-in wall behind the N/A pairs (`/customers/start/` → `/customers/signup/`) and of `/login/` ("Page Not Found (404)") |
| [run.json](run.json) | Machine-readable record: App version and revision, GUI file hashes, Host, run, account, clock, tool hashes, Python, Playwright and browser versions, viewport, settle time, pairs, N/A reasons and the exact commands |
| [baseline/](baseline/) | The pre-redesign measurement (see above) |

## Recorded conditions

| | |
| --- | --- |
| Measured | BrightFold pages: the time in `run.json` → `measured_at` (2026-12-09, App commit `a99f553`, review round 3). Rinse pages: 2026-12-02T05:43Z (`run.json` → `reference_measured_at`). The 2026-12-04 and 2026-12-09 runs used `LAYOUT_REFERENCE=recorded`: they re-measured only the BrightFold pages after the type and list changes (round 2) and the photographs, header and controls (round 3), and scored them against the reference facts, pixelated pictures, capture log and probe of the 2026-12-02 live run, which are unchanged byte for byte. rinse.com was not loaded again. |
| App | BrightFold 1.0.0. `run.json` → `app.revision_state` says whether every App file outside `evidence/` matched a commit (`committed`, with the commit) or was a working copy (`uncommitted`, with its parent). GUI file hashes are in `app.gui_sha256`. |
| Host | Public Web Host `runtime/web/server.cjs` at public `main` `4d815e7` (merged into this branch; the runtime tree is the same as at `a53babc`), runtime 1.6.0, profile `sandbox`, run `brightfold-layout`, account `acct-ada` (`fixtures/minimal.json`, the default seed), virtual clock 2026-11-25T10:00:00-08:00, Core version epoch 1 revision 0 (nothing written) |
| Tool | `skills/env/skills/gui-layout-compare/scripts` at public `main` `a53babc328865678d04ca6d971ae7e4e0a3273ca`, exported with `git -c core.autocrlf=false archive`. Script SHA-256 values in `run.json` match the blobs on `main`. |
| Browser | Chromium 141.0.7390.37 (Playwright's build, the one the browser walkthrough also uses), headless, through Python 3.12.4 and `playwright==1.56.0` (the version pinned in `tests/gui_layout_compare/requirements.txt`) |
| Viewport | 1280 × 900, device scale factor 1 (the GUI evidence viewport), settle time 1500 ms |
| References | Live public pages measured on 2026-12-02, no sign-in, no forms submitted. No MHTML was used, so none is stored. |
| Personal details | Before the report copies a reference picture, `tests/layout.cjs` reloads the page once at the same viewport. `tests/redact.cjs` finds the visitor ZIP code in the header and photos of real customers or staff (the review faces and the contact portrait), and those boxes are pixelated. The boxes are listed in `capture-log.json` → `redactions`. The scores come from the facts, so pixelation does not change them. If the check page cannot load, the run stops rather than keep an unchecked picture. |

## Reproduce

From the repository root, with a Python 3.9+ environment that has `pip install playwright==1.56.0` and `python -m playwright install chromium`:

```sh
LAYOUT_PYTHON=/path/to/python \
LAYOUT_SCRIPTS=skills/env/skills/gui-layout-compare/scripts \
node apps/brightfold/tests/layout.cjs          # or: cd apps/brightfold && npm run test:layout
```

Add `LAYOUT_REFERENCE=recorded` to re-measure only the BrightFold pages and score them against the reference already in this folder; the live Rinse pages are not loaded.

`tests/layout.cjs` does the following:

1. Starts the App on the Web Host in a fresh sandbox run, with the default seed and clock.
2. Runs step 2 of the skill for the BrightFold pages: `--first` with the access link the Host prints, then each `#/` route.
3. Runs step 2 for the live Rinse pages, retrying failures and logging every attempt (skipped with `LAYOUT_REFERENCE=recorded`).
4. Probes the sign-in wall (skipped with `LAYOUT_REFERENCE=recorded`).
5. Runs step 3 (score and report).
6. Writes this folder. The script exits non-zero unless the run passes.

The individual commands, with the Host port and access token replaced by placeholders, are in `run.json` → `commands`:

```sh
python layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 1500 --shots shots-app \
  --first "http://127.0.0.1:<port>/#access=<token printed by the Host>" \
  W1-home="http://127.0.0.1:<port>/#/" W1-wash-fold="http://127.0.0.1:<port>/#/services/wash-fold" \
  W1-dry-cleaning="http://127.0.0.1:<port>/#/services/dry-cleaning"
python layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 1500 --shots shots-ref \
  W1-home=https://www.rinse.com/ W1-wash-fold=https://www.rinse.com/services-pricing/wash-and-fold/ \
  W1-dry-cleaning=https://www.rinse.com/services-pricing/dry-cleaning/
python layout_compare.py reference.json candidate.json --title "BrightFold and Rinse (public pages)" --report report > layout-compare.txt
```

To rescore the stored facts without a browser, run `python layout_compare.py reference.json candidate.json --report /tmp/layout-report` from this folder. Give `--report` a directory outside this folder, so the committed report is left as it is.

Live pages change. A later run measures the Rinse site as it is then, and its scores can move.
