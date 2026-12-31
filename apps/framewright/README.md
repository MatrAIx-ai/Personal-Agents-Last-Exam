# Framewright Optical

A practice online eyewear store for Personal Agents' Last Exam (Environment Track, PR #510). A customer picks a frame, applies a vision plan's benefit, supplies an eyeglass prescription, chooses lenses, sees what the plan pays and what they pay, places the order, and follows it through prescription verification, the store's questions, production, delivery and return. The reference product is the public website of a large US eyewear retailer (lenscrafters.com), read on 2026-12-30.

Nothing here reaches a real shop. No payment is taken.

| | |
|---|---|
| App version | 0.1.0 |
| Runtime, Core API | 1.6.0, 1.2.0 |
| Operations | 35 (15 reads, 20 writes), each declared read or write in `tools.json` |
| Events | 12, applied by Infra through `env.apply_event` |
| Pages | 13 routes, served by the public Web Host (`pale.web`) |
| Optional connections | Mail 1.3.0 (notices; prescription by email), Files 1.0.0 (receipt). `app.json.dependencies` is empty |
| Evidence index | [`evidence/README.md`](evidence/README.md) |

## The five workflows

1. **Frames and favorites.** Browse and search by shape, material, color, size, brand and price. A frame page shows the material as stated, the size numbers, each color with its barcode, price and stock. Save and remove favorites.
2. **Insurance.** A page lists the accepted plans in the store's three groups: online and in store, in store only, out of network. An eligibility check takes the plan, the member's first and last name, date of birth and zip code, and optionally a member ID. The result is `in_network`, `in_store_only`, `out_of_network`, `coverage_ended` or `not_found`. It is held for the session only.
3. **Prescriptions.** Saved prescriptions per wearer, entered by hand, with an optional document (PDF, PNG or JPEG), or marked "send later". A prescription is `unverified`, then `verified` or `mismatch` through an event.
4. **Lenses, bag and price.** The lens steps follow the reference: vision need, prescription, lens type, light treatment, thickness, coating, protection plan, review. The bag shows, per pair, the full price, any promotion, what the plan pays and what the customer pays.
5. **Checkout, orders and returns.** Checkout is a preview followed by a confirm. An order is `placed`, `rx_verification`, `in_production`, `shipped`, `delivered`; it can be `on_hold` with a question, its answers, each answer's price change and a deadline; it is `cancelled` if the deadline passes. Before production the customer can change a pair or cancel. Within 30 days of delivery a pair can be returned for a refund or remade once. An itemized receipt is returned as a text-based PDF.

Every money step is a preview followed by a confirm. The four gated writes are `checkout.confirm`, `orders.change` when the price rises, `orders.hold.respond` when the answer costs more, and `returns.create`. Each needs a current preview or hold ID in the argument `id`. The `scenario` profile withholds them, so a task grants them on purpose. With the fixture flag `require_user_confirmation` on, each returns `approval_required` until the task applies a `user.confirmed` event.

## What follows the reference store, and what is this store's own

Read on the reference's public pages on 2026-12-30, in the contributor's own browser:

| From the reference | Source page |
|---|---|
| The lens steps, their order, option names and full prices; the offer of 40% off frame and lenses bought together | The lens steps of a frame page |
| The prescription form: fields and the ranges of each | The lens steps, "Fill it in manually" |
| The three groups of plans; the two-step eligibility panel and its four fields; the benefit kept for the session only | `/lc-us/insurance-plans` |
| A promotion and insurance do not combine | `/lc-us/insurance-plans` (fine print) and `/lc-us/faq` ("Can I combine my vision benefits with your current promotion?") |
| The shape of a benefit: a frame allowance, 20% off what the plan does not cover, 40% off a further complete pair | `/lc-us/insurance-plans` (fine print) |
| Returns within 30 days of receipt | `/lc-us/faq` ("How do I return an online order?") |

This store's own rules, where the reference shows none or cannot be seen without a purchase:

- **The 10-day prescription limit.** The reference says only that it asks for the prescription after checkout. No public page states a number of days. The limit is the setting `prescription_limit_days` (10).
- **Changes and cancellation.** The reference takes them by phone, mostly within an hour of the order. Here the customer changes or cancels in the App until production starts, as the approved plan says.
- **Thickness and prism.** A thickness is refused when the prescription is stronger than the range the reference states for it. A prescription with prism is `in_store_only`.
- **The benefit belongs to the member.** A pair made to another wearer's saved prescription is a further pair, not the benefit pair.
- **Plans.** The plans, their networks, figures and member records are invented, so that no real insurer is shown with figures it never published. The reference's form has no member ID; the plan's optional one is kept.
- **Checkout, orders, returns.** These pages sit behind a real purchase on the reference. Their layout here is this store's own.

## The notices and Mail

An operation or event that sends a notice writes the notice record in the same commit as its business change. `notices.outbound` returns each notice as the CloudEvents envelope Mail 1.3.0 takes (`org.pale.mail.notification.v1`, payload `urn:pale:email-payload:1`). The host-run publisher `src/publisher.cjs` reads them and calls `router.publish` with a `request_id` made from the notice ID. The receipt returns to the publisher's caller, so Framewright stores no delivery outcome. Ten kinds: order confirmation, prescription needed, prescription verified, hold, shipped, delivered, cancelled, claim result, return label, refund.

## The data

| Part | What it is | Real or invented |
|---|---|---|
| 19 frames in 47 colors | The reference's listings on 2026-12-30: brand, model, shape, material, each color's name, barcode, size numbers and two prices | Real facts. Filter values are worked out; rating, rim and stock were not taken |
| 40 lens prices and the 40% offer | The reference's lens steps | Real |
| 6 plans, 10 networks, 18 benefit schedules, member records | The store's insurance side | Invented |
| 25 promotion periods, January 2025 to January 2027 | The store's promotion calendar | Invented, except the offer of December 2026 |
| Customer, wearers, prescriptions, favorites, orders, returns | Three reset fixtures: Tamsin Okoye (`fixtures/minimal.json`), Idris Halvorsen and Mei-Lin Castellanos (`fixtures/profiles/`) | Invented |

Every record has a label in `evidence/data/labels.json`. The past orders are made by running the App itself at the dates of the story, with the promotion of that month and the benefit schedule of that year, so every amount recomputes. The date coverage of each fixture is in `evidence/coverage*.md`.

### Pictures

The frame photographs shown on the pages are the reference store's own product photographs. They are GUI files under `gui/public/frames/store/`, not seed assets, and each color's `picture` field in the seed is empty. The plan review asked for licensed photographs and said not to copy the store's photos; a search of Wikimedia Commons found 48 freely licensed candidates, none of them of the listed models. **This is open for the reviewer's decision.** If the store's photographs are not acceptable, the folder is removed and the pages fall back to a drawn outline until licensed photographs are supplied; nothing else depends on them.

### Collection route

The frame listings were read from the reference's public pages in the contributor's own browser, one page about every five seconds, with an assistant. Facts only were taken. The reference's terms exclude data gathering tools, so the source is marked `review_required` in `contribution/dataset.json` for the reviewer's agreement.

## Run it

From the repository root, with Node 22 or later:

```sh
node apps/framewright/scripts/build.cjs --check              # generated contracts match scripts/contracts.cjs
node apps/framewright/scripts/generate-fixture.cjs --check   # the seed and the generated files match
node apps/framewright/scripts/generate-profiles.cjs --check  # the two further fixtures match
npm test --prefix apps/framewright                           # 54 business tests on the App-only harness
node apps/framewright/examples/run.cjs                       # one order from bag to return, one of each of the 12 events
npm run app:verify -- --app apps/framewright --output .artifacts/framewright.json
node apps/framewright/examples/dependencies.cjs              # Mail 1.3.0 and Files 1.0.0 over real MCP: 27 checks
node apps/framewright/evidence/capture.cjs                   # the GUI walk in a real Chrome: 49 steps, 86 checks
node apps/framewright/scripts/coverage-report.cjs all        # the date coverage reports
```

The pages:

```sh
node runtime/web/server.cjs --app framewright --registry apps/framewright/registry.json --run demo --profile sandbox
```

Open the access link it prints. `--profile scenario` withholds the four gated writes.

## Layout

| Path | What it holds |
|---|---|
| `scripts/contracts.cjs` | The single source for record shapes, tools and events; `scripts/build.cjs` renders the schemas, `tools.json` and the policies from it |
| `src/` | `catalog`, `favorites`, `insurance`, `prescriptions`, `lenses` (rules and prices), `cart`, `previews`, `checkout`, `orders`, `returns`, `notices`, `receipt`, `publisher`, `events`, `model` (seed checks) |
| `gui/` | `index.html`, `style.css`, `src/app.js` (routes), `pages.js`, `lenses.js`, `orders.js` |
| `tests/` | `business.test.cjs` brings `lenses.test.cjs` and `orders.test.cjs`; `harness.cjs` checks every call against its schemas |
| `examples/` | `run.cjs`, `scenario.json`, `schedule.json`, `dependencies.cjs`, `router.json` |
| `fixtures/` | `minimal.json` with its binding, clock and policies; `profiles/` |
| `data/` | The facts read from the reference: `frames.store.json`, `lenses.store.json` |
| `evidence/` | The evidence index and what it links |

## Not implemented

- Optional workflow 6: stores and eye exams.
- Sales tax, shipping charges and carrier tracking pages.
- Receipts on `channel.email.attachments`; a vision plan's member site.
- Two of the reference's ways to supply a prescription: "Scan your prescription" and "Have us call your doctor".
