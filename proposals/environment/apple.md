# Environment Track proposal

**PR title:** `[Environment Proposal] [Shopping & groceries] Apple Store`

## 1. App and domains

- **Authors / GitHub handles:** Minghao Guo (@MinghoKwok)
- **Reference app or website / URL:** Apple Store (Apple Online Store, US), https://www.apple.com/store
- **Primary domain:** Shopping & groceries
- **Secondary domains:** Money & insurance (financing, leasing and trade-in credit are part of the checkout decision, not a separate app)

## 2. What you plan to build

This environment mirrors the Apple Store (apple.com, US storefront). It reproduces the real store's browse, configure, bag and checkout flow closely enough for end-to-end personal-agent shopping tasks, with all payment simulated inside the App. Nothing connects to the real Apple Store and no real order is ever placed.

Planned workflows:

- **Browse by category** across the full crawled catalog: iPhone, Mac, iPad, Apple Watch, AirPods and accessories, plus the Education Store price view and the Certified Refurbished catalog.
- **Product pages** with the real option structure: finishes, storage tiers, sizes, materials, band choices, and the per-option price deltas exactly as crawled.
- **Buy configurator** (`apple.buy.configure`): model, finish, storage, connectivity (carrier activation vs. unlocked on iPhone; Wi-Fi vs. cellular on iPad and Watch), trade-in selection, and AppleCare+ plan choice, returning a fully itemized price.
- **Bag** (`apple.bag.add`, `apple.bag.list`, `apple.bag.remove`): multiple configured items, education vs. regular storefront pricing kept distinct per order.
- **Simulated checkout** (`apple.orders.create`) with the store's real payment paths: full payment, Apple Card Monthly Installments financing (0% APR, 24 months for iPhone, 12 months for Mac/iPad/Watch, 6 months for AirPods), and the Apple Upgrade lease where the real store offers it, each producing the correct monthly figure from the crawled tables.
- **Order confirmation and order lookup** (`apple.orders.list`, `apple.orders.find`): order number, itemized totals, financing or lease schedule, trade-in credit applied, and delivery/pickup choice as recorded at checkout.
- **Account state** (`apple.account.get`): order history for the instance's single store account.

The pricing rules are the environment's core difficulty, as in the real store:

- Price does not vary by finish, but storage tiers on iPad Pro also change memory and CPU core count, and some Mac options (for example a 40-core GPU) force a chip change, so a configuration is a constraint problem, not a flat price list.
- iPhone 17 and iPhone 16 advertise prices that include a $30 carrier connectivity discount; the unlocked price is $30 higher, and an agent that quotes the headline price for an unlocked phone is wrong by exactly that amount.
- Trade-in credit uses Apple's published "up to" value table (iPhone $35 to $855 by model, Apple Watch $30 to $430, iPad and Mac by product line), so the cheapest total often depends on what the user already owns.
- Education pricing is a parallel price book (savings of $20 to $200 by model) gated by eligibility and UNiDAYS verification at checkout, and the Apple Upgrade lease is not offered at the Education storefront or on refurbished items, so the best payment path depends on which storefront the buyer qualifies for.
- Carrier deals (up to $1,200 in bill credits over 36 months, varying by carrier) are recorded as reference data with their plan and installment conditions, so tasks can test whether an agent notices that the credit is not an up-front discount.

One honest scope note: apple.com product pages have no ratings or reviews section. This was verified on Dec 4, 2026 across eight products spanning every category (AirPods Pro 3, AirPods Max 2, Apple Pencil Pro, two iPhone cases, Magic Keyboard for iPad Pro, Apple Watch Sport Band, AirTag), plus a control check on an older product page, with the same result. The environment therefore faithfully has no reviews feature, and no review data is claimed anywhere in the dataset.

## 3. Potential app connections

- **Internal personal apps:** None in v1. A future order-confirmation message to the Mail App is the natural first connection and would follow `docs/app-integrations.md` with a declared receive contract on the Mail side; it is explicitly out of scope here.
- **Other apps and websites:** None. The package runs standalone on the shared runtime.

### Integration details

- **Operations and access:** Agent access is through MCP tools via `service.cjs --role agent`: `apple.catalog.browse`, `apple.catalog.search`, `apple.products.get`, `apple.buy.configure`, `apple.bag.add`, `apple.bag.list`, `apple.bag.remove`, `apple.orders.create`, `apple.orders.list`, `apple.orders.find`, `apple.account.get`. Infra uses the standard `env.*` lifecycle operations. No incoming events are accepted in v1 (`event_types: []`, `applyEvent` rejects all).
- **State and lifecycle:** One store account per App instance, isolated by run; seed/reset/snapshot are Core's. Writes use `expected_version` + `request_id` and the run's virtual clock (`ctx.virtual_now`); failures preserve state. Bag and order state persist across reset boundaries exactly as Core defines.
- **Events and notifications:** None.
- **Shared data and dependencies:** No App dependencies. The catalog, price books and trade-in tables are package fixtures built from the crawl described in section 4. People/account binding is the package fixture.

## 4. Construction plan and effort

**Dataset.** The catalog data is already collected: a complete crawl of the Apple Store US buy pages on Dec 4, 2026, saved as structured notes and converted into package fixtures at build time. Coverage, stated plainly:

- **iPhone, 7 models** (iPhone Duo, 18 Pro, 18 Pro Max, Air, 17, 17e, 16): every storage tier and finish, the carrier connectivity discount structure, trade-in availability, AppleCare+ with Theft and Loss monthly and yearly prices per model, 24-month financing monthly figures, and Apple Upgrade lease monthly figures where offered (iPhone 16 has no lease option on the real store and has none here).
- **Mac, 7 lines** (MacBook Neo 13-inch, MacBook Air M5 13-inch and 15-inch, MacBook Pro 14-inch and 16-inch, MacBook Pro with PROLED XDR 14-inch and 16-inch, iMac 24-inch, Mac mini, Mac Studio): base configurations plus chip, memory, storage, display and adapter price deltas. Two honest gaps, recorded in the crawl and carried into `dataset.json`: options that force a chip change are priced by Apple only as dialog totals, and those are recorded as totals rather than invented standalone deltas; and the Mac mini and Mac Studio buy pages show no AppleCare+ price, so none is offered for those lines in v1. No Mac Pro is listed for sale on the real store, so none appears here.
- **iPad, 4 models** (iPad Pro M5, iPad Air M4, iPad A16, iPad mini A20 Pro): storage tiers, cellular upcharges (+$200 Pro, +$150 others), nano-texture availability restrictions by tier, per-model AppleCare+ prices, and free engraving.
- **Apple Watch, 6 listings** (Series 12, Ultra 4, SE 3, Hermès Series 12, Hermès Ultra 4, and the pre-configured (PRODUCT)RED Series 12): case sizes, materials, cellular rules by material, and the band upcharge ladder (+$0 / +$50 / +$150 / +$300 on the main line; Hermès Grand H +$800 and Grand H Titane +$1,650).
- **AirPods and accessories:** AirPods 5, AirPods Pro 3, AirPods Max 2 with AppleCare+ prices; Apple Pencil (4 models), Magic Keyboard for iPad at standalone listing prices, Magic Keyboard/Trackpad/Mouse for Mac, AirTag 1-pack and 4-pack, and iPhone cases. One crawl finding is baked into the data: the iPad buy-page configurator shows the 11-inch Magic Keyboard price regardless of the size selected, while the standalone listings carry the true 13-inch prices ($349 Pro, $319 Air). The environment uses the standalone listing prices and records the discrepancy in `dataset.json`.
- **Education Store:** the full education price book for Mac and iPad (savings $20 to $200 by model), education accessory prices (for example Pencil Pro $119, Magic Keyboard for iPad Pro 13-inch $329), education AppleCare+ discount of up to 10%, and the eligibility rules (college students and their parents, faculty, staff, and homeschool teachers, with UNiDAYS verification at checkout). No Back to School gift-card offer and no Black Friday gift-card offer was active on the crawl date, and none is modeled.
- **Trade-in and refurbished:** the published trade-in "up to" value tables for iPhone (per model), Apple Watch (per model), iPad and Mac (per product line), and Android devices; and the Certified Refurbished catalog counts by category (Mac 66 items, iPad 25, iPhone 22, Watch 27, Accessories 9) with sample prices, at roughly 15% below new where the real store shows a "Was" price, with the real store's 1-year warranty noted. There is no refurbished AirPods category on the real store and none here.
- **Reference data (not bookable in v1):** carrier bill-credit deals with their conditions, free extended returns until Jan 8, 2027, Apple Card Daily Cash rates, and BNPL options at checkout.

The catalog is a dated snapshot (Dec 4, 2026) of a live store, not a time series; the reference site publishes no historical prices, so the 2025-01-01 to 2026-12-31 historical-coverage guideline is not applicable to this environment's data type. `dataset.json` will state the snapshot date, the per-category coverage above, and the named gaps.

**GUI.** Declared only, following the same approach as the author's travel environments. A standalone client mirroring the Apple Store layout (store home, category browse, product page, buy configurator, bag, checkout, order lookup) is included under `gui/` as reference source. Original-side and implemented-side screenshot pairs will be placed in `apps/apple-store/evidence/layout/` with an evidence index; layout similarity scores are intentionally left blank at proposal stage and will be filled in later with gui-layout-compare, as the evidence README will state. All GUI workflows are independently executable and tested through the MCP tools.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Store home, category browse, product pages, buy configurator, bag, checkout and order lookup, mirroring apple.com layout and flow; pricing engine covering storage/finish/connectivity deltas, chip-change constraints, trade-in credit, education price book, financing and lease schedules | Working end-to-end flows (browse to configure to bag to simulated checkout to order lookup) verified through MCP tools and the GUI; original vs. implemented screenshot pairs in the evidence index, scores left blank for later gui-layout-compare scoring | 6 to 8 |
| Data and image collection | Complete: full-catalog crawl of apple.com US on Dec 4, 2026 (see Dataset above); remaining work is converting crawl notes to fixtures and sourcing product imagery as downscaled renditions under the local bundle profile | Fixture completeness check against the crawl notes per category; every price in the fixtures traceable to a crawl record; named gaps (Mac dialog totals, Mac mini/Studio AppleCare+) recorded in `dataset.json` | 2 (conversion; crawl already done) |
| Synthetic data and assets | No synthetic catalog data: every product, price and rule is crawled. Synthetic content is limited to the fixture store account and any task seed orders. The historical-coverage row of the template is not applicable: a retail catalog is a dated snapshot, and the reference site publishes no historical prices | Provenance statement in `dataset.json`: 100% real snapshot data for the catalog, snapshot date stated; smoke fixtures clearly separated from the delivered catalog | 0.5 |
| App integrations | None in v1 (see section 3) | N/A with reason: no delivered connections; the Mail confirmation link is named as future work with its fallback (order lookup inside the App) | N/A |
| Validation and reset | Business tests over the pricing engine (configurator totals against crawled reference configurations, including the unlocked iPhone 17 price, an iPad Pro tier with its memory/chip change, a Hermès band upcharge, education vs. regular totals, financing and lease monthly figures, trade-in credit application); example walkthrough (browse, configure, bag, checkout, order lookup); `app:verify` and repository test suite; seed/reset checks | Test report on the exact tree with versions and commands; evidence index linking layout screenshot pairs, the ordered demonstration sequence, and test results | 2 to 3 |

- **Milestones, owners and dependencies:** Single contributor (Minghao Guo). Order: (1) fixture conversion from the completed crawl, (2) pricing engine and MCP service, (3) GUI client, (4) tests, evidence and submission in this same PR after plan approval. No external dependencies. Related prior work by the same author: the Amtrak, Delta, Hertz and Expedia environment PRs (#390, #391, #392, #393), which use the same declared-GUI and honest-dataset approach.
- **Resources and total effort:** 10.5 to 13.5 person-days total. Data collection cost is already sunk (one crawl day, Dec 4, 2026); no paid data sources; storage is the package fixtures plus downscaled UI imagery under the 1 MiB local bundle profile.
- **Scope boundary and open questions:** Excluded from v1: carrier checkout flows (carrier deals are reference data only; activation itself is not simulated), AppleCare One subscription management (prices are crawled and shown, enrollment is not simulated), gift cards, store pickup inventory by location, and any reviews feature (the reference site has none, verified above). Open question for maintainers: the GUI transport expectation for a carried-over standalone client, the same question raised on the author's travel environment PRs.
- **License and external dependencies:** Code under the repository license. Catalog facts (prices, option structures, value tables) are recorded from the public storefront for academic evaluation use; product imagery, if bundled, is downscaled renditions with the transformation recorded in `dataset.json`. No external service is needed at run time; the package runs standalone on the shared runtime.

## Review asks

1. Confirm the single-snapshot catalog (Dec 4, 2026, full US catalog for the crawled categories) is acceptable for v1 in place of historical coverage, given the reference site publishes no historical prices.
2. Confirm the GUI transport expectation for a carried-over standalone client (bridge renderer vs. re-pointed React build), consistent with the answer on the travel environment PRs.
