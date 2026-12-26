# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Shopping & groceries] Stallway: one bag over many independent stores (Shop-inspired)`

## 1. App and domains

- **Authors / GitHub handles (required):** Yang Shen ([@Y-aang-dev](https://github.com/Y-aang-dev))
- **Reference app or website / URL (required):** Shop, Shopify's shopping app, <https://shop.com/>. Stallway has its own name, mark and pages. The App uses no text, picture or data of Shop.
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** An app in which one buyer shops at 24 small, independent stores and follows all orders in one place. **The stores do not share rules.** Each has its own shipping prices, free-shipping limit, codes, cancellation hours, return window, return cost and refund form. Each checkout is an order at one store.

This is useful for personal agents because the cheapest item is often not the cheapest order, and the right action after a problem depends on where and when something was bought. An agent has to read terms, compare totals, use what the account's history says about the people it buys for, and act within deadlines.

Workflows:

1. **Look around.** Search all stores by words, price, color, size, material, rating, sale and stock; read a store's terms, a product's options and its reviews; follow stores; save products to lists with notes.
2. **Bag.** One bag with a block per store. Quantity, option and code change that store's shipping, tax and total only. A changed price or a sold-out item is shown.
3. **Checkout.** One store at a time: address, method, card, credit, gift message. A preview gives a quote; the order is refused if a price, the stock, a term or a date moved since. Three stores are three orders, and one can fail while the others stand.
4. **Orders and parcels.** Orders of all stores together. An order can ship in several parcels that are late, lost, damaged or delivered on their own.
5. **Cancel, return, report.** By the terms the order was placed under: final sale, label and restocking fees, holiday extension, money or store credit, refund or replacement.

Example tasks this supports:

- Buy three gifts that arrive by Friday within a budget. The store with the lowest price has the highest shipping, and one more item there makes it free.
- Return a pair of shoes that does not fit. The same person got two pairs from two stores; one has a free label, the other was final sale.
- One order came in two parcels. One arrived and one is lost. Report only the lost one and ask for what the buyer would want.
- "Get Mom something like last year's." The answer is in old orders, gift messages and private notes.

**Related proposals.** The nearest is Marketly.

| Proposal | What it is | What Stallway adds |
| --- | --- | --- |
| [#311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311) Marketly (Amazon-inspired) | One marketplace: competing offers for a product, one set of rules, a membership | No common rules. The choice is between stores and their terms, and orders, credit and refunds stay separate per store |
| [#101](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/101) Parcel Delivery Manager | A carrier's portal | Parcels only as the buyer sees them; no rerouting |
| [#7](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/7) Refund-only Returns | Refund requests | Returns tied to orders, parcels and each store's terms |
| [#221](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221) PriceWatch | Price tracking | Buying; a price notice is only a by-product |
| [#394](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/394), [#395](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/395), [#396](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/396) Apple Store, Sephora, Nike; [#489](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/489) Life Depot | One retailer each | Many small stores in one account |
| [#186](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/186) Porchswap | Marketplace between people | Stores with written terms |
| [#277](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/277) ShipDesk | Sending parcels | Receiving them |

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0, **optional**: order receipts, parcel news and refund notices for the buyer, through its [published receive contract](../../examples/apps/mail/). It is a host-side example and is delivered with the first version. Calendar and Contacts are later options and are not claimed.
- **Other apps and websites (required):** None.

### Integration details

- **Operations and access (required):** An Agent uses 30 MCP tools named `stallway.*`, 17 that read and 13 that write, or the Web page, which calls the same tools. Infra uses the standard `env.*` operations for seed, reset, snapshot, time and events. The Agent cannot call those.
- **State and lifecycle (required):** Core keeps state per run and App. One account per instance. Writes take `expected_version` and `request_id`: a stale version is refused, and a repeated request counts once. A refusal has a code and a sentence and changes nothing. Reset brings back the seed and its clock. Deadlines and lateness are worked out from the environment clock when something is read, so nothing depends on a timer.
- **Events and notifications (required):** Accepted: `stallway.variant.changed`, `stallway.store.sale_set`, `stallway.store.terms_changed`, `stallway.store.code_issued`, `stallway.store.message`, `stallway.order.shipped`, `stallway.parcel.scanned`, `stallway.order.items_cancelled`, `stallway.return.received`, `stallway.return.refunded`, `stallway.claim.resolved`, `stallway.credit.granted`. Example: `{"operation": "stallway.parcel.scanned", "payload": {"parcel": {"parcel_id": "pcl-0123"}, "status": "delivered", "place": "Chicago, IL"}}`. The App then shows a notice such as "A parcel from Lumenwright for Renata Vega was delivered." The example publisher can send that notice to Mail.
- **Shared data and dependencies (required):** One person and one account in the binding. Pictures are WebP files served with the page; there are no attachments. Core API 1.2.0 and public runtime 1.6.0 on Node 18 or later. The package runs on its own with the shared runtime. Mail and Messaging are needed for the Mail example only, Playwright for the browser test only.

## 4. Construction plan and effort

A first implementation exists already, made with an AI assistant before this proposal to test whether the scope works. It is offered as a draft of the delivery and does not replace design review. The effort below is therefore the **estimated remaining human work**: changes after review, and reading and checking by people.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Home, search, stores, product, bag, checkout, orders, parcels, returns, saved, notices, account. Desktop and phone width. The shared Web Host is reused; the page has no framework. Reference pictures: Shop's public home, search, product and store pages, opened signed out, compared by eye and with `gui-layout-compare`. Bag, checkout, orders and returns need a sign-in or a real purchase: N/A | Layout score per page, average at least 0.50 (draft: 0.69); ordered pictures of all five workflows with refusals and stale pages, made by a real browser test that reads every write back over a separate connection | 1–3, by the comments on the page |
| Data and image collection | 695 products and 1,846 pictures picked from 24,671 US listings of [Amazon Berkeley Objects](https://amazon-berkeley-objects.s3.amazonaws.com/index.html), CC BY 4.0. No crawling: Shop's terms do not allow it | Item and picture IDs with hashes for every file; scripts that give the same files again; all candidates looked through once by an AI assistant | 0.5 for a look by a person |
| Synthetic data and assets | 24 stores with terms, prices, stock, 1,451 reviews; one household with 126 orders from January 2025 to November 2026 and 67 later events to 30 December 2026. The orders are replayed through the App's own tools, so totals and dates follow its rules | A coverage report by month and kind over the loaded records; checks of money and order of events. **2026 anchor:** state sales tax rates, federal holidays, postal service times and send-by dates from their publishers, and a test that the rules agree with them. The real listings carry no date | 0.5–1 for reading the texts |
| App integrations | Optional: notices to Mail 1.3.0 through Messaging | A script on the real Mail App: refused without a grant, delivered and read back with one, a repeat stored once | 0–0.5 |
| Validation and reset | Business tests without the runtime, MCP tests on the runtime, browser test, public verifier | Exact commands and reports with an evidence index; ten resets in a row; two runs that do not see each other; Node 18 and a current Node | 0.5, and 1 for a reviewer |

- **Milestones, owners and dependencies (required):** Design review, then changes to the draft within the 14 days of the first version, then validation. Owner of all steps: Yang Shen. No other PR is needed.
- **Resources and total effort (required):** 2.5–6 person-days, estimated, with the reviewer's day included. No paid service. The package is about 40 MB, of which 28 MB are product pictures and 9 MB evidence. No special computing needs.
- **Scope boundary and open questions (required):**
  - *Left out:* payment, exchanges, instalments, chat with a store, an AI shopping guide, a store's own back office, orders imported from a mailbox, county and city sales tax. A seed or an event cannot add a product or a store.
  - *Question 1:* may the four pictures of Shop's public pages stay in the evidence folder? If not, they are removed and the scores and addresses stay.
  - *Question 2:* the guide asks for real data from around November 2026. Real prices or stock of that month would have to come from stores whose terms do not clearly allow it. Are the public facts of 2026 with undated real listings and synthetic prices enough?
  - *Question 3:* if Marketly merges first, does the table above show enough added value?
- **License and external dependencies (required):** Code and invented content: MIT. Product facts and pictures: CC BY 4.0, credit to Amazon.com for the data and images and to Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora, Jasmine Collins and Jitendra Malik for the dataset; changes are described in the package. Everything is in the package. No external service at run time.
