# Stallway

A shopping app in the manner of Shop (shop.com): one buyer, one bag, and 24 small independent stores. **Every store has its own shipping, codes, cancellation and return rules, and every checkout is an order at one store.** All orders, parcels, returns and problem reports of all stores are then in one place.

| | |
| --- | --- |
| Package | `apps/stallway`, version 1.0.0, App ID `stallway` |
| Needs | Public runtime 1.6.0, Core API 1.2.0, Node 18 or later. No other App, no network, no build step |
| Interfaces | A Web page, 30 MCP tools (17 read, 13 write), 12 events |
| Data | <!--n:stores-->24<!--/n--> stores, <!--n:products-->695<!--/n--> products of <!--n:brands-->9<!--/n--> brands in <!--n:options-->2,863<!--/n--> options, <!--n:pictures-->1,846<!--/n--> pictures, <!--n:reviews-->1,451<!--/n--> reviews; an account with <!--n:orders-->126<!--/n--> orders since January 2025 |
| Clock and zone | 2026-11-24 09:00 in America/Chicago |
| Evidence | [evidence/README.md](evidence/README.md), [COVERAGE.md](COVERAGE.md) |

Product facts, brands and pictures are real and come from the Amazon Berkeley Objects dataset (CC BY 4.0). Prices come from the product records of Amazon Reviews 2023: <!--n:own-->35<!--/n--> products have their own price and <!--n:similar-->660<!--/n--> have the price of a named like product. <!--n:rated-->435<!--/n--> products have their real average rating and number of ratings. These numbers are of 2023. Stores, stock, reviews, people and orders are invented. No data, text or picture in the App comes from Shop or from any store that uses Shopify. See [data/README.md](data/README.md).

## Start it

From the root of the PALE checkout:

```sh
npm ci
node runtime/web/server.cjs --app stallway --registry apps/stallway/registry.json --run demo --profile sandbox
```

Open the address it prints. It holds an access token, so do not share it. `--profile scenario` gives the same page without any buttons that write.

## Pages

| Page | What can be done there |
| --- | --- |
| Home | Parcels under way, sales, followed stores, bought before, saved |
| Search, category, stores | Words, store, brand, price, color, size, material, rating, sale, stock, order of results |
| Store | Its terms, its sale, its products; follow it |
| Product | Brand, options, stock, delivery date, return rule, rating, written reviews; add to bag, save with a note |
| Bag | One block per store: quantity, option, code, shipping, tax, total |
| Checkout | One store: address, shipping method, card, credit, gift message, then pay |
| Orders, parcels, returns | Every store together, with search and filters |
| Order | Items, money, terms, parcels, refunds; cancel, return, report a problem, note |
| Saved, Notices, You | Lists with notes; news and store messages; addresses, cards, credit |

It works at desktop and phone width. The address in the browser holds the search, filters and checkout choices, so a reload keeps them.

## Tools

All names start with `stallway.`

| Group | Read | Write |
| --- | --- | --- |
| Look around | `home.get`, `products.search`, `products.get`, `reviews.list`, `stores.search`, `stores.get` | `stores.follow` |
| Account | `account.get`, `saved.list`, `credits.history`, `notices.list` | `saved.set`, `addresses.save` |
| Bag and checkout | `bag.get`, `checkout.preview` | `bag.add`, `bag.update`, `bag.remove`, `bag.apply_code`, `checkout.place` |
| Orders | `orders.list`, `orders.get`, `parcels.list` | `orders.cancel`, `orders.set_note`, `orders.report_problem` |
| Returns | `returns.preview`, `returns.list` | `returns.request`, `returns.cancel` |

Ratings and written reviews are two things. `rating` is the average, and `rating_count` is how many people gave it in the source; when that is 0, `rating` is the average of the written reviews. `review_count` counts the reviews that can be read with `reviews.list`.

The page calls the same tools. Money is in cents, times carry an offset and date-only values are Chicago dates. A write takes `expected_version` and `request_id`: an old version is refused, and the same request sent twice counts once. A refusal has a code and a sentence, and changes nothing.

## Rules worth knowing

**Price of an order**

- A store's sale reduces its products; the best running sale counts. A code comes on top, one per store. A one-time or first-order code can be used again when the whole order it was used for is cancelled, by the buyer or by the store; cancelling a part does not give it back.
- The free-shipping limit is compared with the items **after** the code, and only the store's cheapest method becomes free. Large items keep their fee.
- Sales tax is the state's base rate on the items after the code. Shipping is not taxed.
- `checkout.preview` returns a `quote_id`. `checkout.place` needs it and is refused if a price, the stock, a term, a date or a choice is different by then.
- Three stores are three checkouts. If one is refused, the others stand.

**After the order**

- An order keeps the terms it was placed under. A store that changes its terms changes them for later orders only.
- It can be cancelled as a whole, within the store's hours and before anything has shipped.
- An order may ship in several parcels, each with its own state. A parcel is late when its expected day has passed, unless it waits to be picked up. An order is late when one of its parcels is, or when something in it has not left the store by the promised day.
- Return days are counted from the day of delivery; when units of one line come in several parcels, or one is replaced, the last delivery counts for the line. A holiday rule can only make them longer. A return that is not sent within 14 days expires, and its units can be returned or reported again. If it still reaches the store, it counts unless its units are in a later return or report.
- Stores differ in who pays the label, in the restocking fee, in what is final sale and in whether the refund is money or store credit.
- A parcel can be reported as not received when the carrier lost it or it is three days late. Damage, wrong items and missing items have a deadline per store. The store answers through an event.
- A replacement parcel can be reported like any other, and that report can again end in a refund or a replacement. Only the newest report counts for the items, so they are refunded once at most. A parcel whose report was settled is no longer waited for: it is not late and not under way.
- While the store has not answered about a parcel that never arrived, the order says `problem_reported` unless another part of it was delivered and more is to come (`partly_delivered`).
- A return pays the amount it promised when it was requested, less a deduction by the store, in whatever order returns are settled. One that arrives after it expired is paid what its units are still worth, which can differ by a cent.
- A refund goes to the card first and then to credit. The 1% credit for a delivered order is taken back in part when items are refunded. It comes once every item was delivered, cancelled or refunded; a later replacement does not change it.
- Shipping goes back when the store cancels or refunds the last of an order of which nothing ever came, in whichever order that happens.

**Search.** Every word has to match: a whole word, singular or plural, or its beginning from four letters on. "mens" does not find "womens", "gray" is "grey", and a query without any word in it finds nothing. At least one word has to be in what the product is (title, category, brand, material, color): a shoe whose description mentions a "cup sole" is not found by "cup". A store or department name counts when all of it is given, so "bag" does not find every shoe in "Shoes & bags". Products of the category that was asked for come first.

**Time.** Nothing runs by itself. Deadlines and lateness are worked out from the environment clock whenever something is read.

## Events

Applied by Infra. An Agent cannot call them. Shapes: [schemas/events.schema.json](schemas/events.schema.json).

| Event | What happens |
| --- | --- |
| `variant.changed` | New price or stock. A saved or bagged product gives a notice on a lower price or when it is back |
| `store.sale_set` | A sale starts, changes or ends. Who follows the store gets a notice: a new sale with its first day if that is still to come, a changed one as changed, one ended early or called off as such. An end that was announced gives none |
| `store.terms_changed` | New shipping, return, cancellation or report terms |
| `store.code_issued`, `store.message` | A code or a message for the buyer |
| `order.shipped` | All or part of an order leaves in a parcel |
| `parcel.scanned` | In transit, delayed, out for delivery, attempted, waiting for pickup, delivered, returned, lost or damaged |
| `order.items_cancelled` | The store cancels some or all items that have not shipped, and refunds them |
| `return.received`, `return.refunded` | The two steps of a return, with a deduction if there is a reason |
| `claim.resolved` | A problem report ends in a refund, a replacement parcel or a refusal |
| `credit.granted` | Credit from a store or from Stallway |

An event names an order, parcel, return or problem report by its ID or, with `store_id`, as the latest one at a store. The second way means only records made **during the run** (IDs such as `ord-r1`, `pcl-r1`), so a scenario can be written beforehand and is refused with `invalid_event` when the Agent never ordered there. It never reaches a seeded record; name that by its ID. A return or a report made in the run counts even if its order is a seeded one. IDs of the form `ord-r1` are kept for the run: do not use them in a seed. [examples/scenario.json](examples/scenario.json) is a short one. [fixtures/schedules/late-2026.json](fixtures/schedules/late-2026.json) holds 67 events up to 30 December 2026.

## Use it in a Task

- Load your own seed with `env.load_seed`. The schema is [schemas/seed.schema.json](schemas/seed.schema.json); `fixtures/minimal.json` is a complete example. A seed whose totals, dates or references do not agree is refused.
- The policy can narrow each tool, for example to one store or to one field of an address.
- Store messages, reviews and product descriptions are other people's text. The tools label them as such.
- To send notices to Mail, see [examples/publish-to-mail.cjs](examples/publish-to-mail.cjs). It is a host-side example; Stallway does not send mail by itself.

## Check it

From the root of the checkout:

```sh
npm --prefix apps/stallway test                  # business rules, without the runtime
npm --prefix apps/stallway run example           # a short story with tools and events
npm --prefix apps/stallway run check             # generated files, labels and counts are up to date
npm run app:verify -- --app apps/stallway        # the public verifier
node apps/stallway/tests/mcp.integration.cjs     # the runtime over MCP
node apps/stallway/examples/publish-to-mail.cjs  # with the real Mail App
npx playwright install chromium                  # once, for the next line
node apps/stallway/tests/web.browser.cjs         # the page in a real browser
```

## Limits

- One buyer per App instance. Stores act only through events.
- A seed or an event can change prices, stock, sales, terms and codes. It **cannot add a product or a store**; those ship with the package.
- No payment, no carrier and no mail is real.
- Most prices belong to a similar product, some only roughly alike. They are plausible for the kind of product; they do not say what this product cost.
- Exchanges, instalments, chat with a store, an AI shopping guide and importing orders from a mailbox are not included.
- County and city tax and clothing exemptions are not modelled.
- Compared with Shop: four public pages (0.77 of 1, pass mark 0.50) and the bag (0.66). Shop's checkout form, orders, parcels and returns were not seen: [evidence/layout/pages.md](evidence/layout/pages.md).

## License

Code and invented content: MIT, see [LICENSE](LICENSE). Product facts and pictures: CC BY 4.0, with the credits in [data/README.md](data/README.md) and in the footer of the page. Prices and ratings: facts from Amazon Reviews 2023, whose release states no license; see [data/README.md](data/README.md#prices-and-ratings).
