## 1. App and domains

- **Authors / GitHub handles:** Minghao Guo (@MinghoKwok)
- **Reference app or website / URL:** REI, https://www.rei.com (US store). This environment mirrors the REI store on rei.com US. The App itself carries a fictional name, Trailmark, modelled on the original, following the naming approach agreed for the author's other ShoppingBench environments.
- **Primary domain:** Shopping & groceries
- **Secondary domains:** Fitness & wellbeing (outdoor activity product lines: camping, hiking, climbing, cycling, running, snow sports, paddling)

## 2. What you plan to build

A shopping environment that mimics the REI store (rei.com US) closely
enough for end-to-end personal-agent shopping tasks. Nothing connects to
the real REI: all browsing, cart and checkout state lives inside the App,
and payment at checkout is simulated.

Planned workflows:

- Browse the catalog by activity category (camp and hike, climb, cycle,
  run, snow, paddle, travel) and by department (footwear, clothing,
  gear), with the filters the real store exposes (brand, size, color,
  price, rating, sale).
- Open a product page with full variant selection: every color option,
  every size, and per-variant availability, plus the product's star
  rating, review count and questions and answers as shown on the real
  page.
- Add configured variants to a cart, review and edit the cart, and check
  out with simulated payment, either as a guest or as a signed-in Co-op
  Member.
- Look up a placed order afterwards by order number and see its line
  items, totals, member rewards earned and status.

The environment's core difficulty is the co-op pricing and inventory
structure, as on the real store:

- REI is a co-op. Members pay a one-time fee and earn an annual member
  reward of 10% back on eligible full-price purchases, and some prices
  and coupons are member-only. The correct total, and the correct
  reward earned, depend on who is checking out and on which items are
  eligible, not just on what is in the cart.
- Three price layers sit side by side: regular price, sale and
  clearance prices, and REI Outlet prices for past-season stock, so the
  same product family can appear at several prices with different
  availability.
- Size and color form a two-dimensional variant matrix with
  per-variant availability, as in the author's Nike environment: a boot
  can be in stock in one width and size and sold out in the next.
- Used gear (the real store's re-supply program) consists of one-off
  items, each with its own condition grade and a quantity of exactly
  one: once it sells, it is gone, so an agent cannot assume a listing
  can be re-ordered or quantity-adjusted.

This gives ShoppingBench an outdoor-specialty counterpart to the
general marketplaces and the single-brand stores: a multi-brand catalog
where membership state, price layer and one-off inventory all change
what the correct action is.

## 3. Potential app connections

- **Internal personal apps:** None in v1. A future order-confirmation
  message to the Mail App is the natural first connection and would
  follow `docs/app-integrations.md` with a declared receive contract on
  the Mail side; it is explicitly out of scope here.
- **Other apps and websites:** None. The package runs standalone on the
  shared runtime.

### Integration details

- **Operations and access:** Planned agent-facing MCP tools along the
  lines of `trailmark.catalog.browse` and `trailmark.catalog.search`
  (category, activity and filter browsing), `trailmark.products.get`
  (one product with its full variant matrix, prices, rating and review
  count), `trailmark.cart.add`, `trailmark.cart.list` and
  `trailmark.cart.remove`, `trailmark.checkout.create` (simulated
  payment, guest or Member pricing and reward accrual applied by
  account state), `trailmark.orders.find` (order lookup) and
  `trailmark.account.get` (membership state and reward balance). Infra
  uses the standard `env.*` lifecycle operations. Final tool names
  follow the App contribution guide at implementation time.
- **State and lifecycle:** One Co-op Member account plus a guest mode
  per App instance, isolated by run; seed, reset and snapshot are
  Core's. Writes use `expected_version` and `request_id` and the run's
  virtual clock; failures preserve state. Cart and order state is per
  account, so Member and guest sessions never share a cart. Used-gear
  items carry a quantity of one and leave the catalog when sold.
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
| Web / app construction | Storefront pages mirroring rei.com US: home and category landing, activity and department pages, product page with size and color selection, used-gear listing pages, cart, simulated checkout, order lookup. GUI declared in the same style as the author's earlier environment Apps, with original-product screenshots captured from rei.com as the layout reference. | Working browse to checkout to order-lookup flows; implemented screenshots paired with the originals and ordered start, action and result sequences for each workflow, including the sold-out-variant, guest-versus-Member and used-gear single-quantity paths; layout similarity scores filled in later with gui-layout-compare, as in the earlier environment PRs. | 4 to 6 |
| Data and image collection | Real-data crawl of rei.com US, to start on plan approval. Scope: gear and apparel across the main activity lines (camp and hike, climb, cycle, run, snow, paddle, travel), REI Co-op own-brand lines plus the major third-party brands the store carries, REI Outlet listings, and a sample of used-gear listings with condition grades. Per product: regular price, sale or outlet price where shown, color options, available sizes, star rating and review count, member reward eligibility and member-only price or coupon notes, and badges. Reviews and questions and answers are collected in a separate file per site practice, with full text for flagship products. | A frozen catalog snapshot file with per-product provenance (source page and crawl date); completeness checks that every loaded product carries a full variant matrix and both guest and Member price fields where the real page shows them; broken-image check on packaged media. | 3 to 4 |
| Synthetic data and assets | The catalog anchor is the real December 2026 snapshot from the live US store. Following the data-window approach agreed in the design review of the author's earlier environment PRs, any earlier history the dataset carries is derived from the real snapshot's own rules (price ladders, sale cycles, availability proportions), and every derived record is labeled synthetic in the dataset file with the generator name, version and seed recorded; the generator ships in the App package with a determinism test. Derived data never invents a sold-out state. | Provenance split reported in the dataset file: real crawled products counted separately from derived records; consistency checks that derived records follow the snapshot's own price and availability rules instead of inventing new ones. | 1 to 2 |
| App integrations | None in v1 (see section 3). | N/A: no delivered connection, so no dependency demonstration is owed. The Mail order-confirmation link is a named future option only. | N/A |
| Validation and reset | Business tests over the MCP tools (variant availability, Member versus guest totals, reward accrual on eligible versus ineligible items, sale and outlet pricing, used-gear single-quantity sale, order lookup), the repository app verify, GUI workflow runs against the declared client, and seed and reset checks. | Exact commands and results recorded in the PR after implementation, plus an evidence index linking layout screenshot pairs, workflow sequences and test output, following the submission-evidence guide. | 2 to 3 |

- **Milestones, owners and dependencies:** (1) Crawl rei.com US and
  freeze the catalog snapshot. (2) Build the App (catalog, product,
  cart, checkout, orders, membership) against the frozen snapshot.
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
  checkout only: no real payment, no real REI account, no connection to
  rei.com at run time. Gear rentals, classes and trips, and store
  pickup inventory by location are out of scope for v1. Open question
  for maintainers: none beyond the standard design review; the data
  approach follows the settlement reached on the author's earlier
  environment PRs.
- **License and external dependencies:** Code under the repository
  license. Product names, prices and imagery are REI's and its brands',
  used only as an academic evaluation snapshot inside the App package,
  with provenance recorded per product; nothing is hosted externally
  and no external service is needed at run time.
