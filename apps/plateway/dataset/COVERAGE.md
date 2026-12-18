# Plateway delivery dataset: coverage

Environment dataset coverage of the Plateway delivery dataset plateway-delivery-2025-2026, whole window. Not a Task history report: a Task reports its own selection after its first-session cutoff (dataset/as-of.cjs).

- Dataset: `plateway-delivery-2025-2026`; window 2025-01-01 to 2026-12-31 inclusive; time zone `America/New_York`; reference clock (the fixture clock) `2026-11-18T12:00:00-05:00`.
- Reproduce: `node dataset/generate.cjs --check`, then `node dataset/coverage.cjs --check` from `apps/plateway`. This file and `COVERAGE.json` are written by `dataset/coverage.cjs`.
- Counting: Every timestamp is ISO 8601 with its offset; each is converted to its calendar date in America/New_York before counting. No record is date-only. A date counts once however many records or sources fall on it. Records outside the window and invalid dates would be excluded and listed; there are none.
- Smoke fixture and delivery dataset: `fixtures/minimal.json` and this dataset share the account and the catalog (equal at the fixture clock, checked by `tests/t26-dataset.test.cjs`) but have independent order histories. The fixture serves the business tests, the examples and the proposal's example events; the dataset serves evaluation, and Tasks select their history from it with `dataset/as-of.cjs`. The IDs overlap but name different orders: the fixture's `o-1` … `o-12` (and its `ol-`, `rf-` and `n-` IDs) are not the dataset's, and the proposal's example events name fixture IDs.

## Sources

| File | Role | Kind | Bytes | SHA-256 |
| --- | --- | --- | --- | --- |
| `dataset/base.json` | Seed at the window start 2025-01-01T00:00:00-05:00: the account, addresses, cards, zones, restaurants and the menu as the earliest observation of each restaurant shows it (prices and the dish set observed on archived store pages for four restaurants, carried back from 2026-12-08 for the other two; see "Catalog"); no orders. | mixed | 571941 | `68d0f07d2f54f9d7a8cb94bd4d4cf9970f236b5cbd91136e9926f7c23ebb5a17` |
| `dataset/replay.json` | Every committed step in time order: the account holder's tool calls and Infra events, each with its time. | synthetic | 698317 | `18d607d3736174c890b2ae5df84c1fed2eeade372d94b99f5ceac745c528e6fc` |
| `dataset/full.json` | Seed at 2027-01-01T00:00:00-05:00, the state after every step: all records of the window. | mixed | 1395591 | `327ec7ed7d097841b303f46e8ce5747b892cfd500e289d715cabca35c8a698ba` |

`dataset/base.json` and `dataset/full.json` are mixed, not synthetic: both hold the observed catalogue (sections, names, descriptions with their text rewritten, prices, and for four restaurants the dish set over time) beside synthetic account and order records. `dataset/replay.json` holds only steps the App wrote during the replay, so it is synthetic throughout, although the menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, restaurant.hours_changed and restaurant.rating_changed steps among them carry observed values.

Method: `dev/catalogue.cjs` (`bee4e734e2c520c6…`), `dataset/lib.cjs` (`ab857d307a0ff982…`), `dataset/feedback.cjs` (`aa39ced4f7f8f89f…`), `dataset/observed.cjs` (`725f2e5dc37d54ed…`), `dataset/generate.cjs` (`a34d9d3221bc8104…`), `dataset/as-of.cjs` (`63947f6bb1a9425b…`), `dataset/coverage.cjs` (`c0e17cc21c701351…`); full hashes in `COVERAGE.json`.

## Record kinds, IDs and date fields

| Kind | Source | Records at | Stable ID | Date field | Records | Distinct dates | Earliest | Latest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| order | `dataset/full.json` | `orders[]` | `orders[].id` | placed_at | 198 | 190 | 2025-01-01 | 2026-12-31 |
| order_line | `dataset/full.json` | `orders[].lines[]` | `orders[].lines[].id` | placed_at of the parent order | 549 | 190 | 2025-01-01 | 2026-12-31 |
| refund | `dataset/full.json` | `orders[].refunds[]` | `orders[].refunds[].id` | at | 36 | 36 | 2025-01-01 | 2026-12-31 |
| rating | `dataset/full.json` | `orders[].rating` | `<order id>/rating` | rating.at | 72 | 70 | 2025-01-14 | 2026-12-24 |
| line_report | `dataset/full.json` | `orders[].lines[].report` | `<line id>/report` | report.at | 13 | 13 | 2025-01-13 | 2026-12-04 |
| notice | `dataset/full.json` | `notices[]` | `notices[].id` | at | 618 | 196 | 2025-01-01 | 2026-12-31 |
| replay_step | `dataset/replay.json` | `steps[]` | `steps[].id` | at | 4193 | 253 | 2025-01-01 | 2026-12-31 |

Excluded from date counts:

- restaurants[] and dishes[] in dataset/full.json (1209): Catalog records describe the menu as it stands and carry no occurrence date; their dated changes are the replay steps menu_item.price_changed, menu_item.listing_changed, menu_item.description_changed, menu_item.section_changed, menu_item.renamed, menu_item.availability_changed, restaurant.hours_changed, restaurant.rating_changed and restaurant.status_changed. Their real, synthetic and mixed fields are listed under "Catalog" below.
- holder, zones[], addresses[] and cards[] in dataset/full.json (10): Account rows with no occurrence date.
- dataset/base.json (0): Holds only the account and catalog at the window start; no dated records.
- Invalid dates: 0; records outside the window: 0.

## Totals

- Dated records in `dataset/full.json`: 1486 (198 orders, 549 order lines, 36 refunds, 72 ratings, 13 line reports, 618 notices). App records (`plugin.records`: restaurants, dishes and orders): 1407.
- Replay steps in `dataset/replay.json`: 4193.
- Coverage figure: **222** distinct dates. Counted over the records loaded into the App (dataset/full.json), which Agents and Infra read back. The global count over both sources adds 31 days on which the replay log holds only 22 cart edits and 1917 menu or restaurant events; those days have no App record. Per source: `dataset/full.json` 222, `dataset/replay.json` 253; global deduplicated count over both sources: 253.
- Earliest date 2025-01-01, latest date 2026-12-31. Months without orders: none.

## Real and synthetic

- Real 0, synthetic 1486, mixed 0. Every dated record and step is synthetic, written by the App while dataset/generate.cjs replayed it; none was collected or observed. The catalog they order from is mixed: see "Catalog", and "Real share by record kind and month" for the share of catalog values that are observed in each month.

| Partition | From | To | Records | Replay steps |
| --- | --- | --- | --- | --- |
| synthetic, dated before the reference clock | 2025-01-01T00:00:00-05:00 | 2026-11-18T12:00:00-05:00 | 1367 | 4070 |
| synthetic, dated at or after the reference clock: generated, never observed | 2026-11-18T12:00:00-05:00 | 2027-01-01T00:00:00-05:00 | 119 | 123 |

## Catalog: observed menus with synthetic fields

- Observed: `dataset/menus.json`, the six restaurants' menus as their public store pages showed them on 2026-12-08 (America/New_York). Method: One delivery area's six public store pages were saved by hand in a signed-out session with a delivery address set, as an HTTP archive, on 2026-12-08 (no crawler). Each menu was read from the store page's own page data (the structured-data block lists at most 91 dishes, so the page data's full menu was used; every dish the structured data lists is in it with the same price). The store's popularity section and its repeats were dropped. Restaurant, brand and person names inside dish names, descriptions and sections were replaced, the city name and the logo designs that one store's gift and holiday rows describe were left out, and Chinese text that repeats the English in eight descriptions was left out, and so was a sentence about the page's picture in six. Every description was then rewritten as "text_policy" says. Reviews were not read. The raw pages stay off the repository.
- Text policy: descriptions rewritten. Every description was written for this package from the facts of the collected one: ingredients, sides, choices, counts, sizes, cooking, spice level, dietary words and warnings. The facts are the page's and the wording is not, so no description is a quotation. Only a text that is nothing but a bare fact, such as a size, a count, "Vegan." or a drink with its volume, can read the same as the page's. Names, sections, prices and dates stay as collected, apart from the replacements in each row's notes. The texts of one dish on different dates differ where their facts or words did; texts that differed only in white space, punctuation, case or a word without a fact can be the same here.
- Archive SHA-256: `e7bb5b65be90b6fec39d1e63664432fb739ceeb1a9442bc910b86fbb83a59449`. SHA-256 of the private HTTP archive the six store pages were read from; the archive itself is not in the repository.
- Dishes: 1203 records, all mixed. Real: section, name, description, price_cents, listed. Mixed: available (listed follows the archived copies for the four restaurants that have them, through menu_item.listing_changed, and is carried back from 2026-12-08 for the other two; available, the sold-out mark, is synthetic throughout, because no page or copy marks any dish sold out. It carries the 8 scenario steps, the one dish a scenario starts sold out, and the dishes whose page or copy shows no price and does not call them free; those can't be ordered, and the App's pages say "Price unavailable" for them, not that they are sold out.). Synthetic: id, allergens, option_groups. 206 dishes had no description on the page or copy that gives them (79 of the 957 on the 2026-12-08 pages). Each dish is a mixed record: its section, name, price and place on the menu are the observed ones (with names replaced, and with the exceptions for prices below), and its description holds the facts the page gives, in this package's own words (text rewritten); its ID, sold-out mark, allergen declarations and option groups are synthetic. The declarations are read off every name and description the dish carries in the window (dev/catalogue.cjs) and use the nine allergens of schemas/seed.schema.json; that list has crustacean shellfish but no molluscs, so a dish of squid, clam, conch, oyster or scallop alone declares neither. Not every price is one the governing page prints. Four kinds are not: the 4 dishes a page shows without a price, which hold 0 cents; the 17 dishes a page prices only in a two-for offer, from which the single price is derived; the 39 prices that only a page with Pickup chosen shows, which count as derived too; and the 7 synthetic price changes of 6 dishes, which hold a price away from the page before 2026-12-08 and, for mi-13 and mi-26, after it. The prices these dishes hold away from the page are invented; before a restaurant's first page every other price is carried back from that page. dataset/as-of.cjs names every price of the four kinds that stands at the instant asked, under "catalog_exceptions", and the sentence on the App's pages says the same. A dish whose page showed no description carries the synthetic text "No description on the menu." in the data and the tools; the App's pages show nothing in its place. 957 records come from the 2026-12-08 pages and 246 from the archived copies alone, listed under "Dishes withdrawn before 2026-12-08". The synthetic order history and the dataset order only the 48 dishes that carry the scenario roles, and only on dates when the governing observation lists them; 26 of them, and no other dish, have option groups. These groups are synthetic: the product shows options in its dish window, but the saved store pages do not hold them, so a description can mention a choice that the App does not offer, as those of 81 dishes without option groups do (a protein, a noodle, a size).
- Earlier prices: 1077 price changes: 1065 observed between two neighbouring observations, 5 derived (one of the two shows only a two-for offer) and 7 synthetic (1075 before 2026-12-08, 2 after it); 557 dishes carry an earlier price at the window start. For r-1, r-2, r-4, r-6 the earlier prices come from the archived copies: each copy gives the price of the dishes it lists from its own date, and the 1070 changes between observations are the differences between two neighbouring observations of the same dish, dated by the change-date rule. 1065 of them are observed, because both observations print the price, and 5 are derived, because one of the two shows the dish only in a two-for offer and the App holds the single price that offer implies. The date itself is inferred, not observed: no source says on which day the price moved. Before a restaurant's first observation its first observed price is carried back and is assumed, not observed. For the other 2 restaurants the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read. Their prices in dataset/base.json before 2026-12-08 and their 7 menu_item.price_changed steps are synthetic, derived from the observed price and listed under "synthetic"; the last synthetic change before 2026-12-08 ends at the observed price, and the two later ones come after it. The derived changes: 2026-02-28 mi-155 (r-2) $42.95 to $59.95; 2026-07-22 mi-155 (r-2) $59.95 to $61.95; 2026-02-15 mi-431 (r-4) $4.50 to $5.00; 2026-02-15 mi-432 (r-4) $4.50 to $5.00; 2026-02-15 mi-433 (r-4) $4.50 to $5.00. The synthetic changes: 2026-06-01 mi-25 (r-5) $6.50 to $6.90; 2026-06-01 mi-28 (r-5) $9.50 to $9.90; 2026-06-01 mi-30 (r-5) $4.75 to $5.00; 2026-09-08 mi-13 (r-3) $22.95 to $23.95; 2026-09-08 mi-14 (r-3) $15.25 to $15.95; 2026-12-10 mi-13 (r-3) $23.95 to $24.95; 2026-12-10 mi-26 (r-5) $10.90 to $11.50.
- People: The account holder, addresses, cards, orders, couriers and every person are synthetic (anonymised); the pages' reviews were not read.

| Restaurant | Saved page | Collected | Represents | Dishes | Withdrawn before it | Sections | Dropped | Real | Mixed | Synthetic | Rating | Hours |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| r-1 Basil Row | `src-r1-2026-12-08` | 2026-12-08T22:53:06-05:00 | 2026-12-08 | 58 | 81 | 15 | Most Ordered (12 repeats) | menu, rating, hours | none | name, cuisines, delivery_fee_cents, prep_minutes, zones, status | 4.5 from 3749 ratings, as shown | the order hours of the observation governing each instant |
| r-2 Lantern Noodle House | `src-r2-2026-12-08` | 2026-12-08T22:56:09-05:00 | 2026-12-08 | 242 | 71 | 16 | Most Ordered (12 repeats) | menu, rating, hours | none | name, cuisines, delivery_fee_cents, prep_minutes, zones, status | 4.6 from 3136 ratings, as shown | the order hours of the observation governing each instant |
| r-3 Olive & Ember | `src-r3-2026-12-08` | 2026-12-08T22:56:43-05:00 | 2026-12-08 | 65 | 0 | 10 | Most Ordered (12 repeats) | menu, rating, hours | none | name, cuisines, delivery_fee_cents, prep_minutes, zones, status | unrated: the page showed "0 ratings", so the App shows no rating and ranks the store last under Rating | the order hours of the observation governing each instant |
| r-4 Masa Verde | `src-r4-2026-12-08` | 2026-12-08T22:57:14-05:00 | 2026-12-08 | 85 | 23 | 18 | Most Ordered (12 repeats) | menu, rating, hours | none | name, cuisines, delivery_fee_cents, prep_minutes, zones, status | 4.6 from 3003 ratings, as shown | the order hours of the observation governing each instant |
| r-5 Hearth & Crumb | `src-r5-2026-12-08` | 2026-12-08T22:57:29-05:00 | 2026-12-08 | 181 | 0 | 15 | Most Ordered (12 repeats) | menu, rating, hours | none | name, cuisines, delivery_fee_cents, prep_minutes, zones, status | 4.2 from 203 ratings, as shown | the order hours of the observation governing each instant |
| r-6 Saffron Lane | `src-r6-2026-12-08` | 2026-12-08T22:57:44-05:00 | 2026-12-08 | 326 | 71 | 46 | Most Ordered (12 repeats) | menu, rating, hours | none | name, cuisines, delivery_fee_cents, prep_minutes, zones, status | 4.5 from 9129 ratings, as shown | the order hours of the observation governing each instant |

Why each restaurant field is synthetic: name: invented; it replaces the store's name (the anonymisation); cuisines: the App's tags, each borne out by the observed menu; delivery_fee_cents: no standard fee can be read from the saved sessions, as the next sentences say; prep_minutes: the pages show a delivery estimate for the address, not a preparation time; zones: the App's delivery zones and estimates; status: the App's state; scenarios pause a restaurant. The delivery fee is synthetic: signed out, the page of each of the six stores and its cards in the search lists read “$0 delivery fee, first order”; the home-feed cards of Hearth & Crumb and Saffron Lane read “$0 delivery fee” without naming an offer, against those stores' own pages; and no store is shown with a fee other than $0, so a standard fee can't be read from the saved sessions. The header of every archived copy reads “$0 delivery fee, first order” as well. What was searched for one, in the saved traffic of the two signed-out sessions of 2026-12-08 that the six store pages were read from: the fee line in the header of each store page, every store card that carries a delivery-fee text, and the logging record of each card, which repeats the text with its amount. The sessions hold 1,154 store cards of 330 different stores, and each of these stores has a card with such a text: 243 stores the first-order offer and 135 stores “$0 delivery fee” with no word of an offer, 48 of them both, on different cards. The amount logged with every card is 0. The only other fee text on a page is the title of a row of the home page, “Under $1 delivery fee”, a heading and not a store's fee. The amounts $0.99, $1.99 and $2.99 occur only in an example feed, with dates of February 2024, inside one script file of the website that both sessions loaded, and belong to no card. The sessions don't say which of the two texts, the one with an offer or the one without, is a store's standard fee, so `delivery_fee_cents` stays synthetic and the real-share table counts no delivery fee as real in any month. The service fee is published as a rule without amounts: 15% of the subtotal for most restaurant orders on 17 of the 18 archived copies (r-6's of 2025-12-20 prints no rate), of 16 dates from 2025-05-14 to 2026-06-01, and 17% on 2026-12-08; the page says a flat minimum applies on small orders and a flat maximum on large ones, and publishes neither amount, nor the amount of the small-order fee. The App charges the rate the governing observation publishes: 15% of the subtotal up to 2026-09-04 and 17% from that day (src/pricing.cjs, SERVICE_PERCENT_BEFORE, SERVICE_PERCENT and SERVICE_PERCENT_FROM). The 17 archived copies that print a rate all publish 15% (r-6's of 2025-12-20 prints no rate) and the 2026-12-08 pages publish 17%, so the rate changes once, on the day the change-date rule puts between the last copy (2026-06-01) and the pages, at 06:00. Every order of the window is charged the rate the App holds on its own day. The share tables count the rate store by store, and not as real or filled where the store's governing page shows the other rate. The approved plan fixes a simulated 12% (proposals/environment/plateway-delivery.md, line 20); the change is recorded under "Changed work". The pages say a flat maximum service fee may apply on larger subtotals and publish no amount, so no maximum is modelled: the App charges the published rate of the subtotal however large the order. The App keeps the approved plan's simulated small-order fee of $2.49 below a $12.00 subtotal and its 8% tax, both synthetic: the pages name a small-order fee and give its amount only as a template, and publish no tax rate. The delivery fee stays synthetic for the reason above: it is the one catalogue kind no observation covers. The prices of the dishes have their own exceptions, named with the dishes above. The notes on each observed dish (names replaced, a description shortened before it was rewritten, Chinese text that repeats the English left out, prices shown as offers) are in `dataset/menus.json`.

### Prices the page did not show

4 dishes. These dishes showed no price on the page or the archived copies that give them, and the catalogue records 0 cents. The set is read from every observation, not from the 2026-12-08 pages alone. A price no observation shows is no observed value, so it counts as neither observed nor inferred in any month, and a dish is sold at $0.00 only where the page or copy itself calls it free.

| Dish | Restaurant | Section | Name | Shown without a price on | On the 2026-12-08 menu | Available in the App | What the App does |
| --- | --- | --- | --- | --- | --- | --- | --- |
| mi-461 | r-4 | Free Condiments! | ¡Homemade Salsa! | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01, 2026-06-01, 2026-12-08 | yes | yes | kept available at $0.00: the section it sits in is named "Free Condiments!", so the page itself says the dish is free |
| mi-462 | r-4 | Free Condiments! | Plastic Utensils and Napkins | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01, 2026-06-01, 2026-12-08 | yes | yes | kept available at $0.00: the section it sits in is named "Free Condiments!", so the page itself says the dish is free |
| mi-882 | r-6 | Sides | OLC | 2026-12-08 | yes | no | marked unavailable: the page gives this dish no price and does not say it is free, so the App refuses it like any unavailable dish |
| mi-1167 | r-1 | Catering - Utensils | Utensil | 2026-02-22 | no | no | marked unavailable: the archived copy that shows it gives this dish no price and does not say it is free, so the App refuses it like any unavailable dish |

8 more dishes have a price of another kind. The 2026-12-08 pages print the price of these dishes with a plus: it is the price before options. The App has no such option for them and charges that price, so the amount is the page's and the missing plus is the App's simplification. It counts as real, because the page prints it.

| Dish | Restaurant | Section | Name | Price before options |
| --- | --- | --- | --- | --- |
| mi-359 | r-3 | Entrees. | Greek Club Sandwich | $19.95 |
| mi-36 | r-6 | Lassi | Mango Lassi | $7.26 |
| mi-912 | r-6 | Lassi | Rose Lassi | $7.26 |
| mi-913 | r-6 | Lassi | Strawberry Lassi | $7.26 |
| mi-914 | r-6 | Lassi | Salty Lassi | $7.26 |
| mi-915 | r-6 | Lassi | Sweet Lassi | $7.26 |
| mi-923 | r-6 | Non Alcoholic Beverages | Sparkling Spring Water | $5.06 |
| mi-925 | r-6 | Non Alcoholic Beverages | Still Spring Water | $5.06 |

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

Earlier copies of four of the store pages were taken from the Internet Archive (eighteen copies in all) (raw snapshots retrieved on 2026-12-09 and 2026-12-12; no crawler) and read the same way: the full menu from the page's own page data, the popularity section dropped, the same names replaced, the descriptions rewritten, reviews not read. Each copy is cited by its opaque reference under "sources", with the SHA-256 of the raw file, which stays off the repository, and the date that copy was retrieved. "order_type_shown" says whether the page was seen with Delivery or with Pickup chosen; where a Pickup page is the only one that shows a dish at a price, the row says so in its notes. Its rows are the dishes and prices as that page showed them on its date; a row's "december" holds at most one index in "dishes", the 2026-12-08 dish it is the same dish as. The matching is one to one: every row and every December dish is used at most once. It runs in two passes over the December dishes in the page's own order, the first pass pairing a dish with the first unused row that has the same section and the same name, the second pairing each dish still unpaired with the first unused row of the same name in any section; within a pass the first unused row in the archived page's own order wins. It compares the names the pages themselves print, before the replacement, so two dishes whose names are equal only after a brand name was replaced are not paired. A row with no index was on the archived page and is not on the December page; a December dish no row holds was not on that archived page. Change-date rule: A value that two consecutive observations of a restaurant show differently is taken to change on the day halfway between the two observation dates (the earlier of the two middle days when the gap is an odd number of days), and never on or before the earlier observation's own date, so for observations on adjacent days on the later day, at 06:00 New York time; before a restaurant's first observation its first observed values are carried back.

Four of the six restaurants have an earlier copy: r-1, r-2, r-4, r-6, with 18 copies between them. For the other 2, the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read.

The Internet Archive index was searched for each of the six store pages in the two URL forms the archive keeps apart, the store-name form (the page slug ending in the store id) and the bare store-id form, on 2026-12-09 and in two passes on 2026-12-12. Each query asked for every capture of that form between 2025-01-01 and 2026-12-31 with status 200 and type text/html, one per distinct digest. Every form of every store has been answered: r-1, r-2, r-4 and r-6 have captures inside the window, r-3 and r-5 have none under either form. In the first pass of 2026-12-12 four queries were first answered with a server error; three of them were asked again and answered, and the fourth rests on its answer of 2026-12-09. The second pass asked only for one form of r-6, which had not been answered before. 27 copies were fetched in all, 5 on 2026-12-09 and 22 on 2026-12-12, and every one of them carried a full menu in its page data, so no copy is recorded as searched and empty. 18 are read here and 9 were read and not used; they are listed with their SHA-256 and the reason in dataset/COVERAGE.json ("not_used"). One is an earlier capture of r-2 from 2025-10-19: it represents the same date as the later copy that is used, its menu differs from it by one dish, and a date is observed once. The other 8 are of r-6 (2025-10-24, 2025-10-28, 2025-10-30, 2025-12-22, 2025-12-26, 2025-12-28, 2025-12-30, 2026-01-02). They show the store's page with Pickup chosen, and at this store the pickup prices are lower: each price on the delivery copy of 2025-10-19 or 2025-12-20 is 10% above the same dish's price on them. Plateway only delivers, so a pickup price is not a price it would show, and these copies are left out whole rather than read for some fields and not for others. Their menus are those of the two delivery copies, except that the one of 2026-01-02 no longer lists six dishes and describes three drinks in other words. So no copy used here shows r-6 in 2026-01. Five of the copies that are used show the page with Pickup chosen too (r-2 of 2025-10-19, 2025-10-20 and 2026-03-06 and r-4 of 2025-10-28 and 2025-11-01). Their menus, sections, hours and ratings are read like those of every other copy. Of the 927 dish rows on them, 888 have the price that the nearest page with Delivery chosen gives the same dish, 1 has another, and 38 are of dishes that no page with Delivery chosen lists. The last two kinds count as derived, not as real: see "Prices seen only with Pickup chosen". Three more captures the index lists were not fetched, because each was taken within seconds of a copy that was. The index writes its times in UTC, so a capture of an evening in New York is listed there under the next day.

| Restaurant | Saved copy | Represents | Retrieved | SHA-256 of the raw copy | Dishes | Listed with the same price | Listed with another price | Not listed | Not on the later menu | Changes against the next observation (rises, falls), dated | Dishes that left, joined the menu at that date | Rating | Hours that differ from the App |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| r-1 Basil Row | `src-r1-2025-05-14` | 2025-05-14 | 2026-12-12 | `439cbe1e51620977adac125202c796df454a5a87cf437f05ef4d1a25b84a2fbb` | 88 | 9 | 28 | 21 | 51 | 40 (34, 6) 2025-10-03, before the 2026-02-22 observation | 35, 41 | 4.5 from 2263 ratings | wed |
| r-6 Saffron Lane | `src-r6-2025-07-11` | 2025-07-11 | 2026-12-09 | `9c6251f993b7a7518b8c911f25c404e79c4818662167850a9e2204b3b2518e01` | 285 | 0 | 255 | 71 | 30 | 260 (260, 0) 2025-08-30, before the 2025-10-19 observation | 24, 17 | 4.5 from 8125 ratings | mon, tue, wed, thu, fri, sat, sun |
| r-4 Masa Verde | `src-r4-2025-10-17` | 2025-10-17 | 2026-12-09 | `4843b770a43be6603e34a205d2982e5a4744b523c3dcf8a4177983a8c844ea6b` | 80 | 35 | 32 | 18 | 13 | 0 (0, 0) 2025-10-20, before the 2025-10-24 observation | 0, 0 | 4.7 from 1099 ratings | thu, fri, sat, sun |
| r-2 Lantern Noodle House | `src-r2-2025-10-18` | 2025-10-18 | 2026-12-12 | `3e65383e1cc585420cab282c1e266a0c7504ad749237be4eca4cab54ec3ca50e` | 244 | 47 | 182 | 13 | 15 | 0 (0, 0) 2025-10-19, before the 2025-10-19 observation | 1, 1 | 4.6 from 1772 ratings | none |
| r-2 Lantern Noodle House | `src-r2-2025-10-19` | 2025-10-19 | 2026-12-12 | `32c0dc9ed895bb6a83e2cecae7a9498e18625af6c5eb6d4a595430ad2d720d1b` | 244 | 47 | 182 | 13 | 15 | 0 (0, 0) 2025-10-20, before the 2025-10-20 observation | 1, 0 | 4.6 from 1777 ratings | none |
| r-6 Saffron Lane | `src-r6-2025-10-19` | 2025-10-19 | 2026-12-12 | `cc0b9c81d35a8cea44f24652a9a0f06bbf54625aed143a64be15e2d39f66ead9` | 278 | 0 | 254 | 72 | 24 | 259 (0, 259) 2025-11-19, before the 2025-12-20 observation | 19, 45 | 4.5 from 8398 ratings | mon, tue, wed, thu, fri, sat, sun |
| r-2 Lantern Noodle House | `src-r2-2025-10-20` | 2025-10-20 | 2026-12-12 | `d56c341ae0064d54069a2c74b8aa27b3e8459f7f3ae61161fc94a9023b69fc81` | 243 | 47 | 181 | 14 | 15 | 2 (1, 1) 2025-11-21, before the 2025-12-24 observation | 2, 30 | 4.6 from 1777 ratings | none |
| r-4 Masa Verde | `src-r4-2025-10-24` | 2025-10-24 | 2026-12-12 | `b31f9e1fe8ed5105191843bfb76d6b8fcf8673e68d369cc2aff2c7eb1f87d4f4` | 80 | 35 | 32 | 18 | 13 | 0 (0, 0) 2025-10-26, before the 2025-10-28 observation | 0, 0 | 4.6 from 1176 ratings | thu, fri, sat, sun |
| r-4 Masa Verde | `src-r4-2025-10-28` | 2025-10-28 | 2026-12-12 | `2acb80a5e5a477735584fb47d14168568054ce5b9210fbe100cb911e1b48eb2d` | 80 | 35 | 32 | 18 | 13 | 0 (0, 0) 2025-10-30, before the 2025-11-01 observation | 9, 9 | 4.6 from 1194 ratings | thu, fri, sat, sun |
| r-4 Masa Verde | `src-r4-2025-11-01` | 2025-11-01 | 2026-12-12 | `dd2cd303be718b01b25d4f3fb32421c3fd206d741c03fce26cfaf79f0b07869a` | 80 | 38 | 32 | 15 | 10 | 33 (33, 0; 3 of them derived) 2026-02-15, before the 2026-06-01 observation | 8, 4 | 4.6 from 1218 ratings | thu, fri, sat, sun |
| r-6 Saffron Lane | `src-r6-2025-12-20` | 2025-12-20 | 2026-12-12 | `5cf66bb5d5a463c09a011358ba5c93bdc84af909d01fcee839a26c3691af1eae` | 304 | 1 | 272 | 53 | 31 | 269 (269, 0) 2026-02-21, before the 2026-04-25 observation | 34, 15 | 4.5 from 8504 ratings | mon, tue, wed, thu, fri, sat, sun |
| r-2 Lantern Noodle House | `src-r2-2025-12-24` | 2025-12-24 | 2026-12-12 | `85313548a0457e0573b18e8d59982fa81ad11c2163036c3dcedb13c355397729` | 271 | 51 | 184 | 7 | 36 | 1 (1, 0) 2026-01-15, before the 2026-02-07 observation | 28, 5 | 4.6 from 2014 ratings | none |
| r-2 Lantern Noodle House | `src-r2-2026-02-07` | 2026-02-07 | 2026-12-12 | `41620f3b3ed969ffbfaf21dc4e013b7ef642af6df2e9e5e805b2d329ba129903` | 248 | 50 | 188 | 4 | 10 | 0 (0, 0) 2026-02-14, before the 2026-02-22 observation | 0, 0 | 4.6 from 2145 ratings | none |
| r-1 Basil Row | `src-r1-2026-02-22` | 2026-02-22 | 2026-12-12 | `af91315680e1d44a778aed203836b3a215252978b01112b1d2c3cd689c36976a` | 94 | 39 | 8 | 11 | 47 | 8 (8, 0) 2026-07-16, before the 2026-12-08 observation | 47, 11 | 4.5 from 3004 ratings | none |
| r-2 Lantern Noodle House | `src-r2-2026-02-22` | 2026-02-22 | 2026-12-09 | `9ad55e87e0613e1bdddc340b10af1066d8873600acd27773e2e3c6cfa91f3737` | 248 | 50 | 188 | 4 | 10 | 1 (1, 0; 1 of them derived) 2026-02-28, before the 2026-03-06 observation | 0, 32 | 4.6 from 2184 ratings | none |
| r-2 Lantern Noodle House | `src-r2-2026-03-06` | 2026-03-06 | 2026-12-12 | `f96a14502afc0037c310c267c3aab9f5497c716179054e2952edc584aed9067c` | 280 | 50 | 188 | 4 | 42 | 188 (188, 0; 1 of them derived) 2026-07-22, before the 2026-12-08 observation | 42, 4 | 4.6 from 2210 ratings | none |
| r-6 Saffron Lane | `src-r6-2026-04-25` | 2026-04-25 | 2026-12-09 | `7ec097a9cf0eebff610a6e4b8ee6cd4f7fe844716f4952bdbbec91195f63fbb1` | 285 | 284 | 1 | 41 | 0 | 1 (1, 0) 2026-08-16, before the 2026-12-08 observation | 0, 41 | 4.5 from 8715 ratings | none |
| r-4 Masa Verde | `src-r4-2026-06-01` | 2026-06-01 | 2026-12-09 | `d5eef7fcb81b30af3ad14846ccf3a57ec942ee2f81e693169dfe4a44420a4971` | 76 | 69 | 1 | 15 | 6 | 1 (1, 0) 2026-09-04, before the 2026-12-08 observation | 6, 15 | 4.6 from 2137 ratings | none |

Counts compare each copy with the 2026-12-08 menu of the same restaurant. A row of an archived copy and a dish of the 2026-12-08 page are the same dish when the matching pairs them, one to one: every row and every December dish is used at most once. The first pass pairs a December dish, in the page's own order, with the first unused row of the same section and the same name; the second pairs each dish still unpaired with the first unused row of the same name in any section. Names are compared as the pages themselves print them, before the restaurant, brand and person names are replaced, so two dishes whose names are equal only because the same replacement was applied to both are not paired: the one case the copies show is a cola that two pages name differently. A near rename, where the two names differ by a word or by one mark of punctuation, is left unpaired as well. A row no December dish is paired with is a dish the archived copy lists and the December page does not; a December dish no row is paired with is a dish that copy does not list.

7 price changes, on 2025-09-30, 2026-02-24, 2026-06-14, belong to no row above. A dish that one copy lists and the next does not is dated by the two observations that do list it, so its change falls on neither copy's own date.

Sources: Every saved page is cited by an opaque reference of its own: src-<restaurant><the date it represents>, listed in dataset/menus.json under "sources" with the date it was collected, the date it represents, the SHA-256 a reviewer can check the raw page against and which method read it. No file of this package holds the address of a source page, so nothing here pairs an App restaurant (Basil Row, Lantern Noodle House, Olive & Ember, Masa Verde, Hearth & Crumb, Saffron Lane) with a real business, and no dish name, section or description keeps a restaurant or brand name; the only page addresses in the package are the ones the reference captures under evidence/ cite, and those are pages of other stores. The exact page addresses are kept with the raw pages outside the repository and can be given to reviewers on request (docs/submission-evidence.md, line 35). What was taken out is the names, the addresses and the links. The menus themselves stay, so somebody who compares one with the real pages can still recognise its store. Two words in section names of r-6 that could be read as business names were checked: they are the store's own words for its own sections and stand in no name of a collected store, so they stay.

### The menu over time

The dish set follows the archived copies through menu_item.listing_changed: a dish a copy lists and the next observation does not leaves the menu at the change date between them, and a dish the next observation lists and that copy does not joins it there. At every copy's own date the App's menu is exactly that copy's dish set, which dataset/as-of.cjs reproduces and tests/t29-catalogue.test.cjs checks. The dates come from the change-date rule and are inferred, not observed. Leaving the menu is not the same as being sold out: no page or copy marks any dish sold out, so the App's 8 availability steps and its one sold-out dish are the scenario's own and count as synthetic. The dishes without a printed price that the page does not call free hold the same mark, so that they can't be ordered, and the App's pages show them as "Price unavailable". 526 observed listing steps in all.

| Restaurant | Change date | Joined the menu | Left the menu |
| --- | --- | --- | --- |
| r-6 | 2025-08-30 | 17 | 24 |
| r-1 | 2025-10-03 | 41 | 35 |
| r-2 | 2025-10-19 | 1 | 1 |
| r-2 | 2025-10-20 | 0 | 1 |
| r-4 | 2025-10-30 | 9 | 9 |
| r-6 | 2025-11-19 | 45 | 19 |
| r-2 | 2025-11-21 | 30 | 2 |
| r-2 | 2026-01-15 | 5 | 28 |
| r-4 | 2026-02-15 | 4 | 8 |
| r-6 | 2026-02-21 | 15 | 34 |
| r-2 | 2026-02-28 | 32 | 0 |
| r-1 | 2026-07-16 | 11 | 47 |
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
| r-1 | mi-988 | Mochi Brownies | Ube Coconut Mochi Brownie | $4.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-989 | Cakes | Thai Tea Basque Cheesecake | $7.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-990 | Cakes | Original Basque Burnt Cheesecake | $7.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-991 | Puddings | Tres Leches Rice Pudding | $5.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-992 | Puddings | Mango Strawberry Chia Pudding | $6.50 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-993 | Puddings | Cacao Chia Pudding | $6.50 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-994 | Cookies | Crème Brûlée Cookie | $5.35 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-995 | Cookies | Chocolate Hazelnut Triple Chocolate Cookie | $4.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-996 | Dessert Jars | Cookies N' Cream Cheesecake Jar | $9.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-997 | Dessert Jars | Tiramisu Jar | $9.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-998 | Dessert Jars | Mixed Berry Cheesecake Jar | $9.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-999 | Drinks | Thai Iced Tea | $4.50 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1000 | Drinks | Passionfruit Iced Green Tea | $4.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1001 | Drinks | Iced Lychee Hibiscus Tea | $4.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1002 | Drinks | Sparkling Mineral Water | $3.75 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1003 | Drinks | Iced Matcha Oatmilk Latte | $4.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1004 | Drinks | Bottled Green Tea; Unsweetened | $4.50 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1005 | Drinks | Freshly Squeezed Lemonade | $3.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1006 | Drinks | Freshly Squeezed Orange Juice | $5.95 | 2025-05-14, 2026-02-22 | 2025-01-01 | 2026-07-16 |
| r-1 | mi-1007 | Drinks | Coastal Spritz | Non-Alcoholic (200ml) | $6.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
| r-1 | mi-1008 | Drinks | Paloma | Non-Alcoholic (200ml) | $6.95 | 2025-05-14 | 2025-01-01 | 2025-10-03 |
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
| r-6 | mi-1033 | Soda (Assorted) | Cola | $4.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1034 | Water | Spring Water | $3.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1035 | Water | Still (Spring Water) | $5.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1036 | Water | Spring Water Still 28 oz | $8.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1037 | Water | Sparkling (Spring Water) | $5.00 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
| r-6 | mi-1038 | Water | Spring Water Sparkling 28oz | $8.50 | 2025-07-11 | 2025-01-01 | 2025-08-30 |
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
| r-4 | mi-1050 | Drinks | Sparkling Mineral Water | $4.00 | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01 | 2025-01-01 | 2026-02-15 |
| r-4 | mi-1051 | Drinks | Sparkling Mineral Water | $2.75 | 2025-10-17, 2025-10-24, 2025-10-28, 2025-11-01 | 2025-01-01 | 2026-02-15 |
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
| r-6 | mi-1078 | Non Alcoholic Beverage - Soda (Assorted) | Cola | $3.85 | 2025-10-19, 2025-12-20 | 2025-08-30 | 2026-02-21 |
| r-6 | mi-1079 | Sodas/ Non Alcoholic Beverage - Water | Sparkling Premium Water  750ml | $8.80 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1080 | Sodas/ Non Alcoholic Beverage - Water | Still Premium Water  750ml | $8.80 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1081 | Sodas/ Non Alcoholic Beverage - Water | Sparkling (Spring Water) | $5.50 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
| r-6 | mi-1082 | Sodas/ Non Alcoholic Beverage - Water | Still (Spring Water) | $5.50 | 2025-10-19 | 2025-08-30 | 2025-11-19 |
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
| r-6 | mi-1100 | Non Alcoholic Beverage - Water | Spring Water | $2.75 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1101 | Non Alcoholic Beverage - Water | Spring Water Still 28 oz | $8.25 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1102 | Non Alcoholic Beverage - Water | Spring Water Sparkling 28oz | $8.25 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1103 | Non Alcoholic Beverage - Water | Sparkling (Spring Water) | $4.95 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
| r-6 | mi-1104 | Non Alcoholic Beverage - Water | Still (Spring Water) | $4.95 | 2025-12-20 | 2025-11-19 | 2026-02-21 |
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
| r-1 | mi-1139 | Mochi Brownies | Ube Mochi Brownie | $5.35 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1140 | Dessert Cups | Tiramisu Cup | $7.50 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1141 | Chia Puddings | Mango Strawberry Chia Pudding | $6.50 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
| r-1 | mi-1142 | Cookies | Dark Chocolate Chocolate Hazelnut Cookie | $5.35 | 2026-02-22 | 2025-10-03 | 2026-07-16 |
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
| r-4 | mi-1203 | Drinks | Sparkling Mineral Water Flavors -New! | $2.99 | 2026-06-01 | 2026-02-15 | 2026-09-04 |

### Hours, ratings and descriptions over time

Every catalogue value an observation covers now changes with the observations: a dish's price (menu_item.price_changed), whether a dish is on the menu (menu_item.listing_changed), its description (menu_item.description_changed), the section it sits in (menu_item.section_changed), its name (menu_item.renamed), a restaurant's order hours (restaurant.hours_changed) and its store rating (restaurant.rating_changed), each at the change date between the two observations that show the value differently, and the published service-fee rate, which the App charges from the same dates. A dish's section and its name are those of the observation governing the instant, like its price and its description: 289 section changes (116 on 2025-08-30, 1 on 2025-09-30, 3 on 2025-10-03, 21 on 2025-11-19, 120 on 2026-02-21, 3 on 2026-06-14, 25 on 2026-08-16) and 3 name changes (1 on 2025-11-19, 2 on 2026-02-21) move them, so an earlier copy's own section names and spellings stand in the App on the dates that copy governs. In the long table a section counts as observed or inferred only where the governing observation puts exactly the dishes in it that the App holds in it at that instant, not where the section name merely exists, and the table counts the sections the App holds at that instant, so their number changes from month to month. Months no copy covers keep the value carried in by the change-date rule, which the table counts as inferred, or before a restaurant's first observation as assumed.

The App's hours say when an order can be placed, so each restaurant takes the order hours of its page, which the page describes as "The hours this store accepts DoorDash orders", not the store hours beside them ("The store's actual hours of operation"), which also cover counter service the App does not model: it has no pickup. The two differ on every one of the six pages.

Each restaurant holds the order hours of the observation governing the instant, and a restaurant.hours_changed step moves them at the change date between two observations that show them differently. The two restaurants with no copy of their own, and the months before a restaurant's first copy, hold the hours of its first observation. 5 hours changes in all, over 26 restaurant-weekdays.

| Restaurant | Change date | Days that change | Hours before | Hours after |
| --- | --- | --- | --- | --- |
| r-6 Saffron Lane | 2025-08-30 | mon, tue, wed, thu, fri, sat, sun | mon 11:15-23:10; tue 11:15-23:10; wed 11:15-23:10; thu 11:15-23:10; fri 11:15-00:10; sat 11:15-00:10; sun 11:15-23:10 | mon 10:30-00:00; tue 10:30-00:00; wed 10:30-00:00; thu 10:30-00:00; fri 10:30-00:50; sat 10:30-00:50; sun 10:30-00:00 |
| r-1 Basil Row | 2025-10-03 | wed | wed 11:00-02:00 | wed 10:00-02:00 |
| r-6 Saffron Lane | 2025-11-19 | mon, tue, wed, thu, fri, sat, sun | mon 10:30-00:00; tue 10:30-00:00; wed 10:30-00:00; thu 10:30-00:00; fri 10:30-00:50; sat 10:30-00:50; sun 10:30-00:00 | mon 11:15-23:45; tue 11:15-23:45; wed 11:15-23:45; thu 11:15-23:45; fri 11:15-00:45; sat 11:15-00:00; sun 11:00-23:45 |
| r-4 Masa Verde | 2026-02-15 | thu, fri, sat, sun | thu 11:00-01:40; fri 11:00-03:40; sat 11:00-03:40; sun 11:00-23:55 | thu 11:00-23:55; fri 11:00-03:55; sat 11:00-03:55; sun 11:00-21:55 |
| r-6 Saffron Lane | 2026-02-21 | mon, tue, wed, thu, fri, sat, sun | mon 11:15-23:45; tue 11:15-23:45; wed 11:15-23:45; thu 11:15-23:45; fri 11:15-00:45; sat 11:15-00:00; sun 11:00-23:45 | mon 11:00-23:25; tue 11:00-23:25; wed 11:00-23:25; thu 11:00-23:25; fri 11:00-00:25; sat 11:00-00:25; sun 11:00-23:25 |

Each restaurant holds the store rating of the observation governing the instant, and a restaurant.rating_changed step moves it at the change date between two observations that show it differently. A store whose page shows no rating holds none: the App shows it unrated and ranks it last under Rating. 17 rating changes in all.

| Restaurant | Change date | Rating before | Rating after |
| --- | --- | --- | --- |
| r-6 Saffron Lane | 2025-08-30 | 4.5 from 8125 ratings | 4.5 from 8398 ratings |
| r-1 Basil Row | 2025-10-03 | 4.5 from 2263 ratings | 4.5 from 3004 ratings |
| r-2 Lantern Noodle House | 2025-10-19 | 4.6 from 1772 ratings | 4.6 from 1777 ratings |
| r-4 Masa Verde | 2025-10-20 | 4.7 from 1099 ratings | 4.6 from 1176 ratings |
| r-4 Masa Verde | 2025-10-26 | 4.6 from 1176 ratings | 4.6 from 1194 ratings |
| r-4 Masa Verde | 2025-10-30 | 4.6 from 1194 ratings | 4.6 from 1218 ratings |
| r-6 Saffron Lane | 2025-11-19 | 4.5 from 8398 ratings | 4.5 from 8504 ratings |
| r-2 Lantern Noodle House | 2025-11-21 | 4.6 from 1777 ratings | 4.6 from 2014 ratings |
| r-2 Lantern Noodle House | 2026-01-15 | 4.6 from 2014 ratings | 4.6 from 2145 ratings |
| r-2 Lantern Noodle House | 2026-02-14 | 4.6 from 2145 ratings | 4.6 from 2184 ratings |
| r-4 Masa Verde | 2026-02-15 | 4.6 from 1218 ratings | 4.6 from 2137 ratings |
| r-6 Saffron Lane | 2026-02-21 | 4.5 from 8504 ratings | 4.5 from 8715 ratings |
| r-2 Lantern Noodle House | 2026-02-28 | 4.6 from 2184 ratings | 4.6 from 2210 ratings |
| r-1 Basil Row | 2026-07-16 | 4.5 from 3004 ratings | 4.5 from 3749 ratings |
| r-2 Lantern Noodle House | 2026-07-22 | 4.6 from 2210 ratings | 4.6 from 3136 ratings |
| r-6 Saffron Lane | 2026-08-16 | 4.5 from 8715 ratings | 4.5 from 9129 ratings |
| r-4 Masa Verde | 2026-09-04 | 4.6 from 2137 ratings | 4.6 from 3003 ratings |

Each dish holds the description of the observation governing the instant, and a menu_item.description_changed step moves it at the change date between two observations that show it differently. Where a dish is missing from the observations in between, the two that count are the neighbouring ones that list it, and the change date is the one between those two: the description can therefore move while the dish is off the menu, where no page of the App shows it. The section and the name of a dish follow the same rule. A dish a copy lists without any description holds the synthetic placeholder "No description on the menu." for the months that copy governs, which counts as synthetic, not observed. 752 description changes in all, 377 of them to the placeholder.

| Restaurant | Change date | Dishes | Of those, to the placeholder |
| --- | --- | --- | --- |
| r-6 | 2025-08-30 | 141 | 140 |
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

## Changed work

The approved proposal (proposals/environment/plateway-delivery.md) says "N/A: no crawling or copied menus" (line 96) and plans "Hand-written JSON fixtures ... about 36 dishes" (line 97). Both changed at the maintainer's 2026-12-08 review: one delivery area's six public store pages were saved by hand (no crawler), their menus and prices are reused under the App's invented restaurant names, every description is rewritten in this package's own words from the facts the page gives (the repository's data skill has facts copied and descriptions rewritten), and the raw pages stay off the repository (docs/gui-standard.md, section 2). For the review's follow-up asking for real records across the whole window wherever they can be retrieved, 18 archived copies of four of those store pages were taken from the Internet Archive on 2026-12-09 and 2026-12-12 (no crawler) and give the earlier menus, prices and hours of four of the six restaurants; the raw copies also stay off the repository. The same line 97 asks for "one closed on one weekday": no observed store is closed on any weekday, and every restaurant now keeps the order hours of the observation governing the instant, so the fixture has no closed weekday and the scenarios that need a closed restaurant move the clock to an hour at which one really is closed. Line 20 fixes "a service fee of 12% of the subtotal": the store pages publish the service fee as a rate, 15% of the subtotal on every one of the 18 archived copies that prints it and 17% on 2026-12-08, so the App charges the published rate instead, each order at the rate the change-date rule gives for its day, and src/pricing.cjs holds SERVICE_PERCENT_BEFORE 15, SERVICE_PERCENT 17 and SERVICE_PERCENT_FROM, the change date the same rule puts between the last copy and the pages; every total, receipt, refund and test figure is regenerated from it. The plan has events for a dish's price, a dish's availability and a restaurant's status only, so six events were added to carry the rest of what the copies show: menu_item.listing_changed (a dish joins or leaves the menu), menu_item.description_changed, menu_item.section_changed (the section a dish sits in), menu_item.renamed (a dish's name), restaurant.hours_changed and restaurant.rating_changed. Dish membership moved from the plan's availability event to menu_item.listing_changed, so a dish no observation lists is off the menu altogether rather than shown sold out. No page or copy marks any dish sold out, so the App's pages call a dish sold out only where a scenario sells it out. The two dishes of r-6 and r-1 that a page shows without a price and without calling them free (mi-882 and mi-1167) can't be ordered either: the tools return them with available false, and the pages say "Price unavailable" for them. One store's page shows no rating at all ("0 ratings"), so that store is unrated in the App and ranks last under Rating, and a restaurant's rating is now allowed to be absent in schemas/seed.schema.json. The same line's small-order fee of $2.49 below $12.00 stays as the plan has it, synthetic, because the pages publish no amount for it, and no maximum service fee is modelled for the same reason. The proposal file itself is unchanged.

## Real share by record kind and month

### What the App shows, as real, filled and synthetic

Counted over the records the App shows at the same instant, the 15th of each month at 12:00: a dish, its description and its price only while the dish is on the menu. **Real**: a page or archived copy of that very month shows the value. A description counts as read from the page when the page shows one for that dish: its facts are the page's and its wording is this package's own, which is why the kind is named "text rewritten" in both tables. **Filled**: no page of that month shows it, and the value is carried from a real page of another date: the observation that governs the instant, or before a store's first observation that first one. **Derived**: the single price of a dish the page shows only in a two-for offer, and a price that only a page with Pickup chosen shows. **Synthetic**: the rest, which is the delivery fees, the descriptions a copy does not print, the service-fee rate where the store's own page shows another, the prices the synthetic price changes hold away from the page, and the dishes without a printed price. The labels are given to single values, not to whole records: "Restaurants" and "Dishes" count whether a page lists the place or the dish, while every such record is mixed, because names are replaced and IDs, allergens, options and the other fields named under "Catalog" are synthetic. The default the repository's data skill sets is 80% real from the month of collection on, and 80% real or filled before it. The account's own records (orders, lines, refunds, ratings, reports and notices) are private kinds and synthetic in every month, so they are not in this table.

| Kind | Real in 2026-12 | Real before it | Real or filled before it | Against 80% |
| --- | --- | --- | --- | --- |
| Restaurants | 6 of 6 (100.0%) | 13 of 138 (9.4%) | 138 of 138 (100.0%) | above |
| Menu sections | 120 of 120 (100.0%) | 301 of 2632 (11.4%) | 2632 of 2632 (100.0%) | above |
| Dishes | 957 of 957 (100.0%) | 2613 of 21981 (11.9%) | 21981 of 21981 (100.0%) | above |
| Descriptions (text rewritten) | 878 of 957 (91.7%) | 1244 of 21981 (5.7%) | 16994 of 21981 (77.3%) | below before 2026-12 |
| Prices | 946 of 957 (98.9%) | 2556 of 21981 (11.6%) | 21451 of 21981 (97.6%) | above |
| Service-fee rate | 6 of 6 (100.0%) | 12 of 138 (8.7%) | 96 of 138 (69.6%) | below before 2026-12 |
| Delivery fees | 0 of 6 (0.0%) | 0 of 138 (0.0%) | 0 of 138 (0.0%) | below in both |
| Hours (restaurant-days) | 42 of 42 (100.0%) | 91 of 966 (9.4%) | 966 of 966 (100.0%) | above |
| Store ratings | 6 of 6 (100.0%) | 13 of 138 (9.4%) | 138 of 138 (100.0%) | above |

Below the default:

- **Descriptions (text rewritten)**, before it: Seven archived copies print no description for most of their dishes (r-6 2025-10-19: 167 of 278; r-6 2025-12-20: 193 of 304; r-2 2025-12-24: 262 of 271; r-2 2026-02-07: 239 of 248; r-2 2026-02-22: 239 of 248; r-2 2026-03-06: 271 of 280; r-6 2026-04-25: 182 of 285). The App holds no description for those dishes in the months these copies govern, and that counts as synthetic: the text of another date is not carried in.
- **Service-fee rate**, before it: The App charges 15% before 2026-09-04, the rate on every archived copy that prints one, but the only page of r-3 and r-5 is of 2026-12-08 and publishes 17%, so no page of those stores shows the earlier rate (40 store-months); for r-1 in 2026-08 and r-2 in 2026-08 the page that governs already publishes 17%. The rate is one rule of the whole service, but it is counted store by store and is not called filled on the strength of another store's copy.
- **Delivery fees**, in 2026-12 and before it: No page or copy shows a store's standard delivery fee: signed out, each shows the first-order offer or $0, so the App's fee is synthetic in every month, and no other date has one to carry in (see "Catalog").

By month, each cell is real / filled / derived or synthetic:

| Month | Restaurants | Menu sections | Dishes | Descriptions (text rewritten) | Prices | Service-fee rate | Delivery fees | Hours (restaurant-days) | Store ratings |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 907 / 36 | 0 / 930 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-02 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 907 / 36 | 0 / 930 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-03 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 907 / 36 | 0 / 930 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-04 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 907 / 36 | 0 / 930 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-05 | 1 / 5 / 0 | 20 / 90 / 0 | 88 / 855 / 0 | 87 / 820 / 36 | 88 / 842 / 13 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2025-06 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 907 / 36 | 0 / 930 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-07 | 1 / 5 / 0 | 35 / 75 / 0 | 285 / 658 / 0 | 267 / 640 / 36 | 285 / 645 / 13 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2025-08 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 943 / 0 | 0 / 907 / 36 | 0 / 930 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-09 | 0 / 6 / 0 | 0 / 111 / 0 | 0 / 936 / 0 | 0 / 751 / 185 | 0 / 923 / 13 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2025-10 | 3 / 3 / 0 | 66 / 47 / 0 | 602 / 340 / 0 | 420 / 334 / 188 | 600 / 328 / 14 | 3 / 1 / 2 | 0 / 0 / 6 | 21 / 21 / 0 | 3 / 3 / 0 |
| 2025-11 | 1 / 5 / 0 | 14 / 99 / 0 | 80 / 861 / 0 | 71 / 682 / 188 | 72 / 849 / 20 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2025-12 | 2 / 4 / 0 | 57 / 61 / 0 | 575 / 420 / 0 | 120 / 405 / 470 | 572 / 400 / 23 | 1 / 3 / 2 | 0 / 0 / 6 | 14 / 28 / 0 | 2 / 4 / 0 |
| 2026-01 | 0 / 6 / 0 | 0 / 118 / 0 | 0 / 972 / 0 | 0 / 525 / 447 | 0 / 952 / 20 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-02 | 2 / 4 / 0 | 38 / 81 / 0 | 342 / 626 / 0 | 99 / 423 / 446 | 341 / 605 / 22 | 2 / 2 / 2 | 0 / 0 / 6 | 14 / 28 / 0 | 2 / 4 / 0 |
| 2026-03 | 1 / 5 / 0 | 17 / 101 / 0 | 280 / 701 / 0 | 9 / 505 / 467 | 247 / 679 / 55 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2026-04 | 1 / 5 / 0 | 39 / 79 / 0 | 285 / 696 / 0 | 103 / 411 / 467 | 285 / 641 / 55 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2026-05 | 0 / 6 / 0 | 0 / 118 / 0 | 0 / 981 / 0 | 0 / 514 / 467 | 0 / 926 / 55 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-06 | 1 / 5 / 0 | 15 / 103 / 0 | 76 / 905 / 0 | 68 / 446 / 467 | 66 / 863 / 52 | 1 / 3 / 2 | 0 / 0 / 6 | 7 / 35 / 0 | 1 / 5 / 0 |
| 2026-07 | 0 / 6 / 0 | 0 / 118 / 0 | 0 / 981 / 0 | 0 / 514 / 467 | 0 / 929 / 52 | 0 / 4 / 2 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-08 | 0 / 6 / 0 | 0 / 110 / 0 | 0 / 907 / 0 | 0 / 704 / 203 | 0 / 889 / 18 | 0 / 2 / 4 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-09 | 0 / 6 / 0 | 0 / 120 / 0 | 0 / 957 / 0 | 0 / 878 / 79 | 0 / 948 / 9 | 0 / 6 / 0 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-10 | 0 / 6 / 0 | 0 / 120 / 0 | 0 / 957 / 0 | 0 / 878 / 79 | 0 / 948 / 9 | 0 / 6 / 0 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-11 | 0 / 6 / 0 | 0 / 120 / 0 | 0 / 957 / 0 | 0 / 878 / 79 | 0 / 948 / 9 | 0 / 6 / 0 | 0 / 0 / 6 | 0 / 42 / 0 | 0 / 6 / 0 |
| 2026-12 | 6 / 0 / 0 | 120 / 0 / 0 | 957 / 0 / 0 | 878 / 0 / 79 | 946 / 0 / 11 | 6 / 0 / 0 | 0 / 0 / 6 | 42 / 0 / 0 | 6 / 0 / 0 |

The long table below reads the same instants more strictly. It counts every catalogue record in every month, with the dishes off the menu; it calls a value observed only when the observation that governs the 15th is itself of that month; and it keeps the values carried back before a store's first observation apart, as assumed. So it gives 10.9% observed and 41.1% observed or inferred, where the short table gives 13.4% real and 78.7% filled of 73150 values shown. Both stand: a filled value is not real, it has a real page of another date as its basis and no source for its own month, and before 2026-12 most of what the App shows is filled.

### Every catalogue record, by the change-date rule

Each month is read at its 15th, 12:00 in America/New_York. Catalog kinds count the records the App holds at that instant (prices, menus, descriptions, hours and ratings as the dataset holds them then); dated kinds count the records dated in that month. The sold-out mark and the allergen declarations are synthetic fields no page publishes. The option groups are synthetic too: the product shows options in its dish window, but the saved store pages do not hold them. None of the three is a kind of its own here; the dish fields are listed under "Catalog". Each catalog value is observed, inferred, assumed, derived or synthetic. The table gives the observed and the inferred together as "observed or inferred"; only the observed ones are real in the sense of the first table. **Observed**: the value equals the value shown by the observation governing that instant, and that observation's own date falls in the month, so a page or copy of that month shows it; for a description that means its facts, because its text is rewritten. **Inferred**: it equals the governing observation, whose date falls in another month, so no source shows the value in this month and it is carried by the change-date rule (A value that two consecutive observations of a restaurant show differently is taken to change on the day halfway between the two observation dates (the earlier of the two middle days when the gap is an odd number of days), and never on or before the earlier observation's own date, so for observations on adjacent days on the later day, at 06:00 New York time; before a restaurant's first observation its first observed values are carried back.) An inferred value is an inference, not an observation of its month: the day a value moved is never published, and a value between two agreeing observations is taken as unchanged. **Assumed**: the instant is before that restaurant's first observation and the value equals its first observed value, carried back; the month of that first observation counts as assumed as well when the 15th falls before the capture. **Derived**: the page or copy shows no single price for the dish, only a two-for offer, and the App holds the single price that offer implies (see "Unit prices derived from a two-for offer"), or only a page with Pickup chosen shows the price (see "Prices seen only with Pickup chosen"). A derived price is counted apart in every month the observation that shows it governs or is carried back to, in neither the observed nor the inferred part. **Synthetic**: everything else, including a price of a dish the governing observation lists without one (see "Prices the page did not show"), a value the governing observation shows differently ("differs, not counted"), a dish it does not list, a synthetic price change, the sold-out marks, the delivery fee, the small-order fee and the tax. Orders, order lines, refunds, ratings, line reports and notices are synthetic in every month: no source publishes them for this account. Every catalogue value an observation covers now changes with the observations: a dish's price (menu_item.price_changed), whether a dish is on the menu (menu_item.listing_changed), its description (menu_item.description_changed), the section it sits in (menu_item.section_changed), its name (menu_item.renamed), a restaurant's order hours (restaurant.hours_changed) and its store rating (restaurant.rating_changed), each at the change date between the two observations that show the value differently, and the published service-fee rate, which the App charges from the same dates. A dish's section and its name are those of the observation governing the instant, like its price and its description: 289 section changes (116 on 2025-08-30, 1 on 2025-09-30, 3 on 2025-10-03, 21 on 2025-11-19, 120 on 2026-02-21, 3 on 2026-06-14, 25 on 2026-08-16) and 3 name changes (1 on 2025-11-19, 2 on 2026-02-21) move them, so an earlier copy's own section names and spellings stand in the App on the dates that copy governs. In the long table a section counts as observed or inferred only where the governing observation puts exactly the dishes in it that the App holds in it at that instant, not where the section name merely exists, and the table counts the sections the App holds at that instant, so their number changes from month to month. Months no copy covers keep the value carried in by the change-date rule, which the table counts as inferred, or before a restaurant's first observation as assumed. A dish the governing observation does not list is off the menu in the months that observation governs and appears nowhere in the App, through menu_item.listing_changed.

**Headline.** Over the 24 months of the window, of 119824 counted catalog values 13023 (10.9%) are **observed**: a store page or archived copy of that very month shows the value. A further 36192 (30.2%) are **inferred**, carried into their month by the change-date rule from an observation of another month, and are not observations of their own month. Together, 49215 of 119824 (41.1%) are observed or inferred; a further 47014 (39.2%) are assumed, carried back before a restaurant's first observation. A further 386 are derived: unit prices that a page shows only as a two-for offer and prices seen only with Pickup chosen, counted as neither observed nor inferred. The 198 orders, 549 lines, 36 refunds, 72 ratings, 13 reports and 618 notices of the window are synthetic in every month and are in none of these figures.

Each cell is observed + inferred / assumed / total. Anything that is none of the three is synthetic or derived: the service-fee rate of a month an archived copy shows at the other rate and an hour or description a copy shows differently among them ("differs, not counted"), and the 386 dish-months whose price is derived: from a two-for offer (3 dishes of r-2 in 1 months, from the 2025-12-24 observation; 6 dishes of r-3 in all 24 months, from the 2026-12-08 observation; 8 dishes of r-4 in 7 months, from the 2026-06-01 observation), or seen only with Pickup chosen (183 dish-months).

| Month | Restaurants | Menu sections | Dishes | On the menu | Descriptions (text rewritten) | Prices | Service-fee rate | Delivery fees | Hours (restaurant-days) | Store ratings | Orders | Lines | Refunds | Ratings | Reports | Notices | Observed or inferred | Observed only | Assumed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 907 / 1203 | 0 + 0 / 930 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 12 | 0 + 0 / 0 / 34 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 38 | 0.0% | 0.0% | 83.2% |
| 2025-02 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 907 / 1203 | 0 + 0 / 930 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 20 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 20 | 0.0% | 0.0% | 83.2% |
| 2025-03 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 907 / 1203 | 0 + 0 / 930 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 21 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 28 | 0.0% | 0.0% | 83.2% |
| 2025-04 | 0 + 0 / 6 / 6 | 0 + 0 / 110 / 110 | 0 + 0 / 943 / 1203 | 0 + 0 / 1203 / 1203 | 0 + 0 / 907 / 1203 | 0 + 0 / 930 / 1203 | 0 + 0 / 4 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 42 / 42 | 0 + 0 / 6 / 6 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 19 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 23 | 0.0% | 0.0% | 83.2% |
| 2025-05 | 1 + 0 / 5 / 6 | 20 + 0 / 90 / 110 | 88 + 0 / 855 / 1203 | 139 + 0 / 1064 / 1203 | 87 + 0 / 820 / 1203 | 88 + 0 / 842 / 1203 | 1 + 0 / 3 / 6 | 0 + 0 / 0 / 6 | 7 + 0 / 35 / 42 | 1 + 0 / 5 / 6 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 24 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 22 | 8.7% | 8.7% | 74.6% |
| 2025-06 | 0 + 1 / 5 / 6 | 0 + 20 / 90 / 110 | 0 + 88 / 855 / 1203 | 0 + 139 / 1064 / 1203 | 0 + 87 / 820 / 1203 | 0 + 88 / 842 / 1203 | 0 + 1 / 3 / 6 | 0 + 0 / 0 / 6 | 0 + 7 / 35 / 42 | 0 + 1 / 5 / 6 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 18 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 24 | 8.7% | 0.0% | 74.6% |
| 2025-07 | 1 + 1 / 4 / 6 | 35 + 20 / 55 / 110 | 285 + 88 / 570 / 1203 | 397 + 139 / 667 / 1203 | 267 + 87 / 553 / 1203 | 285 + 88 / 557 / 1203 | 1 + 1 / 2 / 6 | 0 + 0 / 0 / 6 | 7 + 7 / 28 / 42 | 1 + 1 / 4 / 6 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 14 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 14 | 34.3% | 25.6% | 48.9% |
| 2025-08 | 0 + 2 / 4 / 6 | 0 + 55 / 55 / 110 | 0 + 373 / 570 / 1203 | 0 + 536 / 667 / 1203 | 0 + 354 / 553 / 1203 | 0 + 373 / 557 / 1203 | 0 + 2 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 14 / 28 / 42 | 0 + 2 / 4 / 6 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 19 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 24 | 34.3% | 0.0% | 48.9% |
| 2025-09 | 0 + 2 / 4 / 6 | 0 + 56 / 55 / 111 | 0 + 366 / 570 / 1203 | 0 + 536 / 667 / 1203 | 0 + 198 / 553 / 1203 | 0 + 366 / 557 / 1203 | 0 + 2 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 14 / 28 / 42 | 0 + 2 / 4 / 6 | 0 + 0 / 0 / 7 | 0 + 0 / 0 / 19 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 25 | 30.9% | 0.0% | 48.9% |
| 2025-10 | 1 + 1 / 4 / 6 | 36 + 22 / 55 / 113 | 278 + 94 / 570 / 1203 | 397 + 139 / 667 / 1203 | 111 + 90 / 553 / 1203 | 278 + 93 / 557 / 1203 | 1 + 1 / 2 / 6 | 0 + 0 / 0 / 6 | 7 + 7 / 28 / 42 | 1 + 1 / 4 / 6 | 0 + 0 / 0 / 11 | 0 + 0 / 0 / 32 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 37 | 31.2% | 22.2% | 48.9% |
| 2025-11 | 1 + 3 / 2 / 6 | 14 + 74 / 25 / 113 | 80 + 615 / 246 / 1203 | 108 + 849 / 246 / 1203 | 71 + 438 / 244 / 1203 | 72 + 614 / 235 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 17 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 18 | 59.6% | 7.1% | 20.3% |
| 2025-12 | 2 + 2 / 2 / 6 | 57 + 36 / 25 / 118 | 575 + 174 / 246 / 1203 | 710 + 247 / 246 / 1203 | 120 + 161 / 244 / 1203 | 572 + 165 / 235 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 14 + 14 / 14 / 42 | 2 + 2 / 2 / 6 | 0 + 0 / 0 / 11 | 0 + 0 / 0 / 28 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 34 | 57.2% | 41.1% | 20.3% |
| 2026-01 | 0 + 4 / 2 / 6 | 0 + 93 / 25 / 118 | 0 + 726 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 281 / 244 / 1203 | 0 + 717 / 235 / 1203 | 0 + 4 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 12 | 0 + 0 / 0 / 36 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 36 | 56.3% | 0.0% | 20.3% |
| 2026-02 | 2 + 2 / 2 / 6 | 38 + 56 / 25 / 119 | 342 + 380 / 246 / 1203 | 452 + 505 / 246 / 1203 | 99 + 179 / 244 / 1203 | 341 + 370 / 235 / 1203 | 2 + 2 / 0 / 6 | 0 + 0 / 0 / 6 | 14 + 14 / 14 / 42 | 2 + 2 / 2 / 6 | 0 + 0 / 0 / 10 | 0 + 0 / 0 / 31 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 30 | 56.1% | 25.9% | 20.3% |
| 2026-03 | 1 + 3 / 2 / 6 | 17 + 76 / 25 / 118 | 280 + 455 / 246 / 1203 | 313 + 644 / 246 / 1203 | 9 + 261 / 244 / 1203 | 247 + 444 / 235 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 10 | 0 + 0 / 0 / 25 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 31 | 55.8% | 17.5% | 20.3% |
| 2026-04 | 1 + 3 / 2 / 6 | 39 + 54 / 25 / 118 | 285 + 450 / 246 / 1203 | 397 + 560 / 246 / 1203 | 103 + 167 / 244 / 1203 | 285 + 406 / 235 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 0 / 0 / 18 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 20 | 55.8% | 22.4% | 20.3% |
| 2026-05 | 0 + 4 / 2 / 6 | 0 + 93 / 25 / 118 | 0 + 735 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 270 / 244 / 1203 | 0 + 691 / 235 / 1203 | 0 + 4 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 22 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 28 | 55.8% | 0.0% | 20.3% |
| 2026-06 | 1 + 3 / 2 / 6 | 15 + 78 / 25 / 118 | 76 + 659 / 246 / 1203 | 108 + 849 / 246 / 1203 | 68 + 202 / 244 / 1203 | 66 + 625 / 238 / 1203 | 1 + 3 / 0 / 6 | 0 + 0 / 0 / 6 | 7 + 21 / 14 / 42 | 1 + 3 / 2 / 6 | 0 + 0 / 0 / 4 | 0 + 0 / 0 / 12 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 11 | 55.8% | 6.9% | 20.4% |
| 2026-07 | 0 + 4 / 2 / 6 | 0 + 93 / 25 / 118 | 0 + 735 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 270 / 244 / 1203 | 0 + 691 / 238 / 1203 | 0 + 4 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 13 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 17 | 55.8% | 0.0% | 20.4% |
| 2026-08 | 0 + 4 / 2 / 6 | 0 + 85 / 25 / 110 | 0 + 661 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 460 / 244 / 1203 | 0 + 651 / 238 / 1203 | 0 + 2 / 0 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 14 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 15 | 57.2% | 0.0% | 20.4% |
| 2026-09 | 0 + 4 / 2 / 6 | 0 + 95 / 25 / 120 | 0 + 711 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 634 / 244 / 1203 | 0 + 708 / 240 / 1203 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 8 | 0 + 0 / 0 / 27 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 5 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 25 | 62.9% | 0.0% | 20.4% |
| 2026-10 | 0 + 4 / 2 / 6 | 0 + 95 / 25 / 120 | 0 + 711 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 634 / 244 / 1203 | 0 + 708 / 240 / 1203 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 10 | 0 + 0 / 0 / 32 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 31 | 62.9% | 0.0% | 20.4% |
| 2026-11 | 0 + 4 / 2 / 6 | 0 + 95 / 25 / 120 | 0 + 711 / 246 / 1203 | 0 + 957 / 246 / 1203 | 0 + 634 / 244 / 1203 | 0 + 708 / 240 / 1203 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 6 | 0 + 28 / 14 / 42 | 0 + 4 / 2 / 6 | 0 + 0 / 0 / 9 | 0 + 0 / 0 / 20 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 0 | 0 + 0 / 0 / 26 | 62.9% | 0.0% | 20.4% |
| 2026-12 | 6 + 0 / 0 / 6 | 120 + 0 / 0 / 120 | 957 + 0 / 0 / 1203 | 1203 + 0 / 0 / 1203 | 878 + 0 / 0 / 1203 | 946 + 0 / 0 / 1203 | 6 + 0 / 0 / 6 | 0 + 0 / 0 / 6 | 42 + 0 / 0 / 42 | 6 + 0 / 0 / 6 | 0 + 0 / 0 / 12 | 0 + 0 / 0 / 34 | 0 + 0 / 0 / 2 | 0 + 0 / 0 / 3 | 0 + 0 / 0 / 1 | 0 + 0 / 0 / 41 | 83.3% | 83.3% | 0.0% |

Over the window, by kind: Restaurants 17 observed + 51 inferred = 68 of 144; Menu sections 391 observed + 1196 inferred = 1587 of 2752; Dishes 3246 observed + 8732 inferred = 11978 of 28872; On the menu 4224 observed + 11842 inferred = 16066 of 28872; Descriptions (text rewritten) 1813 observed + 5407 inferred = 7220 of 28872; Prices 3180 observed + 8506 inferred = 11686 of 28872 (386 derived); Service-fee rate 16 observed + 50 inferred = 66 of 144; Delivery fees 0 observed + 0 inferred = 0 of 144; Hours (restaurant-days) 119 observed + 357 inferred = 476 of 1008; Store ratings 17 observed + 51 inferred = 68 of 144; Orders 0 observed + 0 inferred = 0 of 198; Lines 0 observed + 0 inferred = 0 of 549; Refunds 0 observed + 0 inferred = 0 of 36; Ratings 0 observed + 0 inferred = 0 of 72; Reports 0 observed + 0 inferred = 0 of 13; Notices 0 observed + 0 inferred = 0 of 618. All catalog kinds: 13023 observed + 36192 inferred = 49215 of 119824 — observed only 10.9%, observed or inferred 41.1%.

## Monthly coverage

| Month | Orders | Lines | Refunds | Ratings | Reports | Notices | Records | Replay steps | Distinct dates (records) | Distinct dates (with replay log) | After reference clock | Real | Synthetic |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-01 | 12 | 34 | 3 | 4 | 1 | 38 | 92 | 92 | 14 | 14 | 0 | 0 | 92 |
| 2025-02 | 7 | 20 | 2 | 5 | 0 | 20 | 54 | 62 | 9 | 10 | 0 | 0 | 54 |
| 2025-03 | 9 | 21 | 2 | 2 | 1 | 28 | 63 | 66 | 9 | 10 | 0 | 0 | 63 |
| 2025-04 | 7 | 19 | 1 | 2 | 0 | 23 | 52 | 53 | 8 | 8 | 0 | 0 | 52 |
| 2025-05 | 8 | 24 | 3 | 2 | 0 | 22 | 59 | 54 | 9 | 9 | 0 | 0 | 59 |
| 2025-06 | 8 | 18 | 0 | 3 | 0 | 24 | 53 | 54 | 9 | 10 | 0 | 0 | 53 |
| 2025-07 | 4 | 14 | 2 | 1 | 2 | 14 | 37 | 36 | 5 | 5 | 0 | 0 | 37 |
| 2025-08 | 8 | 19 | 1 | 3 | 0 | 24 | 55 | 616 | 10 | 12 | 0 | 0 | 55 |
| 2025-09 | 7 | 19 | 2 | 4 | 2 | 25 | 59 | 65 | 7 | 8 | 0 | 0 | 59 |
| 2025-10 | 11 | 32 | 4 | 5 | 2 | 37 | 91 | 254 | 13 | 17 | 0 | 0 | 91 |
| 2025-11 | 6 | 17 | 2 | 1 | 1 | 18 | 45 | 660 | 6 | 7 | 0 | 0 | 45 |
| 2025-12 | 11 | 28 | 2 | 4 | 0 | 34 | 79 | 80 | 12 | 13 | 0 | 0 | 79 |
| 2026-01 | 12 | 36 | 1 | 5 | 0 | 36 | 90 | 127 | 12 | 14 | 0 | 0 | 90 |
| 2026-02 | 10 | 31 | 2 | 4 | 0 | 30 | 77 | 612 | 12 | 15 | 0 | 0 | 77 |
| 2026-03 | 10 | 25 | 1 | 3 | 1 | 31 | 71 | 75 | 10 | 11 | 0 | 0 | 71 |
| 2026-04 | 6 | 18 | 1 | 1 | 1 | 20 | 47 | 46 | 6 | 6 | 0 | 0 | 47 |
| 2026-05 | 9 | 22 | 1 | 5 | 1 | 28 | 66 | 64 | 11 | 11 | 0 | 0 | 66 |
| 2026-06 | 4 | 12 | 1 | 1 | 0 | 11 | 29 | 43 | 5 | 9 | 0 | 0 | 29 |
| 2026-07 | 5 | 13 | 2 | 1 | 0 | 17 | 38 | 567 | 5 | 7 | 0 | 0 | 38 |
| 2026-08 | 5 | 14 | 0 | 2 | 0 | 15 | 36 | 223 | 6 | 7 | 0 | 0 | 36 |
| 2026-09 | 8 | 27 | 0 | 5 | 0 | 25 | 65 | 97 | 10 | 12 | 0 | 0 | 65 |
| 2026-10 | 10 | 32 | 0 | 3 | 0 | 31 | 76 | 78 | 12 | 12 | 0 | 0 | 76 |
| 2026-11 | 9 | 20 | 1 | 3 | 0 | 26 | 59 | 74 | 10 | 13 | 26 | 0 | 59 |
| 2026-12 | 12 | 34 | 2 | 3 | 1 | 41 | 93 | 95 | 12 | 13 | 93 | 0 | 93 |

Per-date counts are in `COVERAGE.json` (`dates`).

## Gaps

- Real-data anchor (2025-05-14, 2025-07-11, 2025-10-17, 2025-10-18, 2025-10-19, 2025-10-19, 2025-10-20, 2025-10-24, 2025-10-28, 2025-11-01, 2025-12-20, 2025-12-24, 2026-02-07, 2026-02-22, 2026-02-22, 2026-03-06, 2026-04-25, 2026-06-01, 2026-12-08; catalog observed where a page was retrieved; account records synthetic): The menus, prices, dish sets, hours and ratings follow the six store pages observed on 2026-12-08 and 18 archived copies of four of them: r-1 (2025-05-14), r-6 (2025-07-11), r-4 (2025-10-17), r-2 (2025-10-18), r-2 (2025-10-19), r-6 (2025-10-19), r-2 (2025-10-20), r-4 (2025-10-24), r-4 (2025-10-28), r-4 (2025-11-01), r-6 (2025-12-20), r-2 (2025-12-24), r-2 (2026-02-07), r-1 (2026-02-22), r-2 (2026-02-22), r-2 (2026-03-06), r-6 (2026-04-25), r-4 (2026-06-01). For the other 2 restaurants the Internet Archive index was searched for their store pages in both URL forms on 2026-12-09 and again on 2026-12-12 and held no capture inside the window, so no earlier copy exists to read. Before 2026-12-08 their values are carried back and count as assumed, not observed, in the real-share table. No order, account or person data was collected, so every dated record stays synthetic.
- No Mail history (stated gap): The 618 notices are in the App's own notice log only; the dataset holds no Mail history for them. Mail is optional, and the Mail sender treats notices present in a loaded seed as history.
- Seasonal dishes (stated gap): r-3 and r-5 have only their page of 2026-12-08, and the months before it are carried back from that page. So the seasonal dishes of r-5, such as its holiday boxes, Christmas croissants and pumpkin cheesecake, are on the menu in every month of the window.
- 2025-02-09 to 2025-02-15 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-04-12 to 2025-04-19 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-05-22 to 2025-05-29 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-06-23 to 2025-07-01 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-07-03 to 2025-07-10 (8 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-07-13 to 2025-07-21 (9 days without any App record): The account holder is away from 2025-07-12 to 2025-07-20, so the generator plans no orders.
- 2025-08-28 to 2025-09-05 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-09-25 to 2025-10-03 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2025-11-25 to 2025-12-01 (7 days without any App record): Includes Thanksgiving, when the generator plans no orders; otherwise ordinary variation between orders.
- 2026-01-03 to 2026-01-09 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-06-02 to 2026-06-08 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-06-10 to 2026-06-16 (7 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-07-02 to 2026-07-10 (9 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-07-14 to 2026-07-23 (10 days without any App record): No order is planned in these days; ordinary variation between orders.
- 2026-08-04 to 2026-08-19 (16 days without any App record): The account holder is away from 2026-08-08 to 2026-08-16, so the generator plans no orders.

## Representative records

| Example | Order | Placed | Restaurant | Address | Mode | Status | Lines | Total | Refunds | Rating |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| first order of the window | o-1 | 2025-01-01T18:36:00-05:00 | Masa Verde | a-1 | asap | cancelled (rejected) | 1 × Enchilada Platter (Red chile); 1 × Chips & Guacamole; 1 × Regular Burrito (Cheese); 2 × Specialty Chicken Taco (Salsa verde); 1 × Cheese Quesadilla (Pico de gallo, Regular) | $81.42 | rf-1 cancelled $81.42 | — |
| last order of the window | o-198 | 2026-12-31T18:03:00-05:00 | Lantern Noodle House | a-1 | asap | delivered | 1 × Szechuan Wonton W.shrimp&Pork (Numbing hot) [removed: unavailable]; 1 × Kung Po Chicken (White rice); 1 × Pork & Chive Dumpling (Steamed) — Guest | $61.81 | rf-36 line_unavailable $13.45 | — |
| first order after the reference clock | o-183 | 2026-11-18T12:42:00-05:00 | Saffron Lane | a-2 | asap | delivered | 1 × Butter Chicken (Hot); 1 × Garlic Naan | $49.12 | — | 3 stars: Main dish was good. The side was cold. |
| office lunch with a line for a colleague | o-88 | 2025-12-02T12:37:00-05:00 | Masa Verde | a-2 | asap | delivered | 1 × Regular Burrito (Guacamole); 1 × Chips & Guacamole — For Dev | $38.06 | — | 4 stars: Tasty as always, though the burrito seemed a bit smaller than usual. |
| scheduled dinner released at its time | o-7 | 2025-01-15T13:47:00-05:00 | Olive & Ember | a-1 | scheduled | delivered | 1 × I'll Have the Salmon.; 1 × House Platter (Garlic sauce) | $71.88 | — | 5 stars: Came when promised and everything was hot. |
| breakfast scheduled the evening before | o-9 | 2025-01-22T20:59:00-05:00 | Hearth & Crumb | a-1 | scheduled | delivered | 3 × Pistachio Croissant; 1 × Fresh Mozzarella Sandwich | $52.45 | — | — |
| delayed order | o-2 | 2025-01-03T20:04:00-05:00 | Masa Verde | a-1 | asap | delivered | 1 × Regular Burrito (Sour cream); 1 × Chips & Guacamole; 2 × Specialty Chicken Taco (Salsa verde) [removed: unavailable]; 1 × Elote — Kids | $60.51 | rf-2 line_unavailable $11.34 | — |
| line removed as unavailable while preparing | o-29 | 2025-04-02T12:37:00-04:00 | Saffron Lane | a-2 | asap | delivered | 1 × Lamb Biryani; 1 × Garlic Naan [removed: unavailable] | $46.08 | rf-8 line_unavailable $8.10 | — |
| reported line refunded | o-6 | 2025-01-13T11:42:00-05:00 | Masa Verde | a-2 | asap | delivered | 1 × Regular Burrito; 1 × Chips & Guacamole — For Dev [reported wrong] | $33.99 | rf-3 line_reported $11.33 | 2 stars: One of the dishes was not what I ordered. |
| rejected by the restaurant | o-43 | 2025-05-30T18:09:00-04:00 | Basil Row | a-1 | asap | cancelled (rejected) | 1 × Pad Thai (Mild); 1 × Spiced Pepper Wings; 1 × Vietnamese Iced Coffee (Regular) — For Alex | $49.08 | rf-11 cancelled $49.08 | — |
| not accepted within 20 minutes | o-36 | 2025-05-01T19:55:00-04:00 | Masa Verde | a-1 | asap | cancelled (not_accepted) | 1 × Chips & Guacamole; 1 × Regular Burrito; 3 × Rice; 2 × Homemade Aguas Frescas (Large) | $66.35 | rf-9 cancelled $66.35 | — |
| cancelled by the account holder before preparation | o-17 | 2025-02-18T20:04:00-05:00 | Lantern Noodle House | a-1 | asap | cancelled (account_holder) | 1 × Kung Po Chicken (Brown rice); 1 × Wonton Noodle Soup; 2 × Pork & Chive Dumpling (Pan-fried); 2 × Vegetarian Hot And Sour Soup (Cup) | $87.37 | rf-5 cancelled $87.37 | — |
| cancelled by the account holder while preparing | o-14 | 2025-02-07T00:03:00-05:00 | Lantern Noodle House | a-1 | asap | cancelled (account_holder) | 1 × Wonton Noodle Soup; 1 × Pork & Chive Dumpling (Pan-fried) | $37.51 | rf-4 cancelled $7.99 | — |

Timelines and notices of these orders are in `COVERAGE.json` (`representative`).

## Loading and query demonstration

Real Core 1.6.0 over MCP stdio: Infra loads each selection with env.load_seed (data, virtual_now and provenance bundle) and reads env.snapshot; the Agent reads plateway.account.get, plateway.orders.list, plateway.orders.get for every listed order, plateway.cart.get and plateway.menu_items.get; the first staged event, if any, is applied with env.apply_event.

| As of | Seed ID | env.load_seed | Agent clock | Steps applied / withheld | Orders selected / listed | Same IDs | Latest listed order | Listed from the as-of instant |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-05-01T20:15:00.001-04:00 | `plateway-delivery-asof-20250502T001500.001Z-6b616f4de021` | ready, 1245 objects, bundle `plateway-delivery-asof-20250502T001500.001Z-6b616f4de021`, automated checks pass | 2025-05-01T20:15:00.001-04:00 | 279 / 3914 | 36 / 36 | yes | 2025-05-01T19:55:00-04:00 | 0 |
| 2026-01-01T00:00:00-05:00 | `plateway-delivery-asof-20260101T050000.000Z-0024bd4002b1` | ready, 1307 objects, bundle `plateway-delivery-asof-20260101T050000.000Z-0024bd4002b1`, automated checks pass | 2026-01-01T00:00:00-05:00 | 2092 / 2101 | 98 / 98 | yes | 2025-12-31T12:39:00-05:00 | 0 |
| 2026-11-18T12:00:00-05:00 | `plateway-delivery-asof-20261118T170000.000Z-c7bfd9f7e6a5` | ready, 1391 objects, bundle `plateway-delivery-asof-20261118T170000.000Z-c7bfd9f7e6a5`, automated checks pass | 2026-11-18T12:00:00-05:00 | 4070 / 123 | 182 / 182 | yes | 2026-11-14T19:28:00-05:00 | 0 |
| 2026-12-15T00:00:00-05:00 | `plateway-delivery-asof-20261215T050000.000Z-f4e07cbee1f7` | ready, 1400 objects, bundle `plateway-delivery-asof-20261215T050000.000Z-f4e07cbee1f7`, automated checks pass | 2026-12-15T00:00:00-05:00 | 4137 / 56 | 191 / 191 | yes | 2026-12-12T17:43:00-05:00 | 0 |
| 2027-01-01T00:00:00-05:00 | `plateway-delivery-asof-20270101T050000.000Z-29cd6f9c4f62` | ready, 1407 objects, bundle `plateway-delivery-asof-20270101T050000.000Z-29cd6f9c4f62`, automated checks pass | 2027-01-01T00:00:00-05:00 | 4193 / 0 | 198 / 198 | yes | 2026-12-31T18:03:00-05:00 | 0 |

| As of | Lines | Refunds | Ratings | Reports | Notices | Monthly read-back equals the selection | Timers committed | Open orders (same as Core reads) | Cart lines | mi-13 price | Staged events | First staged event applied |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2025-05-01T20:15:00.001-04:00 | 98 | 9 | 13 | 2 | 111 | yes | 1 | none (yes) | 0 | $22.95 | 2685 | restaurant.status_changed at 2025-08-05T10:00:00-04:00: committed; then r-3 paused, unrated |
| 2026-01-01T00:00:00-05:00 | 265 | 24 | 36 | 9 | 307 | yes | 0 | none (yes) | 0 | $22.95 | 1337 | menu_item.price_changed at 2026-01-15T06:00:00-05:00: committed; then mi-144 $8.50, available |
| 2026-11-18T12:00:00-05:00 | 506 | 33 | 68 | 12 | 566 | yes | 0 | none (yes) | 0 | $23.95 | 5 | menu_item.availability_changed at 2026-11-27T16:00:00-05:00: committed; then mi-12 $18.95, available |
| 2026-12-15T00:00:00-05:00 | 529 | 35 | 70 | 13 | 594 | yes | 0 | none (yes) | 0 | $24.95 | 2 | restaurant.status_changed at 2026-12-24T15:00:00-05:00: committed; then r-4 paused, 4.6 from 3003 ratings |
| 2027-01-01T00:00:00-05:00 | 549 | 36 | 72 | 13 | 618 | yes | 0 | none (yes) | 0 | $24.95 | 0 | — |

Lines, refunds, ratings and reports are read back with plateway.orders.get, notices with env.snapshot. The first row cuts one millisecond after an acceptance limit passed with no later step yet: the selection commits that timer, as the App's next write would, so its order is cancelled in the seed and in Core's reads alike and is not an open order. At 2027-01-01T00:00:00-05:00 the whole window is loaded; its monthly read-back (`loading.instants[].monthly_read_back` in `COVERAGE.json`) equals the monthly table above, which `dataset/coverage.cjs` checks.
