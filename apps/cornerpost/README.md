# Cornerpost App

Cornerpost is an independently branded, resettable local-business listings and customer-reviews environment for the PALE Environment Track, modeled on Yelp's public interaction flows (no map). It sits outside the businesses it describes: a listing, its computed star average, individual reviews, reviewer histories, dated owner replies, and a separate not-recommended reviews section are distinct records that can disagree. Cornerpost stores what people wrote and when; it never labels a business as risky, summarizes reviews, or recommends a choice.

Package version `1.0.0`, Core API `1.2.0`, public runtime `1.6.0`. All 24 businesses, reviewers, reviews, replies, questions, answers, listing changes, lists, notes, and reports are original synthetic content grounded by 8 real public category-parameter sources (`data/anchor/category-params.json`) and illustrated with 33 openly licensed real Wikimedia Commons photographs (`data/anchor/photos-manifest.json`, with real business and brand lettering blurred). See `tools.json` for all 22 Agent-facing MCP tools, `schemas/seed.schema.json` for records, and `schemas/events.schema.json` for the 8 incoming scenario events.

## Run locally

Requires Node.js 18 or newer. From the repository root:

```sh
# 1. App-only standalone business tests and walkthrough (zero host imports)
node --test apps/cornerpost/tests/business.test.cjs
node apps/cornerpost/examples/run.cjs

# 2. Public runtime verifier (separate Agent & Infra MCP, history load, events, reset)
npm run app:verify -- --app apps/cornerpost --output apps/cornerpost/evidence/verify.json

# 3. Real MCP boundaries (photo bytes, idempotency, stale_version, env.advance_time, reset)
node apps/cornerpost/tests/mcp.cjs --output apps/cornerpost/evidence/mcp.json

# 4. Real Mail 1.3.0 delivery through Messaging (3 notice types, retry, missing grant, reset halt)
node apps/cornerpost/tests/mail-delivery.cjs --output apps/cornerpost/evidence/mail-delivery.json

# 5. Evaluation dataset (2025-01-01 to 2026-12-31) rubric, coverage, and real MCP load/query check
node apps/cornerpost/scripts/check-rubric.cjs
node apps/cornerpost/scripts/coverage-report.cjs --check
node apps/cornerpost/scripts/load-query-check.cjs
```

With only the `apps/cornerpost/` directory, run `npm test` and `npm run example` from inside it.

Generated artifacts are reproducible and checked with `--check`:

```sh
node apps/cornerpost/scripts/build-contracts.cjs --check
node apps/cornerpost/scripts/generate-datasets.cjs --check
node apps/cornerpost/scripts/coverage-report.cjs --check
```

## Interactive Web GUI

Cornerpost ships a standalone plain HTML/CSS/JS interactive website (`gui/`) served by the public PALE Web Host (`runtime/web/server.cjs`) over the authenticated Agent MCP bridge (`contribution/gui.json`: `adapter: pale.mcp_bridge`, `authoritative_state: app_runtime`). No build step, no npm dependencies, no browser storage for business state, and zero inline scripts/styles.

### Start the web GUI

From the repository root:

```sh
node runtime/web/server.cjs --app cornerpost --registry apps/cornerpost.registry.json --run cornerpost-demo --port 8792
```

Open the printed `http://127.0.0.1:8792/#access=...` link. The run starts with the signed-in account (`cornerpost-ana` / `Ana M.`) at `2027-01-01T00:00:00-08:00`. Changes made via MCP or Infra events appear automatically on focus or within 5 seconds.

### Pages and routes

| Page | Route | Workflows |
| --- | --- | --- |
| Home and search | `/` | 1 |
| Search results (category, text, area, price, open-only, sort, quick comparison, weekly hours and paging without a map) | `/search` | 1 |
| Business listing and reviews (expandable photos, review shortcut, rating bars, 4 sorts, filters, review photos, owner replies, Q&A, Save/Ask/Report dialogs, hours, history) | `/places/<id>` | 1, 2, 5 |
| Not-recommended reviews (separate section, all 4 sorts & filters) | `/places/<id>/not-recommended` | 2 |
| Reviewer profile (join date, counts, chronological history) | `/reviewers/<id>` | 2 |
| Write or edit review (1–5 stars, text, optional PNG/JPEG photo upload, delete) | `/places/<id>/review` | 4 |
| Saved lists and private notes (create, rename, delete, add/remove listings, private notes) | `/lists`, `/lists/<id>` | 3 |

### Test the GUI & regenerate demos

Requires repository `npm ci` (Playwright `1.56.1` + Chromium):

```sh
npm --prefix apps/cornerpost run test:gui
node apps/cornerpost/scripts/gui-demos.cjs
```

| Home page | Search results |
| --- | --- |
| ![Cornerpost home page](evidence/gui/home-desktop.jpg) | ![Cornerpost search results](evidence/gui/search-desktop.jpg) |
| **Business detail** | **Home on a phone (390 px)** |
| ![Harbor Auto Transport detail page](evidence/gui/place-detail-desktop.jpg) | ![Cornerpost home at 390 px](evidence/gui/home-phone.jpg) |

## Ranking rule and seeded not-recommended patterns

- **Derived aggregates:** Every listing's `rating_average` (one decimal, rounded half-up) and `review_count` are computed at read time exclusively from visible (`status: "active"`) reviews with `recommended: true`.
- **Relevance ranking (`sort=relevant`):** Computed at read time from stored fields and `ctx.virtual_now`: `+2` if `text.length >= 400`, `+1` if the review has a photo, `+1` if it has an owner reply, plus `+3` if posted within 90 days, `+2` within 365 days, `+1` otherwise. Star rating is never an input. Ties break by newer `posted_at`, then lexicographically lower `review_id`.
- **Not-recommended patterns (seeded, never computed by the App):** Not-recommended reviews are stored with `recommended: false` and include both generic, look-alike 5-star praise repeated across listings (much of it from brand-new or single-review accounts) and 1–2 star dispute reviews excluded from the main section (e.g., `pl-01` Harbor Auto Transport has 14 not-recommended reviews, 11 of them 1–2 stars).

## Evaluation dataset (2025-01-01 to 2026-12-31)

`data/` holds the full evaluation dataset (`seed.json`, `dataset.json`, `catalog.json`, `clock.json`, `assets/`):

- **Window & timezone:** `2025-01-01` through `2026-12-31` in `America/Los_Angeles` (`virtual_now: 2027-01-01T00:00:00-08:00`).
- **Scale & coverage:** 24 fictional listings across 3 categories (`auto_transport_moving`, `home_repair`, `clinics`), 600 reviewers, 1,381 dated reviews (147 not recommended), 206 owner replies, 90 questions (70 answered), 62 dated listing changes, and 20 openly licensed review photo assets (`442.9 KiB` total decoded). Covers all 24/24 months (`1,884` dated records across `672` distinct calendar dates, zero empty months), with summer moving/auto-transport peak volume.
- **Load size:** Full `env.load_seed` request with all 20 base64-encoded photo assets stays strictly under the Host's `2 MiB` limit, verified end-to-end by `scripts/load-query-check.cjs`.
- **Provenance & rubric:** See [`data/coverage.md`](data/coverage.md), [`data/anchor/README.md`](data/anchor/README.md), [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md), [`evidence/data/real-data-report.md`](evidence/data/real-data-report.md) (`PASS`), and [`evidence/data/human-review-audit.md`](evidence/data/human-review-audit.md).

## Workflow-to-test mapping & evidence index

| Workflow | Tools & events | Tests & evidence |
| --- | --- | --- |
| 1. Search & listing detail | `places.search`, `places.get`, `cornerpost.place.updated` | `tests/business.test.cjs`, `tests/browser.cjs`, `evidence/demos/w1-*` |
| 2. Read reviews as evidence | `reviews.list`, `reviews.get`, `reviews.photo.get`, `reviewers.get`, `cornerpost.review.{added,edited,removed,recommendation_changed}` | `tests/business.test.cjs`, `tests/mcp.cjs`, `tests/browser.cjs`, `evidence/demos/w2-*` |
| 3. Saved lists & notes | `lists.{list,get,create,update,delete}`, `lists.item.{add,remove,note}` | `tests/business.test.cjs`, `tests/mcp.cjs`, `tests/browser.cjs`, `evidence/demos/w3-*` |
| 4. Contribute & correct | `reviews.{create,update,delete,report,report.withdraw}`, `cornerpost.owner.replied`, `cornerpost.report.resolved` | `tests/business.test.cjs`, `tests/mcp.cjs`, `tests/mail-delivery.cjs`, `tests/browser.cjs`, `evidence/demos/w4-*` |
| 5. Ask the business | `questions.{list,ask,delete}`, `cornerpost.question.answered` | `tests/business.test.cjs`, `tests/mail-delivery.cjs`, `tests/browser.cjs`, `evidence/demos/w5-*` |

Full delivery evidence index and reports: [`evidence/README.md`](evidence/README.md).

## Platform registration & remaining items

- `runtime/registrations/cornerpost.json` proposes the resource-access mapping `{"app_id":"cornerpost","resource_access":{"review":"cornerpost.reviews.get"}}` for Infra review so `cornerpost.reviews.photo.get` serves verified photo bytes through Core resource access.
- `evidence/layout/candidate.json` records the measured structure of all 5 public Cornerpost pages at `1280x900`. The matching 5 logged-out `yelp.com` MHTML captures (2026-12-21) were measured at the same viewport; the five pairs average **0.83** (pass mark 0.50). See [`evidence/layout/README.md`](evidence/layout/README.md) for scores and the re-run commands.
