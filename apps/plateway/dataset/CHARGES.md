# What the App charges, and what the saved pages print

Counted from the pages that stand at the end of this text and in `dataset/collection.json`. Amounts are US dollars.

| Charge | The App | Why | What speaks against it |
| --- | --- | --- | --- |
| delivery fee | $0 for every restaurant | every saved page and card of these restaurants prints "$0 delivery fee" to a visitor who is not signed in (the store pages and the search results add "first order") | the store pages explain the delivery fee as a flat fee that goes to DoorDash, $0 for DashPass members, and print no other amount; searches near another address show other stores with a fee between $0.49 and $4.99; the saved checkout of another store, signed in, shows $0.49; stores whose card adds a fee for distance are not in the App |
| service fee | the percentage that the store pages of the city print, of the dishes' subtotal: 17% in New York and Brooklyn, 15% in the other cities; at least $2.55, no maximum | the pages print the percentage and say that small orders may pay a flat minimum, without its amount; the saved checkout of a $5.29 cart charges $2.55 | the pages of 2026-12-08 also say that larger orders may pay a flat maximum; no page prints its amount, so the App has none; for Philadelphia and Denver no page from October 2026 or later was found, see below |
| small-order fee | none | every saved store page says that one may apply; none prints its amount or the subtotal below which it applies; the saved checkout of a $5.29 cart has no such line | the pages name the fee, so a real order may pay one |
| tax | the city's rate for prepared food, of the dishes and the service fee | the rate is the published one of each city; the base is the App's reading of one checkout: $0.59 is 7.5% of $7.84 (dishes and service fee), and of the $5.29 alone it would be 11.2%, more than the rate of any of the thirteen cities | one checkout of one city; other cities may tax a service fee in another way |
| tip | the customer's choice | the saved checkout shows a tip line of its own | nothing |

## What was read

- 6 store pages of 8 December 2026, one for each of the six restaurants with a full menu
- 27 archived copies of four of these stores, from 2025-05-14 to 2026-06-01
- 156 archived pages of other restaurants, from 2026-01-05 to 2026-12-14; 92 of them, all of New York, also give the street, the hours and in part the dishes of the restaurants `r-2153` and up
- 100 archived list pages with 4,714 restaurant cards, from 2026-10-03 to 2026-12-22
- one saved checkout, seen on 1 December 2026, signed in, before any order was placed
- 88 pictures of the website of 30 November and 1 December 2026

## The prices of the dishes

Two kinds of price, kept apart. A restaurant has one or the other for all its dishes.

- **The card's price:** 2,078 restaurants carry the price that DoorDash prints on their card, 2,036 on a list page (`r-101` to `r-2152`) and 42 on a search page of 8 December 2026.
- **The store page's price:** the six restaurants with a full menu carry the prices of their own pages of 8 December 2026. 50 more carry the prices of their own archived page, for the first four dishes with a price of the page's first list ("Most Ordered" on all of them).

The two can differ for the same dish: a list page prints another price than the restaurant's own page for many dishes, a search page nearly always the same.

## The delivery fee

Every saved page and card of the restaurants in the App prints "$0 delivery fee" to a visitor who is not signed in. All their store pages add "first order", and so do all 133 cards that the searches of 8 December 2026 show of 92 of them. The 4,714 cards of the list pages and the cards of the home page do not. So the App charges none.

What speaks against it: the store pages explain the delivery fee as "a flat fee that goes to DoorDash", $0 for members of its subscription, and print no other amount. Searches near another address show other stores with a fee between $0.49 and $4.99. The saved checkout of another store, signed in, shows $0.49.

167 of the 4,714 cards add a fee for distance beside the $0 ("Farther away (+$1.99 fee)", up to $5.99), and 375 more say "Farther away" without an amount. No restaurant with such a card is in the App, because the App has no fee for distance.

## The service fee

- 15% of the subtotal: 162 pages, from 2025-05-14 to 2026-12-14
- 17% of the subtotal: 26 pages, from 2026-09-26 to 2026-12-08
- no percentage printed: 1 page, 2025-12-20

The percentage depends on the city, and New York's has changed. The pages of the other cities still print 15% after that.

**New York's change.** The pages show that the rate changed between 13 September and 26 September 2026. The App charges 15% before 19 September 2026 and 17% from that day on.

- The newest day with 15%, 13 September 2026: [Chelsea Square Restaurant](https://web.archive.org/web/20260913204244/https://www.doordash.com/store/chelsea-square-restaurant-new-york-49843/), seen 2026-09-13 20:42:44 UTC, SHA-256 `e9346cc2798557204d601376e798979dd1cac65521fa4e52c6a39c8cb30990eb`.
- The oldest day with 17%, 26 September 2026: [Chirping Chicken](https://web.archive.org/web/20260926060547/https://www.doordash.com/store/chirping-chicken-new-york-28904/), seen 2026-09-26 06:05:47 UTC, SHA-256 `98e6b0fc569fccf65771941e107b71768591f14dcf0a76e6907d50e4c8325027`.
- The day is halfway between these two, the earlier of the two middle days: the App's rule for every value that two observations show differently. The archive's index names no copy of a New York store page from the days between them. It gave no answer for names that begin with 2.
- What supports it: 51 more pages of New York from 1 June to 13 September 2026 print 15%, and so do the 69 older ones; 25 more of New York and Brooklyn from 5 October to 8 December 2026 print 17%. The table at the end names them all.

| City | The App | Store pages from 26 September on | Seen (UTC) |
| --- | ---: | ---: | --- |
| New York | 17% | 21 | 2026-09-26 to 2026-12-09 |
| Brooklyn | 17% | 5 | 2026-10-05 to 2026-11-12 |
| Boston | 15% | 4 | 2026-10-05 to 2026-10-06 |
| Philadelphia | 15% | 0 | none |
| Chicago | 15% | 4 | 2026-10-06 |
| Houston | 15% | 5 | 2026-10-21 |
| Austin | 15% | 4 | 2026-10-06 |
| Los Angeles | 15% | 5 | 2026-10-22 to 2026-12-10 |
| San Francisco | 15% | 6 | 2026-10-04 to 2026-11-02 |
| Seattle | 15% | 5 | 2026-10-06 to 2026-12-14 |
| Denver | 15% | 0 | none |
| Miami | 15% | 4 | 2026-10-06 to 2026-10-15 |
| Atlanta | 15% | 4 | 2026-10-06 |

For Philadelphia and Denver no store page from October 2026 or later was found. The archive was asked for the pages of 27 restaurants of Philadelphia and 20 restaurants of Denver; the newest copies are of 2026-02-19 and 2026-07-31. The App takes 15% there, because every page of every other city outside New York prints it.

The pages say that a flat minimum may apply on small orders, and the six pages of 8 December 2026 also say that a flat maximum may apply on larger orders. None prints either amount. The saved checkout charges $2.55 on a subtotal of $5.29, so the App charges at least $2.55. It has no maximum.

## The small-order fee

All 189 saved store pages say that a small-order fee may apply. None prints its amount or the subtotal below which it applies. The saved checkout of a $5.29 cart has no such line. So the App charges none.

## The tax

The App adds the city's rate for prepared food to the dishes and the service fee. The base is the App's reading of one checkout: $0.59 of tax is 7.5% of $7.84, the dishes and the service fee together. Of the dishes alone it would be 11.2%, more than any rate in the table below. The same base is used for every city.

| City | Rate | Made of | Official source | In force | Read |
| --- | ---: | --- | --- | --- | --- |
| New York, NY | 8.875% | one combined rate; the city's page names food and beverages sold by restaurants among what is taxed | [New York State Department of Taxation and Finance, Publication 718](https://www.tax.ny.gov/pdf/publications/sales/pub718.pdf); [New York City Department of Finance](https://www.nyc.gov/site/finance/business/business-nys-sales-tax.page) | 2025-03-01, as the publication prints it; no date printed | 2026-12-24 |
| Brooklyn, NY | 8.875% | the rate of New York City, of which Brooklyn is a part | [New York State Department of Taxation and Finance, Publication 718](https://www.tax.ny.gov/pdf/publications/sales/pub718.pdf); [New York City Department of Finance](https://www.nyc.gov/site/finance/business/business-nys-sales-tax.page) | 2025-03-01, as the publication prints it; no date printed | 2026-12-24 |
| Boston, MA | 7% | 6.25% state tax on meals and Boston's 0.75% local option on meals | [Massachusetts Department of Revenue, Sales Tax on Meals](https://www.mass.gov/guides/sales-tax-on-meals); [Massachusetts Division of Local Services, local options](https://dls-gw.dor.state.ma.us/reports/rdpage.aspx?rdreport=localoptions.local_options_tax); [City of Boston, local revenue for the budget year 2027](https://www.boston.gov/departments/budget/fy27-local-revenue) | no date printed; 2009-10-01 for Boston's 0.75%; budget year 2027 | 2026-12-24 |
| Philadelphia, PA | 8% | 6% state tax and 2% city tax | [City of Philadelphia, Sales, Use, and Hotel Occupancy Tax](https://www.phila.gov/services/payments-assistance-taxes/taxes/business-taxes/business-taxes-by-type/sales-use-hotel-occupancy-tax/); [Pennsylvania Department of Revenue](https://www.pa.gov/agencies/revenue/resources/tax-types-and-information/sales-use-and-hotel-occupancy-tax) | no date printed | 2026-12-24 |
| Chicago, IL | 11% | 10.5% sales tax in Chicago (Cook County), the general rate, under which the state puts food prepared for immediate consumption, and the city's 0.5% Restaurant Tax | [Illinois Department of Revenue, county and municipality rates](https://tax.illinois.gov/content/dam/soi/en/web/tax/research/taxrates/documents/salestaxrates/ordmache-prior.txt); [Illinois Department of Revenue, PIO-115](https://tax.illinois.gov/research/publications/pio-115.html); [City of Chicago, Restaurant Tax (7525)](https://www.chicago.gov/city/en/depts/fin/supp_info/revenue/tax_list/restaurant_tax.html) | 2026-08-01, as the file prints it; no date printed; 2020-01-01 | 2026-12-24 |
| Houston, TX | 8.25% | one combined rate | [Texas Comptroller of Public Accounts, city rates (October 2026)](https://comptroller.texas.gov/taxes/sales/docs/city-rates.pdf) | 2026-10, as the list prints it | 2026-12-24 |
| Austin, TX | 8.25% | one combined rate | [Texas Comptroller of Public Accounts, city rates (October 2026)](https://comptroller.texas.gov/taxes/sales/docs/city-rates.pdf) | 2026-10, as the list prints it | 2026-12-24 |
| Los Angeles, CA | 10.25% | one combined rate | [California Department of Tax and Fee Administration, city and county rates](https://cdtfa.ca.gov/taxes-and-fees/rates.aspx) | 2026-10-01, as the page prints it | 2026-12-24 |
| San Francisco, CA | 8.625% | one combined rate | [California Department of Tax and Fee Administration, city and county rates](https://cdtfa.ca.gov/taxes-and-fees/rates.aspx) | 2026-10-01, as the page prints it | 2026-12-24 |
| Seattle, WA | 10.55% | one combined rate | [Washington State Department of Revenue, local rates](https://dor.wa.gov/sites/default/files/2026-08/Q426_LSU-flyer-by-county.pdf) | 2026-10-01 to 2026-12-31, as the list prints it | 2026-12-24 |
| Denver, CO | 8% | the combined rate of the column Prepared Food and Drink | [City and County of Denver, Treasury, business taxes](https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Finance/Our-Divisions/Treasury/Business-Tax-Information) | no date printed | 2026-12-24 |
| Miami, FL | 7% | 6% state tax and Miami-Dade County's 1% surtax | [Florida Department of Revenue, sales tax](https://floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx); [Florida Department of Revenue, DR-15DSS](https://floridarevenue.com/Forms_library/current/dr15dss_26.pdf) | no date printed; calendar year 2026; the two halves since 1992-01-01 and 2003-01-01 | 2026-12-24 |
| Atlanta, GA | 8.9% | one combined rate | [Georgia Department of Revenue, rate chart](https://dor.georgia.gov/document/document/general-rate-chart-effective-october-1-2026-through-december-31-2026/download) | 2026-10-01, as the chart prints it | 2026-12-24 |

Not in Chicago's rate: the state's separate tax of 1% on prepared food in the centre of the city and at its airports ([Illinois Department of Revenue, MPEA Food and Beverage Tax](https://tax.illinois.gov/research/taxinformation/sales/mpea.html)). It depends on the street, and the App has one rate for the city. Taxes that hold only for some restaurants of the other cities were not looked for.

## The saved checkout

| Line | Amount |
| --- | ---: |
| Subtotal | $5.29 |
| Delivery Fee | $0.49 |
| Service Fee | $2.55 |
| Estimated Tax | $0.59 |
| Dasher Tip | $2.00 |
| Place Order | $10.92 |

The lines add up to the last one. It has no line for a small-order fee.

## The words on the store pages

- 57 pages, 2025-12-22 to 2026-12-08: "NY law requires that we make the following disclosure because we use information such as your delivery address to calculate distance and fees, and your past orders and favorite stores to provide personalized promotions and/or discounts: This price was set by an algorithm using your personal data."
- 6 pages, 2026-12-08: "Menu Prices: This merchant sets prices. Those prices may be higher than prices in-store or elsewhere for this location. In-store promotions may not apply. Prices for delivery and pickup may vary."
- 6 pages, 2026-12-08: "Service Fee: This fee goes to DoorDash. The service fee may vary but is 17% of your subtotal for most restaurant orders (and 7% for most eligible DashPass restaurant orders). A flat, minimum service fee may apply on small orders. A flat, maximum service fee may apply on larger subtotal orders."
- 178 pages, 2025-07-11 to 2026-12-14: "Delivery Fee: The delivery fee is a flat fee that goes to DoorDash. The delivery fee is $0 on eligible DashPass restaurant orders."
- 6 pages, 2026-12-08: "Other DoorDash Fees: Long distance fees, express fees, small order fees, and fees in response to local regulations may apply. Each are separate fees, all of which go to DoorDash."
- 188 pages, 2025-05-14 to 2026-12-14: "Government Fees: Other fees such as bag fees and bottle fees required by law may apply. Some of these fees may be retained by DoorDash."
- 6 pages, 2026-12-08: "Checkout: You can see all of the fees that apply to your order at checkout prior to completing the transaction. The total amount of DoorDash fees on restaurant orders may vary based on the store, its distance, and the order subtotal."
- 171 pages, 2025-05-14 to 2026-12-14: "Menu Prices: This merchant sets prices. Those prices may be higher than prices in-store or elsewhere for this location. In-store promotions may not apply. Prices for delivery and pickup may vary."
- 162 pages, 2025-05-14 to 2026-12-14: "Service Fee: This fee goes to DoorDash. The service fee may vary but is 15% of your subtotal for most restaurant orders (and 5% for most eligible DashPass restaurant orders). A flat, minimum service fee may apply on small orders."
- 172 pages, 2025-07-11 to 2026-12-14: "Other DoorDash Fees: Expanded range fees, Beyond local area fees, express fees, small order fees, and fees in response to local regulations may apply. Each are separate fees, all of which go to DoorDash."
- 182 pages, 2025-05-14 to 2026-12-14: "Checkout: You can see all of the fees that apply to your order at checkout prior to completing the transaction."
- 1 page, 2025-12-20: "Prices may vary from in-store or elsewhere for this location. Prices for delivery and pickup may vary."
- 1 page, 2025-12-20: "Delivery fees, service fees (including minimum service fees), small order fees, expanded range fees, beyond local area fees, express fees, and fees in response to local regulations may apply. All of these fees go to DoorDash and help cover the costs of operating the DoorDash platform."
- 1 page, 2025-12-20: "Other fees such as bag fees and bottle fees required by law may apply. Some of these fees may be retained by DoorDash."
- 1 page, 2025-12-20: "You can see all of the fees that apply to your order at checkout prior to completing the transaction."
- 10 pages, 2025-05-14 to 2026-10-21: "Delivery Fee: This merchant may use its own courier to deliver your order. Delivery fees and small order fees may apply, and each goes to the merchant. The delivery fee is a flat fee."
- 10 pages, 2025-05-14 to 2026-10-21: "Other DoorDash Fees: Expanded range fees, Beyond local area fees, express fees, and fees in response to local regulations may apply. Each are separate fees, all of which go to DoorDash."
- 68 pages, 2026-06-01 to 2026-12-04: "NY law requires that we make the following disclosure because we use information such as your delivery address to calculate distance and fees, and your past orders and favorite stores to provide personalized promotions and/or discounts: This price was set by an algorithm using your personal data."
- 11 pages, 2026-10-04 to 2026-12-10: "Menu Prices: This merchant sets prices. Those prices may be higher than prices in-store or elsewhere for this location. In-store promotions may not apply. Prices for delivery and pickup may vary. This merchant pays DoorDash a commission on orders."
- 20 pages, 2026-09-26 to 2026-12-04: "Service Fee: This fee goes to DoorDash. The service fee may vary but is 17% of your subtotal for most restaurant orders (and 7% for most eligible DashPass restaurant orders). A flat, minimum service fee may apply on small orders."

## The store pages

Each of the 189 pages that this text counts. "Page" is the Internet Archive's copy; the six pages of 8 December 2026 (New York time; in UTC it was the 9th) were saved from the website itself, so their address leads to the present page. Times are UTC. The hash is the SHA-256 of the raw page. For 8 copies of one store the full address is not known, because the archive's index did not answer; the store's number and the time stand in its place.

| City | Restaurant | Page | Seen | Service fee | SHA-256 |
| --- | --- | --- | --- | ---: | --- |
| New York | Little Mint: Thai Kitchen | [copy](https://web.archive.org/web/20250514062203/https://www.doordash.com/store/little-mint:-thai-kitchen-new-york-1469628/) | 2025-05-14 06:22 | 15% | `439cbe1e51620977adac125202c796df454a5a87cf437f05ef4d1a25b84a2fbb` |
| New York | Dhaba Indian Cuisine | [copy](https://web.archive.org/web/20250712013559/https://www.doordash.com/store/dhaba-indian-cuisine-new-york-10927/) | 2025-07-12 01:35 | 15% | `9c6251f993b7a7518b8c911f25c404e79c4818662167850a9e2204b3b2518e01` |
| New York | Maya Taqueria | [copy](https://web.archive.org/web/20251017083023/https://www.doordash.com/store/maya-taqueria-new-york-24807364/) | 2025-10-17 08:30 | 15% | `4843b770a43be6603e34a205d2982e5a4744b523c3dcf8a4177983a8c844ea6b` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20251018105438/https://www.doordash.com/store/2326476?src=yp) | 2025-10-18 10:54 | 15% | `3e65383e1cc585420cab282c1e266a0c7504ad749237be4eca4cab54ec3ca50e` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20251019072316/https://www.doordash.com/store/2326476?src=yp&pickup=true&tracking_id=4aacc178-2c8e-41b7-8acb-5dcee4e08515) | 2025-10-19 07:23 | 15% | `6f15dd3f52755e460df399e180dde355d0d8eb648b4a85fdae24a157affbaf2f` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20251020012533/https://www.doordash.com/store/2326476?src=yp&pickup=true&tracking_id=3f15c0a3-aef2-40d3-9414-4a3204e08df0) | 2025-10-20 01:25 | 15% | `32c0dc9ed895bb6a83e2cecae7a9498e18625af6c5eb6d4a595430ad2d720d1b` |
| New York | Dhaba Indian Cuisine | [copy](https://web.archive.org/web/20251020015757/https://www.doordash.com/store/10927?src=yp) | 2025-10-20 01:57 | 15% | `cc0b9c81d35a8cea44f24652a9a0f06bbf54625aed143a64be15e2d39f66ead9` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20251020114110/https://www.doordash.com/store/2326476?src=yp&pickup=true&tracking_id=56d37afd-2c96-4197-82d4-2b59e27154fa) | 2025-10-20 11:41 | 15% | `d56c341ae0064d54069a2c74b8aa27b3e8459f7f3ae61161fc94a9023b69fc81` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-10-24 18:00 | 15% | `61fcb94ed6bca919506684793f4e78071da608a64219d577bb85eabae1a9bbf9` |
| New York | Maya Taqueria | [copy](https://web.archive.org/web/20251025034353/https://www.doordash.com/store/24807364?src=yp) | 2025-10-25 03:43 | 15% | `b31f9e1fe8ed5105191843bfb76d6b8fcf8673e68d369cc2aff2c7eb1f87d4f4` |
| New York | Maya Taqueria | [copy](https://web.archive.org/web/20251028143630/https://www.doordash.com/store/24807364?src=yp&pickup=true&tracking_id=5fdc306b-b65e-4a1d-9417-3b1d89a69fb1) | 2025-10-28 14:36 | 15% | `2acb80a5e5a477735584fb47d14168568054ce5b9210fbe100cb911e1b48eb2d` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-10-28 18:18 | 15% | `56591061922554b8b88aac9302bdc90a9ff58edda5dd1c0da62ca7eddfdd2d20` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-10-30 11:28 | 15% | `c20839741a8abdc3643b1668a470895cf1e22a78442559eabac3a05ac269033d` |
| New York | Maya Taqueria | [copy](https://web.archive.org/web/20251102033314/https://www.doordash.com/store/24807364?src=yp&pickup=true&tracking_id=461dd948-48a7-437b-ab8b-84c6efc04d31) | 2025-11-02 03:33 | 15% | `dd2cd303be718b01b25d4f3fb32421c3fd206d741c03fce26cfaf79f0b07869a` |
| New York | Dhaba Indian Cuisine | [copy](https://web.archive.org/web/20251220095111/https://www.doordash.com/store/10927?src=yp) | 2025-12-20 09:51 | none printed | `5cf66bb5d5a463c09a011358ba5c93bdc84af909d01fcee839a26c3691af1eae` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-12-23 03:49 | 15% | `0d92e84e36c9d56660c862f7d25550dfa2ddaf9739fac9a7c0bff8b21aec2d14` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20251225012614/https://www.doordash.com/store/2326476?src=yp) | 2025-12-25 01:26 | 15% | `85313548a0457e0573b18e8d59982fa81ad11c2163036c3dcedb13c355397729` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-12-26 09:02 | 15% | `429bb167a6dffc2b168f84294454d388c634771dcfe0159f163153a3a21bc314` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-12-28 06:46 | 15% | `955ca471dd061088891666c3d97edd0fef038ab3ce90b759918b72aa014f01a2` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2025-12-30 08:12 | 15% | `6675ed1e1d7b9849b1a8bcbf9b7a1a3aff4d187c82180e07eb901a1a1ab5e956` |
| New York | Dhaba Indian Cuisine | copy of store 10927 | 2026-01-02 20:41 | 15% | `8cb0033ad8718015833f70923d2ec86f7bace9e5a52d4c7ec590c164cb0071b9` |
| New York | Aamber Indian Vegan | [copy](https://web.archive.org/web/20260106003912/https://www.doordash.com/store/aamber-indian-vegan-new-york-691679/) | 2026-01-06 00:39 | 15% | `07aea962ac7c3ac78af55a9777e705b4e9011c4e95c333223a7f772650c69ca0` |
| New York | Happy Thai | [copy](https://web.archive.org/web/20260106003914/https://www.doordash.com/store/happy-thai-new-york-732992/) | 2026-01-06 00:39 | 15% | `084b0cae50179824f44adfc2444b2ccbe80eda8ae545d7a5ca6e61d5e2733bd1` |
| New York | Raenu Continental Thai Restaurant | [copy](https://web.archive.org/web/20260106003915/https://www.doordash.com/store/raenu-continental-thai-restaurant-new-york-210222/) | 2026-01-06 00:39 | 15% | `be6b412cdb5b2f7a3794c8523305b603e51532a428a92891bf96001e0692c664` |
| New York | Mama's Vegan | [copy](https://web.archive.org/web/20260106003915/https://www.doordash.com/store/mamas-vegan-new-york-24707254/) | 2026-01-06 00:39 | 15% | `6815fa917694aba58c2c39c293dd3309c31ca6a5d1ec12063e7be8de843d960b` |
| New York | SUROSS Thai Bistro | [copy](https://web.archive.org/web/20260106003916/https://www.doordash.com/store/suross-thai-bistro-new-york-463549/) | 2026-01-06 00:39 | 15% | `1dd87d9c14df4234f534d030e728e6b78493e18cb4ca94aebf53db70ed46c898` |
| New York | Charm Thai | [copy](https://web.archive.org/web/20260106003917/https://www.doordash.com/store/charm-thai-new-york-766095/) | 2026-01-06 00:39 | 15% | `f47110666b434f24cb1b93830ca63c726567db229e6ad37824296bbd4dbb7a85` |
| New York | Malinee Thai | [copy](https://web.archive.org/web/20260106003917/https://www.doordash.com/store/malinee-thai-new-york-24417127/) | 2026-01-06 00:39 | 15% | `3923e785c1567dfa42fff8567822f0b5d80e1c429c8562e42c2c9fab76acae05` |
| New York | RAKKA | [copy](https://web.archive.org/web/20260108075633/https://www.doordash.com/store/34916338?src=yp) | 2026-01-08 07:56 | 15% | `06e11f906194dc0bfea018b5b4e1d6e41020c8c0a65d47b5efcfb1d47046bf93` |
| New York | Masala Times Greenwich Village | [copy](https://web.archive.org/web/20260202071648/https://www.doordash.com/store/50904?src=yp) | 2026-02-02 07:16 | 15% | `9542b3d4952143fc8fda6a36474654238665196bd8c0d70f9a9b2d47cb108ba5` |
| New York | Kati Roll Company | [copy](https://web.archive.org/web/20260206122413/https://www.doordash.com/store/22337?src=yp) | 2026-02-06 12:24 | 15% | `35b83511b0e68c6c88cdb8eed35333f1d7f1aecb5fd39a0cee56727f5fd10ef0` |
| New York | Veselka | [copy](https://web.archive.org/web/20260206181809/https://www.doordash.com/store/999047?src=yp) | 2026-02-06 18:18 | 15% | `fb0465b9984d6cbe12c89f830ada8368ddf4bb7b2564b3722af150385886e2ea` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20260207153349/https://www.doordash.com/store/2326476?src=yp) | 2026-02-07 15:33 | 15% | `41620f3b3ed969ffbfaf21dc4e013b7ef642af6df2e9e5e805b2d329ba129903` |
| New York | NY Pastry | [copy](https://web.archive.org/web/20260218070503/https://www.doordash.com/store/ny-pastry-new-york-30280174/) | 2026-02-18 07:05 | 15% | `57e5e2bd62b70eb42e09ed9e07663a641b151800108644d3c3eae7eb9b4d8e25` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20260222054408/https://www.doordash.com/store/dim-sum-palace-new-york-2326476/) | 2026-02-22 05:44 | 15% | `9ad55e87e0613e1bdddc340b10af1066d8873600acd27773e2e3c6cfa91f3737` |
| New York | Bonchon Korean Fried Chicken | [copy](https://web.archive.org/web/20260222054410/https://www.doordash.com/store/bonchon-korean-fried-chicken-new-york-49436/) | 2026-02-22 05:44 | 15% | `27b9b69b73a48b836fd7ddb461a88eb8220e703a4f5e39308698b43865ceab5c` |
| New York | Little Mint: Thai Kitchen | [copy](https://web.archive.org/web/20260222054411/https://www.doordash.com/store/little-mint:-thai-kitchen-new-york-1469628/) | 2026-02-22 05:44 | 15% | `af91315680e1d44a778aed203836b3a215252978b01112b1d2c3cd689c36976a` |
| New York | Shanghai Mong | [copy](https://web.archive.org/web/20260222054411/https://www.doordash.com/store/shanghai-mong-new-york-675222/) | 2026-02-22 05:44 | 15% | `61a0d2dffaa37627c96877c1050306f773331b32d8b130e4a005e39429721e65` |
| New York | STEAMED | [copy](https://web.archive.org/web/20260222054411/https://www.doordash.com/store/steamed-new-york-1889184/) | 2026-02-22 05:44 | 15% | `bc28647efbdc7e558b10d3d50d1333142065035e82f3edf77abad886150e8a49` |
| New York | Kyuramen (Union Square) | [copy](https://web.archive.org/web/20260222054415/https://www.doordash.com/store/kyuramen-union-square-new-york-1483817/) | 2026-02-22 05:44 | 15% | `e3247ae35d66c8c99179365b8eb6475ee23010909c9e75032a210258e8d228c0` |
| New York | fan szechuan | [copy](https://web.archive.org/web/20260227114623/https://www.doordash.com/store/30630546?src=yp) | 2026-02-27 11:46 | 15% | `91c90cc83d755dbfaeac3c3c37dd2a35c05a468fabee8a2728635a1b1b9bfcaf` |
| New York | Kausa | [copy](https://web.archive.org/web/20260227172017/https://www.doordash.com/store/kausa-new-york-1708640/) | 2026-02-27 17:20 | 15% | `f32f1993098b4bec29f42a6fb8f1f88ca08e3195d03c28e54cd5214161323e3c` |
| New York | Insomnia Cookies | [copy](https://web.archive.org/web/20260228001847/https://www.doordash.com/store/insomnia-cookies-new-york-23141068/?utm_campaign=gpa) | 2026-02-28 00:18 | 15% | `06070441a8416ee24dffe87b050ca38d60739b3ea2c597c2fed0ed111550adb1` |
| New York | Phoshime | [copy](https://web.archive.org/web/20260306035528/https://www.doordash.com/store/phoshime-new-york-24614298/) | 2026-03-06 03:55 | 15% | `2535d19ed5caf546c71e3f1245bd9ed739de94fb7be83771edfb15cfc64dba54` |
| New York | Empire Halal Platter | [copy](https://web.archive.org/web/20260306035528/https://www.doordash.com/store/empire-halal-platter-new-york-24182051/) | 2026-03-06 03:55 | 15% | `d4098cea6836477deeb90245ae9b7aa938b961fd243624b65eed6ae119617e6f` |
| New York | BCD Tofu House | [copy](https://web.archive.org/web/20260306035528/https://www.doordash.com/store/bcd-tofu-house-new-york-24139/) | 2026-03-06 03:55 | 15% | `8e9b0598201eda649392e71e685f78a4cd1f1fa47bd217fca54989d009f11419` |
| New York | Excellent Dumpling House | [copy](https://web.archive.org/web/20260306035529/https://www.doordash.com/store/excellent-dumpling-house-new-york-354148/) | 2026-03-06 03:55 | 15% | `2ad80e989667ea8470c72672a1accf2dd764963d5cf68a428ca46ab883a6bc84` |
| New York | Dim Sum Palace | [copy](https://web.archive.org/web/20260306182259/https://www.doordash.com/store/2326476?src=yp&pickup=true&utm_source_id=4af33fd5-1f0f-40f3-9840-d9e2acfc3dc8) | 2026-03-06 18:22 | 15% | `f96a14502afc0037c310c267c3aab9f5497c716179054e2952edc584aed9067c` |
| New York | ANDIAMO PIZZA | [copy](https://web.archive.org/web/20260310063136/https://www.doordash.com/store/andiamo-pizza-new-york-22926474/) | 2026-03-10 06:31 | 15% | `d099624a3763ae951ee345b57ad83bb91072ac89e452ee0a38e2ab2e3fc7b595` |
| New York | NY Bakery and Desserts | [copy](https://web.archive.org/web/20260310063139/https://www.doordash.com/store/ny-bakery-and-desserts-new-york-25092042/) | 2026-03-10 06:31 | 15% | `ad23b4b2b66c9fb39c293f7f87840949324454314fa3344646bfdda7651dbe88` |
| New York | Gammeeok | [copy](https://web.archive.org/web/20260310063139/https://www.doordash.com/store/gammeeok-new-york-23362/) | 2026-03-10 06:31 | 15% | `69040175ed06cc020702ac917922aaf28ef5ca957fb976848c0c623665ba58e1` |
| New York | Guacamole House | [copy](https://web.archive.org/web/20260311171933/https://www.doordash.com/store/guacamole-house-new-york-1895199/) | 2026-03-11 17:19 | 15% | `e720b19031d6a021a666896d1ac0162682d587cafef986412fddb43fd1cb4c68` |
| New York | Taco Vibes Mexican Grill | [copy](https://web.archive.org/web/20260311171934/https://www.doordash.com/store/taco-vibes-mexican-grill-new-york-31029799/) | 2026-03-11 17:19 | 15% | `48d1da24ead6b11572bd100bc2858ccc8704a0d6c405353e1ed6c0ae790287fb` |
| New York | Homemade Taqueria | [copy](https://web.archive.org/web/20260311171936/https://www.doordash.com/store/homemade-taqueria-new-york-22957246/) | 2026-03-11 17:19 | 15% | `daa541afa91582ddbbbefe2a6aac422437a809161a0bcf83f796deb2d3e1fb14` |
| New York | Birria LES | [copy](https://web.archive.org/web/20260311171938/https://www.doordash.com/store/birria-les-new-york-31345179/) | 2026-03-11 17:19 | 15% | `42c2357b64715e7716a3c7927e2515ee50d9a0a81b6c9a9009584daa52aa8bec` |
| New York | Poke Bowl | [copy](https://web.archive.org/web/20260401184504/https://www.doordash.com/store/poke-bowl-new-york-24633898/) | 2026-04-01 18:45 | 15% | `05e91687af90fe8b91602827ee69237d7cc5b02f290176880936719c1aaef492` |
| New York | Lex Grill & Juice Bar | [copy](https://web.archive.org/web/20260418100110/https://www.doordash.com/store/lex-grill-&amp;-juice-bar-new-york-25105848/) | 2026-04-18 10:01 | 15% | `8d12e99938399e4f9d322f2e26b1059726f641b105b8f58694469ba79756011b` |
| New York | Burp Bowl Cafe | [copy](https://web.archive.org/web/20260425214641/https://www.doordash.com/store/burp-bowl-cafe-new-york-25902364/) | 2026-04-25 21:46 | 15% | `a05298ac8c4b6538f65a34a2de198d953000bf6e09ff1fbd0cf40c63b2d3f7d8` |
| New York | BURP BOWL CAFE | [copy](https://web.archive.org/web/20260425214648/https://www.doordash.com/store/burp-bowl-cafe-new-york-28063030/) | 2026-04-25 21:46 | 15% | `2678f7732d6b7e3537fa0e8d7cae89351a77108c9f1fccebb51f5b33dd1fb555` |
| New York | Grata Thai | [copy](https://web.archive.org/web/20260425214649/https://www.doordash.com/store/grata-thai-new-york-55030/) | 2026-04-25 21:46 | 15% | `6a627a983a5a1309e8ba728395b107dba84d03d62965d7caf4ea78e7585ed023` |
| New York | Dhaba Indian Cuisine | [copy](https://web.archive.org/web/20260425214653/https://www.doordash.com/store/dhaba-indian-cuisine-new-york-10927/) | 2026-04-25 21:46 | 15% | `7ec097a9cf0eebff610a6e4b8ee6cd4f7fe844716f4952bdbbec91195f63fbb1` |
| New York | Mitr Thai | [copy](https://web.archive.org/web/20260425214654/https://www.doordash.com/store/mitr-thai-new-york-24067248/) | 2026-04-25 21:46 | 15% | `d57b26a1ff0d469834624d3a0a0c3d844042fc5136c2c9826cbabe9d1f0a8c2e` |
| New York | Tam Sang Thai Kitchen | [copy](https://web.archive.org/web/20260425214659/https://www.doordash.com/store/tam-sang-thai-kitchen-new-york-597582/) | 2026-04-25 21:46 | 15% | `ba2fa5fddbdb37a38dc89f8016b641c51a3d1a94db2984c7096b83257554de3c` |
| New York | Thai Food Near Me | [copy](https://web.archive.org/web/20260425214705/https://www.doordash.com/store/thai-food-near-me-new-york-24887670/) | 2026-04-25 21:47 | 15% | `d69a8abf3ccfe6096852cdbf4ef15d5e58640343bd6dbb9ab0d0e3c0fff51f68` |
| New York | Taste From Everest | [copy](https://web.archive.org/web/20260425214706/https://www.doordash.com/store/taste-from-everest-new-york-882114/) | 2026-04-25 21:47 | 15% | `4948c1e0c67cd17b9a5f5b4ba5b235c0fc39e2155b19ceb3642a0df53b30de14` |
| New York | Little Thai Kitchen | [copy](https://web.archive.org/web/20260425214708/https://www.doordash.com/store/little-thai-kitchen-new-york-221049/) | 2026-04-25 21:47 | 15% | `9d195dac0d9e517e1ab8a050bb82ea9ba2be627fea88843fe19ca073ab99692c` |
| New York | Poke Bowl | [copy](https://web.archive.org/web/20260518143357/https://www.doordash.com/store/poke-bowl-new-york-221694/) | 2026-05-18 14:33 | 15% | `ecb0731169b447b8386e93dd51bd9462c0bb6b52b4d971a9c07be19b329cd12a` |
| New York | Mary's Bagel Bar | [copy](https://web.archive.org/web/20260518143358/https://www.doordash.com/store/marys-bagel-bar-new-york-978430/) | 2026-05-18 14:33 | 15% | `0ab792a56863bfd7f1be8711d66b3fe2da2def30c8ce49e89cf45d9cc0819b02` |
| New York | King Wok | [copy](https://web.archive.org/web/20260523215247/https://www.doordash.com/store/king-wok-new-york-32212247/) | 2026-05-23 21:52 | 15% | `89db8ae431b7abe8060687c57d3ab05df7ac3784aacbf152543bdd49c99c31bd` |
| New York | Famous Sichuan | [copy](https://web.archive.org/web/20260523215254/https://www.doordash.com/store/famous-sichuan-new-york-28589/) | 2026-05-23 21:52 | 15% | `f9c97f3754639e04546ebb1ea657d1a493b7268ad4688ee2440a278e5bb7747a` |
| New York | Thai Noodle House | [copy](https://web.archive.org/web/20260601154936/https://www.doordash.com/store/thai-noodle-house-new-york-1278150/) | 2026-06-01 15:49 | 15% | `40b253b42d12f69f5e2f82ce23396b409bdd0d7817b89717b359e514ddbb950d` |
| New York | Maya Taqueria | [copy](https://web.archive.org/web/20260601154944/https://www.doordash.com/store/maya-taqueria-new-york-24807364/) | 2026-06-01 15:49 | 15% | `d5eef7fcb81b30af3ad14846ccf3a57ec942ee2f81e693169dfe4a44420a4971` |
| New York | Talkin Tacos | [copy](https://web.archive.org/web/20260601154946/https://www.doordash.com/store/talkin-tacos-new-york-39591509/) | 2026-06-01 15:49 | 15% | `0d12f85000f8b40821e2e5ab5fbbd5f6b671b483eda936b6e3103fb95fe963f8` |
| New York | Los Tacos Hermanos | [copy](https://web.archive.org/web/20260601154946/https://www.doordash.com/store/los-tacos-hermanos-new-york-23810185/) | 2026-06-01 15:49 | 15% | `ededd8a52befd4b4fbddc19020f3e55af6f6a3fd482405417e72a7bbc88d8c32` |
| New York | La Birria De Res Tacos | [copy](https://web.archive.org/web/20260601154950/https://www.doordash.com/store/la-birria-de-res-tacos-new-york-1856530/) | 2026-06-01 15:49 | 15% | `af0be4f87c66eb8d1c3792c97a732b70ae365553fe0108a2a20dafa3f839c1ee` |
| New York | Flying Burrito | [copy](https://web.archive.org/web/20260601154951/https://www.doordash.com/store/flying-burrito-new-york-2880480/) | 2026-06-01 15:49 | 15% | `94130767e46bd26092102012a797613265cfdc692ededaeef604f2566f72d4dc` |
| New York | Super Burrito | [copy](https://web.archive.org/web/20260601154952/https://www.doordash.com/store/super-burrito-new-york-31396265/) | 2026-06-01 15:49 | 15% | `04f493a5853d17346139e535b2e8eba9095094746b53a9b8a91b1ce37448d2d0` |
| New York | Taquerita Mexican Street Tacos | [copy](https://web.archive.org/web/20260601154952/https://www.doordash.com/store/taquerita-mexican-street-tacos-new-york-24872075/) | 2026-06-01 15:49 | 15% | `d10e114e164229de4f24daa337f262d5cc888dd653f48a0ab1e42ead8465f2e3` |
| New York | Poblano Mexican Grill | [copy](https://web.archive.org/web/20260601154953/https://www.doordash.com/store/poblano-mexican-grill-new-york-25052226/) | 2026-06-01 15:49 | 15% | `1194fd95c948f9be3a773ea0df81e5e164d45341de9e3beef219e014a3dae4a2` |
| New York | Maza Mexican Cuisine | [copy](https://web.archive.org/web/20260601154954/https://www.doordash.com/store/maza-mexican-cuisine-new-york-34892457/) | 2026-06-01 15:49 | 15% | `1d3b04b926ab169e52ce4e6f6c725e765ea5990e8a80705d0e7dc480eb07a2e5` |
| New York | Mexican Cantina Grill | [copy](https://web.archive.org/web/20260601154954/https://www.doordash.com/store/mexican-cantina-grill-new-york-41471557/) | 2026-06-01 15:49 | 15% | `0587641c3660a282d26b86f784001d29dddc0ca4f27d3c13ffc48fa266a70ebe` |
| New York | Planet Taco | [copy](https://web.archive.org/web/20260601154955/https://www.doordash.com/store/planet-taco-new-york-1613865/) | 2026-06-01 15:49 | 15% | `c1f218cc961dd97b7b7535b02cf967f4159e555ef3b9fa74f4952268f545fa04` |
| New York | Taqueria By El Prieto NYC | [copy](https://web.archive.org/web/20260601154956/https://www.doordash.com/store/taqueria-by-el-prieto-nyc-new-york-33461841/) | 2026-06-01 15:49 | 15% | `7cde0b6a82aa7103ab3181aa7c0067c529c0ead2e6612c0266cd68013279a838` |
| New York | Dos Toros Taqueria | [copy](https://web.archive.org/web/20260601154956/https://www.doordash.com/store/dos-toros-taqueria-new-york-27534265/) | 2026-06-01 15:49 | 15% | `0b516cc37e9479b78d12d199870bac8985ff29c2c8352c2b2464f281b669d3f5` |
| New York | El Diez Mexican Bowls by Wonder | [copy](https://web.archive.org/web/20260601154957/https://www.doordash.com/store/el-diez-mexican-bowls-by-wonder-new-york-41931388/) | 2026-06-01 15:49 | 15% | `53f30c9ecc1f4d453c18ad3e35fa259e832f6b0bffec6f3705badbc6be4d2b5d` |
| New York | Balade | [copy](https://web.archive.org/web/20260608160037/https://www.doordash.com/store/49540?src=yp) | 2026-06-08 16:00 | 15% | `f707841ea43edf9025f75353f672b342aa23cc89b62f4ad64e89bfcdab660fd1` |
| New York | Au Za'atar To Go (On 58th St.) Midtown East | [copy](https://web.archive.org/web/20260608160039/https://www.doordash.com/store/1361307?src=yp) | 2026-06-08 16:00 | 15% | `c7de0296c3fb94642d8d429f78f1e9893eaa33af2ddb9b0f3a55137f4c44d0b9` |
| New York | The Halal Guys | [copy](https://web.archive.org/web/20260608160040/https://www.doordash.com/store/941431?src=yp) | 2026-06-08 16:00 | 15% | `81c29fcf39c67e128ca5b05715539532c5a5440e18cea86145494066ab1ee599` |
| New York | Layers bakeshop | [copy](https://web.archive.org/web/20260608193423/https://www.doordash.com/store/layers-bakeshop-new-york-30915345/) | 2026-06-08 19:34 | 15% | `845b4a345de3ee290e3897fcd626cc91d7c5bb3230e596f39e351aff26ac387d` |
| New York | tenjou | [copy](https://web.archive.org/web/20260616024437/https://www.doordash.com/store/tenjou-new-york-34272979/) | 2026-06-16 02:44 | 15% | `c3191a83eb1219ec8922a3bba74a0ff6ad1b9b0c523d11bd573b01ef2ff73425` |
| New York | The Kunjip | [copy](https://web.archive.org/web/20260616024438/https://www.doordash.com/store/the-kunjip-new-york-49627/) | 2026-06-16 02:44 | 15% | `de759f3df871552a49dfab019a43aaf24fd9ca2f5f0a17f544cf54c757b855e3` |
| New York | Hibachi San | [copy](https://web.archive.org/web/20260616024438/https://www.doordash.com/store/hibachi-san-new-york-1652593/) | 2026-06-16 02:44 | 15% | `0e13bc4a7d77a1f6002c07717923ae05d1842cd48729f46ee8394db2b3af8532` |
| New York | Yamitsuki Ramen | [copy](https://web.archive.org/web/20260616024438/https://www.doordash.com/store/yamitsuki-ramen-new-york-24835100/) | 2026-06-16 02:44 | 15% | `677d1b72207a1ab1fba917e468f2c5369589eced77c844521f2bc11153a130d4` |
| New York | Bao Works: Crafted Buns | [copy](https://web.archive.org/web/20260616024444/https://www.doordash.com/store/bao-works:-crafted-buns-new-york-974222/) | 2026-06-16 02:44 | 15% | `07308fe6b8246a07b3d5b741167f59b5ba1736de0f277c1efac945bf03f30514` |
| New York | K-town Pocha | [copy](https://web.archive.org/web/20260616024450/https://www.doordash.com/store/k-town-pocha-new-york-1302696/) | 2026-06-16 02:44 | 15% | `c94c185953bcf234d62800c44b57fe50270888228a0e7bcf49f9c94fc16524e8` |
| New York | Mui | [copy](https://web.archive.org/web/20260616024450/https://www.doordash.com/store/mui-new-york-1054652/) | 2026-06-16 02:44 | 15% | `d9128e147c3b5835d4f98609e6dedb5292c076f944cf9e9c64d9614507a7a210` |
| New York | Fusion Kitchen | [copy](https://web.archive.org/web/20260616024450/https://www.doordash.com/store/fusion-kitchen-new-york-29110299/) | 2026-06-16 02:44 | 15% | `45dc9631aa6d09ad3ed4dcd57a7b7e704267161abcf1e78e26ab77f06f298be4` |
| New York | Happiness Ramen | [copy](https://web.archive.org/web/20260616024450/https://www.doordash.com/store/happiness-ramen-new-york-1629756/) | 2026-06-16 02:44 | 15% | `3e8836dd9407bd8edb3db2106e5d23180c64f7bfad233307ee330ca09ee996c6` |
| New York | Pocha 32 | [copy](https://web.archive.org/web/20260616024456/https://www.doordash.com/store/pocha-32-new-york-964316/) | 2026-06-16 02:44 | 15% | `4e903ff0643809d1902ef0d91a145109723b98b14484c07860ce84ba15695f96` |
| New York | I PHO YOU ( 14th Ave ) | [copy](https://web.archive.org/web/20260616024456/https://www.doordash.com/store/i-pho-you--14th-ave--new-york-2860786/) | 2026-06-16 02:44 | 15% | `1e30c5d30a26357c5cf76bb11826c90b7008bfb663d91c112d249a120ef576a9` |
| New York | Exquisite Bowls | [copy](https://web.archive.org/web/20260629041456/https://www.doordash.com/store/exquisite-bowls-new-york-33948073/) | 2026-06-29 04:14 | 15% | `cd7ca080f2c9c1ed562629c670ab8af0d4683eeb7c2abc9902b5f6a69064f1a1` |
| New York | Hearty & Healthy | [copy](https://web.archive.org/web/20260706020312/https://www.doordash.com/store/hearty-&-healthy-new-york-1638528/) | 2026-07-06 02:03 | 15% | `88a8326f54b92ad87312fd46035fef3095805a8258be50117200736df29e36cb` |
| New York | Barrow Street Ale House | [copy](https://web.archive.org/web/20260706020316/https://www.doordash.com/store/barrow-street-ale-house-new-york-221273/) | 2026-07-06 02:03 | 15% | `4a92881136be0d145966a87e144c378007e9fa6ea32142aa96c1579582aa7287` |
| New York | Vegan Grill | [copy](https://web.archive.org/web/20260706020318/https://www.doordash.com/store/vegan-grill-new-york-2616643/) | 2026-07-06 02:03 | 15% | `ffa48a37c503d6e72e679f12920f42d070d50834e180f4c2d548daee726cbadc` |
| New York | Playa Bowls | [copy](https://web.archive.org/web/20260714121930/https://www.doordash.com/store/playa-bowls-new-york-429494/) | 2026-07-14 12:19 | 15% | `6f3b54065096d74ce64687434af50b819e858f744a727bc73c6a5973830d1609` |
| New York | maya | [copy](https://web.archive.org/web/20260716191502/https://www.doordash.com/store/maya-new-york-35059167/) | 2026-07-16 19:15 | 15% | `a4b540109b4abccbd92e807a1143842a00d3c5c79edc792024b8e35cb1e08c27` |
| New York | Playa Bowls | [copy](https://web.archive.org/web/20260716191502/https://www.doordash.com/store/playa-bowls-new-york-24655698/) | 2026-07-16 19:15 | 15% | `5f2f1e8a6f87af1b94a4fdf3db829c46bef28c23f17170f5a62946c2580ca281` |
| New York | Au Za'atar To Go (12th St.) East Village | [copy](https://web.archive.org/web/20260730224422/https://www.doordash.com/store/au-zaatar-to-go-12th-st-east-village-new-york-17870/) | 2026-07-30 22:44 | 15% | `45489afdb92ffc7218870e74fa8ddba4ef60d9642032cdb0e2aa0496f3b48f53` |
| New York | Gelateria Gentile | [copy](https://web.archive.org/web/20260730224441/https://www.doordash.com/store/gelateria-gentile-new-york-2865949/) | 2026-07-30 22:44 | 15% | `df698eb1f4881b1b5cb5ab7de9c42a95bbd3a868ffdd0882dc1476fe42c8139f` |
| New York | Salt & Straw Craft Made Ice Cream | [copy](https://web.archive.org/web/20260730224653/https://www.doordash.com/store/salt-&-straw-craft-made-ice-cream-new-york-31264037/) | 2026-07-30 22:46 | 15% | `a0d201156cfcbe24422369aa219ce4c359be3dc068cc1ecaf8613e963837ce18` |
| New York | Playa Bowls | [copy](https://web.archive.org/web/20260730224703/https://www.doordash.com/store/playa-bowls-new-york-24705740/) | 2026-07-30 22:47 | 15% | `60606fd1759eb6c80afff785c0739c50fc95f77c1181d81985d7cb9ebf9d0a23` |
| New York | Moonburger | [copy](https://web.archive.org/web/20260730224707/https://www.doordash.com/store/moonburger-new-york-36317313/) | 2026-07-30 22:47 | 15% | `4a0902b159a305197a4da5fae45406d7ad2a00fbd6ae41a67209a8a0ac39486c` |
| New York | BURP BOWL CAFE | [copy](https://web.archive.org/web/20260730224710/https://www.doordash.com/store/burp-bowl-cafe-new-york-31129841/) | 2026-07-30 22:47 | 15% | `4907dff703fafd4d9ef6a91af3b11d58d17bf7a45b79ad60fa093525566ea806` |
| New York | Chubby Bowls | [copy](https://web.archive.org/web/20260730224716/https://www.doordash.com/store/chubby-bowls-new-york-42962503/) | 2026-07-30 22:47 | 15% | `aa1d29de053957a87fc4b46fec19091b8dc190b70d8b2f4ffa1b70d9cdd2e3a0` |
| New York | SILK NOODLE BAR | [copy](https://web.archive.org/web/20260730224718/https://www.doordash.com/store/silk-noodle-bar-new-york-41629671/) | 2026-07-30 22:47 | 15% | `74bfa15ab52ba5c641f59977ca7645bccb4fd54814e146804a6d501628b07beb` |
| New York | Lucky Mao | [copy](https://web.archive.org/web/20260730224723/https://www.doordash.com/store/lucky-mao-new-york-25052201/) | 2026-07-30 22:47 | 15% | `43df55fe7858fb5c63d199b698799e0292e4e3db5fd5fbfa8e0c3405e8fd0254` |
| New York | Soothr Thai Noodle Bar | [copy](https://web.archive.org/web/20260819095433/https://www.doordash.com/store/soothr-thai-noodle-bar-new-york-993050/?utm_campaign=gpa) | 2026-08-19 09:54 | 15% | `da0edc45c9cd71bd59c2308642d11317052ff604918f67a9cc2fd77e363ab12a` |
| New York | Wan Waan (Thai Restaurant) | [copy](https://web.archive.org/web/20260913204225/https://www.doordash.com/store/wan-waan-thai-restaurant-new-york-222073/) | 2026-09-13 20:42 | 15% | `6732dde0fa95c6c8ce67e37a508b3dfbf58e3300d61352add13f76b45afab1b9` |
| New York | Dagg Thai Restaurant | [copy](https://web.archive.org/web/20260913204229/https://www.doordash.com/store/dagg-thai-restaurant-new-york-32665217/) | 2026-09-13 20:42 | 15% | `9edef4a62b863839d70fd7c4cfb1cb0cdf74b542be939f08cc2ae15591a47538` |
| New York | Poke Bowl | [copy](https://web.archive.org/web/20260913204232/https://www.doordash.com/store/poke-bowl-new-york-24508078/) | 2026-09-13 20:42 | 15% | `6ef44cb05816e6070df3d510ff0f3baa2d2219e22f824a907069def3e582f9b6` |
| New York | Empanada Mama | [copy](https://web.archive.org/web/20260913204239/https://www.doordash.com/store/empanada-mama-new-york-23058101/) | 2026-09-13 20:42 | 15% | `e47a10c4d56440134720dd175aa77a2276e8545667681d47c6dd67eef6e46cdc` |
| New York | Chelsea Square Restaurant | [copy](https://web.archive.org/web/20260913204244/https://www.doordash.com/store/chelsea-square-restaurant-new-york-49843/) | 2026-09-13 20:42 | 15% | `e9346cc2798557204d601376e798979dd1cac65521fa4e52c6a39c8cb30990eb` |
| New York | Chirping Chicken | [copy](https://web.archive.org/web/20260926060547/https://www.doordash.com/store/chirping-chicken-new-york-28904/) | 2026-09-26 06:05 | 17% | `98e6b0fc569fccf65771941e107b71768591f14dcf0a76e6907d50e4c8325027` |
| New York | Awash Ethiopian Restaurant | [copy](https://web.archive.org/web/20261006205916/https://www.doordash.com/store/awash-ethiopian-restaurant-new-york-64768/) | 2026-10-06 20:59 | 17% | `d6e1791928996854b8ececed45dca6fb4f422b9d5c3b6b090aab9ef8b3a318f9` |
| New York | Junior's Restaurant | [copy](https://web.archive.org/web/20261006205916/https://www.doordash.com/store/juniors-restaurant-new-york-704090/) | 2026-10-06 20:59 | 17% | `be17208628d6c7dd2c7a5f5e03a242f1d61fadb2c251d710703249e290c0b230` |
| New York | Westville | [copy](https://web.archive.org/web/20261006205917/https://www.doordash.com/store/westville-new-york-136457/) | 2026-10-06 20:59 | 17% | `a91e996284f38b2e109cdf76d64c3189d3cde02c6c1fafc2b5b464373d1fd569` |
| New York | Lahori Kabab Restaurant | [copy](https://web.archive.org/web/20261006205919/https://www.doordash.com/store/lahori-kabab-restaurant-new-york-783654/) | 2026-10-06 20:59 | 17% | `6543eb87a051a6814ad43d25f5a0b54147a3337f9298e7674049604eb8baaa80` |
| New York | ELEPHANT EAR THAI EATERY | [copy](https://web.archive.org/web/20261011045535/https://www.doordash.com/store/elephant-ear-thai-eatery-new-york-31576901/) | 2026-10-11 04:55 | 17% | `68f73560fe11f37140e72a6e5c5875815d0e1876466bb55fb422562d202bb80b` |
| New York | Yummy Thai | [copy](https://web.archive.org/web/20261017201549/https://www.doordash.com/store/yummy-thai-new-york-222441/) | 2026-10-17 20:15 | 17% | `9c84e5043a21c37fc5d95b857a279383947c0526a2cd94d4e733f7453263171f` |
| New York | Torizaku | [copy](https://web.archive.org/web/20261017214457/https://www.doordash.com/store/torizaku-new-york-34859314/) | 2026-10-17 21:44 | 17% | `cd1a9966ce36e888857cf786312ce3c8979ca848e860e419e9057bb2db25b15b` |
| New York | Coffee & Stuff | [copy](https://web.archive.org/web/20261018020829/https://www.doordash.com/store/coffee-&-stuff-new-york-1449401/) | 2026-10-18 02:08 | 17% | `a874012f0ec98f00c67f756bc666638147fbf0bdf28f636d9b5203baff919ab0` |
| New York | Dim Sum Sam | [copy](https://web.archive.org/web/20261018020835/https://www.doordash.com/store/dim-sum-sam-new-york-23607522/) | 2026-10-18 02:08 | 17% | `ee29774bf2368e4b187c79714c37fbe93cae197e9ab6592dde2ad14afd1a8f07` |
| New York | Sammy's Halal Food | [copy](https://web.archive.org/web/20261018121428/https://www.doordash.com/store/sammys-halal-food-new-york-30524614/) | 2026-10-18 12:14 | 17% | `a65c01e4956b2ca65a7944f240ad9278ce6efadf7f7879d2212c67b9c08c9915` |
| New York | Nimbu - Fresh Modern Indian | [copy](https://web.archive.org/web/20261018121428/https://www.doordash.com/store/nimbu---fresh-modern-indian-new-york-36764993/) | 2026-10-18 12:14 | 17% | `6c3977f4f52c52ba24d7ff913721a44f7d38b3f10a3d68cd62e2d2a633ddc3ab` |
| New York | Rosetta Pizza Restaurant | [copy](https://web.archive.org/web/20261114052657/https://www.doordash.com/store/rosetta-pizza-restaurant-new-york-47866070/) | 2026-11-14 05:26 | 17% | `0cc95b34a810030f091bd0dd1b3a51aef5b826dec7c770d13ba5b1f929df9a8d` |
| New York | Din Tai Fung | [copy](https://web.archive.org/web/20261204053849/https://www.doordash.com/store/din-tai-fung-new-york-32782281/) | 2026-12-04 05:38 | 17% | `03e5edecc9f4c2381846a94d8a005af87e9949c74707553cda8a55e3ffe9bb5f` |
| New York | Thai Villa | [copy](https://web.archive.org/web/20261204053851/https://www.doordash.com/store/thai-villa-new-york-133694/) | 2026-12-04 05:38 | 17% | `dc6058ea7231a49291c2103be89bdcaa6a08deb4c05a53ef5bf8b331dbf5f841` |
| New York | Little Mint: Thai Kitchen | [website](https://www.doordash.com/store/little-mint:-thai-kitchen-new-york-1469628/104700394/) | 2026-12-09 03:53 | 17% | `f7514181f0e302036a4fdb4d207f16e260e305d1631985d86ad3f4d0004d4799` |
| New York | Dim Sum Palace | [website](https://www.doordash.com/store/dim-sum-palace-new-york-2326476/86672601/) | 2026-12-09 03:56 | 17% | `cbee5657fa4c0c4fabce56ee9a80e32c5ffd4623199201349995589d7718ff5b` |
| New York | The Gyro Project | [website](https://www.doordash.com/store/the-gyro-project-new-york-39588645/97636555/) | 2026-12-09 03:56 | 17% | `5b0a3d038400798c3d6e080fe0547755fb2adf42699f33827081a179f01378c2` |
| New York | Maya Taqueria | [website](https://www.doordash.com/store/24807364/) | 2026-12-09 03:57 | 17% | `dc1fe7ac9d0b6959365f895f442ad5d7bceec41e3477c1324e979cd3ea223255` |
| New York | NY Bakery and Desserts | [website](https://www.doordash.com/store/ny-bakery-and-desserts-new-york-33983143/128089546/) | 2026-12-09 03:57 | 17% | `6d1744ed13e752f5165d6d22db514fe3aa3cf80d9e4100eadf19fa9144b813c0` |
| New York | Dhaba Indian Cuisine | [website](https://www.doordash.com/store/dhaba-indian-cuisine-new-york-10927/121207642/) | 2026-12-09 03:57 | 17% | `f6e2a649371f7c8a8a37c904c6b9156895d7061217b60e4465b1f39957529e4c` |
| Brooklyn | Green Lake Express | [copy](https://web.archive.org/web/20261005234831/https://www.doordash.com/store/green-lake-express-brooklyn-214049/) | 2026-10-05 23:48 | 17% | `2f8474de0ba75485a247db0a4ed37c29ae807db378f37b4dd4302906c68a7a92` |
| Brooklyn | Bo Bo Kitchen | [copy](https://web.archive.org/web/20261005234832/https://www.doordash.com/store/bo-bo-kitchen-brooklyn-980337/) | 2026-10-05 23:48 | 17% | `9d9043bc8085b92332cff628ad2ba5f126d67af856d18858e656d8e371aef2e9` |
| Brooklyn | Best Wok No.1 | [copy](https://web.archive.org/web/20261005234832/https://www.doordash.com/store/best-wok-no1-brooklyn-27644302/) | 2026-10-05 23:48 | 17% | `acca7e3c6e62daa8c089bf25ba337891849c761f7d77229da0798340b0eb8b97` |
| Brooklyn | Pakiza Restaurant | [copy](https://web.archive.org/web/20261006213958/https://www.doordash.com/store/pakiza-restaurant-brooklyn-213718/) | 2026-10-06 21:39 | 17% | `6aaf188e558ddf72f97edf24a23659a4a2198b0f1db4778d1d11f42366cd4706` |
| Brooklyn | B and k Fish Mini Market | [copy](https://web.archive.org/web/20261112001714/https://www.doordash.com/store/b-and-k-fish-mini-market-brooklyn-2875402/) | 2026-11-12 00:17 | 17% | `08656b53d49ba1ec47a29ed7724eade7b86afcc25f30ba765d02d6826812c61e` |
| Boston | 99 Restaurants | [copy](https://web.archive.org/web/20261005220712/https://www.doordash.com/store/99-restaurants-boston-1213532/) | 2026-10-05 22:07 | 15% | `0bfaadddfe2442a4ceca411042d11cc1d0620e3969ab612b6ec78782227c7eac` |
| Boston | Waverly Kitchen & Bar | [copy](https://web.archive.org/web/20261005220714/https://www.doordash.com/store/waverly-kitchen-&-bar-boston-26016177/) | 2026-10-05 22:07 | 15% | `baf42c635b6d27ce9475c79a6851893dcc2274e9d390d7d41491af1bee278af0` |
| Boston | DIG INN | [copy](https://web.archive.org/web/20261005220718/https://www.doordash.com/store/dig-inn-boston-915051/) | 2026-10-05 22:07 | 15% | `d7261d6c5664af8293da162be2edae35c5de33af889068fa7ec6dd0fa0ec20d0` |
| Boston | Santo Domingo Restaurant & Cafeteria | [copy](https://web.archive.org/web/20261006232759/https://www.doordash.com/store/santo-domingo-restaurant-&-cafeteria-boston-267894/) | 2026-10-06 23:27 | 15% | `fd1610aa5087b9db3b9c7670477b03db4f43d5e6e55f2b90d2fcdc533e1e627a` |
| Chicago | 5 Rabanitos Restaurante and Taqueria | [copy](https://web.archive.org/web/20261006214002/https://www.doordash.com/store/5-rabanitos-restaurante-and-taqueria-chicago-179585/) | 2026-10-06 21:40 | 15% | `7ef9750b97df3b73f316a1c5d895ac9a372148300e56499993401300561c96db` |
| Chicago | Trivoli Tavern | [copy](https://web.archive.org/web/20261006214002/https://www.doordash.com/store/trivoli-tavern-chicago-1171110/) | 2026-10-06 21:40 | 15% | `6cd515fdef9396d23c929e435f53357c4386e03ec348c76da59ee56df6455009` |
| Chicago | The Cheesecake Factory | [copy](https://web.archive.org/web/20261006214003/https://www.doordash.com/store/the-cheesecake-factory-chicago-2749/) | 2026-10-06 21:40 | 15% | `1b4aee8b363213893924f4c71a025cbd6a161ff9f7dd5f686cc2d06136211ef2` |
| Chicago | Sweetgreen | [copy](https://web.archive.org/web/20261006214005/https://www.doordash.com/store/sweetgreen-chicago-23025078/) | 2026-10-06 21:40 | 15% | `3da9b255786374443fad2c1be02099efc89ccdd2b55e6c61e9fca80e951c3098` |
| Houston | Jimmy John's | [copy](https://web.archive.org/web/20261021154532/https://www.doordash.com/store/jimmy-johns-houston-1263363/) | 2026-10-21 15:45 | 15% | `507d011bbea9a748180efc8a93e666c3fa1dd0050cf2a4afbf8a0faa336f3609` |
| Houston | Potbelly Sandwich Works | [copy](https://web.archive.org/web/20261021154533/https://www.doordash.com/store/potbelly-sandwich-works-houston-635098/) | 2026-10-21 15:45 | 15% | `3ad7a6de34c05fa34738761c66aae781881a67f8f1565b8c9875e26a9e542aaa` |
| Houston | Subway | [copy](https://web.archive.org/web/20261021154533/https://www.doordash.com/store/subway-houston-34819306/) | 2026-10-21 15:45 | 15% | `a4018f84c7eb906dbcbf319ad33f066eac8fd579b1ec53072f1db891f3821026` |
| Houston | Denny's | [copy](https://web.archive.org/web/20261021154543/https://www.doordash.com/store/dennys-houston-871877/) | 2026-10-21 15:45 | 15% | `6ff17b40380040e345533d8fc63b25d65170210f3c4e4bad4b23fd53361dd145` |
| Houston | Sourdough & Co. | [copy](https://web.archive.org/web/20261021154545/https://www.doordash.com/store/sourdough-&-co-houston-23281751/) | 2026-10-21 15:45 | 15% | `14640d90aadf6d8b515c80231c7faebcdc7834ab9aae4d05e9054ef939181cc7` |
| Austin | Polvos Mexican Restaurant | [copy](https://web.archive.org/web/20261006185744/https://www.doordash.com/store/polvos-mexican-restaurant-austin-25522607/) | 2026-10-06 18:57 | 15% | `04aef2c7f44fdde0be0022d7e8eb105a6889732cbaaa01e379badfe6475d9c8b` |
| Austin | Local Foods | [copy](https://web.archive.org/web/20261006185745/https://www.doordash.com/store/local-foods-austin-1842881/) | 2026-10-06 18:57 | 15% | `64c3279d70fa8ee281bea0707b5058d8b2e9273877dbdefdeb9f2ee80024e1db` |
| Austin | The Cheesecake Factory | [copy](https://web.archive.org/web/20261006185746/https://www.doordash.com/store/the-cheesecake-factory-austin-66126/) | 2026-10-06 18:57 | 15% | `f1c57bb208b185bdf8cd3a9a52846df96e88085f238b908aa4a658fd22431230` |
| Austin | Sweetgreen | [copy](https://web.archive.org/web/20261006185746/https://www.doordash.com/store/sweetgreen-austin-1351833/) | 2026-10-06 18:57 | 15% | `79ba9d886ade5ea059e5d5c8a542708e1d629500b178169a1f168462ef368c71` |
| Los Angeles | Central Kitchen | [copy](https://web.archive.org/web/20261022185203/https://www.doordash.com/store/central-kitchen-los-angeles-15695/) | 2026-10-22 18:52 | 15% | `2d4f23ebe1f664e77e93d52db969944cdc9ece538fe272a85585ccf50644a037` |
| Los Angeles | Poppy + Rose | [copy](https://web.archive.org/web/20261022185203/https://www.doordash.com/store/poppy-+-rose-los-angeles-24710877/) | 2026-10-22 18:52 | 15% | `2ffc4e154fe260de2d407744082d47d6b6702f3f4359a683fc0b5e03774b89f1` |
| Los Angeles | Hammy’s Smash Burgers | [copy](https://web.archive.org/web/20261022185203/https://www.doordash.com/store/hammy%E2%80%99s-smash-burgers-los-angeles-25318476/) | 2026-10-22 18:52 | 15% | `157645c2db5474f052d81c35ef9bffc4bde4b5b15b2106509f4be4f20be733f6` |
| Los Angeles | Dino's Burgers | [copy](https://web.archive.org/web/20261022185215/https://www.doordash.com/store/dinos-burgers-los-angeles-100352/) | 2026-10-22 18:52 | 15% | `fa1dd30c0e3d0b4b6fa6fd27b0c7173ac8f91949ad0762e5a168d77b02ab6883` |
| Los Angeles | Sonoratown | [copy](https://web.archive.org/web/20261210234412/https://www.doordash.com/store/sonoratown-los-angeles-34535131/) | 2026-12-10 23:44 | 15% | `0492e245193145a8b96bcf5f6fe1a6fce80dcfd11b2dc85fe0a6f70aa3c996c5` |
| San Francisco | Martha’s Restaurant | [copy](https://web.archive.org/web/20261004160119/https://www.doordash.com/store/martha%E2%80%99s--restaurant-san-francisco-24339388/) | 2026-10-04 16:01 | 15% | `6ff322ca02a891ce28229e184bf603b68ae8ac484ab624724465ea4fd3a5493e` |
| San Francisco | SanJalisco Restaurant | [copy](https://web.archive.org/web/20261004160120/https://www.doordash.com/store/sanjalisco-restaurant-san-francisco-24670670/) | 2026-10-04 16:01 | 15% | `b14f5159c1cf12fbe943d94072dc043784f5e556135221b8064facc7f1a4eb91` |
| San Francisco | Heist Restaurant | [copy](https://web.archive.org/web/20261004160120/https://www.doordash.com/store/heist-restaurant-san-francisco-38402033/) | 2026-10-04 16:01 | 15% | `48857d41678c411ec62a897781d93a565cbc80a1eb55b5ce78f9f5235fadca60` |
| San Francisco | Pork Store Cafe | [copy](https://web.archive.org/web/20261004160123/https://www.doordash.com/store/pork-store-cafe-san-francisco-2363/) | 2026-10-04 16:01 | 15% | `658f58c5dd4c79c83e2410022b33b9827333babbc006d4b550d2b78b5f8df4c0` |
| San Francisco | Boudin Bakery | [copy](https://web.archive.org/web/20261004160128/https://www.doordash.com/store/boudin-bakery-san-francisco-390885/) | 2026-10-04 16:01 | 15% | `f5e84e1083881bbaa807b95bc9b86c581d985d83aa921ac0505f7eb93b85e5cd` |
| San Francisco | Panda Express | [copy](https://web.archive.org/web/20261102010638/https://www.doordash.com/store/panda-express-san-francisco-18209/) | 2026-11-02 01:06 | 15% | `3d5f5af0cf07e954508730bcfd59444e840cc9b4d7b20c352941d997c91828c1` |
| Seattle | Stone Korean Restaurant | [copy](https://web.archive.org/web/20261006033604/https://www.doordash.com/store/stone-korean-restaurant-seattle-447207/) | 2026-10-06 03:36 | 15% | `6a935c198f5cb96562ab63c12df6323f56c42a476388a7558c2bcbcb96e1a217` |
| Seattle | Five Guys Burgers & Fries | [copy](https://web.archive.org/web/20261006033604/https://www.doordash.com/store/five-guys-burgers-&-fries-seattle-34329495/) | 2026-10-06 03:36 | 15% | `81e004c04bc8b4f63f2b1f04181f0a9dcf73fff801e1bfa0c13eaa0fcc5afb44` |
| Seattle | AlBacha Restaurant | [copy](https://web.archive.org/web/20261006033605/https://www.doordash.com/store/albacha-restaurant-seattle-1696099/) | 2026-10-06 03:36 | 15% | `f8574a598076c8928474855e5a27a4ac97faab6a0499cb5ee2f5fc54c9433cc5` |
| Seattle | HoneyHole Sandwiches | [copy](https://web.archive.org/web/20261006033606/https://www.doordash.com/store/honeyhole-sandwiches-seattle-28095584/) | 2026-10-06 03:36 | 15% | `6d2d44fdf707fc29cc9ea4691ac08efad132a74fd4a5f5de5da9e9f751ecf05b` |
| Seattle | Maharaja Cuisine of India | [copy](https://web.archive.org/web/20261214190322/https://www.doordash.com/store/maharaja-cuisine-of-india-seattle-27735880/) | 2026-12-14 19:03 | 15% | `88432424825b86e25739c6e879bfc6d3dbaa789d404d1c603eb2d4ce7ee70812` |
| Miami | Pollo Tropical | [copy](https://web.archive.org/web/20261006033245/https://www.doordash.com/store/pollo-tropical-miami-79270/) | 2026-10-06 03:32 | 15% | `b8441e1a3e1348286dd8352df397f3743cf0c260b99ad0b77ef225b30232ded1` |
| Miami | Sweetgreen | [copy](https://web.archive.org/web/20261006033340/https://www.doordash.com/store/sweetgreen-miami-1801899/) | 2026-10-06 03:33 | 15% | `ebc5316e44534f10d82d5152e4a030de25d66f9d45c859cfb1fcdbf90acdace1` |
| Miami | Cajun Boil | [copy](https://web.archive.org/web/20261006033340/https://www.doordash.com/store/cajun-boil-miami-27966734/) | 2026-10-06 03:33 | 15% | `73b1b8174c32d4e9f2f01959f513d7a8e49d1b91349f91bee825026cb0ee51d2` |
| Miami | Casa Tua Cucina | [copy](https://web.archive.org/web/20261015210703/https://www.doordash.com/store/casa-tua-cucina-miami-31028544/) | 2026-10-15 21:07 | 15% | `0f64ed07c12b94697b833cbd03c78ec0394c136cf0f887ae1c6536450187f4c2` |
| Atlanta | Yami Yami Japanese Restaurant | [copy](https://web.archive.org/web/20261006205932/https://www.doordash.com/store/yami-yami-japanese-restaurant-atlanta-597520/) | 2026-10-06 20:59 | 15% | `1209e6e5a883f17a8ea06d2544d3a50a9f0ce72604670d8190e7ee8e1db5b8fe` |
| Atlanta | Big Dave's Cheesesteaks | [copy](https://web.archive.org/web/20261006205933/https://www.doordash.com/store/big-daves-cheesesteaks-atlanta-33073519/) | 2026-10-06 20:59 | 15% | `a737e8b8fd85fef92ad980a68d694afc27ee2ee0996c2237b9c80150b5ad4bb3` |
| Atlanta | Hattie B's Hot Chicken | [copy](https://web.archive.org/web/20261006205934/https://www.doordash.com/store/hattie-bs-hot-chicken-atlanta-23826965/) | 2026-10-06 20:59 | 15% | `41c2946c7ab1251a7ee715df69884172ed89dc87c497d7cfada91a93088dc8cc` |
| Atlanta | Ted's Montana Grill | [copy](https://web.archive.org/web/20261006205935/https://www.doordash.com/store/teds-montana-grill-atlanta-29927904/) | 2026-10-06 20:59 | 15% | `12d34bd8832d1dc2365255398394ee72623799ab9215108cca269fe1467db2b2` |
