# Revised delivery plan (H4.1)

The approved estimate was 8–9.75 person-days (proposal §4). Two later inputs added work:

- **The delivery review** ([comment 7264858615](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7264858615), 2026-11-29) added the 2025–2026 evaluation dataset, the reference-capture GUI comparison, product-structured views instead of record lists, and the evidence index.
- **The GUI note** ([comment 7330158114](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7330158114), 2026-12-02) asks that the pages look like the product, with the same hierarchy, density and shapes, and that the resemblance be measured with `pale-env:gui-layout-compare`.

This plan restates effort, resources and milestones against those inputs. The figures are a budget for one contributor. They do not measure time spent and do not record reviewer agreement.

## Effort (person-days)

| Workstream | Approved | Revised 2026-11-30 | Revised 2026-12-02 | What changed |
| --- | --- | --- | --- | --- |
| Web / App construction | 5–6 | 6–7 | 7.5–9 | Multi-line itemized quotes, explicit reservation history and `orders.get` options so the GUI follows server rules. On 12-02, the GUI was rebuilt on Rinse's structure: home with the Pickup / Where entry, Services & Pricing with tabs and price cards, the scheduler, order tracker, notices and invoice, header, footer and hash routes. |
| Data and image collection | 0.25 | 0.5–0.75 | 0.75–1 | Public page captures and App Store images with URL, date and hash. On 12-02, a live-page layout measurement with retries and a capture log, and a probe of the sign-in wall behind the N/A pairs. |
| Synthetic data and assets | 0.75–1 | 1.75–2.5 | 2–2.75 | Replay generator shared by the fixtures and the full-window dataset, early-start slicing with staged events, and a reproducible coverage count. On 12-02, original canvas illustrations for the hero and the service and price cards. |
| Real public data: collector, catalog and observations (review 2026-12-08, comments [7518865045](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7518865045) and [7523819440](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7523819440)) | 0 | 0 | 0 | Not in the approved scope (no crawling); added for review round 3: **2–2.5**. `data/collect.cjs` (read-only requests to 66 Internet Archive captures of the market, dry-cleaning and laundry pages and the pricing endpoint, plus two live requests; excerpts kept locally), the 70 observations in `data/public-sources.json`, `data/catalog.cjs` (five price books with per-field provenance, the services, 66 cities), the real-share count and its tests (12-09, 1.5–2); the labels, record-kinds table and `pale-env:env-real-data` report in `evidence/data/` (12-12, 0.5). |
| Review round 5 ([comment 7907520099](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7907520099), 2026-12-21): Rinse's published terms, the default dataset, Log in and Sign up | 0 | 0 | 0 | Added for review round 5: **2.5–3**. No cancellation fee; the full 22-item Dry Cleaning list from the observations already held (headings read again from the same pages, no new collection); published names, detergents and source links; 3–4 days; the 8–10 PM window and 1-hour Priority Windows; the evaluation dataset as the default seed (generator 4.0.0); website session, sign-up and sign-out tools with Log in, Sign up and account pages and protected routes; the walkthrough, MCP suite, layout facts, side-by-side pictures and real-data report rerun; the intake tool for hand-made signed-in captures. |
| App integrations | 0 | 0 | 0 | No cross-App integration in v1 |
| Validation and reset | 2–2.5 | 2.75–3.5 | 3.25–4 | Real MCP suite, ordered browser walkthrough with MCP cross-checks, clean public checkout plus a compatible base validator, Node 18/22. On 12-02, the walkthrough was rewritten for the new pages, `tests/layout.cjs` was added, and the layout skill's own checks were run from the clean export. |
| Evidence index and review replies | — | 0.25–0.5 | 0.5–0.75 | Matrix, comparison, layout README, dated overlap re-check and reply draft |
| **Total** | **8–9.75** | **11.25–14.25** | **14–17.5** | 16–20 with the public-data row; 18.5–23 with review round 5 |

The 12-02 revision adds about 2.75–3.25 person-days, mostly GUI construction and its measurement. The public-data row adds 2–2.5 more, for work the approved scope did not include, and review round 5 adds 2.5–3 (its scope changes are listed in the App README → Revised scope).

## Resources

- Node.js 18 and 22, with public runtime 1.6.0 and Core API 1.2.0 from the checkout. The App needs no npm install.
- Browser checks use the repository's Playwright 1.56.1 and its Chromium 141 build, a one-time download like `npm run test:web:browser`.
- The layout comparison uses Python 3.9+ with `playwright==1.56.0` (pinned in `tests/gui_layout_compare/requirements.txt`) and the same Chromium build. It needs network access to the live Rinse pages only with `LAYOUT_REFERENCE=live`; round 5 scored against the recorded facts.
- Seed data is 1,145,877 bytes across the evaluation seed (957,613 bytes, the default) and four fixtures. Each seed is under 1 MiB; together they pass it since round 5 added the full price list and the new-customer fixture, recorded as a revised scope (per-seed budget). The pages show 21 licensed photographs (`gui/media/credits.json`).
- The public-data collection needs network access to web.archive.org and rinse.com (read-only GET requests) and keeps the raw pages outside the repository; the `pale-env:env-real-data` check needs Python 3.9+ with IANA time zones.
- Review screenshots are about 6.5 MB in `evidence/`: the walkthrough, the reference captures and the layout report. They can move to PR attachments if maintainers prefer.
- No paid data, hosted service or model API is used. Network access is needed only for the reference re-capture, the layout measurement and the browser download.

## Milestones (UTC)

| Milestone | Owner | Target | Status |
| --- | --- | --- | --- |
| Business rules, seed schema, tools, three fixtures | @JunbinLu2000 | 2026-11-30 | Done locally (`npm test`) |
| MCP workflows, provider events, retries, reset and isolation | @JunbinLu2000 | 2026-11-30 | Done locally (`evidence/mcp.json`) |
| Evaluation dataset, slicing, coverage report | @JunbinLu2000 | 2026-11-30 | Done locally (`evidence/coverage.json`) |
| Product-structured GUI, reference captures, ordered browser sequence | @JunbinLu2000 | 2026-12-02 | Done locally. Rebuilt after the GUI note; the walkthrough was rerun. |
| Measured layout comparison, average ≥ 0.5 on every reachable pair | @JunbinLu2000 | 2026-12-02 | Done locally: 3 pairs scored, average 0.97 on 2026-12-02 and 0.98 after review round 2 (`evidence/layout/`). The four signed-in pairs are N/A, and the reviewer agreed to that on 2026-12-03. |
| Clean public checkout and independent base validators, Node 18/22 | @JunbinLu2000 | 2026-12-02 | See `evidence/reproduction.md` |
| Commit, push to PR #230, CI "App runtime validation" (`public-runtime` on Node 18/22, `base-runtime-compatibility`, `business-web`) | Author (manual) | by 2026-12-05 | App commit `a24c726` and the evidence commit were created locally on 2026-12-02; push and CI pending. The `gui-layout-compare` workflow runs only when the skill itself changes, so its checks were run locally from the clean export instead. |
| Bind the evidence index to the final commit, `/submit-implementation` | Author (manual) | by 2026-12-08 | Pending |
| Review round 2 ([comment 7395360625](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7395360625)): service-tab routes, long lists on the delivered data, type sizes, side-by-side check, index lines | @JunbinLu2000 | 2026-12-04 | Done and committed locally (`e63317a`, merge `79c65d9`, `7b6c15d`, `29c4193`), including photographs through `web.root` and App messages without internal IDs; see `evidence/README.md` → Review round 2. Push pending. |
| Review round 5 ([comment 7907520099](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/230#issuecomment-7907520099)): eight items | @JunbinLu2000 | 2026-12-21 | Done and committed locally (App `a787ddeb`, `0c9f4c91`, `278b969f`, `bd344690`, `8d748688`, `28b4b0db`, `68d5c86b`, `6877f6a0`, `0657c1d0`, then the evidence commit); item 7: the scheduler captured by the author (R16–R21), the order card and tracking N/A (they need a real order); items 1 and 6 wait for the reviewer to confirm the revised scope. Push pending. |
| Reviewer feedback buffer | Author and reviewer | until 2026-12-13T23:57Z | Pending |

Dependencies are limited to the public App/Core contracts, the Web Host and the layout skill on `main`. No neighbouring PR blocks this work.
