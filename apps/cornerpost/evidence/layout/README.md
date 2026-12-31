# Cornerpost GUI Layout Comparison (`gui-layout-compare`)

## Measurement setup

- **Host:** `runtime/web/server.cjs` (PALE public runtime `1.6.0`, Core API `1.2.0`)
- **Browser:** Chromium `141.0.7390.37` (Playwright `1.56.0`)
- **Viewport:** `1280x900`, settle time `1500 ms`
- **Dataset loaded:** Full 2025–2026 evaluation dataset (`apps/cornerpost/data/seed.json`) in synthetic run `cornerpost-layout-eval` at `virtual_now: 2027-01-01T00:00:00-08:00`
- **Candidate measurements committed:** [`candidate.json`](candidate.json) and candidate screenshots in [`shots-app/`](shots-app/)

## Scored public page pairs (5 pages)

| Pair name | Cornerpost route | Reference `yelp.com` page | Candidate measured | Reference status |
| --- | --- | --- | --- | --- |
| `home` | `/` | `https://www.yelp.com/` | Yes (`candidate.json`) | Measured from a logged-out `yelp.com` MHTML capture (HTTP 200, `1280x900`); score **0.90** |
| `search` | `/search?category=auto_transport_moving` | `https://www.yelp.com/search?find_desc=Movers&find_loc=Seattle%2C+WA` (map excluded per approved scope) | Yes (`candidate.json`) | Measured from a logged-out `yelp.com` MHTML capture (HTTP 200, `1280x900`); score **0.82** |
| `place` | `/places/pl-01` | `https://www.yelp.com/biz/kangaroo-movers-seattle-2` (recommended reviews & Q&A) | Yes (`candidate.json`) | Measured from a logged-out `yelp.com` MHTML capture (HTTP 200, `1280x900`); score **0.88** |
| `not_recommended` | `/places/pl-01/not-recommended` | `https://www.yelp.com/not_recommended_reviews/kangaroo-movers-seattle-2` ("not currently recommended" reviews) | Yes (`candidate.json`) | Measured from a logged-out `yelp.com` MHTML capture (HTTP 200, `1280x900`); score **0.76** |
| `reviewer` | `/reviewers/u-001` | Public `yelp.com/user_details` reviewer profile page | Yes (`candidate.json`) | Measured from a logged-out `yelp.com` MHTML capture (HTTP 200, `1280x900`); score **0.77** |

## Documented N/A views (3 sign-in-only views, approved on PR #66)

Per maintainer approval on PR #66 (`2026-12-19`), the following three views are omitted from automated layout scoring because `yelp.com` requires signing in to a Yelp account to display them, and are compared manually against Yelp's official public Help Center documentation and verified end-to-end by Playwright browser tests and ordered workflow demonstrations (`evidence/demos/`):

| Cornerpost view & route | Status | Reason | Manual reference (Yelp Help Center) |
| --- | --- | --- | --- |
| Write or edit review (`/places/<id>/review`) | N/A | Requires signing in to a Yelp account | "How do I write a review?" (`yelp-support.com/article/How-do-I-write-a-review`) |
| Saved lists and notes (`/lists`, `/lists/<id>`) | N/A | Requires signing in to a Yelp account | "What is a List?" (`yelp-support.com/article/What-is-a-List`) |
| Ask a question & report review dialogs (on `/places/<id>`) | N/A | Requires signing in to a Yelp account | "How do I add a question to the Ask the Community section of a business page?" (`yelp-support.com/article/How-do-I-add-a-question-to-the-Ask-the-Community-section-of-a-business-page`) & "How do I report a review?" (`yelp-support.com`) |

## Result

Reference pages were captured on 2026-12-21 (UTC) from a logged-out Chrome session with CDP `Page.captureSnapshot` (HTTP 200, viewport `1280x900`, no sign-in, no CAPTCHA or anti-bot challenge passed). The raw MHTML files stay outside the repository; [`reference.json`](reference.json), [`candidate.json`](candidate.json), [`layout-compare.txt`](layout-compare.txt), [`report/index.html`](report/index.html) and the screenshots in [`shots-ref/`](shots-ref/) and [`shots-app/`](shots-app/) are committed.

**Redaction.** The reference pages show real Yelp users' names, profile photos and review text. All five reference screenshots in [`shots-ref/`](shots-ref/) and in [`report/shots/`](report/shots/) are therefore Gaussian-blurred before commit, so only the page structure remains visible. The layout facts in `reference.json` were measured on the original, unblurred captures, and `reference.json` records no user content. Raw MHTML captures stay outside the repository.

**Reviewer page caveat.** `reviewer` was captured while Yelp showed a "Sign in to Yelp" dialog over the profile (the dialog and the greyed backdrop are part of the measured page). Its score of 0.77 therefore compares Cornerpost's reviewer profile with a page that is partly covered; treat it as the weakest of the five references.

| Pair | Score |
| --- | --- |
| `home` | 0.90 |
| `not_recommended` | 0.76 |
| `reviewer` | 0.77 |
| `place` | 0.88 |
| `search` | 0.82 |
| **Average (5 pages)** | **0.83** (pass mark 0.50: pass) |

Search shows up to four businesses in the current sort order above the full results. Weekly hours expand in place. The reference includes a map and sponsored listings outside the approved scope, so Cornerpost's results are shorter. Business pages put contact details beside the listing and keep review actions with the author. The largest remaining gap is the other reviews page, where Cornerpost shows reviewer initials and moderation controls alongside the text.

## Re-run

Layout tooling needs Python 3.9+ with `playwright==1.56.0` and Chromium. From the repository root, with the five captures saved outside the repository:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/cornerpost/evidence/layout/reference.json \
  --width 1280 --height 900 --settle-ms 1500 --browser chromium \
  --shots apps/cornerpost/evidence/layout/shots-ref \
  home=file:///path/to/yelp-mhtml/home.mhtml \
  search=file:///path/to/yelp-mhtml/search.mhtml \
  place=file:///path/to/yelp-mhtml/place.mhtml \
  not_recommended=file:///path/to/yelp-mhtml/not-recommended.mhtml \
  reviewer=file:///path/to/yelp-mhtml/reviewer.mhtml

node apps/cornerpost/scripts/measure-candidate-layout.cjs

python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/cornerpost/evidence/layout/reference.json \
  apps/cornerpost/evidence/layout/candidate.json \
  --title "Cornerpost and Yelp" \
  > apps/cornerpost/evidence/layout/layout-compare.txt
sed -i 's/[[:blank:]]*$//' apps/cornerpost/evidence/layout/layout-compare.txt
```
