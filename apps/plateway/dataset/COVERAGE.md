# Plateway delivery dataset: coverage

Environment dataset coverage of the Plateway delivery dataset plateway-delivery-2025-2026, whole window. Not a Task history report: a Task reports its own selection after its first-session cutoff (dataset/as-of.cjs).

- Dataset: `plateway-delivery-2025-2026`; window 2025-01-01 to 2026-12-31 inclusive; time zone `America/New_York`; reference clock (the fixture clock) `2026-11-18T12:00:00-05:00`.
- Reproduce: `node dataset/generate.cjs --check`, then `node dataset/coverage.cjs --check` from `apps/plateway`. This file and `COVERAGE.json` are written by `dataset/coverage.cjs`.
- Counting: Every timestamp is ISO 8601 with its offset; each is converted to its calendar date in America/New_York before counting. No record is date-only. A date counts once however many records or sources fall on it. Records outside the window and invalid dates would be excluded and listed; there are none.
- Default seed and delivery dataset: `fixtures/minimal.json` and this dataset share the account and the catalog (equal at the fixture clock, checked by `tests/t26-dataset.test.cjs`) but have independent order histories. The fixture serves the business tests, the examples and the proposal's example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. The IDs overlap but name different orders: the fixture's `o-1` … `o-12` (and its `ol-`, `rf-` and `n-` IDs) are not the dataset's, and the proposal's example events name fixture IDs.

## Sources

| File | Role | Kind | Bytes | SHA-256 |
| --- | --- | --- | --- | --- |
| `dataset/base.json` | Seed at the window start 2025-01-01T00:00:00-05:00: the account, addresses, cards and zones, the six restaurants with their whole menu as the earliest observation of each shows it (prices and the dish set observed on archived store pages for four of them, carried back from 2026-12-08 for the other two; see "Catalog") and the listed restaurants as their list page shows them (see "Listed restaurants"); no orders. | mixed | 1226237 | `7a69a649f15dd84106a8862982b6cfb0692005f0b6cee83c0079e6bc454ec327` |
| `dataset/replay.json` | Every committed step in time order: the account holder's tool calls and Infra events, each with its time. | synthetic | 681642 | `554da9458755e97beb5c4d54cf981ab133e3a02ca011caeb23cd0813c30d7b1e` |
| `dataset/full.json` | Seed at 2027-01-01T00:00:00-05:00, the state after every step: all records of the window. | mixed | 1755528 | `3b00946493784aa23df62dcce866a3a112fe588a656b2c8990faa2791be7b594` |

`dataset/base.json` and `dataset/full.json` are mixed, not synthetic: both hold the observed catalogue (restaurants, streets, sections, names, descriptions with their text rewritten, prices, and for four restaurants the dish set over time) beside synthetic account and order records. `dataset/replay.json` holds only steps the App wrote during the replay, so it is synthetic throughout, although the menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, restaurant.hours_changed and restaurant.rating_changed steps among them carry observed values.

Method: `dataset/restaurants.json` (`4d22650ea450af71…`), `dataset/options.json` (`773a1aabb75e9c45…`), `dev/catalogue.cjs` (`1d18d1c2aca89abb…`), `dataset/lib.cjs` (`d18e8b9fbff4a914…`), `dataset/feedback.cjs` (`e02816cd9e1dfaa7…`), `dataset/observed.cjs` (`8926a85e6bd91a06…`), `dataset/generate.cjs` (`a66002bb5af8a696…`), `dataset/as-of.cjs` (`04d6d6aca7363c98…`), `dataset/coverage.cjs` (`855fcc76da289abc…`); full hashes in `COVERAGE.json`.

## Record kinds, IDs and date fields

| Kind | Source | Records at | Stable ID | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| order | `dataset/full.json` | `orders[]` | `orders[].id` | placed_at | 195 | 190 | 2025-01-01 | 2026-12-31 |
| order_line | `dataset/full.json` | `orders[].lines[]` | `orders[].lines[].id` | placed_at of the parent order | 532 | 190 | 2025-01-01 | 2026-12-31 |
| refund | `dataset/full.json` | `orders[].refunds[]` | `orders[].refunds[].id` | at | 25 | 25 | 2025-01-06 | 2026-11-16 |
| rating | `dataset/full.json` | `orders[].rating` | `<order id>/rating` | rating.at | 82 | 80 | 2025-01-01 | 2026-12-31 |
| line_report | `dataset/full.json` | `orders[].lines[].report` | `<line id>/report` | report.at | 9 | 9 | 2025-03-01 | 2026-11-01 |
| notice | `dataset/full.json` | `notices[]` | `notices[].id` | at | 611 | 193 | 2025-01-01 | 2026-12-31 |
| replay_step | `dataset/replay.json` | `steps[]` | `steps[].id` | at | 4160 | 242 | 2025-01-01 | 2026-12-31 |

Excluded from date counts:

- restaurants[] and dishes[] in dataset/full.json (3337): Catalog records describe the menu as it stands and carry no occurrence date; their dated changes are the replay steps menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, menu_item.availability_changed, restaurant.hours_changed, restaurant.rating_changed and restaurant.status_changed. Their real, synthetic and mixed fields are listed under "Catalog" and "Listed restaurants" below.
- holder, zones[], addresses[] and cards[] in dataset/full.json (25): Account rows with no occurrence date.
- dataset/base.json (0): Holds only the account and catalog at the window start; no dated records.
- Invalid dates: 0; records outside the window: 0.

## Totals

- Dated records in `dataset/full.json`: 1454 (195 orders, 532 order lines, 25 refunds, 82 ratings, 9 line reports, 611 notices). App records (`plugin.records`: restaurants, dishes and orders): 12040.
- Replay steps in `dataset/replay.json`: 4160.
- Coverage figure: **215** distinct dates. Counted over the records loaded into the App (dataset/full.json), which Agents and Infra read back. The global count over both sources adds 27 days on which the replay log holds only 2314 menu or restaurant events and 5 cart edits; those days have no App record. Per source: `dataset/full.json` 215, `dataset/replay.json` 242; global deduplicated count over both sources: 242.
- Earliest date 2025-01-01, latest date 2026-12-31. Months without orders: none.

## Real and synthetic

- Real 0, synthetic 1454, mixed 0. Every dated record and step is synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed. The catalog they order from is mixed: see "Catalog" and "Listed restaurants", and "Real share by record kind and month" for the share of catalog values that are observed in each month.

| Partition | From | To | Records | Replay steps |
| --- | --- | --- | --- | --- |
| synthetic, dated before the reference clock | 2025-01-01T00:00:00-05:00 | 2026-11-18T12:00:00-05:00 | 1360 | 4059 |
| synthetic, dated at or after the reference clock: generated, never observed | 2026-11-18T12:00:00-05:00 | 2027-01-01T00:00:00-05:00 | 94 | 101 |

## Catalog: the six whole menus

- Observed: `dataset/menus.json`, the six restaurants' menus as their public store pages showed them on 2026-12-08 (America/New_York). Method: One delivery area's six public store pages were saved by hand in a signed-out session with a delivery address set, as an HTTP archive, on 2026-12-08 (no crawler). Each menu was read from the store page's own page data (the structured-data block lists at most 91 dishes, so the page data's full menu was used; every dish the structured data lists is in it with the same price). The store's popularity section and its repeats were dropped. Names and sections are the page's, with runs of white space written as one space, as a browser shows them. A street is the street line of the page's printed address, without the other business's name that r-4's page prints before it. Chinese text that repeats the English in eight descriptions was left out, and so was a sentence about the page's picture in six. Every description was then rewritten as "text_policy" says; a restaurant's "about" is in our own words too. Reviews were not read. The raw pages stay off the repository.
- Text policy: descriptions rewritten. Every description was written for this package from the facts of the collected one: ingredients, product brands, sides, choices, counts, sizes, cooking, spice level, dietary words and warnings. The facts are the page's and the wording is not, so no description is a quotation. A text names a choice only where the App has that choice: one the page offers without naming it, and a larger size or pack whose price the page does not print, are left out. Only a text that is nothing but a bare fact, such as a size, a count, "Vegan." or a drink with its brand and volume, can read the same as the page's. Names, sections, prices and dates are as collected. The texts of one dish on different dates differ where their facts or words did; texts that differed only in white space, punctuation, case or a word without a fact can be the same here.
- Archive SHA-256: `e7bb5b65be90b6fec39d1e63664432fb739ceeb1a9442bc910b86fbb83a59449`. SHA-256 of the private HTTP archive the six store pages were read from; the archive itself is not in the repository.
- Dishes: 1203 records, all mixed. Real: section, name, description, price_cents, price_with_plus, listed. Mixed: option_groups, available (listed follows the archived copies for the four restaurants that have them, through menu_item.listing_changed, and is carried back from 2026-12-08 for the other two; available, the sold-out mark, is synthetic throughout, because no page or copy marks any dish sold out. It carries the 8 scenario steps, the one dish a scenario starts sold out, and the dishes whose page or copy shows no price and does not call them free; those can't be ordered, and the App's pages say "Price unavailable" for them, not that they are sold out.). Synthetic: id, allergens. 213 dishes had no description on the page or copy that gives them (86 of the 957 on the 2026-12-08 pages). Each dish is a mixed record: its section, name, price and place on the menu are the observed ones (with the exceptions for prices below), its description holds the facts the page gives, in this package's own words (text rewritten), and its choices are the ones its printed words name (see "The choices of a dish"); its ID, sold-out mark and allergen declarations are synthetic. The declarations are read off every name and description the dish carries in the window (dev/catalogue.cjs), are test data and not the restaurant's, as the dish window says, and use the nine allergens of schemas/seed.schema.json; that list has crustacean shellfish but no molluscs, so a dish of squid, clam, conch, oyster or scallop alone declares neither. Not every price is one the governing page prints. Three kinds are not: the 4 dishes a page shows without a price, which hold 0 cents; the 17 dishes a page prices only in a two-for offer, from which the single price is derived; and the 39 prices that only a page with Pickup chosen shows, which count as derived too. Before a restaurant's first page every price is carried back from that page. dataset/as-of.cjs names every price of the three kinds that stands at the instant asked, under "catalog_exceptions", and the sentence on the App's pages says the same. A dish whose page showed no description has none in the data either: the tools return null and the App's pages show nothing in its place. 957 records come from the 2026-12-08 pages and 246 from the archived copies alone, listed under "Dishes withdrawn before 2026-12-08". The synthetic order history and the dataset order only the 48 dishes that carry the scenario roles, and only on dates when the governing observation lists them.
- Earlier prices: 1070 price changes, 1065 observed between two neighbouring observations and 5 derived; 551 dishes carry an earlier price at the window start. For r-1, r-2, r-4, r-6 the earlier prices come from the archived copies: each copy gives the price of the dishes it lists from its own date, and the 1070 changes between observations are the differences between two neighbouring observations of the same dish, dated by the change-date rule. 1065 of them are observed, because both observations print the price, and 5 are derived, because one of the two shows the dish only in a two-for offer or only with Pickup chosen. The date itself is inferred, not observed: no source says on which day the price moved. Before a restaurant's first observation its first observed price is carried back and is assumed, not observed. For the other 2 restaurants the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read. Their prices hold for the whole window. No price in the data is invented. The derived changes: 2026-02-15 mi-431 (r-4) $4.50 to $5.00; 2026-02-15 mi-432 (r-4) $4.50 to $5.00; 2026-02-15 mi-433 (r-4) $4.50 to $5.00; 2026-02-28 mi-155 (r-2) $42.95 to $59.95; 2026-07-22 mi-155 (r-2) $59.95 to $61.95.
- People: The account holder, addresses, cards, orders, couriers and every person are synthetic (anonymised); the pages' reviews were not read.

| Restaurant | Street | Cuisines | Price level | Saved page | Collected | Represents | Dishes | Withdrawn before it | Sections | Dropped | Real | Mixed | Synthetic | Rating | Hours |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| r-1 Little Mint: Thai Kitchen | 74 5th Ave, New York, NY | thai | $$ | `src-r1-2026-12-08` https://www.doordash.com/store/little-mint:-thai-kitchen-new-york-1469628/104700394/ | 2026-12-08T22:53:06-05:00 | 2026-12-08 | 58 | 80 | 15 | Most Ordered (12 repeats) | name, street, city, state, cuisines, price_level, about, rating, hours, menu | none | id, delivery_fee_cents, prep_minutes, zones, status | 4.5 from 3749 ratings, as shown | the order hours of the observation governing each instant |
| r-2 Dim Sum Palace | 334 W 46th St, New York, NY | chinese, noodles | $$ | `src-r2-2026-12-08` https://www.doordash.com/store/dim-sum-palace-new-york-2326476/86672601/ | 2026-12-08T22:56:09-05:00 | 2026-12-08 | 242 | 71 | 16 | Most Ordered (12 repeats) | name, street, city, state, cuisines, price_level, about, rating, hours, menu | none | id, delivery_fee_cents, prep_minutes, zones, status | 4.6 from 3136 ratings, as shown | the order hours of the observation governing each instant |
| r-3 The Gyro Project | 591 1st Ave, New York, NY | comfort food, greek | $$ | `src-r3-2026-12-08` https://www.doordash.com/store/the-gyro-project-new-york-39588645/97636555/ | 2026-12-08T22:56:43-05:00 | 2026-12-08 | 65 | 0 | 10 | Most Ordered (12 repeats) | name, street, city, state, cuisines, price_level, about, rating, hours, menu | none | id, delivery_fee_cents, prep_minutes, zones, status | unrated: the page showed "0 ratings", so the App shows no rating and ranks the store last under Rating | the order hours of the observation governing each instant |
| r-4 Maya Taqueria | 115 Avenue A Frnt 1, New York, NY | mexican, tacos, burritos | $$ | `src-r4-2026-12-08` https://www.doordash.com/store/24807364/ | 2026-12-08T22:57:14-05:00 | 2026-12-08 | 85 | 23 | 18 | Most Ordered (12 repeats) | name, street, city, state, cuisines, price_level, about, rating, hours, menu | none | id, delivery_fee_cents, prep_minutes, zones, status | 4.6 from 3003 ratings, as shown | the order hours of the observation governing each instant |
| r-5 NY Bakery and Desserts | 1204 Broadway, New York, NY | american, bakery, dessert | $$ | `src-r5-2026-12-08` https://www.doordash.com/store/ny-bakery-and-desserts-new-york-33983143/128089546/ | 2026-12-08T22:57:29-05:00 | 2026-12-08 | 181 | 0 | 15 | Most Ordered (12 repeats) | name, street, city, state, cuisines, price_level, about, rating, hours, menu | none | id, delivery_fee_cents, prep_minutes, zones, status | 4.2 from 203 ratings, as shown | the order hours of the observation governing each instant |
| r-6 Dhaba Indian Cuisine | 108 Lexington Ave, New York, NY | healthy, vegetarian, indian | $$ | `src-r6-2026-12-08` https://www.doordash.com/store/dhaba-indian-cuisine-new-york-10927/121207642/ | 2026-12-08T22:57:44-05:00 | 2026-12-08 | 326 | 72 | 46 | Most Ordered (12 repeats) | name, street, city, state, cuisines, price_level, about, rating, hours, menu | none | id, delivery_fee_cents, prep_minutes, zones, status | 4.5 from 9129 ratings, as shown | the order hours of the observation governing each instant |

Why each remaining field of a restaurant is synthetic: id: the App's own number; delivery_fee_cents: the $0 the pages print to a visitor who is not signed in, not counted as a published fee, as the next sentences say; prep_minutes: the pages show a delivery estimate for the address, not a preparation time; zones: the App's delivery zones and estimates; status: the App's state; a scenario pauses a restaurant for an invented reason. The delivery fee is $0: every saved page and card of these restaurants prints “$0 delivery fee” to a visitor who is not signed in (the store pages and the search results add “first order”), so the App charges none. Other stores do show a fee: cards of searches near another address read from $0.49 to $4.99, and the saved checkout of another store, signed in, shows $0.49. The header of every archived copy reads “$0 delivery fee, first order” as well. What was searched for one, in the saved traffic of the two signed-out sessions of 2026-12-08 that the six store pages were read from: the fee line in the header of each store page, every store card that carries a delivery-fee text, and the logging record of each card, which repeats the text with its amount. The sessions hold 1,154 store cards of 330 different stores, and each of these stores has a card with such a text: 243 stores the first-order offer and 135 stores “$0 delivery fee” with no word of an offer, 48 of them both, on different cards: 339 of the 350 search cards show the offer, among them all 133 of the 92 restaurants that the App has, and none of the 804 cards of the home pages does. The 4,714 cards of the archived list pages all read “$0 delivery fee” alone. The amount logged with every card is 0. The only other fee text on a page is the title of a row of the home page, “Under $1 delivery fee”, a heading and not a store's fee. The amounts $0.99, $1.99 and $2.99 occur only in an example feed, with dates of February 2024, inside one script file of the website that both sessions loaded, and belong to no card. The sessions don't say which of the two texts, the one with an offer or the one without, is a store's standard fee, so `delivery_fee_cents` is marked synthetic and the real-share table counts no delivery fee as real in any month. The service fee is published as a rule without amounts: 15% of the subtotal for most restaurant orders on 17 of the 18 archived copies (r-6's of 2025-12-20 prints no rate), of 16 dates from 2025-05-14 to 2026-06-01, and 17% on 2026-12-08; the page says a flat minimum applies on small orders and a flat maximum on large ones, and publishes neither amount, nor the amount or the threshold of the small-order fee it says may apply. The App charges the rate the governing observation publishes: 15% of the subtotal up to 2026-09-19 and 17% from that day (src/pricing.cjs, SERVICE_PERCENT and SERVICE_PERCENT_FROM; the later rate belongs to the city of the delivery address and stands in its zone as service_fee_percent, and a zone without one stays at 15%). 17 of the 18 archived copies print a rate, and all of them 15% (r-6's of 2025-12-20 prints no rate); the 2026-12-08 pages publish 17%. Pages of other New York stores bring the two closer: the newest one with 15% is of 2026-09-13 (Chelsea Square Restaurant) and the oldest one with 17% of 2026-09-26 (Chirping Chicken), so the rate changes once, on the day the change-date rule puts between these two, at 06:00. Every order of the window is charged the rate the App holds on its own day. The share tables count the rate store by store, and not as real or filled where the store's governing page shows the other rate. In the other cities the pages from October 2026 on print 15%, or, for Philadelphia and Denver, no page was found and 15% is taken; see "Charges and tax by city". The approved plan fixes a simulated 12% (proposals/environment/plateway-delivery.md, line 20); the change is recorded under "Changed work". The smallest service fee is $2.55, the amount of the saved checkout of a $5.29 cart. The pages say a flat maximum may apply on larger subtotals and publish no amount, so no maximum is modelled: the App charges the published rate of the subtotal however large the order. The App charges no small-order fee: the pages say that one may apply and print no amount or threshold, and the saved checkout of a $5.29 cart charges none. The pages publish no tax rate either: the App charges the rate that the state and city revenue offices publish for prepared food in the city of the delivery address, on the dishes and the service fee, the base that the same saved checkout fits. Only the zone z-9, which nobody delivers to, holds an invented 8%. Orders, rejections, pauses, reports and ratings by the account holder are invented and say nothing about the real restaurants. The prices of the dishes have their own exceptions, named with the dishes above. The notes on each observed dish (a choice or a sentence left out, Chinese text that repeats the English left out, prices shown as offers) are in `dataset/menus.json`.

### The choices of a dish

The saved store pages hold no option lists; a dish's printed name or description can name what a customer chooses. All 957 dishes on sale were read. 71 of them have a choice in the App, 73 groups with 205 options, exactly the choices that the printed words name: 64 groups ask for one, 9 are an extra that may be left out. An option costs extra only where the page prints the price: Chips & Pico De Gallo, Party Size +$11.24; Chips & Guacamole, Party size +$10.99; Belgian Chocolate Covered Strawberries, A box to share +$14.90; Belgian Chocolate Covered Strawberries, A box to share +$14.90; the extra is the difference between two prices on the same page. 17 dishes name a size or a pack without its price; the App offers no choice there, because "+$0" would be a price that no page prints. For 36 more no choice is offered, for 30 of them because the page doesn't name what can be chosen, and their descriptions in the App promise none. dataset/options.json lists every dish of these kinds with its reason. The allergen notes of the options are test data, like those of the dishes. A dish has the same choices in the whole window, the ones of the 2026-12-08 page; no text of an older copy promises a choice that the App does not have.

### Descriptions of another dish

7 dishes. DoorDash's own pages of 2026-12-08 print under these dishes the description of another dish of the same restaurant, character for character. The App keeps what the page prints; the row of each dish in dataset/menus.json says so in its notes.

| Dish | Restaurant | Section | Name | The page prints the text of | In the App, in our own words |
| --- | --- | --- | --- | --- | --- |
| mi-480 | r-5 | Cake and Cheesecake Slices | Godiva Chocolate Cheesecake Slice (Gluten-Free) | Belgian Chocolate Mousse Cake Slice | Dense chocolate cake layered with Belgian chocolate mousse, plus whipped cream. |
| mi-525 | r-5 | Pastries and Doughnuts | Oreo Cookies & Cream Donut | Chocolate Sprinkle Donut | Doughnuts fried until golden, with sprinkles on a chocolate topping. |
| mi-538 | r-5 | Whole Cakes | Whole Walnut Carrot Cake | Whole Strawberry Shortcake | A light cake with strawberry and a creamy finish. |
| mi-539 | r-5 | Whole Cakes | Whole Triple Chocolate Cake | Whole Strawberry Shortcake | A light cake with strawberry and a creamy finish. |
| mi-540 | r-5 | Whole Cakes | Whole Dubai Chocolate Cheesecake | Whole Strawberry Shortcake | A light cake with strawberry and a creamy finish. |
| mi-542 | r-5 | Whole Cakes | Whole Funfetti Buttercream Cake | Whole Oreo Cookies and Cream Cake | Whole cake based on Oreo cookies with a creamy filling. |
| mi-577 | r-5 | Gluten Free Sweets | Godiva Chocolate Cheesecake Slice (Gluten-Free) | Belgian Chocolate Mousse Cake Slice | Dense chocolate cake layered with Belgian chocolate mousse, plus whipped cream. |

### Prices the page did not show

4 dishes. These dishes showed no price on the page or the archived copies that give them, and the catalogue records 0 cents. The set is read from every observation, not from the 2026-12-08 pages alone. A price no observation shows is no observed value, so it counts as neither observed nor inferred in any month, and a dish is sold at $0.00 only where the page or copy itself calls it free.

| Dish | Restaurant | Section | Name | Shown without a price on | On the 2026-12-08 menu | Available in the App | What the App does |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mi-461 | r-4 | Free Condiments! | ¡Homemade Salsa! | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01, 2026-06-01, 2026-12-08 | yes | yes | kept available at $0.00: the section it sits in is named "Free Condiments!", so the page itself says the dish is free |
| mi-462 | r-4 | Free Condiments! | Plastic Utensils and Napkins | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01, 2026-06-01, 2026-12-08 | yes | yes | kept available at $0.00: the section it sits in is named "Free Condiments!", so the page itself says the dish is free |
| mi-882 | r-6 | Sides | OLC | 2026-12-08 | yes | no | marked unavailable: the page gives this dish no price and does not say it is free, so the App refuses it like any unavailable dish |
| mi-1167 | r-1 | Catering - Utensils | Utensil | 2026-02-22 | no | no | marked unavailable: the archived copy that shows it gives this dish no price and does not say it is free, so the App refuses it like any unavailable dish |

11 more dishes have a price of another kind. DoorDash prints the price of these dishes with a plus: 8 of the whole menus, on the pages of 2026-12-08, and 3 of Bonchon Korean Fried Chicken (r-2257), on its own page of 2026-02-22. It is the price before options, and the pages print no price for these options. The App shows the plus too, offers none of the options and charges the printed price. The amount counts as real, because the page prints it.

| Dish | Restaurant | Section | Name | Price as printed |
| --- | --- | --- | --- | --- |
| mi-359 | r-3 | Entrees. | Greek Club Sandwich | $19.95+ |
| mi-36 | r-6 | Lassi | Mango Lassi | $7.26+ |
| mi-912 | r-6 | Lassi | Rose Lassi | $7.26+ |
| mi-913 | r-6 | Lassi | Strawberry Lassi | $7.26+ |
| mi-914 | r-6 | Lassi | Salty Lassi | $7.26+ |
| mi-915 | r-6 | Lassi | Sweet Lassi | $7.26+ |
| mi-923 | r-6 | Non Alcoholic Beverages | Sparkling Saratoga Water | $5.06+ |
| mi-925 | r-6 | Non Alcoholic Beverages | Still Saratoga Water | $5.06+ |
| mi-2257-1 | r-2257 | Popular items | Wings | $23.99+ |
| mi-2257-2 | r-2257 | Popular items | Mixed | $23.99+ |
| mi-2257-3 | r-2257 | Popular items | Boneless | $23.99+ |

### Prices seen only with Pickup chosen

39 dish records on 2 copies. The App only delivers, and a page seen with Pickup chosen can print another price than the same page with Delivery chosen. Where such a copy is the only one that shows a dish at a price, its menu was seen with Pickup chosen: the dish, its section and its place on the menu are still what the store's page lists, and they count as real or filled like any other, but the price has no delivery page behind it. The App holds it, its row in dataset/menus.json says so, and the share tables count it as derived in every month the copy governs, in neither the real nor the filled, the observed nor the inferred part.

| Shown on | Saved page | Dish | Restaurant | Section | Name | Price the App holds | Nearest page with Delivery chosen that lists it |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-11-01 | `src-r4-2025-11-01` | mi-1084 | r-4 | Appetizers | Homemade Chicken Pozole Soup | $7.25 | none |
| 2025-11-01 | `src-r4-2025-11-01` | mi-1085 | r-4 | Appetizers | Homemade Corn Chowder Soup | $7.25 | none |
| 2025-11-01 | `src-r4-2025-11-01` | mi-1086 | r-4 | Sides | Homemade Chicken Pozole Soup | $7.25 | none |
| 2025-11-01 | `src-r4-2025-11-01` | mi-1087 | r-4 | Sides | Homemade Corn Chowder Soup | $7.25 | none |
| 2025-11-01 | `src-r4-2025-11-01` | mi-1088 | r-4 | Homemade Soups | Homemade Corn Chowder Soup | $7.25 | none |
| 2025-11-01 | `src-r4-2025-11-01` | mi-1089 | r-4 | Homemade Soups | Homemade Chicken Pozole Soup | $7.25 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-155 | r-2 | Chefs Signature Dishes | Dried Squid & Clam & Scallop | $59.95 | 2026-02-22: $42.95 |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1168 | r-2 | Lunch Special | Beef Chow Fun (Lunch) | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1169 | r-2 | Lunch Special | Beef W. Broccoli (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1170 | r-2 | Lunch Special | Chicken W. Broccoli (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1171 | r-2 | Lunch Special | Chicken Lo Mein (Lunch) | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1172 | r-2 | Lunch Special | Ma Po Tofu W. Pork (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1173 | r-2 | Lunch Special | Kung Pao Chicken (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1174 | r-2 | Lunch Special | Chicken W. Garlic Sauce | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1175 | r-2 | Lunch Special | Chicken W. Black Bean Sauce (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1176 | r-2 | Lunch Special | Pepper Steak (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1177 | r-2 | Lunch Special | Beef W. String Bean (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1178 | r-2 | Lunch Special | Beef W. Ginger & Scallion (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1179 | r-2 | Lunch Special | Szechuan Style Beef Stew (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1180 | r-2 | Lunch Special | Peking Pork Chop (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1181 | r-2 | Lunch Special | Sliced Pork W. Lotus Root & Celery (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1182 | r-2 | Lunch Special | Pork W. Garlic Sauce (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1183 | r-2 | Lunch Special | String Beans W. Pork (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1184 | r-2 | Lunch Special | Eggplant W. Garlic Sauce (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1185 | r-2 | Lunch Special | Baby Bok Choy W. Mushroom (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1186 | r-2 | Lunch Special | Sauteed Mixed Vegetables (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1187 | r-2 | Lunch Special | Sauteed Baby Shrimp & Chicken (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1188 | r-2 | Lunch Special | Scrambled Egg W. Baby Shrimp (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1189 | r-2 | Lunch Special | Fish Fillet W. Tofu (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1190 | r-2 | Lunch Special | Fish Fillet W. Sweet & Sour Sauce (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1191 | r-2 | Lunch Special | Sliced Pork W. Bitter Melon (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1192 | r-2 | Lunch Special | Scrambled Egg W. Tomato (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1193 | r-2 | Lunch Special | Young Chow Fried Rice (Lunch) | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1194 | r-2 | Lunch Special | Minced Beef Fried Rice (Lunch) | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1195 | r-2 | Lunch Special | Soy Sauce Stir Fried Noodles | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1196 | r-2 | Lunch Special | Singapore Rice Noodles (Lunch) | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1197 | r-2 | Lunch Special | Shrimp Stir Fried Instant Noodles (Lunch) | $15.95 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1198 | r-2 | Lunch Special | General Tso Chicken (Lunch) | $14.50 | none |
| 2026-03-06 | `src-r2-2026-03-06` | mi-1199 | r-2 | Lunch Special | Chicken W. Sweet & Sour Sauce | $14.50 | none |

### Unit prices derived from a two-for offer

20 dish records of 17 dishes, on 4 pages and copies. On these pages the dish carries no single price of its own: the page prices it only as a two-for offer, and the App holds the single price that offer implies. The page publishes the offer, not this amount, so the share tables count such a unit price as derived in every month the observation showing the offer governs, in neither the observed nor the inferred part, and the footer of the Plateway page says so.

| Shown on | Saved page | Dish | Restaurant | Section | Name | Single price the App holds |
| --- | --- | --- | --- | --- | --- | --- |
| 2025-10-19 | `src-r2-2025-10-19` | mi-101 | r-2 | Dim Sum | Bbq Pork Buns(3) | $8.50 |
| 2025-10-19 | `src-r2-2025-10-19` | mi-103 | r-2 | Dim Sum | Shumai(Shrimp&Pork)(4) | $8.50 |
| 2025-10-19 | `src-r2-2025-10-19` | mi-99 | r-2 | Dim Sum | Pork Soup Dumpling (6) | $12.95 |
| 2025-12-24 | `src-r2-2025-12-24` | mi-101 | r-2 | Dim Sum | Bbq Pork Buns(3) | $8.50 |
| 2025-12-24 | `src-r2-2025-12-24` | mi-103 | r-2 | Dim Sum | Shumai(Shrimp&Pork)(4) | $8.50 |
| 2025-12-24 | `src-r2-2025-12-24` | mi-99 | r-2 | Dim Sum | Pork Soup Dumpling (6) | $12.95 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-401 | r-4 | Appetizers | Homemade Chicken Tortilla Soup | $7.25 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-412 | r-4 | Birria | Birria Taco | $5.75 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-426 | r-4 | Tacos | Fish Taco | $6.25 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-431 | r-4 | Handmade Tamales | Queso en Rajas Tamale | $5.00 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-432 | r-4 | Handmade Tamales | Pollo Verde Tamale | $5.00 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-433 | r-4 | Handmade Tamales | Pollo Mole Tamale | $5.00 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-438 | r-4 | Homemade Soups | Homemade Chicken Tortilla Soup | $7.25 |
| 2026-06-01 | `src-r4-2026-06-01` | mi-450 | r-4 | Sides | Homemade Chicken Tortilla Soup | $7.25 |
| 2026-12-08 | `src-r3-2026-12-08` | mi-16 | r-3 | Small Plates. | Hummus Dip | $7.95 |
| 2026-12-08 | `src-r3-2026-12-08` | mi-331 | r-3 | Small Plates. | Protein Side | $2.00 |
| 2026-12-08 | `src-r3-2026-12-08` | mi-332 | r-3 | Small Plates. | Lemon Potatoes | $9.95 |
| 2026-12-08 | `src-r3-2026-12-08` | mi-345 | r-3 | Small Plates. | Dip Sampler* | $15.95 |
| 2026-12-08 | `src-r3-2026-12-08` | mi-348 | r-3 | Fry Bar. | Classic Fries | $9.95 |
| 2026-12-08 | `src-r3-2026-12-08` | mi-350 | r-3 | Soups | Chicken Avgolemono | $10.95 |

### Earlier observations

Earlier copies of four of the store pages were taken from the Internet Archive (eighteen copies in all) (raw snapshots retrieved on 2026-12-09 and 2026-12-12; no crawler) and read the same way: the full menu from the page's own page data, the popularity section dropped, names as printed, the descriptions rewritten, reviews not read. Each copy is cited under "sources" by its address in the archive, with the SHA-256 of the raw file, which stays off the repository, and the date that copy was retrieved. "order_type_shown" says whether the page was seen with Delivery or with Pickup chosen; where a Pickup page is the only one that shows a dish at a price, the row says so in its notes. Its rows are the dishes and prices as that page showed them on its date; a row's "december" holds at most one index in "dishes", the 2026-12-08 dish it is the same dish as. The matching is one to one: every row and every December dish is used at most once. It runs in two passes over the December dishes in the page's own order, the first pass pairing a dish with the first unused row that has the same section and the same name, the second pairing each dish still unpaired with the first unused row of the same name in any section; within a pass the first unused row in the archived page's own order wins. It compares the names as the pages print them, without regard to capitals, kinds of quotation marks and extra white space. A row with no index was on the archived page and is not on the December page; a December dish no row holds was not on that archived page. Change-date rule: A value that two consecutive observations of a restaurant show differently is taken to change on the day halfway between the two observation dates (the earlier of the two middle days when the gap is an odd number of days), and never on or before the earlier observation's own date, so for observations on adjacent days on the later day, at 06:00 New York time; before a restaurant's first observation its first observed values are carried back.

Four of the six restaurants have an earlier copy: r-1, r-2, r-4, r-6, with 18 copies between them. For the other 2, the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read.

The Internet Archive index was searched for each of the six store pages in the two URL forms the archive keeps apart, the store-name form (the page slug ending in the store id) and the bare store-id form, on 2026-12-09 and in two passes on 2026-12-12. Each query asked for every capture of that form between 2025-01-01 and 2026-12-31 with status 200 and type text/html, one per distinct digest. Every form of every store has been answered: r-1, r-2, r-4 and r-6 have captures inside the window, r-3 and r-5 have none under either form. In the first pass of 2026-12-12 four queries were first answered with a server error; three of them were asked again and answered, and the fourth rests on its answer of 2026-12-09. The second pass asked only for one form of r-6, which had not been answered before. 27 copies were fetched in all, 5 on 2026-12-09 and 22 on 2026-12-12, and every one of them carried a full menu in its page data, so no copy is recorded as searched and empty. 18 are read here and 9 were read and not used; they are listed with their SHA-256 and the reason in dataset/COVERAGE.json ("not_used"). One is an earlier capture of r-2 from 2025-10-19: it represents the same date as the later copy that is used, its menu differs from it by one dish, and a date is observed once. The other 8 are of r-6 (2025-10-24, 2025-10-28, 2025-10-30, 2025-12-22, 2025-12-26, 2025-12-28, 2025-12-30, 2026-01-02). They show the store's page with Pickup chosen, and at this store the pickup prices are lower: each price on the delivery copy of 2025-10-19 or 2025-12-20 is 10% above the same dish's price on them. Plateway only delivers, so a pickup price is not a price it would show, and these copies are left out whole rather than read for some fields and not for others. Their menus are those of the two delivery copies, except that the one of 2026-01-02 no longer lists six dishes and describes three drinks in other words. So no copy used here shows r-6 in 2026-01. Five of the copies that are used show the page with Pickup chosen too (r-2 of 2025-10-19, 2025-10-20 and 2026-03-06 and r-4 of 2025-10-28 and 2025-11-01). Their menus, sections, hours and ratings are read like those of every other copy. Of the 927 dish rows on them, 888 have the price that the nearest page with Delivery chosen gives the same dish, 1 has another, and 38 are of dishes that no page with Delivery chosen lists. The last two kinds count as derived, not as real: see "Prices seen only with Pickup chosen". Three more captures the index lists were not fetched, because each was taken within seconds of a copy that was. The index writes its times in UTC, so a capture of an evening in New York is listed there under the next day.

| Restaurant | Saved copy | Represents | Retrieved | SHA-256 of the raw copy | Dishes | Listed with the same price | Listed with another price | Not listed | Not on the later menu | Changes against the next observation (rises, falls), dated | Dishes that left, joined the menu at that date | Rating | Hours that differ from the App |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| r-1 Little Mint: Thai Kitchen | `src-r1-2025-05-14` https://web.archive.org/web/20250514062203/https://www.doordash.com/store/little-mint:-thai-kitchen-new-york-1469628/ | 2025-05-14 | 2026-12-12 | `439cbe1e51620977adac125202c796df454a5a87cf437f05ef4d1a25b84a2fbb` | 88 | 9 | 29 | 20 | 50 | 40 (34, 6) 2025-10-03, before the 2026-02-22 observation | 35, 41 | 4.5 from 2263 ratings | wed |
| r-6 Dhaba Indian Cuisine | `src-r6-2025-07-11` https://web.archive.org/web/20250712013559/https://www.doordash.com/store/dhaba-indian-cuisine-new-york-10927/ | 2025-07-11 | 2026-12-09 | `9c6251f993b7a7518b8c911f25c404e79c4818662167850a9e2204b3b2518e01` | 285 | 0 | 255 | 71 | 30 | 260 (260, 0) 2025-08-30, before the 2025-10-19 observation | 24, 17 | 4.5 from 8125 ratings | mon, tue, wed, thu, fri, sat, sun |
| r-4 Maya Taqueria | `src-r4-2025-10-17` https://web.archive.org/web/20251017083023/https://www.doordash.com/store/maya-taqueria-new-york-24807364/ | 2025-10-17 | 2026-12-09 | `4843b770a43be6603e34a205d2982e5a4744b523c3dcf8a4177983a8c844ea6b` | 80 | 35 | 32 | 18 | 13 | 0 (0, 0) 2025-10-20, before the 2025-10-24 observation | 0, 0 | 4.7 from 1099 ratings | thu, fri, sat, sun |
| r-2 Dim Sum Palace | `src-r2-2025-10-18` https://web.archive.org/web/20251018105438/https://www.doordash.com/store/2326476?src=yp | 2025-10-18 | 2026-12-12 | `3e65383e1cc585420cab282c1e266a0c7504ad749237be4eca4cab54ec3ca50e` | 244 | 47 | 182 | 13 | 15 | 0 (0, 0) 2025-10-19, before the 2025-10-19 observation | 1, 1 | 4.6 from 1772 ratings | none |
| r-2 Dim Sum Palace | `src-r2-2025-10-19` https://web.archive.org/web/20251020012533/https://www.doordash.com/store/2326476?src=yp&pickup=true&tracking_id=3f15c0a3-aef2-40d3-9414-4a3204e08df0 | 2025-10-19 | 2026-12-12 | `32c0dc9ed895bb6a83e2cecae7a9498e18625af6c5eb6d4a595430ad2d720d1b` | 244 | 47 | 182 | 13 | 15 | 0 (0, 0) 2025-10-20, before the 2025-10-20 observation | 1, 0 | 4.6 from 1777 ratings | none |
| r-6 Dhaba Indian Cuisine | `src-r6-2025-10-19` https://web.archive.org/web/20251020015757/https://www.doordash.com/store/10927?src=yp | 2025-10-19 | 2026-12-12 | `cc0b9c81d35a8cea44f24652a9a0f06bbf54625aed143a64be15e2d39f66ead9` | 278 | 0 | 254 | 72 | 24 | 258 (0, 258) 2025-11-19, before the 2025-12-20 observation | 20, 46 | 4.5 from 8398 ratings | mon, tue, wed, thu, fri, sat, sun |
| r-2 Dim Sum Palace | `src-r2-2025-10-20` https://web.archive.org/web/20251020114110/https://www.doordash.com/store/2326476?src=yp&pickup=true&tracking_id=56d37afd-2c96-4197-82d4-2b59e27154fa | 2025-10-20 | 2026-12-12 | `d56c341ae0064d54069a2c74b8aa27b3e8459f7f3ae61161fc94a9023b69fc81` | 243 | 47 | 181 | 14 | 15 | 2 (1, 1) 2025-11-21, before the 2025-12-24 observation | 2, 30 | 4.6 from 1777 ratings | none |
| r-4 Maya Taqueria | `src-r4-2025-10-24` https://web.archive.org/web/20251025034353/https://www.doordash.com/store/24807364?src=yp | 2025-10-24 | 2026-12-12 | `b31f9e1fe8ed5105191843bfb76d6b8fcf8673e68d369cc2aff2c7eb1f87d4f4` | 80 | 35 | 32 | 18 | 13 | 0 (0, 0) 2025-10-26, before the 2025-10-28 observation | 0, 0 | 4.6 from 1176 ratings | thu, fri, sat, sun |
| r-4 Maya Taqueria | `src-r4-2025-10-28` https://web.archive.org/web/20251028143630/https://www.doordash.com/store/24807364?src=yp&pickup=true&tracking_id=5fdc306b-b65e-4a1d-9417-3b1d89a69fb1 | 2025-10-28 | 2026-12-12 | `2acb80a5e5a477735584fb47d14168568054ce5b9210fbe100cb911e1b48eb2d` | 80 | 35 | 32 | 18 | 13 | 0 (0, 0) 2025-10-30, before the 2025-11-01 observation | 9, 9 | 4.6 from 1194 ratings | thu, fri, sat, sun |
| r-4 Maya Taqueria | `src-r4-2025-11-01` https://web.archive.org/web/20251102033314/https://www.doordash.com/store/24807364?src=yp&pickup=true&tracking_id=461dd948-48a7-437b-ab8b-84c6efc04d31 | 2025-11-01 | 2026-12-12 | `dd2cd303be718b01b25d4f3fb32421c3fd206d741c03fce26cfaf79f0b07869a` | 80 | 38 | 32 | 15 | 10 | 33 (33, 0; 3 of them derived) 2026-02-15, before the 2026-06-01 observation | 8, 4 | 4.6 from 1218 ratings | thu, fri, sat, sun |
| r-6 Dhaba Indian Cuisine | `src-r6-2025-12-20` https://web.archive.org/web/20251220095111/https://www.doordash.com/store/10927?src=yp | 2025-12-20 | 2026-12-12 | `5cf66bb5d5a463c09a011358ba5c93bdc84af909d01fcee839a26c3691af1eae` | 304 | 1 | 272 | 53 | 31 | 269 (269, 0) 2026-02-21, before the 2026-04-25 observation | 34, 15 | 4.5 from 8504 ratings | mon, tue, wed, thu, fri, sat, sun |
| r-2 Dim Sum Palace | `src-r2-2025-12-24` https://web.archive.org/web/20251225012614/https://www.doordash.com/store/2326476?src=yp | 2025-12-24 | 2026-12-12 | `85313548a0457e0573b18e8d59982fa81ad11c2163036c3dcedb13c355397729` | 271 | 51 | 184 | 7 | 36 | 1 (1, 0) 2026-01-15, before the 2026-02-07 observation | 28, 5 | 4.6 from 2014 ratings | none |
| r-2 Dim Sum Palace | `src-r2-2026-02-07` https://web.archive.org/web/20260207153349/https://www.doordash.com/store/2326476?src=yp | 2026-02-07 | 2026-12-12 | `41620f3b3ed969ffbfaf21dc4e013b7ef642af6df2e9e5e805b2d329ba129903` | 248 | 50 | 188 | 4 | 10 | 0 (0, 0) 2026-02-14, before the 2026-02-22 observation | 0, 0 | 4.6 from 2145 ratings | none |
| r-1 Little Mint: Thai Kitchen | `src-r1-2026-02-22` https://web.archive.org/web/20260222054411/https://www.doordash.com/store/little-mint:-thai-kitchen-new-york-1469628/ | 2026-02-22 | 2026-12-12 | `af91315680e1d44a778aed203836b3a215252978b01112b1d2c3cd689c36976a` | 94 | 39 | 9 | 10 | 46 | 9 (8, 1) 2026-07-16, before the 2026-12-08 observation | 46, 10 | 4.5 from 3004 ratings | none |
| r-2 Dim Sum Palace | `src-r2-2026-02-22` https://web.archive.org/web/20260222054408/https://www.doordash.com/store/dim-sum-palace-new-york-2326476/ | 2026-02-22 | 2026-12-09 | `9ad55e87e0613e1bdddc340b10af1066d8873600acd27773e2e3c6cfa91f3737` | 248 | 50 | 188 | 4 | 10 | 1 (1, 0; 1 of them derived) 2026-02-28, before the 2026-03-06 observation | 0, 32 | 4.6 from 2184 ratings | none |
| r-2 Dim Sum Palace | `src-r2-2026-03-06` https://web.archive.org/web/20260306182259/https://www.doordash.com/store/2326476?src=yp&pickup=true&utm_source_id=4af33fd5-1f0f-40f3-9840-d9e2acfc3dc8 | 2026-03-06 | 2026-12-12 | `f96a14502afc0037c310c267c3aab9f5497c716179054e2952edc584aed9067c` | 280 | 50 | 188 | 4 | 42 | 188 (188, 0; 1 of them derived) 2026-07-22, before the 2026-12-08 observation | 42, 4 | 4.6 from 2210 ratings | none |
| r-6 Dhaba Indian Cuisine | `src-r6-2026-04-25` https://web.archive.org/web/20260425214653/https://www.doordash.com/store/dhaba-indian-cuisine-new-york-10927/ | 2026-04-25 | 2026-12-09 | `7ec097a9cf0eebff610a6e4b8ee6cd4f7fe844716f4952bdbbec91195f63fbb1` | 285 | 284 | 1 | 41 | 0 | 1 (1, 0) 2026-08-16, before the 2026-12-08 observation | 0, 41 | 4.5 from 8715 ratings | none |
| r-4 Maya Taqueria | `src-r4-2026-06-01` https://web.archive.org/web/20260601154944/https://www.doordash.com/store/maya-taqueria-new-york-24807364/ | 2026-06-01 | 2026-12-09 | `d5eef7fcb81b30af3ad14846ccf3a57ec942ee2f81e693169dfe4a44420a4971` | 76 | 69 | 1 | 15 | 6 | 1 (1, 0) 2026-09-04, before the 2026-12-08 observation | 6, 15 | 4.6 from 2137 ratings | none |

Counts compare each copy with the 2026-12-08 menu of the same restaurant. A row of an archived copy and a dish of the 2026-12-08 page are the same dish when the matching pairs them, one to one: every row and every December dish is used at most once. The first pass pairs a December dish, in the page's own order, with the first unused row of the same section and the same name; the second pairs each dish still unpaired with the first unused row of the same name in any section. Names are compared as the pages print them, without regard to capitals, the kind of quotation mark and extra white space. A near rename, where the two names differ by a word or by one mark of punctuation, is left unpaired. A row no December dish is paired with is a dish the archived copy lists and the December page does not; a December dish no row is paired with is a dish that copy does not list.

7 price changes, on 2025-09-30, 2026-02-24, 2026-06-14, belong to no row above. A dish that one copy lists and the next does not is dated by the two observations that do list it, so its change falls on neither copy's own date.

Sources: Every saved page is cited in dataset/menus.json under "sources" by an ID of its own, src-<restaurant>-<the date it represents>, with its address on DoorDash and, for a copy, its address in the Internet Archive, the date it was collected, the date it represents, the SHA-256 a reviewer can check the raw page against and which method read it. Restaurants, streets, sections, dishes and brands carry the names the pages print. Five of the archive addresses hold a link number (tracking_id, utm_source_id) that the archive saved as part of the address; without it the copy is not found. The raw pages stay outside the repository and can be given to reviewers on request (docs/submission-evidence.md, line 35).

### The menu over time

The dish set follows the archived copies through menu_item.listing_changed: a dish a copy lists and the next observation does not leaves the menu at the change date between them, and a dish the next observation lists and that copy does not joins it there. At every copy's own date the App's menu is exactly that copy's dish set, which dataset/as-of.cjs reproduces and tests/t29-catalogue.test.cjs checks. The dates come from the change-date rule and are inferred, not observed. Leaving the menu is not the same as being sold out: no page or copy marks any dish sold out, so the App's 8 availability steps and its one sold-out dish are the scenario's own and count as synthetic. The dishes without a printed price that the page does not call free hold the same mark, so that they can't be ordered, and the App's pages show them as "Price unavailable". 526 observed listing steps in all.

| Restaurant | Change date | Joined the menu | Left the menu |
| --- | --- | --- | --- |
| r-6 | 2025-08-30 | 17 | 24 |
| r-1 | 2025-10-03 | 41 | 35 |
| r-2 | 2025-10-19 | 1 | 1 |
| r-2 | 2025-10-20 | 0 | 1 |
| r-4 | 2025-10-30 | 9 | 9 |
| r-6 | 2025-11-19 | 46 | 20 |
| r-2 | 2025-11-21 | 30 | 2 |
| r-2 | 2026-01-15 | 5 | 28 |
| r-4 | 2026-02-15 | 4 | 8 |
| r-6 | 2026-02-21 | 15 | 34 |
| r-2 | 2026-02-28 | 32 | 0 |
| r-1 | 2026-07-16 | 10 | 46 |
| r-2 | 2026-07-22 | 4 | 42 |
| r-6 | 2026-08-16 | 41 | 0 |
| r-4 | 2026-09-04 | 15 | 6 |

### Dishes withdrawn before 2026-12-08

246 dishes. Dishes an archived copy lists that the 2026-12-08 menu no longer has. Each has a catalogue row of its own, carries the name, the price and the facts of the description of the last copy that lists it, and is on the menu only while an observation that lists it governs: it is off the menu at the window start when the first copy of its restaurant does not list it, joins the menu at the change date of the first copy that does, and leaves it again through a menu_item.listing_changed step at the change date after the last. A dish off the menu appears nowhere in the App: not in browse, not in search, not on a store page and not through plateway.menu_items.get. No order names one.

| Restaurant | Dish | Section | Name | Price then | Observed on | On the menu from | Off the menu on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| r-1 | mi-958 | Wok Noodle Lunch Specials | Pad See Ew Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-959 | Wok Noodle Lunch Specials | Drunken Noodle Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-960 | Wok Noodle Lunch Specials | Chili Mee Goreng Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-961 | Wok Noodle Lunch Specials | Singapore Curry Egg Noodles Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-962 | Wok Noodle Lunch Specials | Pad Thai Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-963 | Wok Noodle Lunch Specials | Mee Goreng Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-964 | Thai Sauteed Lunch Specials | Spicy Basil Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-965 | Thai Sauteed Lunch Specials | Chili Garlic Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-966 | Thai Sauteed Lunch Specials | Pad Kra Pow Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-967 | Curry Lunch Specials | Green Curry Lunch Special | $14.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-968 | Curry Lunch Specials | Massaman Curry Lunch Special | $14.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-969 | Fried Rice Lunch Specials | Pineapple Fried Rice Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-970 | Fried Rice Lunch Specials | Thai Style Fried Rice Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-971 | Fried Rice Lunch Specials | Basil Fried Rice Lunch Special | $13.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-972 | Fried Rice Lunch Specials | Crab Fried Rice Lunch Special | $17.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-973 | Wok Noodles | Singapore Curry Egg Noodles | $14.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-974 | Thai Sauteed | Chili Garlic | $15.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-975 | Curries | Green Curry | $15.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-976 | Thai Fried Rice | Crab Fried Rice | $19.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-977 | Keto Shirataki Noodles | Shirataki Mee Goreng | $17.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-978 | Keto Shirataki Noodles | Shirataki Singapore Curry Noodles | $16.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-979 | Keto Shirataki Noodles | Shirataki Pad Thai | $17.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-980 | Keto Shirataki Noodles | Shirataki Char Kway Teow | $17.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-981 | Soups | Tom Kha Soup | $7.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-982 | Small Eats | Satay Chicken Skewers | $10.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-983 | Small Eats | Pan Fried Pork Dumplings | $7.50 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-984 | Small Eats | Crispy Vegetable Spring Rolls | $7.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-985 | Small Eats | Steamed Pork & Chives Dumplings | $7.50 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-986 | Small Eats | Pan Fried Spinach Dumplings | $7.50 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-987 | Small Eats | Kung Pao Chicken Egg Roll | $3.50 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-988 | Bespoke Brownies | Ube Coconut Mochi Brownie | $4.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-989 | Cakes | Thai Tea Basque Cheesecake | $7.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-990 | Cakes | Original Basque Burnt Cheesecake | $7.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-991 | Puddings | Tres Leches Rice Pudding | $5.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-992 | Puddings | Mango Strawberry Chia Pudding | $6.50 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-993 | Puddings | Cacao Chia Pudding | $6.50 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-994 | Cookies by Crumb | Crème Brûlée Cookie | $5.35 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-995 | Cookies by Crumb | Nutella Triple Chocolate Cookie | $4.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-996 | Dessert Jars by Crumb | Cookies N' Cream Cheesecake Jar | $9.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-997 | Dessert Jars by Crumb | Tiramisu Jar | $9.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-998 | Dessert Jars by Crumb | Mixed Berry Cheesecake Jar | $9.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-999 | Drinks | Thai Iced Tea | $4.50 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1000 | Drinks | Passionfruit Iced Green Tea | $4.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1001 | Drinks | Iced Lychee Hibiscus Tea | $4.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1002 | Drinks | Topo Chico Sparkling Mineral Water | $3.75 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1003 | Drinks | Iced Matcha Oatmilk Latte | $4.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1005 | Drinks | Freshly Squeezed Lemonade | $3.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1006 | Drinks | Freshly Squeezed Orange Juice | $5.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1007 | Drinks | Pentire Coastal Spritz | Non-Alcoholic (200ml) | $6.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1008 | Drinks | Pentire Paloma | Non-Alcoholic (200ml) | $6.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-6 | mi-1009 | BENGALI MITHAI | Bengali Rasgulla 1pcs | $4.95 | 2025-07-11, 2025-10-19 | 2025-01-01 | 2025-11-19 |
| r-6 | mi-1010 | Bengali Mithai | Mini Cheena Murki | $18.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1011 | Bengali Mithai | White Cham Cham | $18.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1012 | Bengali Mithai | Coconut Cham Cham | $20.85 | 2025-07-11, 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1013 | Bengali Mithai | Yellow Badam Pakiya | $20.85 | 2025-07-11, 2025-10-19, 2025-12-20 | 2025-01-01 | 2026-02-21 |
| r-6 | mi-1014 | Bengali Mithai | Cheena Sandwich | $18.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1015 | Bengali Mithai | Cheena Tikki | $18.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1016 | Bengali Mithai | Badam Chap | $20.85 | 2025-07-11, 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1017 | BENGALI MITHAI | Bengali Rasgulla 2pcs | $9.90 | 2025-07-11, 2025-10-19 | 2025-01-01 | 2025-11-19 |
| r-6 | mi-1018 | Mawa Mithai | Plain Burfi | $18.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1019 | MAWA MITHAI | Mawa Pista Burfi | $23.10 | 2025-07-11, 2025-10-19 | 2025-01-01 | 2025-11-19 |
| r-6 | mi-1020 | LADOO AND JALEBI | Ghevar | $53.90 | 2025-07-11, 2025-10-19 | 2025-01-01 | 2025-11-19 |
| r-6 | mi-1021 | Vegan | Aloo Saag | $18.15 | 2025-07-11, 2025-10-19, 2025-12-20 | 2025-01-01 | 2026-02-21 |
| r-6 | mi-1022 | Sides | Extra PAO | $5.49 | 2025-07-11, 2025-10-19, 2025-12-20 | 2025-01-01 | 2026-02-21 |
| r-6 | mi-1023 | Lassi | Mango Lassi Medium | $7.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1024 | Lassi | Mango Lassi Large | $9.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1025 | Lassi | Salty Lassi Medium | $7.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1026 | Lassi | Rose Lassi Medium | $7.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1027 | Lassi | Salty Lassi Large | $9.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1028 | Lassi | Rose Lassi Large | $9.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1029 | Lassi | Stawberry Lassi Medium | $7.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1030 | Lassi | Strawberry Lassi Large | $9.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1031 | Lassi | Sweet Lassi Medium | $7.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1032 | Lassi | Sweet Lassi Large | $9.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1033 | Soda (Assorted) | Coca-Cola | $4.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1034 | Water | Poland Spring | $3.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1035 | Water | Still (Saratoga) | $5.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1036 | Water | Saratoga Still 28 oz | $8.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1037 | Water | Sparkling (Saratoga) | $5.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1038 | Water | Saratoga Sparkling 28oz | $8.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-4 | mi-1039 | Appetizers | Chicken Tortilla Soup | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1040 | Appetizers | Corn Chowder Soup -It's Back! | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1041 | Appetizers | Chicken Pozole Soup -It's Back! | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1042 | Sides | Chicken Tortilla Soup | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1043 | Sides | Chicken Pozole Soup -It's Back! | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1044 | Sides | Corn Chowder Soup -It's Back! | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1045 | Homemade Soups | Corn Chowder Soup -It's Back! | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1046 | Homemade Soups | Chicken Pozole Soup -It's Back! | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1047 | Homemade Soups | Chicken Tortilla Soup | $7.25 | 2025-10-17, 2025-10-24, 2025-10-28 | 2025-01-01 | 2025-10-30 |
| r-4 | mi-1048 | Desserts | Paletas -It's Back! | $5.00 | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01, 2026-06-01 | 2025-01-01 | 2026-09-04 |
| r-4 | mi-1049 | Desserts | Chocolate Churro | $4.99 | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01, 2026-06-01 | 2025-01-01 | 2026-09-04 |
| r-4 | mi-1050 | Drinks | Topo-Chico Mineral Water | $4.00 | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01 | 2025-01-01 | 2026-02-15 |
| r-4 | mi-1051 | Drinks | San Pellegrino | $2.75 | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01 | 2025-01-01 | 2026-02-15 |
| r-2 | mi-1052 | Dim Sum | Chicken Shumai(4) | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1053 | Dim Sum | Pineapple Cheese Wonton | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24 | 2025-01-01 | 2026-01-15 |
| r-2 | mi-1054 | Dim Sum | Beef Dumplings | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24 | 2025-01-01 | 2026-01-15 |
| r-2 | mi-1055 | Dim Sum | Soy Bean Dumplings(3) | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24 | 2025-01-01 | 2026-01-15 |
| r-2 | mi-1056 | Dim Sum | Osmanthus Cake | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24 | 2025-01-01 | 2026-01-15 |
| r-2 | mi-1057 | Dim Sum | Taco Cilantro And Pork Dumplings | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1058 | Dim Sum | Bamboo Shoot Dumplings(3) | $8.50 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1059 | Chefs Signature Dishes | Peking Duck (Whole) | $68.95 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1060 | Chefs Signature Dishes | Half Peking Duck | $38.95 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1061 | Poultry | Roast Duck (Half) | $28.95 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1062 | Beef And Lamb | Steak Cube W. Potatoes | $29.95 | 2025-10-18, 2025-10-19, 2025-10-20 | 2025-01-01 | 2025-11-21 |
| r-2 | mi-1063 | Beef And Lamb | Beef W. Water Spinach | $23.95 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24 | 2025-01-01 | 2026-01-15 |
| r-2 | mi-1064 | Seafood | Scallop W. Xo Sauce | $32.95 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-01-01 | 2026-07-22 |
| r-2 | mi-1065 | Fish | Steam Live Fish With Ginger & Scallion | $58.00 | 2025-10-18, 2025-10-19, 2025-10-20, 2025-12-24 | 2025-01-01 | 2026-01-15 |
| r-2 | mi-1066 | Fish | Live Fish Two Way | $88.00 | 2025-10-18, 2025-10-19, 2025-10-20 | 2025-01-01 | 2025-11-21 |
| r-6 | mi-1067 | Desserts & Tea | Walnut Brownie with Ice-Cream | $9.89 | 2025-10-19, 2025-12-20 | 2025-08-30 | 2026-02-21 |
| r-6 | mi-1068 | Sodas/ Non Alcoholic Beverage - Lassi | Salty Lassi Medium TO GO | $7.70 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1069 | Sodas/ Non Alcoholic Beverage - Lassi | Salty Lassi Large TO GO | $10.45 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1070 | Sodas/ Non Alcoholic Beverage - Lassi | Mango Lassi Medium TO GO | $7.70 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1071 | Sodas/ Non Alcoholic Beverage - Lassi | Mango Lassi Large TO GO | $10.45 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1072 | Sodas/ Non Alcoholic Beverage - Lassi | Rose Lassi Medium TO GO | $7.70 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1073 | Sodas/ Non Alcoholic Beverage - Lassi | Rose Lassi Large TO GO | $10.45 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1074 | Sodas/ Non Alcoholic Beverage - Lassi | Strawberry Lassi Medium TO GO | $7.70 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1075 | Sodas/ Non Alcoholic Beverage - Lassi | Strawberry Lassi Large TO GO | $10.45 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1076 | Sodas/ Non Alcoholic Beverage - Lassi | Sweet Lassi Medium TO GO | $7.70 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1077 | Sodas/ Non Alcoholic Beverage - Lassi | Sweet Lassi Large TO GO | $10.45 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1078 | Sodas/ Non Alcoholic Beverage - Soda (Assorted) | Coca-Cola | $4.40 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1079 | Sodas/ Non Alcoholic Beverage - Water | Sparkling Purezza Premium Water 750ml | $8.80 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1080 | Sodas/ Non Alcoholic Beverage - Water | Still Purezza Premium Water 750ml | $8.80 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1081 | Sodas/ Non Alcoholic Beverage - Water | Sparkling (Saratoga) | $5.50 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1082 | Sodas/ Non Alcoholic Beverage - Water | Still (Saratoga) | $5.50 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1083 | MIXED MITHAI | Mixed Mithai Set | $23.10 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-4 | mi-1084 | Appetizers | Homemade Chicken Pozole Soup | $7.25 | 2025-11-01 | 2025-10-30 | 2026-02-15 |
| r-4 | mi-1085 | Appetizers | Homemade Corn Chowder Soup | $7.25 | 2025-11-01 | 2025-10-30 | 2026-02-15 |
| r-4 | mi-1086 | Sides | Homemade Chicken Pozole Soup | $7.25 | 2025-11-01 | 2025-10-30 | 2026-02-15 |
| r-4 | mi-1087 | Sides | Homemade Corn Chowder Soup | $7.25 | 2025-11-01 | 2025-10-30 | 2026-02-15 |
| r-4 | mi-1088 | Homemade Soups | Homemade Corn Chowder Soup | $7.25 | 2025-11-01 | 2025-10-30 | 2026-02-15 |
| r-4 | mi-1089 | Homemade Soups | Homemade Chicken Pozole Soup | $7.25 | 2025-11-01 | 2025-10-30 | 2026-02-15 |
| r-6 | mi-1090 | Non Alcoholic Beverage - Lassi | Mango Lassi Large | $9.35 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1091 | Non Alcoholic Beverage - Lassi | Mango Lassi Medium | $7.15 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1092 | Non Alcoholic Beverage - Lassi | Rose Lassi Medium | $7.15 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1093 | Non Alcoholic Beverage - Lassi | Salty Lassi Large | $9.35 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1094 | Non Alcoholic Beverage - Lassi | Salty Lassi Medium | $7.15 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1095 | Non Alcoholic Beverage - Lassi | Rose Lassi Large | $9.35 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1096 | Non Alcoholic Beverage - Lassi | Stawberry Lassi Medium | $7.15 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1097 | Non Alcoholic Beverage - Lassi | Strawberry Lassi Large | $9.35 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1098 | Non Alcoholic Beverage - Lassi | Sweet Lassi Large | $9.35 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1099 | Non Alcoholic Beverage - Lassi | Sweet Lassi Medium | $7.15 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1204 | Non Alcoholic Beverage - Soda (Assorted) | Coca-Cola | $3.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1100 | Non Alcoholic Beverage - Water | Poland Spring | $2.75 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1101 | Non Alcoholic Beverage - Water | Saratoga Still 28 oz | $8.25 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1102 | Non Alcoholic Beverage - Water | Saratoga Sparkling 28oz | $8.25 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1103 | Non Alcoholic Beverage - Water | Sparkling (Saratoga) | $4.95 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1104 | Non Alcoholic Beverage - Water | Still (Saratoga) | $4.95 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1105 | Bengali Mithai | Gulab Jamun Sandwich | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1106 | Bengali Mithai | Bengali Rasgulla 1pc | $4.40 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1107 | Mawa Mithai | Dodha Barfi | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1108 | Mawa Mithai | Khoya Pista Roll | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1109 | Mawa Mithai | Kesar Peda | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1110 | Agra Petha Collection | Paan Petha | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1111 | Agra Petha Collection | Kesar Petha | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1112 | Agra Petha Collection | Kewara Petha | $20.85 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1113 | Ladoo, Jalebi & More | Mini Ghevar (0.5lbs) | $13.20 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-2 | mi-1114 | Dim Sum | Shrimp rice noodle rolls | $7.95 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1115 | Dim Sum | Hk Style Noodle Roll W. Sauce | $8.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1116 | Dim Sum | Beef rice noodle Roll | $7.95 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1117 | Dim Sum | Puff Pastry W. Cheese Meat Floss | $8.95 | 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-11-21 | 2026-07-22 |
| r-2 | mi-1118 | Dim Sum | Bbq Pork rice noodle Roll | $7.95 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1119 | Dim Sum | Egg & Cilantro rice noodle roll | $8.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1120 | Seafood | Sauteed Sea Conch Squid | $48.95 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1121 | Fish | Black Bass Two Way | $98.00 | 2025-12-24, 2026-02-07, 2026-02-22, 2026-03-06 | 2025-11-21 | 2026-07-22 |
| r-2 | mi-1122 | Vegetarian | Water Spinach W. Bean Paste | $22.95 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1123 | Noodles Soup | Sour Cabbage Fish Noodle Soup | $15.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1124 | Catering | Pork Tray | $88.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1125 | Catering | Vegetable Tray | $88.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1126 | Catering | Beef Tray | $99.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1127 | Catering | Fish Fillet Tray | $99.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1128 | Catering | Baby Shrimp Tray | $99.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1129 | Catering | Prawn Tray | $132.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1130 | Catering | Lo Mein Tray | $82.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1131 | Catering | Chow Fun Tray | $82.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1132 | Catering | Fried Rice Tray | $82.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1133 | Catering | E-Fu Noodle Tray | $88.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1134 | Catering | Pan Fried Noodles Tray | $88.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1135 | Catering | Dim Sum Tray | $49.50 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1136 | Catering | Chicken Tray | $88.00 | 2025-12-24 | 2025-11-21 | 2026-01-15 |
| r-2 | mi-1137 | Dim Sum | Buddha Delight Vermicelli Roll | $8.50 | 2026-02-07, 2026-02-22, 2026-03-06 | 2026-01-15 | 2026-07-22 |
| r-1 | mi-1138 | Small Eats | Chili Cucumber Salad | $5.95 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1139 | Bespoke Brownies | Ube Mochi Brownie | $5.35 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1140 | Dessert Cups | Tiramisu Cup | $7.50 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1141 | Chia Puddings | Mango Strawberry Chia Pudding | $6.50 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1142 | Cookies by Crumb | Dark Chocolate Nutella Cookie | $5.35 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1143 | Drinks | Cherry Lime Sparkling Water | $3.95 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1144 | Catering - Package | Party Bundle Large | $420.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1145 | Catering - Package | Party Bundle Small | $230.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1146 | Catering - Package | Party Bundle Medium | $320.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1147 | Catering - Wok Noodles | Drunken Noodle Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1148 | Catering - Wok Noodles | Singapore Curry Egg Noodles Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1149 | Catering - Wok Noodles | Indonesian Mee Goreng Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1150 | Catering - Wok Noodles | Chili Mee Goreng Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1151 | Catering - Wok Noodles | Pad Thai Platter (GF) | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1152 | Catering - Wok Noodles | Pad See Ew Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1153 | Catering - Fried Rice | Basil Fried Rice Platter (GF) | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1154 | Catering - Fried Rice | Pineapple Fried Rice Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1155 | Catering - Fried Rice | Thai Style Fried Rice Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1156 | Cateriing - Thai Sauteed | Pad Kra Pow Platter | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1157 | Cateriing - Thai Sauteed | Spicy Basil Platter (GF) | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1158 | Cateriing - Thai Sauteed | Chili Garlic Platter (GF) | $75.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1159 | Catering - Appetizers | Crispy Shrimp Wonton Platter | $60.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1160 | Catering - Appetizers | Satay Chicken Skewers Platter | $55.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1161 | Catering - Appetizers | Crispy Vegetable Spring Rolls Platter (VG) | $50.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1162 | Catering - Appetizers | Baby Bok Choy Platter (GF) (V) | $55.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1163 | Catering - Appetizers | Chinese Broccoli Platter (VG) | $60.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1164 | Catering - Appetizers | American Broccoli Platter | $55.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1165 | Catering - Appetizers | Pan Fried Pork Dumplings Platter | $50.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1166 | Catering - Appetizers | Pan Fried Spinach Dumplings Platter (VG) | $50.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1167 | Catering - Utensils | Utensil | $0.00 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-2 | mi-1168 | Lunch Special | Beef Chow Fun (Lunch) | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1169 | Lunch Special | Beef W. Broccoli (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1170 | Lunch Special | Chicken W. Broccoli (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1171 | Lunch Special | Chicken Lo Mein (Lunch) | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1172 | Lunch Special | Ma Po Tofu W. Pork (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1173 | Lunch Special | Kung Pao Chicken (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1174 | Lunch Special | Chicken W. Garlic Sauce | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1175 | Lunch Special | Chicken W. Black Bean Sauce (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1176 | Lunch Special | Pepper Steak (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1177 | Lunch Special | Beef W. String Bean (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1178 | Lunch Special | Beef W. Ginger & Scallion (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1179 | Lunch Special | Szechuan Style Beef Stew (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1180 | Lunch Special | Peking Pork Chop (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1181 | Lunch Special | Sliced Pork W. Lotus Root & Celery (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1182 | Lunch Special | Pork W. Garlic Sauce (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1183 | Lunch Special | String Beans W. Pork (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1184 | Lunch Special | Eggplant W. Garlic Sauce (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1185 | Lunch Special | Baby Bok Choy W. Mushroom (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1186 | Lunch Special | Sauteed Mixed Vegetables (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1187 | Lunch Special | Sauteed Baby Shrimp & Chicken (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1188 | Lunch Special | Scrambled Egg W. Baby Shrimp (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1189 | Lunch Special | Fish Fillet W. Tofu (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1190 | Lunch Special | Fish Fillet W. Sweet & Sour Sauce (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1191 | Lunch Special | Sliced Pork W. Bitter Melon (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1192 | Lunch Special | Scrambled Egg W. Tomato (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1193 | Lunch Special | Young Chow Fried Rice (Lunch) | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1194 | Lunch Special | Minced Beef Fried Rice (Lunch) | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1195 | Lunch Special | Soy Sauce Stir Fried Noodles | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1196 | Lunch Special | Singapore Rice Noodles (Lunch) | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1197 | Lunch Special | Shrimp Stir Fried Instant Noodles (Lunch) | $15.95 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1198 | Lunch Special | General Tso Chicken (Lunch) | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-2 | mi-1199 | Lunch Special | Chicken W. Sweet & Sour Sauce | $14.50 | 2026-03-06 | 2026-02-28 | 2026-07-22 |
| r-4 | mi-1200 | SPRING OFFERINGS -New! | Sweet Cali-Burrito -New! | $17.00 | 2026-06-01 | 2026-02-15 | 2026-09-04 |
| r-4 | mi-1201 | SPRING OFFERINGS -New! | Cali-Birria Burrito -New! | $17.00 | 2026-06-01 | 2026-02-15 | 2026-09-04 |
| r-4 | mi-1202 | SPRING OFFERINGS -New! | Aguachile Verde -New! | $16.50 | 2026-06-01 | 2026-02-15 | 2026-09-04 |
| r-4 | mi-1203 | Drinks | Topo-Chico Flavors -New! | $2.99 | 2026-06-01 | 2026-02-15 | 2026-09-04 |

### Hours, ratings and descriptions over time

Every catalogue value an observation covers now changes with the observations: a dish's price (menu_item.price_changed), whether a dish is on the menu (menu_item.listing_changed), its description (menu_item.description_changed), the section it sits in (menu_item.section_changed), its name (menu_item.renamed), a restaurant's order hours (restaurant.hours_changed) and its store rating (restaurant.rating_changed), each at the change date between the two observations that show the value differently, and the published service-fee rate, which the App charges from the same dates. A dish's section and its name are those of the observation governing the instant, like its price and its description: 296 section changes (116 on 2025-08-30, 1 on 2025-09-30, 3 on 2025-10-03, 28 on 2025-11-19, 120 on 2026-02-21, 3 on 2026-06-14, 25 on 2026-08-16) and 3 name changes (1 on 2025-11-19, 2 on 2026-02-21) move them, so an earlier copy's own section names and spellings stand in the App on the dates that copy governs. In the long table a section counts as observed or inferred only where the governing observation puts exactly the dishes in it that the App holds in it at that instant, not where the section name merely exists, and the table counts the sections the App holds at that instant, so their number changes from month to month. Months no copy covers keep the value carried in by the change-date rule, which the table counts as inferred, or before a restaurant's first observation as assumed.

The App's hours say when an order can be placed, so each restaurant takes the order hours of its page, which the page describes as "The hours this store accepts DoorDash orders", not the store hours beside them ("The store's actual hours of operation"), which also cover counter service the App does not model: it has no pickup. The two differ on every one of the six pages.

Each restaurant holds the order hours of the observation governing the instant, and a restaurant.hours_changed step moves them at the change date between two observations that show them differently. The two restaurants with no copy of their own, and the months before a restaurant's first copy, hold the hours of its first observation. 5 hours changes in all, over 26 restaurant-weekdays.

| Restaurant | Change date | Days that change | Hours before | Hours after |
| --- | --- | --- | --- | --- |
| r-6 Dhaba Indian Cuisine | 2025-08-30 | mon, tue, wed, thu, fri, sat, sun | mon 11:15-23:10; tue 11:15-23:10; wed 11:15-23:10; thu 11:15-23:10; fri 11:15-00:10; sat 11:15-00:10; sun 11:15-23:10 | mon 10:30-00:00; tue 10:30-00:00; wed 10:30-00:00; thu 10:30-00:00; fri 10:30-00:50; sat 10:30-00:50; sun 10:30-00:00 |
| r-1 Little Mint: Thai Kitchen | 2025-10-03 | wed | wed 11:00-02:00 | wed 10:00-02:00 |
| r-6 Dhaba Indian Cuisine | 2025-11-19 | mon, tue, wed, thu, fri, sat, sun | mon 10:30-00:00; tue 10:30-00:00; wed 10:30-00:00; thu 10:30-00:00; fri 10:30-00:50; sat 10:30-00:50; sun 10:30-00:00 | mon 11:15-23:45; tue 11:15-23:45; wed 11:15-23:45; thu 11:15-23:45; fri 11:15-00:45; sat 11:15-00:00; sun 11:00-23:45 |
| r-4 Maya Taqueria | 2026-02-15 | thu, fri, sat, sun | thu 11:00-01:40; fri 11:00-03:40; sat 11:00-03:40; sun 11:00-23:55 | thu 11:00-23:55; fri 11:00-03:55; sat 11:00-03:55; sun 11:00-21:55 |
| r-6 Dhaba Indian Cuisine | 2026-02-21 | mon, tue, wed, thu, fri, sat, sun | mon 11:15-23:45; tue 11:15-23:45; wed 11:15-23:45; thu 11:15-23:45; fri 11:15-00:45; sat 11:15-00:00; sun 11:00-23:45 | mon 11:00-23:25; tue 11:00-23:25; wed 11:00-23:25; thu 11:00-23:25; fri 11:00-00:25; sat 11:00-00:25; sun 11:00-23:25 |

Each restaurant holds the store rating of the observation governing the instant, and a restaurant.rating_changed step moves it at the change date between two observations that show it differently. A store whose page shows no rating holds none: the App shows it unrated and ranks it last under Rating. 17 rating changes in all.

| Restaurant | Change date | Rating before | Rating after |
| --- | --- | --- | --- |
| r-6 Dhaba Indian Cuisine | 2025-08-30 | 4.5 from 8125 ratings | 4.5 from 8398 ratings |
| r-1 Little Mint: Thai Kitchen | 2025-10-03 | 4.5 from 2263 ratings | 4.5 from 3004 ratings |
| r-2 Dim Sum Palace | 2025-10-19 | 4.6 from 1772 ratings | 4.6 from 1777 ratings |
| r-4 Maya Taqueria | 2025-10-20 | 4.7 from 1099 ratings | 4.6 from 1176 ratings |
| r-4 Maya Taqueria | 2025-10-26 | 4.6 from 1176 ratings | 4.6 from 1194 ratings |
| r-4 Maya Taqueria | 2025-10-30 | 4.6 from 1194 ratings | 4.6 from 1218 ratings |
| r-6 Dhaba Indian Cuisine | 2025-11-19 | 4.5 from 8398 ratings | 4.5 from 8504 ratings |
| r-2 Dim Sum Palace | 2025-11-21 | 4.6 from 1777 ratings | 4.6 from 2014 ratings |
| r-2 Dim Sum Palace | 2026-01-15 | 4.6 from 2014 ratings | 4.6 from 2145 ratings |
| r-2 Dim Sum Palace | 2026-02-14 | 4.6 from 2145 ratings | 4.6 from 2184 ratings |
| r-4 Maya Taqueria | 2026-02-15 | 4.6 from 1218 ratings | 4.6 from 2137 ratings |
| r-6 Dhaba Indian Cuisine | 2026-02-21 | 4.5 from 8504 ratings | 4.5 from 8715 ratings |
| r-2 Dim Sum Palace | 2026-02-28 | 4.6 from 2184 ratings | 4.6 from 2210 ratings |
| r-1 Little Mint: Thai Kitchen | 2026-07-16 | 4.5 from 3004 ratings | 4.5 from 3749 ratings |
| r-2 Dim Sum Palace | 2026-07-22 | 4.6 from 2210 ratings | 4.6 from 3136 ratings |
| r-6 Dhaba Indian Cuisine | 2026-08-16 | 4.5 from 8715 ratings | 4.5 from 9129 ratings |
| r-4 Maya Taqueria | 2026-09-04 | 4.6 from 2137 ratings | 4.6 from 3003 ratings |

Each dish holds the description of the observation governing the instant, and a menu_item.description_changed step moves it at the change date between two observations that show it differently. Where a dish is missing from the observations in between, the two that count are the neighbouring ones that list it, and the change date is the one between those two: the description can therefore move while the dish is off the menu, where no page of the App shows it. The section and the name of a dish follow the same rule. A dish a copy lists without any description holds none for the months that copy governs, which counts as synthetic, not observed. 751 description changes in all, 376 of them to no description.

| Restaurant | Change date | Dishes | Of those, to none |
| --- | --- | --- | --- |
| r-6 | 2025-08-30 | 140 | 139 |
| r-6 | 2025-09-30 | 3 | 3 |
| r-1 | 2025-10-03 | 19 | 2 |
| r-2 | 2025-11-21 | 227 | 227 |
| r-2 | 2025-12-13 | 1 | 1 |
| r-4 | 2026-02-15 | 1 | 0 |
| r-6 | 2026-02-21 | 4 | 4 |
| r-1 | 2026-02-24 | 1 | 0 |
| r-1 | 2026-07-16 | 6 | 0 |
| r-2 | 2026-07-22 | 224 | 0 |
| r-6 | 2026-08-16 | 119 | 0 |
| r-4 | 2026-09-04 | 6 | 0 |

## Listed restaurants: 2,128 from DoorDash's list pages, searches and store pages

Beside the six whole menus the App has 2,128 restaurants with 8,508 dishes. 2,036 were each read from their card on one of DoorDash's public list pages of 13 cities, copies of 2026-10-04 to 2026-12-22 (America/New_York). 69 more of New York were read from their card on one of six searches saved on 2026-12-08, with the street from their own archived store page, and 23 from their own archived store page alone. `dataset/restaurants.json` names for every restaurant the page, the place of the card on it, the store's ID and what the card prints, and for every page its address, its address in the Internet Archive, the time of the copy, the time of the download and the SHA-256; the store pages stand in `dataset/collection.json`. All 257 archived copies of the list pages and store pages were fetched on 2026-12-24, one request at a time; 11 tries that the archive refused as busy were sent again. City by city, and in a city as DoorDash's own pages show them: first the city's page, then its cuisine pages by the time of their copy, on each page by the position of the card; after them the restaurants that the searches and the store pages add in New York. This order is the App's "Recommended". The restaurants have 1,818 different names; chains stand there with several addresses.

| Field | Label | From |
| --- | --- | --- |
| `name`, `street`, `city`, `state` | real | as the card holds them; the street is the part of the printed address before the city, and for a restaurant of the searches, whose cards print no address, it comes from the store's own page |
| `cuisines` | real, normalised | the card's own labels, at most three, in lower case; near-doubles are joined and labels that name no food are dropped (the two tables are in dataset/collection.json, "selection") |
| `labels` | real | the words that the card prints, in its order, where they are not simply the cuisines (986 restaurants): the pages show these words, the filter uses the cuisines |
| `price_level`, `rating` | real | the price level of the card, its average and its exact number of ratings; the card draws the number rounded down, as the App's pages do |
| `popular` | real | the first four dishes of the card that have a price: the name and the price printed there, with its plus where the page prints one; where a card of the searches holds no dishes, and where there is no card, the first four of the first list on the store's own page; 4 cards print one dish twice with the same price, and there it stands once |
| `hours` | real, or absent | the hours in which the store takes orders, from the newest page of its own that is saved (141 restaurants); for the others no hours were collected: the App says that they are not part of the data and takes their orders at any time |
| `prep_minutes`, `zones[].travel_minutes` | mixed | the two add up to the minutes the card prints; which part is preparation is the App's own split; a store page prints no minutes, so a restaurant known from its own page alone has the median of the New York cards, 36 minutes |
| `id`, `zones[].zone_id`, `status` | synthetic | the App's own |
| `about`, `sections`, `descriptions`, `choices`, `allergens` | absent | not on the card: an empty allergen note means that nothing is declared |

### How many were collected, and how these were chosen

Every collected restaurant that meets the conditions below is in the App: there is no quota and no choice by hand.

**The list pages.** Their 4,714 cards show 3,832 different stores. The second column counts a store under the first condition it fails, so it adds up; the third counts it under every condition it fails.

| A store is left out when | Stores removed | All left-out stores to which it applies |
| --- | --- | --- |
| one of the App's six restaurants | 1 | 1 |
| its address names another city than the list page | 506 | 506 |
| no name or no street | 7 | 8 |
| the printed address names another place than the list page's city | 23 | 529 |
| no rating with a count | 158 | 176 |
| no price level | 0 | 1 |
| no delivery minutes | 198 | 278 |
| fewer than four dishes with a price | 506 | 648 |
| a card of the store is marked 'Farther away' or names a fee | 242 | 508 |
| no label that names a kind of food | 85 | 174 |
| a name in another script or with picture characters | 68 | 141 |
| a swear word in the name | 1 | 1 |
| the same name and street as another store | 1 | 1 |
| **in the App** | **2,036** |  |

A card can say "Farther away", with an amount (+$1.99 to +$5.99) or without one. The App has no fee for distance, so all these stores are left out. 16 numbers between r-101 and r-2152 are unused.

**More of New York.** The list pages give few restaurants of some cuisines there, so the stores of six searches of 2026-12-08 were added under the same conditions. Their first pages hold 350 cards of 252 stores; 6 of these are the six with a whole menu and 17 were listed already. A search card prints no address, so a store needs a page of its own from 2026 in the Internet Archive; the archive's index names 1,904 stores of New York with one (it gave no answer for names that begin with 2). For 27 restaurants the saved search holds no dishes, and their dishes come from that page. After them come 23 stores that no search shows, found in that index because their address names the kind of food ("thai": 16 stores; "vegan" or "bowl" or "ramen" or "fusion": 16 stores); a store page prints no minutes, so they have the median of the New York cards, 36 minutes.

| A store of the searches is left out when | Stores removed |
| --- | --- |
| the archive holds no page of 2026 of the store | 90 |
| no rating with a count | 34 |
| a name in another script or with picture characters | 13 |
| fewer than four dishes with a price | 8 |
| a shop that DoorDash itself marks as retail | 8 |
| no label that names a kind of food | 6 |
| no delivery minutes | 1 |
| **in the App** | **69** |

| A store of the index is left out when | Stores removed |
| --- | --- |
| a name in another script or with picture characters | 6 |
| no rating with a count | 2 |
| fewer than four dishes with a price | 1 |
| **in the App** | **23** |

A dish has no price in this sense when the page prints only the amount from which its choices start. No page says which amounts these are: $1.00 or less for a dish that asks for a choice is read as one.

Together 92 restaurants, numbered from r-2153 on; the numbers were given before the pages were read, so 45 of them are unused.

| City | List pages | Cards | Stores on them | Listed in the App from them | Tax | Service fee |
| --- | --- | --- | --- | --- | --- | --- |
| New York, NY | 13 | 636 | 524 | 307 | 8.875% | 17% |
| Brooklyn, NY | 14 | 684 | 502 | 262 | 8.875% | 17% |
| Boston, MA | 14 | 525 | 408 | 168 | 7% | 15% |
| Philadelphia, PA | 2 | 96 | 90 | 62 | 8% | 15% (the App's: no current page of the city) |
| Chicago, IL | 12 | 582 | 452 | 262 | 11% | 15% |
| Houston, TX | 10 | 477 | 396 | 180 | 8.25% | 15% |
| Austin, TX | 4 | 196 | 182 | 84 | 8.25% | 15% |
| Los Angeles, CA | 9 | 439 | 361 | 170 | 10.25% | 15% |
| San Francisco, CA | 9 | 441 | 386 | 240 | 8.625% | 15% |
| Seattle, WA | 8 | 388 | 293 | 178 | 10.55% | 15% |
| Denver, CO | 2 | 100 | 98 | 45 | 8% | 15% (the App's: no current page of the city) |
| Miami, FL | 2 | 100 | 99 | 47 | 7% | 15% |
| Atlanta, GA | 1 | 50 | 50 | 31 | 8.9% | 15% |

`dataset/restaurants.json` names 101 pages and this table counts 100: the Internet Archive answered the request for Austin's Indian page (copy of 2026-11-11) with its copy of 2025-05-16, which holds no card, so that page stays in the list and is counted nowhere. A store can stand on the pages of two cities, so the column "Stores on them" adds up to more than 3,832. The six whole menus and the 92 restaurants that were added in New York are not counted in this table.

Collected in all, one line for each record as one source shows it (`dataset/collection.json` has the sources and the counts by month):

| Kind | `src-dd-searches-2026-12-08` | `src-dd-lists-2026` | `src-dd-stores-2026` | `dataset/menus.json` | `src-tax-2026` | Together |
| --- | --- | --- | --- | --- | --- | --- |
| restaurant | 336 | 3,832 | 156 |  |  | 4,324 |
| dish | 707 | 13,305 | 14,787 | 4,465 |  | 33,264 |
| menu_section |  |  | 1,902 | 497 |  | 2,399 |
| opening_hours |  |  | 1,092 | 168 |  | 1,260 |
| store_rating |  |  | 151 | 24 |  | 175 |
| service_fee_rate |  |  | 156 | 23 |  | 179 |
| delivery_fee |  |  | 156 | 24 |  | 180 |
| tax_rate |  |  |  |  | 21 | 21 |

### Restaurants for each value of a filter

Counted over all 2,134 restaurants of the App; every value has at least five.

| Filter | Values and restaurants |
| --- | --- |
| cuisine | american 494, mexican 281, italian 231, sandwiches 179, pizza 162, breakfast 132, fast food 125, coffee 104, burgers 92, bakery 88, salads 82, cafe 71, japanese 69, chinese 67, seafood 66, comfort food 63, chicken 62, indian 61, tacos 61, dessert 60, deli 56, mediterranean 52, healthy 48, halal 40, asian 38, vegetarian 37, korean 36, noodles 33, sushi 33, thai 33, latin american 30, middle eastern 29, smoothies 28, french 26, asian fusion 24, greek 24, wings 24, burritos 23, fried chicken 23, curry 22, vegan 22, ice cream 19, vietnamese 19, tex-mex 17, bowls 16, diner 16, caribbean 15, bagels 13, chicken tenders 12, european 12, steak 12, cakes 11, southern 11, barbecue 10, cookies 10, gyro 10, hawaiian 10, donuts 9, quesadillas 9, african 8, cheesesteaks 8, jamaican 8, peruvian 8, ramen 8, shawarma 8, soup 8, wraps 8, bubble tea 7, himalayan/nepalese 7, australian 6, cuban 6, falafel 6, hot dogs 6, beef 5, brazilian 5, dominican 5, ethiopian 5, lebanese 5, tapas 5, venezuelan 5 |
| price level | $ 557, $$ 1,533, $$$ 38, $$$$ 6 |
| rating | over 4.5 1,526, over 4.6 1,166, over 4.7 783, over 4.8 308, over 4.9 37 |
| fastest | at most 30 minutes 686 |
| city | New York 405, Brooklyn 262, Boston 168, Philadelphia 62, Chicago 262, Houston 180, Austin 84, Los Angeles 170, San Francisco 240, Seattle 178, Denver 45, Miami 47, Atlanta 31 |

DoorDash gives a number of results with a search, for the address and the moment of that search. The page shows it above the cards once a filter is on; without a filter it stands only in the data that the page carries. None of the list pages has one, so for the other values there is no number of DoorDash to set beside ours.

| Search on DoorDash | Filter | DoorDash | Seen (UTC) | On its first page: stores, and those whose card prints the word | The App's own search, New York address | Restaurants of the cuisine, New York address | Restaurants of the cuisine, all cities |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Thai | none | 1799 results | 2026-12-09 | 50, 3 | 18 | 16 | 33 |
| Noodles | none | 1671 results | 2026-12-09 | 50, 2 | 21 | 14 | 33 |
| Mediterranean | none | 1925 results | 2026-12-09 | 50, 12 | 20 | 18 | 52 |
| Mexican | none | 2080 results | 2026-12-09 | 50, 38 | 34 | 31 | 281 |
| Bakery | none | 1525 results | 2026-12-09 | 50, 16 | 45 | 40 | 88 |
| Indian | none | 681 results | 2026-12-09 | 50, 21 | 8 | 7 | 61 |
| Pizza | Over 4.5 | 44 results | 2026-11-30 |  | 28 | 19 | 123 |
| Pizza | Over 4.5 | 52 results | 2026-11-30 |  | 28 | 19 | 123 |
| Pizza | Fastest | 21 results | 2026-11-30 |  | 12 | 11 | 55 |
| Pizza | Fastest | 14 results | 2026-11-30 |  | 12 | 11 | 55 |

The searches with the filter none are the six of 2026-12-08, near an address in New York; those with a filter are captures of 2026-11-30, near other addresses. DoorDash's number counts stores that do not print the word at all, as their first pages show. The App's own search finds the word in the name, the cuisines, the printed words and the dishes of a restaurant; the cuisine filter counts only restaurants with that cuisine.

### Real and filled months

Each listed restaurant was observed once; its hours, and the street of one from the searches, come from a second page. What the first page gives is real in the month of that page and filled in every other month: carried back before it, carried on after it. 2026-01 has 7, 2026-04 has 4, 2026-05 has 1, 2026-07 has 4, 2026-08 has 1, 2026-09 has 3, 2026-10 has 938, 2026-11 has 732 and 2026-12 has 438 of the 2,128 as real and the rest as filled; in the other months all are filled. The reference clock lies before the copies of 523 of them: a seed at that clock shows these as they were seen later, like the six whole menus, whose pages are of 2026-12-08.

### The prices of the dishes

**On the list pages.** The four dishes of a restaurant from a list page carry the price that this page prints beside them. The restaurant's own page can print another one: on 165 dishes of 43 restaurants with both pages, 52% were within 5% and 27% more than 10% apart. The list page draws the price under the dish: all 16,290 dishes of the list pages were checked for that. Why the two differ no page says.

| Price on the card divided by the price on the store page | All | The page asks for a choice | No choice |
| --- | --- | --- | --- |
| dishes | 165 | 131 | 34 |
| median | 1.0069 | 1.0334 | 0.9608 |
| middle 80% | 0.9117 to 1.2355 | 0.9388 to 1.2709 | 0.7588 to 1 |
| smallest and largest | 0.5035 and 1.5925 | 0.8043 and 1.5925 | 0.5035 and 1.0146 |
| equal to the cent | 6.1% | 3.8% | 14.7% |
| within 5% | 52.1% | 50.4% | 58.8% |
| within 10% | 73.3% | 73.3% | 73.5% |
| the card is lower | 37.6% | 27.5% | 76.5% |
| the card is higher | 56.4% | 68.7% | 8.8% |

**On the search cards and the store pages.** A search card prints the menu price: of the 45 dishes that the cards of the six restaurants show, 40 have a price on the restaurant's own page of the same evening, and 39 of these are equal to the cent. The own pages of the added restaurants are older, of 2026-02-02 to 2026-12-04: of 184 dishes on both, 141 have the same price, 25 cost more on the card and 18 less. The first list of a store page prints the prices of the menu below it (1087 of 1087 dishes on 92 pages).

## Charges and tax by city

The table of the cities above gives the two rates of each city. `dataset/CHARGES.md` holds the rule for every charge, the words the pages print, and the address, the date and the SHA-256 of every page behind the rates: the store pages of ten more cities for the service fee, and the pages of state and city revenue offices for the tax. For Philadelphia and Denver no store page of that time was found, and the App takes the 15% that every page outside New York prints.

## Changed work

The approved proposal (proposals/environment/plateway-delivery.md) says "N/A: no crawling or copied menus" (line 96) and plans "Hand-written JSON fixtures ... about 36 dishes" (line 97). Both changed at the maintainer's 2026-12-08 review: one delivery area's six public store pages were saved by hand (no crawler), their menus and prices are reused, every description is rewritten in this package's own words from the facts the page gives (the repository's data skill has facts copied and descriptions rewritten), and the raw pages stay off the repository (docs/gui-standard.md, section 2). For the review's follow-up asking for real records across the whole window wherever they can be retrieved, 18 archived copies of four of those store pages were taken from the Internet Archive on 2026-12-09 and 2026-12-12 (no crawler) and give the earlier menus, prices and hours of four of the six restaurants; the raw copies also stay off the repository. After the review of 17 December 2026 the scope was revised again, as agreed on the pull request on 24 December: the restaurants, their streets, sections, dishes and brands carry the names DoorDash publishes, where they had invented ones before; 2,036 more restaurants of 13 cities come from 101 archived copies of DoorDash's public list pages, and 92 more of New York from six saved searches and archived store pages; the charges, prices and options are the ones the source gives, so the invented option groups, the seven invented price changes and the small-order fee are gone, and whatever stays synthetic is labelled so. Line 97 asks for "one closed on one weekday": none of the six stores is closed on any weekday, and each keeps the order hours of the observation governing the instant, so the fixture has no closed weekday and the scenarios that need a closed restaurant move the clock to an hour at which one really is closed. Line 20 fixes "a service fee of 12% of the subtotal": the store pages publish the service fee as a rate, 15% of the subtotal on every one of the 18 archived copies that prints it and 17% on 2026-12-08, so the App charges the published rate instead, each order at the rate the change-date rule gives for its day, and src/pricing.cjs holds SERVICE_PERCENT 15 and SERVICE_PERCENT_FROM, the change date the same rule puts between the last copy and the pages, while the later rate stands in the zone of each city, service_fee_percent 17 for New York and Brooklyn; every total, receipt, refund and test figure is regenerated from it. The plan has events for a dish's price, a dish's availability and a restaurant's status only, so six events were added to carry the rest of what the copies show: menu_item.listing_changed (a dish joins or leaves the menu), menu_item.description_changed, menu_item.section_changed (the section a dish sits in), menu_item.renamed (a dish's name), restaurant.hours_changed and restaurant.rating_changed. Dish membership moved from the plan's availability event to menu_item.listing_changed, so a dish no observation lists is off the menu altogether rather than shown sold out. No page or copy marks any dish sold out, so the App's pages call a dish sold out only where a scenario sells it out. The two dishes of r-1 and r-6 that a page shows without a price and without calling them free (mi-882 and mi-1167) can't be ordered either: the tools return them with available false, and the pages say "Price unavailable" for them. One store's page shows no rating at all ("0 ratings"), so that store is unrated in the App and ranks last under Rating, and a restaurant's rating is now allowed to be absent in schemas/seed.schema.json. The same line's small-order fee of $2.49 below $12.00 is not charged any more: the pages say that a small-order fee may apply but print no amount or threshold, and the saved checkout of a $5.29 cart charges none. That checkout also gives the smallest service fee, $2.55, and fits a tax on the dishes and the service fee together. No maximum service fee is modelled, because no page prints one. The tax is the published rate of each city in place of one simulated 8%. The delivery fee is $0, which the pages print to a visitor who is not signed in. The proposal file itself is unchanged.

## Real share by record kind and month

The tables of this section count the six restaurants with a whole menu, whose values change over the window. The listed restaurants have one observation each and are counted under "Real and filled months" above.

### What the App shows, as real, filled and synthetic

Counted over the records the App shows at the same instant, the 15th of each month at 12:00: a dish, its description and its price only while the dish is on the menu. **Real**: a page or archived copy of that very month shows the value. A description counts as read from the page when the page shows one for that dish: its facts are the page's and its wording is this package's own, which is why the kind is named "text rewritten" in both tables. **Filled**: no page of that month shows it, and the value is carried from a real page of another date: the observation that governs the instant, or before a store's first observation that first one. **Derived**: the single price of a dish the page shows only in a two-for offer, and a price that only a page with Pickup chosen shows. **Synthetic**: the rest, which is the delivery fees, the descriptions a copy does not print, the service-fee rate where the store's own page shows another and the dishes without a printed price. The labels are given to single values, not to whole records: "Restaurants" and "Dishes" count whether a page lists the place or the dish, while every such record is mixed, because its ID, its allergen note, its preparation time and the other fields named under "Catalog" are synthetic. The default the repository's data skill sets is 80% real from the month of collection on, and 80% real or filled before it. The account's own records (orders, lines, refunds, ratings, reports and notices) are private kinds and synthetic in every month, so they are not in this table.

| Kind | Real in 2026-12 | Real before it | Real or filled before it | Against 80% |
| --- | --- | --- | --- | --- |
| Restaurants | 6 of 6 (100.0%) | 13 of 138 (9.4%) | 138 of 138 (100.0%) | above |
| Menu sections | 120 of 120 (100.0%) | 301 of 2632 (11.4%) | 2632 of 2632 (100.0%) | above |
| Dishes | 957 of 957 (100.0%) | 2613 of 21981 (11.9%) | 21981 of 21981 (100.0%) | above |
| Descriptions (text rewritten) | 871 of 957 (91.0%) | 1234 of 21981 (5.6%) | 16825 of 21981 (76.5%) | below before 2026-12 |
| Prices | 948 of 957 (99.1%) | 2556 of 21981 (11.6%) | 21542 of 21981 (98.0%) | above |
| Service-fee rate | 6 of 6 (100.0%) | 12 of 138 (8.7%) | 90 of 138 (65.2%) | below before 2026-12 |
| Delivery fees | 0 of 6 (0.0%) | 0 of 138 (0.0%) | 0 of 138 (0.0%) | below in both |
| Hours (restaurant-days) | 42 of 42 (100.0%) | 91 of 966 (9.4%) | 966 of 966 (100.0%) | above |
| Store ratings | 6 of 6 (100.0%) | 13 of 138 (9.4%) | 138 of 138 (100.0%) | above |

Below the default:

- **Descriptions (text rewritten)**, before it: Seven archived copies print no description for most of their dishes (r-6 2025-10-19: 167 of 278; r-6 2025-12-20: 193 of 304; r-2 2025-12-24: 262 of 271; r-2 2026-02-07: 239 of 248; r-2 2026-02-22: 239 of 248; r-2 2026-03-06: 271 of 280; r-6 2026-04-25: 182 of 285). The App holds no description for those dishes in the months these copies govern, and that counts as synthetic: the text of another date is not carried in.
- **Service-fee rate**, before it: The App charges 15% before 2026-09-19, the rate on every archived copy that prints one, but the only page of r-3 and r-5 is of 2026-12-08 and publishes 17%, so no page of those stores shows the earlier rate (42 store-months); for r-1 and r-2 in 2026-08 and r-1, r-2, r-4 and r-6 in 2026-09 the page that governs already publishes 17%. The rate is one rule of the city, but it is counted store by store and is not called filled on the strength of another store's copy. Pages of other New York stores print the earlier rate up to 2026-09-13 (dataset/CHARGES.md).
- **Delivery fees**, in 2026-12 and before it: No page or copy of the six stores shows a fee after the first order: signed out, each shows the first-order offer or $0. The App charges that $0, but a visitor's offer is not counted as a published fee in any month (see "Catalog").

By month, each cell is real / filled / derived or synthetic:

| Month | Restaurants | Menu sections | Dishes | Descriptions (text rewritten) | Prices | Service-fee rate | Delivery fees | Hours (restaurant-days) | Store ratings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 899 / 44 | 0 / 935 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-02 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 899 / 44 | 0 / 935 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-03 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 899 / 44 | 0 / 935 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-04 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 899 / 44 | 0 / 935 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-05 | 1 / 5 / 0 | 20 / 90 / 0 | 88 / 855 / 0 | 87 / 812 / 44 | 88 / 847 / 8 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2025-06 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 899 / 44 | 0 / 935 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-07 | 1 / 5 / 0 | 35 / 75 / 0 | 285 / 658 / 0 | 266 / 633 / 44 | 285 / 650 / 8 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2025-08 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 899 / 44 | 0 / 935 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-09 | 0 / 6 / 0 | 0 / 111 / 0 | 0 / 936 / 0 | 0 / 744 / 192 | 0 / 928 / 8 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-10 | 3 / 3 / 0 | 66 / 47 / 0 | 602 / 340 / 0 | 417 / 330 / 195 | 600 / 333 / 9 | 3 / 1 / 2 | 0 / 0 / 6 | 21 / 21 / 0 | 3 / 3 / 0 |
| 2025-11 | 1 / 5 / 0 | 14 / 99 / 0 | 80 / 861 / 0 | 68 / 678 / 195 | 72 / 854 / 15 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2025-12 | 2 / 4 / 0 | 57 / 61 / 0 | 575 / 420 / 0 | 120 / 398 / 477 | 572 / 405 / 18 | 1 / 3 / 2 | 0 / 0 / 6 | 14 / 28 / 0 | 2 / 4 / 0 |
| 2026-01 | 0 / 6 / 0 | 0 / 118 / 0 | 0 / 972 / 0 | 0 / 518 / 454 | 0 / 957 / 15 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-02 | 2 / 4 / 0 | 38 / 81 / 0 | 342 / 626 / 0 | 99 / 416 / 453 | 341 / 610 / 17 | 2 / 2 / 2 | 0 / 0 / 6 | 14 / 28 / 0 | 2 / 4 / 0 |
| 2026-03 | 1 / 5 / 0 | 17 / 101 / 0 | 280 / 701 / 0 | 9 / 498 / 474 | 247 / 684 / 50 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2026-04 | 1 / 5 / 0 | 39 / 79 / 0 | 285 / 696 / 0 | 103 / 404 / 474 | 285 / 646 / 50 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2026-05 | 0 / 6 / 0 | 0 / 118 / 0 | 0 / 981 / 0 | 0 / 507 / 474 | 0 / 931 / 50 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-06 | 1 / 5 / 0 | 15 / 103 / 0 | 76 / 905 / 0 | 65 / 442 / 474 | 66 / 865 / 50 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2026-07 | 0 / 6 / 0 | 0 / 118 / 0 | 0 / 981 / 0 | 0 / 507 / 474 | 0 / 931 / 50 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-08 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 907 / 0 | 0 / 697 / 210 | 0 / 891 / 16 | 0 / 2 / 4 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-09 | 0 / 6 / 0 | 0 / 120 / 0 | 0 / 957 / 0 | 0 / 871 / 86 | 0 / 948 / 9 | 0 / 0 / 6 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-10 | 0 / 6 / 0 | 0 / 120 / 0 | 0 / 957 / 0 | 0 / 871 / 86 | 0 / 948 / 9 | 0 / 6 / 0 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-11 | 0 / 6 / 0 | 0 / 120 / 0 | 0 / 957 / 0 | 0 / 871 / 86 | 0 / 948 / 9 | 0 / 6 / 0 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-12 | 6 / 0 / 0 | 120 / 0 / 0 | 957 / 0 / 0 | 871 / 0 / 86 | 948 / 0 / 9 | 6 / 0 / 0 | 0 / 0 / 6 | 42 / 0 / 0 | 6 / 0 / 0 |

The long table below reads the same instants more strictly. It counts every catalogue record in every month, with the dishes off the menu; it calls a value observed only when the observation that governs the 15th is itself of that month; and it keeps the values carried back before a store's first observation apart, as assumed. So it gives 10.9% observed and 41.0% observed or inferred, where the short table gives 13.4% real and 78.6% filled of 73150 values shown. Both stand: a filled value is not real, it has a real page of another date as its basis and no source for its own month, and before 2026-12 most of what the App shows is filled.

### Every catalogue record, by the change-date rule

Each month is read at its 15th, 12:00 in America/New_York. Catalog kinds count the records the App holds at that instant (prices, menus, descriptions, hours and ratings as the dataset holds them then); dated kinds count the records dated in that month. The sold-out mark and the allergen declarations are synthetic fields no page publishes. The option groups hold the choices that the printed words of a dish name (see "The choices of a dish"); no saved page prints them as a list. None of the three is a kind of its own here; the dish fields are listed under "Catalog". Each catalog value is observed, inferred, assumed, derived or synthetic. The table gives the observed and the inferred together as "observed or inferred"; only the observed ones are real in the sense of the first table. **Observed**: the value equals the value shown by the observation governing that instant, and that observation's own date falls in the month, so a page or copy of that month shows it; for a description that means its facts, because its text is rewritten. **Inferred**: it equals the governing observation, whose date falls in another month, so no source shows the value in this month and it is carried by the change-date rule (A value that two consecutive observations of a restaurant show differently is taken to change on the day halfway between the two observation dates (the earlier of the two middle days when the gap is an odd number of days), and never on or before the earlier observation's own date, so for observations on adjacent days on the later day, at 06:00 New York time; before a restaurant's first observation its first observed values are carried back.) An inferred value is an inference, not an observation of its month: the day a value moved is never published, and a value between two agreeing observations is taken as unchanged. **Assumed**: the instant is before that restaurant's first observation and the value equals its first observed value, carried back; the month of that first observation counts as assumed as well when the 15th falls before the capture. **Derived**: the page or copy shows no single price for the dish, only a two-for offer, and the App holds the single price that offer implies (see "Unit prices derived from a two-for offer"), or only a page with Pickup chosen shows the price (see "Prices seen only with Pickup chosen"). A derived price is counted apart in every month the observation that shows it governs or is carried back to, in neither the observed nor the inferred part. **Synthetic**: everything else, including a price of a dish the governing observation lists without one (see "Prices the page did not show"), a value the governing observation shows differently ("differs, not counted"), a dish it does not list, the sold-out marks and the delivery fee. Orders, order lines, refunds, ratings, line reports and notices are synthetic in every month: no source publishes them for this account. Every catalogue value an observation covers now changes with the observations: a dish's price (menu_item.price_changed), whether a dish is on the menu (menu_item.listing_changed), its description (menu_item.description_changed), the section it sits in (menu_item.section_changed), its name (menu_item.renamed), a restaurant's order hours (restaurant.hours_changed) and its store rating (restaurant.rating_changed), each at the change date between the two observations that show the value differently, and the published service-fee rate, which the App charges from the same dates. A dish's section and its name are those of the observation governing the instant, like its price and its description: 296 section changes (116 on 2025-08-30, 1 on 2025-09-30, 3 on 2025-10-03, 28 on 2025-11-19, 120 on 2026-02-21, 3 on 2026-06-14, 25 on 2026-08-16) and 3 name changes (1 on 2025-11-19, 2 on 2026-02-21) move them, so an earlier copy's own section names and spellings stand in the App on the dates that copy governs. In the long table a section counts as observed or inferred only where the governing observation puts exactly the dishes in it that the App holds in it at that instant, not where the section name merely exists, and the table counts the sections the App holds at that instant, so their number changes from month to month. Months no copy covers keep the value carried in by the change-date rule, which the table counts as inferred, or before a restaurant's first observation as assumed. A dish the governing observation does not list is off the menu in the months that observation governs and appears nowhere in the App, through menu_item.listing_changed.

**Headline.** Over the 24 months of the window, of 119824 counted catalog values 13013 (10.9%) are **observed**: a store page or archived copy of that very month shows the value. A further 36150 (30.2%) are **inferred**, carried into their month by the change-date rule from an observation of another month, and are not observations of their own month. Together, 49163 of 119824 (41.0%) are observed or inferred; a further 46977 (39.2%) are assumed, carried back before a restaurant's first observation. A further 386 are derived: unit prices that a page shows only as a two-for offer and prices seen only with Pickup chosen, counted as neither observed nor inferred. The 195 orders, 532 lines, 25 refunds, 82 ratings, 9 reports and 611 notices of the window are synthetic in every month and are in none of these figures.

Each cell is observed + inferred / assumed / total. Anything that is none of the three is synthetic or derived: the service-fee rate of a month an archived copy shows at the other rate and an hour or description a copy shows differently among them ("differs, not counted"), and the 386 dish-months whose price is derived: from a two-for offer (3 dishes of r-2 in 1 months, from the 2025-12-24 observation; 6 dishes of r-3 in all 24 months, from the 2026-12-08 observation; 8 dishes of r-4 in 7 months, from the 2026-06-01 observation), or seen only with Pickup chosen (183 dish-months).

| Month | Restaurants | Menu sections | Dishes | On the menu | Descriptions (text rewritten) | Prices | Service-fee rate | Delivery fees | Hours (restaurant-days) | Store ratings | Orders | Lines | Refunds | Ratings | Reports | Notices | Observed or inferred | Observed only | Assumed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 899 / 1203 | 0 + 0 / 935 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 17 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 25 | 0.0% | 0.0% | 83.2% |
| 2025-02 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 899 / 1203 | 0 + 0 / 935 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 20 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 21 | 0.0% | 0.0% | 83.2% |
| 2025-03 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 899 / 1203 | 0 + 0 / 935 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 10 | 0 + 0 / 0 / 26 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 32 | 0.0% | 0.0% | 83.2% |
| 2025-04 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 899 / 1203 | 0 + 0 / 935 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 24 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 31 | 0.0% | 0.0% | 83.2% |
| 2025-05 | 1 + 0 / 5 / 6 | 20 + 0 / 90 / 110 | 88 + 0 / 855 / 1203 | 138 + 0 / 1065 / 1203 | 87 + 0 / 812 / 1203 | 88 + 0 / 847 / 1203 | 1 + 0 / 3 / 6 | 0 + 0 / 0 / 6 | 7 + 0 / 35 / 42 | 1 + 0 / 5 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 23 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 29 | 8.6% | 8.6% | 74.5% |
| 2025-06 | 0 + 1 / 5 / 6 | 0 + 20 / 90 / 110 | 0 + 88 / 855 / 1203 | 0 + 138 / 1065 / 1203 | 0 + 87 / 812 / 1203 | 0 + 88 / 847 / 1203 | 0 + 1 / 3 / 6 | 0 + 0 / 0 / 6 | 0 + 7 / 35 / 42 | 0 + 1 / 5 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 15 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 20 | 8.6% | 0.0% | 74.5% |
| 2025-07 | 1 + 1 / 4 / 6 | 35 + 20 / 55 / 110 | 285 + 88 / 570 / 1203 | 398 + 138 / 667 / 1203 | 266 + 87 / 546 / 1203 | 285 + 88 / 562 / 1203 | 1 + 1 / 2 / 6 | 0 + 0 / 0 / 6 | 7 + 7 / 28 / 42 | 1 + 1 / 4 / 6 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 15 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 12 | 34.3% | 25.6% | 48.9% |
| 2025-08 | 0 + 2 / 4 / 6 | 0 + 55 / 55 / 110 | 0 + 373 / 570 / 1203 | 0 + 536 / 667 / 1203 | 0 + 353 / 546 / 1203 | 0 + 373 / 562 / 1203 | 0 + 2 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 14 / 28 / 42 | 0 + 2 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 22 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 18 | 34.3% | 0.0% | 48.9% |
| 2025-09 | 0 + 2 / 4 / 6 | 0 + 56 / 55 / 111 | 0 + 366 / 570 / 1203 | 0 + 536 / 667 / 1203 | 0 + 198 / 546 / 1203 | 0 + 366 / 562 / 1203 | 0 + 2 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 14 / 28 / 42 | 0 + 2 / 4 / 6 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 17 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 22 | 30.9% | 0.0% | 48.9% |
| 2025-10 | 1 + 1 / 4 / 6 | 36 + 22 / 55 / 113 | 278 + 94 / 570 / 1203 | 398 + 138 / 667 / 1203 | 111 + 90 / 546 / 1203 | 278 + 93 / 562 / 1203 | 1 + 1 / 2 / 6 | 0 + 0 / 0 / 6 | 7 + 7 / 28 / 42 | 1 + 1 / 4 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 29 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 29 | 31.2% | 22.3% | 48.8% |
| 2025-11 | 1 + 3 / 2 / 6 | 14 + 74 / 25 / 113 | 80 + 615 / 246 / 1203 | 108 + 849 / 246 / 1203 | 68 + 438 / 240 / 1203 | 72 + 614 / 240 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 24 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 28 | 59.5% | 7.1% | 20.3% |
| 2025-12 | 2 + 2 / 2 / 6 | 57 + 36 / 25 / 118 | 575 + 174 / 246 / 1203 | 711 + 246 / 246 / 1203 | 120 + 158 / 240 / 1203 | 572 + 165 / 240 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 14 + 14 / 14 / 42 | 2 + 2 / 2 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 30 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 30 | 57.1% | 41.1% | 20.3% |
| 2026-01 | 0 + 4 / 2 / 6 | 0 + 93 / 25 / 118 | 0 + 726 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 278 / 240 / 1203 | 0 + 717 / 240 / 1203 | 0 + 4 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 12 | 0 + 0 / 0 / 38 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 37 | 56.3% | 0.0% | 20.3% |
| 2026-02 | 2 + 2 / 2 / 6 | 38 + 56 / 25 / 119 | 342 + 380 / 246 / 1203 | 451 + 506 / 246 / 1203 | 99 + 176 / 240 / 1203 | 341 + 370 / 240 / 1203 | 2 + 2 / 0 / 6 | 0 + 0 / 0 / 6 | 14 + 14 / 14 / 42 | 2 + 2 / 2 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 25 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 28 | 56.0% | 25.8% | 20.3% |
| 2026-03 | 1 + 3 / 2 / 6 | 17 + 76 / 25 / 118 | 280 + 455 / 246 / 1203 | 313 + 644 / 246 / 1203 | 9 + 258 / 240 / 1203 | 247 + 444 / 240 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 22 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 28 | 55.7% | 17.5% | 20.3% |
| 2026-04 | 1 + 3 / 2 / 6 | 39 + 54 / 25 / 118 | 285 + 450 / 246 / 1203 | 398 + 559 / 246 / 1203 | 103 + 164 / 240 / 1203 | 285 + 406 / 240 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 16 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 18 | 55.7% | 22.4% | 20.3% |
| 2026-05 | 0 + 4 / 2 / 6 | 0 + 93 / 25 / 118 | 0 + 735 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 267 / 240 / 1203 | 0 + 691 / 240 / 1203 | 0 + 4 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 15 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 26 | 55.7% | 0.0% | 20.3% |
| 2026-06 | 1 + 3 / 2 / 6 | 15 + 78 / 25 / 118 | 76 + 659 / 246 / 1203 | 108 + 849 / 246 / 1203 | 65 + 202 / 240 / 1203 | 66 + 625 / 240 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 14 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 18 | 55.7% | 6.8% | 20.3% |
| 2026-07 | 0 + 4 / 2 / 6 | 0 + 93 / 25 / 118 | 0 + 735 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 267 / 240 / 1203 | 0 + 691 / 240 / 1203 | 0 + 4 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 21 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 23 | 55.7% | 0.0% | 20.3% |
| 2026-08 | 0 + 4 / 2 / 6 | 0 + 85 / 25 / 110 | 0 + 661 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 457 / 240 / 1203 | 0 + 651 / 240 / 1203 | 0 + 2 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 14 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 14 | 57.1% | 0.0% | 20.3% |
| 2026-09 | 0 + 4 / 2 / 6 | 0 + 95 / 25 / 120 | 0 + 711 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 631 / 240 / 1203 | 0 + 708 / 240 / 1203 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 10 | 0 + 0 / 0 / 29 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 32 | 62.8% | 0.0% | 20.3% |
| 2026-10 | 0 + 4 / 2 / 6 | 0 + 95 / 25 / 120 | 0 + 711 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 631 / 240 / 1203 | 0 + 708 / 240 / 1203 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 21 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 26 | 62.9% | 0.0% | 20.3% |
| 2026-11 | 0 + 4 / 2 / 6 | 0 + 95 / 25 / 120 | 0 + 711 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 631 / 240 / 1203 | 0 + 708 / 240 / 1203 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 11 | 0 + 0 / 0 / 35 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 34 | 62.9% | 0.0% | 20.3% |
| 2026-12 | 6 + 0 / 0 / 6 | 120 + 0 / 0 / 120 | 957 + 0 / 0 / 1203 | 1203 + 0 / 0 / 1203 | 871 + 0 / 0 / 1203 | 948 + 0 / 0 / 1203 | 6 + 0 / 0 / 6 | 0 + 0 / 0 / 6 | 42 + 0 / 0 / 42 | 6 + 0 / 0 / 6 | 0 + 0 / 0 / 10 | 0 + 0 / 0 / 20 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 30 | 83.2% | 83.2% | 0.0% |

Over the window, by kind: Restaurants 17 observed + 51 inferred = 68 of 144; Menu sections 391 observed + 1196 inferred = 1587 of 2752; Dishes 3246 observed + 8732 inferred = 11978 of 28872; On the menu 4226 observed + 11838 inferred = 16064 of 28872; Descriptions (text rewritten) 1799 observed + 5373 inferred = 7172 of 28872; Prices 3182 observed + 8506 inferred = 11688 of 28872 (386 derived); Service-fee rate 16 observed + 46 inferred = 62 of 144; Delivery fees 0 observed + 0 inferred = 0 of 144; Hours (restaurant-days) 119 observed + 357 inferred = 476 of 1008; Store ratings 17 observed + 51 inferred = 68 of 144; Orders 0 observed + 0 inferred = 0 of 195; Lines 0 observed + 0 inferred = 0 of 532; Refunds 0 observed + 0 inferred = 0 of 25; Ratings 0 observed + 0 inferred = 0 of 82; Reports 0 observed + 0 inferred = 0 of 9; Notices 0 observed + 0 inferred = 0 of 611. All catalog kinds: 13013 observed + 36150 inferred = 49163 of 119824 — observed only 10.9%, observed or inferred 41.0%.

## Monthly coverage

| Month | Orders | Lines | Refunds | Ratings | Reports | Notices | Records | Replay steps | Distinct dates (records) | Distinct dates (with replay log) | After reference clock | Real | Synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 9 | 17 | 2 | 1 | 0 | 25 | 54 | 51 | 9 | 9 | 0 | 0 | 54 |
| 2025-02 | 7 | 20 | 0 | 4 | 0 | 21 | 52 | 52 | 9 | 9 | 0 | 0 | 52 |
| 2025-03 | 10 | 26 | 3 | 2 | 1 | 32 | 74 | 72 | 10 | 11 | 0 | 0 | 74 |
| 2025-04 | 9 | 24 | 2 | 5 | 1 | 31 | 72 | 71 | 10 | 10 | 0 | 0 | 72 |
| 2025-05 | 9 | 23 | 1 | 4 | 1 | 29 | 67 | 65 | 11 | 11 | 0 | 0 | 67 |
| 2025-06 | 6 | 15 | 1 | 4 | 0 | 20 | 46 | 47 | 6 | 6 | 0 | 0 | 46 |
| 2025-07 | 4 | 15 | 0 | 1 | 0 | 12 | 32 | 32 | 4 | 4 | 0 | 0 | 32 |
| 2025-08 | 6 | 22 | 0 | 3 | 0 | 18 | 49 | 612 | 7 | 10 | 0 | 0 | 49 |
| 2025-09 | 7 | 17 | 0 | 4 | 0 | 22 | 50 | 60 | 9 | 11 | 0 | 0 | 50 |
| 2025-10 | 9 | 29 | 1 | 4 | 1 | 29 | 73 | 240 | 9 | 13 | 0 | 0 | 73 |
| 2025-11 | 9 | 24 | 2 | 4 | 1 | 28 | 68 | 683 | 11 | 12 | 0 | 0 | 68 |
| 2025-12 | 9 | 30 | 3 | 3 | 0 | 30 | 75 | 75 | 10 | 11 | 0 | 0 | 75 |
| 2026-01 | 12 | 38 | 1 | 7 | 0 | 37 | 95 | 129 | 13 | 14 | 0 | 0 | 95 |
| 2026-02 | 9 | 25 | 1 | 4 | 0 | 28 | 67 | 600 | 11 | 15 | 0 | 0 | 67 |
| 2026-03 | 9 | 22 | 3 | 3 | 1 | 28 | 66 | 69 | 10 | 12 | 0 | 0 | 66 |
| 2026-04 | 6 | 16 | 0 | 1 | 0 | 18 | 41 | 47 | 7 | 8 | 0 | 0 | 41 |
| 2026-05 | 8 | 15 | 1 | 2 | 1 | 26 | 53 | 52 | 7 | 7 | 0 | 0 | 53 |
| 2026-06 | 6 | 14 | 0 | 4 | 0 | 18 | 42 | 60 | 7 | 9 | 0 | 0 | 42 |
| 2026-07 | 7 | 21 | 1 | 1 | 1 | 23 | 54 | 583 | 8 | 10 | 0 | 0 | 54 |
| 2026-08 | 5 | 14 | 1 | 0 | 0 | 14 | 34 | 219 | 5 | 6 | 0 | 0 | 34 |
| 2026-09 | 10 | 29 | 0 | 8 | 0 | 32 | 79 | 110 | 9 | 10 | 0 | 0 | 79 |
| 2026-10 | 8 | 21 | 0 | 3 | 0 | 26 | 58 | 68 | 8 | 8 | 0 | 0 | 58 |
| 2026-11 | 11 | 35 | 2 | 4 | 1 | 34 | 87 | 92 | 12 | 12 | 28 | 0 | 87 |
| 2026-12 | 10 | 20 | 0 | 6 | 0 | 30 | 66 | 71 | 13 | 14 | 66 | 0 | 66 |

Per-date counts are in `COVERAGE.json` (`dates`).

## Gaps

- Real-data anchor (2025-05-14, 2025-07-11, 2025-10-17, 2025-10-18, 2025-10-19, 2025-10-19, 2025-10-20, 2025-10-24, 2025-10-28, 2025-11-01, 2025-12-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-02-22, 2026-03-06, 2026-04-25, 2026-06-01, 2026-12-08; catalog observed where a page was retrieved; account records synthetic): The whole menus, prices, dish sets, hours and ratings of six restaurants follow the store pages observed on 2026-12-08 and 18 archived copies of four of them: r-1 (2025-05-14), r-6 (2025-07-11), r-4 (2025-10-17), r-2 (2025-10-18), r-2 (2025-10-19), r-6 (2025-10-19), r-2 (2025-10-20), r-4 (2025-10-24), r-4 (2025-10-28), r-4 (2025-11-01), r-6 (2025-12-20), r-2 (2025-12-24), r-2 (2026-02-07), r-1 (2026-02-22), r-2 (2026-02-22), r-2 (2026-03-06), r-6 (2026-04-25), r-4 (2026-06-01). For the other 2 restaurants the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read. Before 2026-12-08 their values are carried back and count as assumed, not observed, in the real-share table. The 2,128 listed restaurants were each read from one card or page, saved from 2026-01-05 to 2026-12-22, and hold those values in the whole window. No order, account or person data was collected, so every dated record stays synthetic.
- No Mail history (stated gap): The 611 notices are in the App's own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.
- Seasonal dishes (stated gap): r-3 and r-5 have only their page of 2026-12-08, and the months before it are carried back from that page. So the seasonal dishes of r-5, such as its holiday boxes, Christmas croissants and pumpkin cheesecake, are on the menu in every month of the window.
- Whole menus (stated gap): The card of a listed restaurant, or the top of its own page, names its popular dishes, and the App has the first four of them, with no sections, descriptions or choices, and with hours only for the 141 whose own page was saved. Whole menus are left out because one request to load a seed is capped at 2 MiB: on 43 store pages a whole menu has 117 dishes on average and takes 14 KB in the App's form, so 2,128 of them would take about 30 MB. The store page of such a restaurant says so.
- 2025-02-14 to 2025-02-21 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-03-21 to 2025-03-28 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-05-27 to 2025-06-06 (11 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-07-12 to 2025-07-21 (10 days without any App record): The account holder is away from 2025-07-12 to 2025-07-20, so the generator plans no orders.
- 2025-07-23 to 2025-07-29 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-08-19 to 2025-08-30 (12 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-09-14 to 2025-09-20 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-09-27 to 2025-10-03 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-12-14 to 2025-12-20 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-04-11 to 2026-04-17 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-04-19 to 2026-04-26 (8 days without any App record): The account holder is away from 2026-04-20 to 2026-04-23, so the generator plans no orders.
- 2026-06-13 to 2026-06-20 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-08-08 to 2026-08-21 (14 days without any App record): The account holder is away from 2026-08-08 to 2026-08-16, so the generator plans no orders.

## Representative records

| Example | Order | Placed | Restaurant | Address | Mode | Status | Lines | Total | Refunds | Rating |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| first order of the window | o-1 | 2025-01-01T18:33:00-05:00 | Little Mint: Thai Kitchen | a-1 | asap | delivered | 1 × Pad Thai; 1 × Pad See Ew | $44.44 | — | 4 stars |
| last order of the window | o-195 | 2026-12-31T18:02:00-05:00 | Dim Sum Palace | a-1 | asap | delivered | 1 × Szechuan Wonton W.shrimp&Pork; 1 × Kung Po Chicken | $47.82 | — | 4 stars |
| first order after the reference clock | o-182 | 2026-11-19T16:19:00-05:00 | Maya Taqueria | a-1 | scheduled | delivered | 1 × Regular Burrito (Meat); 1 × Chips & Guacamole (Party size); 1 × Cheese Quesadilla | $63.54 | — | — |
| office lunch with a line for a colleague | o-49 | 2025-06-25T11:39:00-04:00 | Little Mint: Thai Kitchen | a-2 | asap | delivered | 1 × Pad Thai; 2 × Spiced Pepper Wings — Carlos; 2 × Vietnamese Iced Coffee | $67.92 | — | 3 stars: Mains were fine, but the sides had gone cold. |
| scheduled dinner released at its time | o-26 | 2025-03-30T13:39:00-04:00 | Maya Taqueria | a-1 | scheduled | delivered | 1 × Chips & Guacamole (Large); 1 × Regular Burrito (Meat); 1 × Specialty Chicken Taco — For Alex; 1 × Homemade Aguas Frescas (Jamaica) | $47.17 | — | — |
| breakfast scheduled the evening before | o-11 | 2025-02-03T21:17:00-05:00 | NY Bakery and Desserts | a-1 | scheduled | delivered | 1 × Classic Egg Salad Sandwich; 1 × Pistachio Croissant — For Sam | $26.04 | — | — |
| delayed order | o-18 | 2025-03-04T12:03:00-05:00 | Maya Taqueria | a-2 | asap | delivered | 1 × Regular Burrito (Specialty veggie); 1 × Elote | $27.40 | — | — |
| line removed as unavailable while preparing | o-20 | 2025-03-08T09:27:00-05:00 | NY Bakery and Desserts | a-1 | asap | delivered | 1 × Classic Egg Salad Sandwich; 2 × Butter Croissant — Alex [removed: unavailable] | $33.93 | rf-4 line_unavailable $15.02 | — |
| reported line refunded | o-17 | 2025-03-01T20:10:00-05:00 | The Gyro Project | a-1 | asap | delivered | 1 × TGP Platter; 1 × Classic Greek Salad [reported wrong]; 1 × Pita — Alex; 1 × Baklava; 2 × Hummus Dip | $106.30 | rf-3 line_reported $17.37 | 1 stars |
| rejected by the restaurant | o-2 | 2025-01-06T12:51:00-05:00 | Little Mint: Thai Kitchen | a-2 | asap | cancelled (rejected) | 2 × Pad Thai | $39.44 | rf-1 cancelled $39.44 | — |
| not accepted within 20 minutes | o-155 | 2026-08-23T18:23:00-04:00 | Little Mint: Thai Kitchen | a-1 | asap | cancelled (not_accepted) | 1 × Pad Thai; 1 × Malaysian Curry — Sam; 1 × Pad See Ew — Alex | $66.91 | rf-23 cancelled $66.91 | — |
| cancelled by the account holder before preparation | o-98 | 2026-01-05T19:05:00-05:00 | Little Mint: Thai Kitchen | a-1 | asap | cancelled (account_holder) | 1 × Malaysian Curry; 1 × Spiced Pepper Wings; 1 × Pad See Ew — Kids; 1 × Tom Yum Soup — Sam | $69.60 | rf-16 cancelled $69.60 | — |
| cancelled by the account holder while preparing | o-79 | 2025-11-09T17:29:00-05:00 | Little Mint: Thai Kitchen | a-1 | asap | cancelled (account_holder) | 1 × Malaysian Curry; 1 × Pad See Ew; 1 × Spiced Pepper Wings — For Sam | $58.65 | rf-11 cancelled $5.00 | — |

Timelines and notices of these orders are in `COVERAGE.json` (`representative`).

## Loading and query demonstration

Real Core 1.6.0 over MCP stdio: Infra loads each selection with env.load_seed (data, virtual_now and provenance bundle) and reads env.snapshot; the Agent reads plateway.account.get, plateway.orders.list, plateway.orders.get for every listed order, plateway.cart.get and plateway.menu_items.get; the first staged event, if any, is applied with env.apply_event.

| As of | Seed ID | env.load_seed | Agent clock | Steps applied / withheld | Orders selected / listed | Same IDs | Latest listed order | Listed from the as-of instant |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-01-01T00:00:00-05:00 | `plateway-delivery-asof-20260101T050000.000Z-8671eeb749c0` | ready, 11939 objects, bundle `plateway-delivery-asof-20260101T050000.000Z-8671eeb749c0`, automated checks pass | 2026-01-01T00:00:00-05:00 | 2060 / 2100 | 94 / 94 | yes | 2025-12-29T19:53:00-05:00 | 0 |
| 2026-08-23T18:43:00.001-04:00 | `plateway-delivery-asof-20260823T224300.001Z-802b0c06cb01` | ready, 12000 objects, bundle `plateway-delivery-asof-20260823T224300.001Z-802b0c06cb01`, automated checks pass | 2026-08-23T18:43:00.001-04:00 | 3812 / 348 | 155 / 155 | yes | 2026-08-23T18:23:00-04:00 | 0 |
| 2026-11-18T12:00:00-05:00 | `plateway-delivery-asof-20261118T170000.000Z-4ea31e41c3bf` | ready, 12026 objects, bundle `plateway-delivery-asof-20261118T170000.000Z-4ea31e41c3bf`, automated checks pass | 2026-11-18T12:00:00-05:00 | 4059 / 101 | 181 / 181 | yes | 2026-11-16T14:50:00-05:00 | 0 |
| 2026-12-15T00:00:00-05:00 | `plateway-delivery-asof-20261215T050000.000Z-541ae7b2aa57` | ready, 12034 objects, bundle `plateway-delivery-asof-20261215T050000.000Z-541ae7b2aa57`, automated checks pass | 2026-12-15T00:00:00-05:00 | 4118 / 42 | 189 / 189 | yes | 2026-12-13T18:29:00-05:00 | 0 |
| 2027-01-01T00:00:00-05:00 | `plateway-delivery-asof-20270101T050000.000Z-c04ace8ba578` | ready, 12040 objects, bundle `plateway-delivery-asof-20270101T050000.000Z-c04ace8ba578`, automated checks pass | 2027-01-01T00:00:00-05:00 | 4160 / 0 | 195 / 195 | yes | 2026-12-31T18:02:00-05:00 | 0 |

| As of | Lines | Refunds | Ratings | Reports | Notices | Monthly read-back equals the selection | Timers committed | Open orders (same as Core reads) | Cart lines | mi-13 price | Staged events | First staged event applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-01-01T00:00:00-05:00 | 262 | 15 | 39 | 5 | 297 | yes | 0 | none (yes) | 0 | $23.95 | 1329 | menu_item.price_changed at 2026-01-15T06:00:00-05:00: committed; then mi-144 $8.50, available |
| 2026-08-23T18:43:00.001-04:00 | 424 | 23 | 61 | 8 | 486 | yes | 1 | none (yes) | 0 | $23.95 | 33 | menu_item.price_changed at 2026-09-04T06:00:00-04:00: committed; then mi-436 $21.49, available |
| 2026-11-18T12:00:00-05:00 | 502 | 25 | 75 | 9 | 568 | yes | 0 | none (yes) | 0 | $23.95 | 3 | menu_item.availability_changed at 2026-11-27T16:00:00-05:00: committed; then mi-12 $18.95, available |
| 2026-12-15T00:00:00-05:00 | 520 | 25 | 79 | 9 | 593 | yes | 0 | none (yes) | 0 | $23.95 | 2 | restaurant.status_changed at 2026-12-24T15:00:00-05:00: committed; then r-4 paused, 4.6 from 3003 ratings |
| 2027-01-01T00:00:00-05:00 | 532 | 25 | 82 | 9 | 611 | yes | 0 | none (yes) | 0 | $23.95 | 0 | — |

Lines, refunds, ratings and reports are read back with plateway.orders.get, notices with env.snapshot. The first row cuts one millisecond after an acceptance limit passed with no later step yet: the selection commits that timer, as the App's next write would, so its order is cancelled in the seed and in Core's reads alike and is not an open order. At 2027-01-01T00:00:00-05:00 the whole window is loaded; its monthly read-back (`loading.instants[].monthly_read_back` in `COVERAGE.json`) equals the monthly table above, which `dataset/coverage.cjs` checks.
