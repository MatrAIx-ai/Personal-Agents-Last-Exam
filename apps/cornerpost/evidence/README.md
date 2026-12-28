# Cornerpost Delivery Evidence Index

Pinned versions:
- **App:** `cornerpost` `1.0.0` (`apps/cornerpost/`)
- **Core API:** `1.2.0`
- **Public runtime & Web Host:** `1.6.0` (`runtime/web/server.cjs`)
- **Optional Mail integration dependency:** `mail` `1.3.0` (`examples/apps/mail/`)
- **Browser:** Chromium `141.0.7390.37` (Playwright `1.56.1` / `1.56.0`)
- **Approved proposal:** `proposals/environment/cornerpost-local-reviews.md` (PR #66, approved `2026-12-19T10:39:15Z` at `8ef786c6`)

## Delivery evidence table

| Workflow / requirement | Scope and pinned versions | Reference screenshots / layout | Implemented sequence / actions | Business and MCP tests | Dependency result / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **W1: Search & listing detail** | Required (`cornerpost` 1.0.0, runtime 1.6.0) | Measured against 5 live `yelp.com` MHTML captures, average **0.83** ([`layout/`](layout/README.md)) | [`w1-01`](demos/w1-01-home.jpg) → [`w1-02`](demos/w1-02-search-similar.jpg) → [`w1-03`](demos/w1-03-place-detail.jpg) | `business.test.cjs`, [`verify.json`](verify.json), `browser.cjs` | Standalone (no required dependency) | [`coverage.md`](../data/coverage.md), [`category-params.json`](../data/anchor/category-params.json) | Passed (business, MCP, GUI) |
| **W2: Read reviews as evidence** (4 sorts, filters, photos, not-recommended, reviewer profiles) | Required (`cornerpost` 1.0.0, runtime 1.6.0) | Measured against 5 live `yelp.com` MHTML captures, average **0.83** ([`layout/`](layout/README.md)) | [`w2-01`](demos/w2-01-sort-newest.jpg) → [`w2-02`](demos/w2-02-not-recommended.jpg) → [`w2-03`](demos/w2-03-reviewer-profile.jpg) | `business.test.cjs`, [`mcp.json`](mcp.json) (`reviews.photo.get`, `env.advance_time`), `browser.cjs` | Core resource registration `runtime/registrations/cornerpost.json` verified | [`real-data-report.md`](data/real-data-report.md) (PASS), [`photos-manifest.json`](../data/anchor/photos-manifest.json) | Passed (business, MCP, GUI) |
| **W3: Saved lists & private notes** | Required (`cornerpost` 1.0.0, runtime 1.6.0) | N/A (requires Yelp sign-in; manual Yelp Help Center comparison approved on PR #66) | [`w3-01`](demos/w3-01-lists-index.jpg) → [`w3-02`](demos/w3-02-list-saved-reloaded.jpg) | `business.test.cjs`, [`mcp.json`](mcp.json) (replay/conflict/stale), `browser.cjs` | Standalone | [`record-kinds.md`](data/record-kinds.md) | Passed |
| **W4: Post/edit/delete review + photo, report & withdraw** | Required (`cornerpost` 1.0.0, runtime 1.6.0) | N/A (requires Yelp sign-in; manual Yelp Help Center comparison approved on PR #66) | [`w4-01`](demos/w4-01-write-review-form.jpg) → [`w4-02`](demos/w4-02-review-posted.jpg) → [`w4-03`](demos/w4-03-review-edited.jpg) → [`w4-04`](demos/w4-04-report-dialog.jpg) → [`w4-05`](demos/w4-05-report-open.jpg) → [`w4-06`](demos/w4-06-report-withdrawn.jpg) | `business.test.cjs`, [`mcp.json`](mcp.json), `browser.cjs` | Optional `owner_reply` and `report_resolved` Mail notices verified in [`mail-delivery.json`](mail-delivery.json) | [`real-data-report.html`](data/real-data-report.html) | Passed |
| **W5: Ask the business & scenario events** | Required (`cornerpost` 1.0.0, runtime 1.6.0) | Place detail candidate measured; Ask dialog N/A (requires Yelp sign-in) | [`w5-01`](demos/w5-01-ask-dialog.jpg) → [`w5-02`](demos/w5-02-question-answered-event.jpg) → [`w5-03`](demos/w5-03-stale-version-banner.jpg) | `business.test.cjs` (all 8 events + rejections), [`verify.json`](verify.json), `browser.cjs` | Optional `question_answered` Mail notice verified in [`mail-delivery.json`](mail-delivery.json) | [`coverage.md`](../data/coverage.md) | Passed |
| **Optional Mail 1.3.0 integration** | Delivered optional (`mail` 1.3.0, Messaging router) | N/A (headless Mail delivery) | 3 notice types delivered, retry dedup, missing grant denied, Mail reset halts with `receiver_lifecycle_changed`, `email_notices:false` quiet | `node apps/cornerpost/tests/mail-delivery.cjs` | [`mail-delivery.json`](mail-delivery.json) (read back with `mail.search` + `mail.get`) | Unmodified `urn:pale:email-message:2` copy verified by `npm run contracts:check` | Passed |
| **Evaluation dataset (2025-01-01 to 2026-12-31)** | Required (`cornerpost` 1.0.0, `America/Los_Angeles`) | N/A | Loaded via `env.load_seed` (< 2 MiB) and queried across all 24 listings & 1,381 reviews | `scripts/check-rubric.cjs`, `scripts/coverage-report.cjs --check`, `scripts/load-query-check.cjs`, `check_real_data.py` | Verified in browser (`browser.cjs` test 5) | [`coverage.md`](../data/coverage.md) (1,889 dated records, 669 distinct dates, 24/24 months), [`real-data-report.md`](data/real-data-report.md), [`human-review-audit.md`](data/human-review-audit.md) | Passed |

## Additional regression coverage

The [browser suite](../tests/browser.cjs) checks that saving a private note leaves edits in other fields intact, a double-click sends one create request, and an old response cannot change the current page title. It also exercises search drafts across sorting and focus changes and missing catalog photos on the evaluation seed. The [MCP suite](../tests/mcp.cjs) checks Agent permissions and review relevance one second before, at and one second after 90 and 365 days.

## Verification artifacts

- Public runtime verifier report: [`verify.json`](verify.json) (`"passed": true`)
- Real MCP boundary, photo access, clock & reset report: [`mcp.json`](mcp.json) (`8/8 passed`)
- Real Mail 1.3.0 Messaging delivery report: [`mail-delivery.json`](mail-delivery.json) (`passed: true`)
- Ordered GUI workflow demonstrations (21 steps, covering create/edit/delete, report/withdraw, denied duplicate list, live Infra event, and `stale_version` recovery): [`demos/README.md`](demos/README.md) and [`demos/demos.json`](demos/demos.json)
- Multi-viewport GUI page screenshots (desktop 1280px, tablet 768px, phone 390px): [`gui/`](gui/)
- Responsive design & accessibility audit (`390/768/1280 px`, 44 px primary buttons, 24×24 px targets, single `<h1>`, `document.title` live sync, zero internal IDs): `apps/cornerpost/tests/gui-design.cjs`
- Layout comparison candidate measurements & instructions: [`layout/README.md`](layout/README.md) and [`layout/candidate.json`](layout/candidate.json)
- Real-data provenance, leak-scan & 60-review human audit: [`data/real-data-report.md`](data/real-data-report.md), [`data/real-data-report.html`](data/real-data-report.html), and [`data/human-review-audit.md`](data/human-review-audit.md)
