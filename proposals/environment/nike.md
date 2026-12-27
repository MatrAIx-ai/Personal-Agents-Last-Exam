# Environment Track proposal: Nike

**PR title:** `[Environment Proposal] [Shopping & groceries] Nike`

## 1. App and domains

- **Authors / GitHub handles:** Minghao Guo (@MinghoKwok)
- **Reference app or website / URL:** Nike store, https://www.nike.com (US store). This environment mirrors the Nike store on nike.com US.
- **Primary domain:** Shopping & groceries
- **Secondary domains:** Fitness & wellbeing (running and training product lines)

## 2. What you plan to build

A shopping environment that mimics the Nike store (nike.com US) closely
enough for end-to-end personal-agent shopping tasks. Nothing connects to
the real Nike: all browsing, bag and checkout state lives inside the App,
and payment at checkout is simulated.

Planned workflows:

- Browse the catalog by category (shoes, clothing, accessories) and by
  collection or product line, with the same filters the real store
  exposes (gender, sport, collection, price, sale).
- Open a product page with full variant selection: every color option,
  every size, and per-variant availability, plus the product's star
  rating and review count as shown on the real page.
- Add configured variants to a bag, review and edit the bag, and check
  out with simulated payment, either as a guest or as a signed-in Nike
  Member.
- Look up a placed order afterwards by order number and see its line
  items, totals and status.

The environment's core difficulty is the variant and pricing structure,
as on the real store:

- Size and color form a two-dimensional variant matrix, and availability
  is per variant: a shoe can be in stock in one color and sold out in the
  same size in another color, so an agent that records only the product
  and a headline price will silently order the wrong item.
- Member pricing differs from guest pricing on part of the catalog, and
  some promotions apply only to Members, so the correct total depends on
  who is checking out, not just on what is in the bag.
- Sale prices sit next to regular prices on the same product, and badges
  (best seller, just in, limited) mark items whose availability rules
  differ, for example limited items that cannot be re-ordered once a size
  sells out.

This gives ShoppingBench-style tasks a brand-store counterpart to the
general marketplaces: one brand, a deep variant catalog, and pricing
rules that punish shallow product-page reading.

## 3. Potential app connections

- **Internal personal apps:** None in v1. A future order-confirmation
  message to the Mail App is the natural first connection and would
  follow `docs/app-integrations.md` with a declared receive contract on
  the Mail side; it is explicitly out of scope here.
- **Other apps and websites:** None. The package runs standalone on the
  shared runtime.

### Integration details

- **Operations and access:** Planned agent-facing MCP tools along the
  lines of `nike.catalog.browse` and `nike.catalog.search` (category,
  collection and filter browsing), `nike.products.get` (one product with
  its full variant matrix, prices, rating and review count),
  `nike.bag.add`, `nike.bag.list` and `nike.bag.remove`,
  `nike.checkout.create` (simulated payment, guest or Member pricing
  applied by account state), and `nike.orders.find` (order lookup).
  Infra uses the standard `env.*` lifecycle operations. Final tool names
  follow the App contribution guide at implementation time.
- **State and lifecycle:** One Nike Member account plus a guest mode per
  App instance, isolated by run; seed, reset and snapshot are Core's.
  Writes use `expected_version` and `request_id` and the run's virtual
  clock; failures preserve state. Bag and order state is per account, so
  Member and guest sessions never share a bag.
- **Events and notifications:** None in v1. No incoming events are
  accepted; order confirmations are read back through order lookup
  rather than pushed.
- **Shared data and dependencies:** No App dependencies. The product
  catalog is the crawled snapshot described in section 4, packaged with
  the App. People and account binding is the package fixture. The App
  package runs on its own with only the shared runtime and these
  declared contents.

## 4. Construction plan and effort

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Storefront pages mirroring nike.com US: home and category landing, collection pages, product page with size and color selection, bag, simulated checkout, order lookup. GUI declared in the same style as the author's earlier environment Apps, with original-product screenshots captured from nike.com as the layout reference. | Working browse to checkout to order-lookup flows; implemented screenshots paired with the originals and ordered start, action and result sequences for each workflow, including the sold-out-variant and guest-versus-Member price paths; layout similarity scores filled in later with gui-layout-compare, as in the earlier environment PRs. | 4 to 6 |
| Data and image collection | Real-data crawl of nike.com US, started Dec 4, 2026 and in progress. Scope: shoes across the main lines (Air Force 1, Dunk, Air Max, Air Jordan, Pegasus and other running lines, basketball, lifestyle) and apparel and accessories (hoodies, tights, jackets, shorts, sports bras, tees, bags, hats, socks). Per product: regular price, sale price where shown, color options, available sizes, star rating and review count, Member pricing and promotion notes, and badges (best seller, just in, limited). | A frozen catalog snapshot file with per-product provenance (source page and crawl date); completeness checks that every loaded product carries a full variant matrix and both guest and Member price fields where the real page shows them; broken-image check on packaged media. | 3 to 4 |
| Synthetic data and assets | A retail catalog is a point-in-time snapshot rather than a dated historical series, so the 2025-01-01 to 2026-12-31 coverage guideline is met in spirit as follows: the catalog is the real December 2026 snapshot from the live US store, and no backdated catalog will be fabricated. Any gap filling (for example a size run a product page failed to render) will be generated, labeled generated in the dataset file, and kept out of headline counts. | Provenance split reported in the dataset file: real crawled products counted separately from any generated fill; consistency checks that generated fills copy a real sibling product's size run and price shape instead of inventing new ones. | 1 to 2 |
| App integrations | None in v1 (see section 3). | N/A: no delivered connection, so no dependency demonstration is owed. The Mail order-confirmation link is a named future option only. | N/A |
| Validation and reset | Business tests over the MCP tools (variant availability, Member versus guest totals, sale pricing, order lookup), the repository app verify, GUI workflow runs against the declared client, and seed and reset checks. | Exact commands and results recorded in the PR after implementation, plus an evidence index linking layout screenshot pairs, workflow sequences and test output, following the submission-evidence guide. | 2 to 3 |

- **Milestones, owners and dependencies:** (1) Finish the nike.com US
  crawl and freeze the catalog snapshot. (2) Build the App (catalog,
  product, bag, checkout, orders) against the frozen snapshot.
  (3) Business tests, verify run and evidence assembly, submitted in
  this same PR after plan approval, per the repository process. Owner:
  Minghao Guo (@MinghoKwok) for all three. No dependency on other PRs;
  the build follows the same package shape as the author's earlier
  environment Apps.
- **Resources and total effort:** About 10 to 15 person-days in total.
  Costs are crawl and build time only; the snapshot is small (product
  records plus downscaled product imagery) and needs no external service
  at run time.
- **Scope boundary and open questions:** US store only. Simulated
  checkout only: no real payment, no real Nike account, no connection to
  nike.com at run time. SNKRS launch mechanics (raffles and draw
  entries) are out of scope for v1; limited badges are recorded as
  catalog data, but the draw flow itself is deferred. Open question for
  maintainers: whether the point-in-time catalog snapshot with labeled
  generated fills is acceptable in place of the dated historical
  coverage window, per the data-coverage fallback in the contribution
  guide. This will be settled in design review before implementation.
- **License and external dependencies:** Code under the repository
  license. Product names, prices and imagery are Nike's, used only as an
  academic evaluation snapshot inside the App package, with provenance
  recorded per product; nothing is hosted externally and no external
  service is needed at run time.
