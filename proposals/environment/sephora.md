# Environment Track proposal

**PR title:** `[Environment Proposal] [Shopping & groceries] Sephora`

## 1. App and domains

- **Authors / GitHub handles (required):** Minghao Guo (@MinghoKwok)
- **Reference app or website / URL (required):** Sephora, https://www.sephora.com (US store)
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** None

This environment mirrors the Sephora US online store (sephora.com). Nothing in the environment connects to the real Sephora: browsing, basket, checkout, payment, points, and order lookup are all simulated inside the App against a static snapshot of real catalog data.

## 2. What you plan to build

A beauty retail environment that mimics sephora.com closely enough for end-to-end personal-agent shopping tasks:

- Browse and search the catalog by category (makeup, skincare, fragrance, hair, bath and body) and by brand, with the filters the real site exposes (price, rating, badges such as best seller, new, limited edition, and Clean at Sephora).
- Product pages with the full variant structure of the real store: shade counts and shade names for complexion and color products, size options with per-size prices, star ratings and rating counts, sale prices, and gift-with-purchase offers.
- A reviews surface backed by real review data (see Section 4): per product, the rating distribution and full review text, including reviewer attributes such as skin type and shade worn. Reviews are a first-class data source in this environment, not decoration, because downstream ShoppingBench work builds user personas and purchase histories from real reviews.
- A basket and a simulated checkout that implement the Beauty Insider loyalty rules: points earning on purchases, points redemption at checkout, tier status (Insider, VIB, Rouge) with its thresholds and benefits, birthday gift eligibility, free-shipping thresholds, and gift-with-purchase thresholds that trigger only when the basket qualifies.
- Order lookup after checkout: order status, items, points earned and redeemed, and the resulting account points balance and tier progress, all recorded in an account ledger.

The environment's core difficulty, as on the real site, is the interaction of variants, promotions, and loyalty state: the same product costs different amounts by size and by sale status, a gift appears only above a spend threshold, points change the effective price at checkout, and tier benefits change shipping. An agent has to track all of these together to complete a shopping task correctly.

## 3. Potential app connections

- **Internal personal apps:** None in v1. A future order-confirmation message to the Mail App is the natural first connection and would follow `docs/app-integrations.md` with a declared receive contract on the Mail side; it is explicitly out of scope here.
- **Other apps and websites:** None. The package runs standalone on the shared runtime.

### Integration details

- **Operations and access:** Agent access is through MCP tools in the same shape as the other store environments in this repo (catalog search and browse, product detail, reviews, basket, checkout, orders, account), via `service.cjs --role agent`; Infra uses the standard `env.*` lifecycle operations. No incoming events are accepted in v1 (`event_types: []`, `applyEvent` rejects all).
- **State and lifecycle:** One Beauty Insider account per App instance, isolated by run; seed, reset, and snapshot are Core's. Writes use `expected_version` and `request_id` and the run's virtual clock (`ctx.virtual_now`); failures preserve state.
- **Events and notifications:** None.
- **Shared data and dependencies:** No App dependencies. People and account binding is the package fixture. Product imagery follows the same downscaled-rendition approach as the travel environments if bundle size requires it, with the transformation recorded in the dataset file.

## 4. Construction plan and effort

**Dataset status, stated plainly.** A real-data crawl of sephora.com started on Dec 4, 2026 and is in progress at the time of this proposal. Crawled so far or in flight: makeup and skincare best sellers, fragrance, hair, and bath and body products, each recorded with brand, product name, category, price, size options and their prices, shade count and shade names where shades exist, star rating and rating count, sale price and promotions, and badges (best seller, new, limited edition, Clean at Sephora); plus the Beauty Insider program pages (Insider, VIB, and Rouge tiers and thresholds, points earning and redemption rules, birthday gift, and free-shipping thresholds). Everything beyond what the crawl has returned by implementation time is planned coverage, not completed data, and the final dataset file will state exactly which products and categories the loaded snapshot contains. Reviews are collected into a separate reviews data file, one record per product, holding the rating distribution and the most helpful full-text reviews with reviewer display name, date, star rating, title, body, helpful votes, and reviewer attributes (skin type, shade) where the site shows them.

Because a retail catalog is a point-in-time snapshot rather than a dated inventory, the dataset is the December 2026 catalog as crawled; the 2025-01-01 to 2026-12-31 coverage guideline is addressed by stating the snapshot date and provenance per record instead of by synthesizing historical prices, which would not be real data.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Storefront pages for home, category and brand browse, search results, product detail with shade and size selection, reviews, basket, checkout, order confirmation and lookup, and account (points, tier, birthday gift). Reference screenshots captured from sephora.com for the main workflows, with a layout comparison pass planned the same way as the travel environments. | Working browse to checkout flows verified end to end through the MCP tools and the GUI; implemented screenshots paired with reference screenshots in the evidence index, with layout scores filled in by gui-layout-compare after implementation. | 4 to 6 |
| Data and image collection | Continue and complete the sephora.com crawl already in progress: category and best-seller coverage across makeup, skincare, fragrance, hair, and bath and body, with the per-product fields listed above, plus the Beauty Insider program rules. Reviews collected into the separate reviews data file described above. | A dataset file that states coverage honestly (categories, product count, crawl dates, which fields are complete per product) and a reviews file with provenance per product; completeness checks against the crawl notes. | 3 to 4 |
| Synthetic data and assets | No synthetic products, prices, or reviews. The only constructed data is the account fixture (one Beauty Insider account, starting points balance, tier) and any test baskets used by the business tests. | Provenance is explicit: every catalog and review record is real crawl data with a crawl date; fixtures are labeled as fixtures and kept out of the dataset file. | 0.5 |
| App integrations | None in v1 (see Section 3). | Not applicable; the package runs standalone. | N/A |
| Validation and reset | Business tests covering search and browse, variant and shade selection, basket totals with sale prices, gift-with-purchase threshold triggering and non-triggering, points earning and redemption arithmetic, tier threshold crossing, free-shipping threshold behavior, order lookup, and failure atomicity; repository app verification and root test suite. | Test and verify results reported in this PR on the exact tree, plus an evidence index with reference and implemented screenshot pairs and an ordered demonstration sequence. | 1 to 2 |

- **Milestones, owners and dependencies:** Single contributor (Minghao Guo). Order of work: finish the catalog and reviews crawl, load the dataset, build the storefront and MCP tools, then tests, verification, and evidence. No dependency on other PRs; the four travel environments already open from the same author are independent packages and serve only as structural references.
- **Resources and total effort:** Roughly 9 to 13 person-days total. No collection costs beyond browsing time; storage is the catalog, reviews file, and screenshot evidence, all small next to the travel datasets.
- **Scope boundary and open questions:** Out of scope for v1: store pickup and in-store inventory, same-day delivery partners, product recommendations and quizzes, gift cards, and any live connection to sephora.com. Open question for maintainers: whether the GUI is declared only, as in the travel environments, pending confirmation of the GUI transport expectation; all workflows are independently executable through the MCP tools either way.
- **License and external dependencies:** Code under the repository license. Catalog data is a factual snapshot (names, prices, ratings) collected for academic evaluation use, mirroring the approach of the existing environments; no external service is needed at run time.
