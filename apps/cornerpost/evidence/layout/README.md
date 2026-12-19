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
| `home` | `/` | `https://www.yelp.com/` | Yes (`candidate.json`) | Blocked on headless/unattended machines (`@agent-vm` and `@mac-mini` both received HTTP 403 DataDome anti-bot gate from `yelp.com`; per policy, never scripted past — requires owner's local desktop browser MHTML save) |
| `search` | `/search?category=auto_transport_moving` | Business search results list (map excluded per approved scope) | Yes (`candidate.json`) | Pending user browser MHTML capture |
| `place` | `/places/pl-01` | Public business detail page with recommended reviews & Q&A | Yes (`candidate.json`) | Pending user browser MHTML capture |
| `not_recommended` | `/places/pl-01/not-recommended` | "Other reviews that are not currently recommended" page | Yes (`candidate.json`) | Pending user browser MHTML capture |
| `reviewer` | `/reviewers/u-001` | Public reviewer profile page | Yes (`candidate.json`) | Pending user browser MHTML capture |

## Documented N/A views (3 sign-in-only views, approved on PR #66)

Per maintainer approval on PR #66 (`2026-12-19`), the following three views are omitted from automated layout scoring because `yelp.com` requires signing in to a Yelp account to display them, and are compared manually against Yelp's official public Help Center documentation and verified end-to-end by Playwright browser tests and ordered workflow demonstrations (`evidence/demos/`):

| Cornerpost view & route | Status | Reason | Manual reference (Yelp Help Center) |
| --- | --- | --- | --- |
| Write or edit review (`/places/<id>/review`) | N/A | Requires signing in to a Yelp account | "How do I write a review?" (`yelp-support.com/article/How-do-I-write-a-review`) |
| Saved lists and notes (`/lists`, `/lists/<id>`) | N/A | Requires signing in to a Yelp account | "What are Collections?" (`yelp-support.com/article/What-are-Collections`) |
| Ask a question & report review dialogs (on `/places/<id>`) | N/A | Requires signing in to a Yelp account | "How do I ask the community a question?" & "How do I report a review?" (`yelp-support.com`) |

## Commands to complete reference scoring with local MHTML captures

Save the 5 public `yelp.com` pages from your own desktop browser session using Chrome's **"Save as → Webpage, Single File (.mhtml)"** into a local folder outside the repository (e.g., `~/yelp-mhtml/`), then run from the repository root:

```sh
# 1. Measure the 5 local Yelp MHTML reference pages at 1280x900
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/cornerpost/evidence/layout/reference.json \
  --width 1280 --height 900 --settle-ms 1500 \
  --shots apps/cornerpost/evidence/layout/shots-ref \
  home=file:///path/to/yelp-mhtml/home.mhtml \
  search=file:///path/to/yelp-mhtml/search.mhtml \
  place=file:///path/to/yelp-mhtml/place.mhtml \
  not_recommended=file:///path/to/yelp-mhtml/not-recommended.mhtml \
  reviewer=file:///path/to/yelp-mhtml/reviewer.mhtml

# 2. Re-measure candidate pages if GUI changed
node apps/cornerpost/scripts/measure-candidate-layout.cjs

# 3. Compute scores and write report/index.html
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/cornerpost/evidence/layout/reference.json \
  apps/cornerpost/evidence/layout/candidate.json \
  --title "Cornerpost and Yelp" \
  > apps/cornerpost/evidence/layout/layout-compare.txt
```
