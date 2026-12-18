# CutRoom GUI Layout Comparison (`gui-layout-compare`)

Date: 2026-12-14 · Viewports: Desktop `1280×900` and Mobile `390×844` · Tool: `skills/env/skills/gui-layout-compare/scripts/{layout_facts.py,layout_compare.py}`

## Summary of results

| Viewport | Public reference pages (`youtube.com`) | CutRoom routes | Page scores | Average | Result |
| --- | --- | --- | --- | ---: | --- |
| **Desktop (`1280×900`)** | `content`: `https://www.youtube.com/@MKBHD/videos`<br>`review`: `https://www.youtube.com/watch?v=M7lc1UVf-VE` | `/` (Channel content)<br>`/projects/ep14/review` (Frame.io-style review stage) | `content`: **0.80**<br>`review`: **0.87** | **0.83** | **PASS** (`>= 0.50`) |
| **Mobile (`390×844`)** | `content`: `https://www.youtube.com/@MKBHD/videos`<br>`review`: `https://www.youtube.com/watch?v=M7lc1UVf-VE` | `/` (Channel content)<br>`/projects/ep14/review` (Frame.io-style review stage) | `content`: **0.66**<br>`review`: **0.48** | **0.57** | **PASS** (`>= 0.50`) |

## Account-gated studio pages recorded as N/A

| CutRoom view | Target reference surface | Status | Reason |
| --- | --- | --- | --- |
| Video details & release checks (`/projects/:id`) | `https://studio.youtube.com/video/<id>/edit` | **N/A** | Redirects to Google Account sign-in (`accounts.google.com`); unauthenticated public DOM capture is unavailable. Verified instead via Playwright click-through (`evidence/gui-clickthrough.json`) and Desktop/Mobile screenshot inspection (`evidence/screenshots/{desktop,mobile}-details.png`). |
| Thumbnail A/B test (`/projects/:id/thumbnails`) | `https://studio.youtube.com/video/<id>/edit` (Test & Compare) | **N/A** | Creator-only authenticated YouTube Studio workflow; verified via Playwright click-through and Desktop/Mobile screenshots (`evidence/screenshots/{desktop,mobile}-thumbnails.png`). |
| Audio & Media Library (`/library`) | `https://studio.youtube.com/channel/<id>/music` | **N/A** | Creator-only authenticated YouTube Studio Audio Library; verified via Playwright click-through and Desktop/Mobile screenshots (`evidence/screenshots/{desktop,mobile}-library.png`). |
| Frame.io review (`/projects/:id/review`) | A Frame.io share-link review page | **N/A** | No public Frame.io share link could be found (see below). The review page is still measured against YouTube's public watch page (player plus comment column), which has the same two-column structure, and is checked by eye in `evidence/screenshots/{desktop,mobile}-review.png` and `desktop-review-ep16.png`. |

## Artifacts

- Desktop comparison: [`layout-compare.txt`](layout-compare.txt), [`report/index.html`](report/index.html), [`reference.json`](reference.json), [`candidate.json`](candidate.json)
- Mobile comparison: [`layout-compare-mobile.txt`](layout-compare-mobile.txt), [`report-mobile/index.html`](report-mobile/index.html), [`reference-mobile.json`](reference-mobile.json), [`candidate-mobile.json`](candidate-mobile.json)

## Frame.io share-link reference (review Must-fix 11)

Checked 2026-12-16. A Frame.io review page opens without an account only through a share link that a Frame.io user creates for their own files (`f.io/<code>` or `next.frame.io/share/<id>`). Such links are sent to clients privately and are often protected by a passphrase or limited to invited emails. Web searches for published share links (for example `"next.frame.io/share"`, and `"f.io/"` with "review link") returned only Frame.io help pages and product reviews, not a link to an open review page. Making one ourselves would need a Frame.io account and an uploaded clip, which is outside what a contributor can publish as a stable public reference. So the review page has no Frame.io measurement; the YouTube watch-page pair above stays as its structural reference.

If a reviewer can supply a public share link, the measurement can be rerun with `skills/env/skills/gui-layout-compare/scripts/layout_compare.py` against `/projects/ep14/review`.

## When these scores were measured

The scores above were measured on 2026-12-14. The 2026-12-16 fixes changed wording, the date picker, page titles and pictures, and moved the search box onto its own row at 390 px; they did not change the columns, cards, rows or pictures that the tool measures, except that 33 Content cards now show a frame instead of a grey box. The current pages are in `evidence/screenshots/`, taken by `scripts/gui-clickthrough.cjs`. The YouTube Studio Content page itself is a table; the Content page's **Table view** reproduces it (`evidence/screenshots/desktop-content-table.png`).
