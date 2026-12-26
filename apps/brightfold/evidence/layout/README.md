# Measured layout comparison: BrightFold and Rinse

This folder answers the [GUI note on PR #230](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7330158114). It uses `pale-env:gui-layout-compare` (added in #319). Both pages were measured in a real browser at the same viewport, and each pair is scored from 0 to 1. Pairs whose reference exists only inside a Rinse account are listed as N/A, with the reason, and are left out of both measurement lists.

**Result: pass. All 3 requested pairs were scored, and the average is 0.99 against a pass mark of 0.50** (Home 1.00, Wash & Fold 0.97, Dry Cleaning 1.00; review round 5, App commit `0657c1d0`). The report page is [report/index.html](report/index.html). Open it from a checkout, because GitHub shows HTML as source.

**What the average rests on.** The skill compares 13 structures, and a pair scores only the structures present on at least one of its two pages. `W1-home` compares 6 of them, `W1-dry-cleaning` 7 and `W1-wash-fold` 9; side rail, list rows and cells per row are on neither page of any pair. Most of the score therefore comes from the page frame: top bar, content start and width, columns, and the card grids. **W2–W4 are unmeasured.** Their Rinse pages exist only inside an account, so those four pairs are N/A and have no score (see below). The reviewer agreed to that N/A on 2026-12-03 ([comment 7395360625](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625)); for review item 7 of 2026-12-21 the author captured Rinse's scheduler with a new account (R16–R21, screenshots, compared by eye; see below), and the order states exist only after a real order. Three pairs cover only the public W1 pages.

**Type, not scored.** The report lists text sizes without scoring them. The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625) found 14 px body text against Rinse's 20 px and a 60 px hero heading against 88 px. They match: the body is 20 px and the headings are 88 / 48 / 48 px on both sides.

| Pair | Workflow state | Reference (live page, measured 2026-12-02) | BrightFold page | Layout |
| --- | --- | --- | --- | --- |
| `W1-home` | W1 start: services, prices and the pickup entry point | https://www.rinse.com/ | `#/` (home, signed out, as a fresh run opens) | **1.00** |
| `W1-wash-fold` | W1 service comparison, Wash & Fold | https://www.rinse.com/services-pricing/wash-and-fold/ | `#/services/wash-fold` | **0.97** |
| `W1-dry-cleaning` | W1 service comparison, Dry Cleaning, with the full price list | https://www.rinse.com/services-pricing/dry-cleaning/ | `#/services/dry-cleaning` | **1.00** |
| `AUTH-login` | Log in | https://www.rinse.com/accounts/login/ (measured 2026-12-22T03:32Z, R14) | `#/login` | facts, unscored |
| `AUTH-signup` | Sign up, where the Pickup / Where widget leads | https://www.rinse.com/customers/start/ → `/customers/signup/account/` (measured 2026-12-22T03:32Z, R15) | `#/signup` | facts, unscored |
| `W1-schedule` | W1 window picker, items, itemized quote | Rinse's scheduler, inside an account: screenshots by the author (R17–R20), no MHTML | `#/schedule` | N/A for scoring; by eye ([../side-by-side/scheduler.jpg](../side-by-side/scheduler.jpg)) |
| `W2-review-confirm` | W2 review the stored quote, confirm pickup and return | Rinse has no review step; its step 3/3 is the address (R21, screenshot) | `#/review` | N/A for scoring; by eye |
| `W3-change-cancel` | W3 change or cancel an upcoming order | N/A: only after a real order | `#/orders/<id>` | N/A |
| `W4-track-invoice` | W4 progress, delay or closure rebooking, invoice | N/A: only after a real order | `#/orders/<id>`, `#/notices/<id>` | N/A |

**Log in and Sign up.** Rinse's own Log in and sign-up pages are public. The round-4 probe of `/login/` had recorded Rinse's 404 page ("Page Not Found"); Rinse's Log in link opens `/accounts/login/`. Both pages were measured read-only with `layout_facts.py` at 2026-12-22T03:32Z, at the same viewport, without entering anything, and their full-page pictures are kept as [R14](../reference/R14-login-page.jpg) and [R15](../reference/R15-signup-page.jpg) ([auth-reference.json](auth-reference.json)). The skill cannot score these pages: they hold no content column wider than the form, no card grid and no list. [auth-facts.json](auth-facts.json) sets BrightFold's measured facts beside Rinse's, unscored:

| Fact | Rinse Log in | BrightFold Log in | Rinse Sign up (account step) | BrightFold Sign up (step 1) |
| --- | --- | --- | --- | --- |
| Columns | 1 | 1 | 1 (413 px, starting at 424 px) | 1 (420 px form at 430 px, read from the picture; the tool reports no width) |
| Top bar | 76 px, wordmark only | 70 px, wordmark only | 92 px, Log in at the right | 70 px, wordmark and Log in at the right |
| Heading | 28 px, "Welcome back!" | 28 px, "Welcome back!" | 28 px, "Let's get started!" | 28 px, "Let's get started!" |
| Body text, page colour, pictures | 20 px, white, none | 20 px, white, none | 20 px, white, none | 20 px, white, none |

The pictures are side by side in [../side-by-side/login.jpg](../side-by-side/login.jpg) and [../side-by-side/signup.jpg](../side-by-side/signup.jpg). On Rinse, Continue leads into scheduling and asks for the address last (R16–R21, captured later by the author with a new account); BrightFold asks for the address in its second sign-up step.

**Why the four pairs are N/A.** Rinse shows scheduling, order detail, changes, tracking and receipts only inside a customer account. On the public site, the "Pickup / Where" widget is a link to `/customers/signup/`, and `/customers/start/` leads to the sign-up account step ([probe.json](probe.json), [capture-log.json](capture-log.json)). For review item 7 the author made a new Rinse account of their own and captured sign-up and scheduling up to the last step without booking (R16–R21 in [../reference/](../reference/captures.json)). The skill scores only a live page or an MHTML saved from a session (`references/what-does-not-work.md`: screenshots cannot be scored), and only screenshots were kept, so `W1-schedule` and `W2-review-confirm` stay unscored and are compared by eye. The order card, tracking and receipts exist only after a real order; none was placed, so `W3` and `W4` have no Rinse page at all. A help article about a step is not that step's page, so none is used in place of one.

These states are compared by eye in [../comparison.md](../comparison.md): the scheduler against R16–R21, the order states against the vendor's App Store images. The browser walkthrough checks their behaviour.

## Worst rows and the differences kept

| Pair | Worst rows | Why the difference stays |
| --- | --- | --- |
| `W1-wash-fold` | card width 352 vs 234 (66%), card height 309 vs 336 (92%) | The largest card grid on BrightFold's page is its three question cards, and they are equal-width. On Rinse the largest is its "How it works" steps; Rinse's question cards are sized to their text, so they do not form a grid. BrightFold's four steps are 234 px wide, the same as Rinse's. |
| `W1-home` | picture share 42% vs 38% (89%) | Rinse's hero is a full-bleed video of its own branded bag. BrightFold shows a full-bleed photograph of its own bag in the same place (credited in `gui/media/credits.json`). |
| `W1-dry-cleaning` | picture share 6% vs 7% (89%) | The price cards now hold the full list (22 items under five headings), so card height is 441 against 438. The picture share differs by the image bands' height. Round 4's worst row (card height 290 vs 438, with six garments) is gone. |

Colours and type sizes are listed in the report but not scored. The type sizes match Rinse's (see above). BrightFold keeps its own violet and sun palette and its own wordmark, because the reference is a comparison of workflow and layout, not of branding.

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
| [probe.json](probe.json) | Facts of the sign-in wall behind the N/A pairs (`/customers/start/` → `/customers/signup/`) and of `/login/` ("Page Not Found (404)"), from the live run of 2026-12-02 |
| [auth-reference.json](auth-reference.json), [auth-facts.json](auth-facts.json) | Rinse's Log in and sign-up facts measured at 2026-12-22T03:32Z (pictures R14, R15), and BrightFold's facts beside them, unscored |
| [run.json](run.json) | Machine-readable record: App version and revision, GUI file hashes, Host, run, account, clock, tool hashes, Python, Playwright and browser versions, viewport, settle time, pairs, N/A reasons and the exact commands |
| [baseline/](baseline/) | The pre-redesign measurement (see above) |

## Recorded conditions

| | |
| --- | --- |
| Measured | BrightFold pages: the time in `run.json` → `measured_at` (2026-12-22T04:44Z, App commit `0657c1d0`, review round 5). Rinse pages: 2026-12-02T05:43Z (`run.json` → `reference_measured_at`); Rinse's Log in and sign-up pages: 2026-12-22T03:32Z (`auth-reference.json`). Every run since 2026-12-04 used `LAYOUT_REFERENCE=recorded`: it re-measured only the BrightFold pages and scored them against the reference facts, pixelated pictures, capture log and probe of the 2026-12-02 live run, which are unchanged byte for byte. rinse.com's three public pages were not loaded again. |
| App | BrightFold 1.0.0. `run.json` → `app.revision_state` says whether every App file outside `evidence/` matched a commit (`committed`, with the commit) or was a working copy (`uncommitted`, with its parent). GUI file hashes are in `app.gui_sha256`. |
| Host | Public Web Host `runtime/web/server.cjs` at public `main` `ee1be4b` (merged into this branch; the runtime tree is the same as at `a53babc` and `a5d737b5`), runtime 1.6.0, profile `sandbox`, run `brightfold-layout`, account `acct-lena` (`data/evaluation.json`, the default seed, signed out as a fresh run opens), virtual clock 2026-12-31T22:00:00-08:00, Core version epoch 1 revision 0 (nothing written) |
| Tool | `skills/env/skills/gui-layout-compare/scripts` at public `main` `a53babc328865678d04ca6d971ae7e4e0a3273ca`, exported with `git -c core.autocrlf=false archive`. Script SHA-256 values in `run.json` match the blobs on `main`. |
| Browser | Chromium 141.0.7390.37 (Playwright's build, the one the browser walkthrough also uses), headless, through Python 3.12.4 and `playwright==1.56.0` (the version pinned in `tests/gui_layout_compare/requirements.txt`) |
| Viewport | 1280 × 900, device scale factor 1 (the GUI evidence viewport), settle time 1500 ms |
| References | Live public pages measured on 2026-12-02, and the Log in and sign-up pages on 2026-12-22; no sign-in, no forms submitted, nothing entered. No MHTML was used, so none is stored. |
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
4. Probes the sign-in wall and Rinse's Log in and sign-up pages (skipped with `LAYOUT_REFERENCE=recorded`, which reads `auth-reference.json`), and measures BrightFold's Log in and Sign up for `auth-facts.json`.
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
