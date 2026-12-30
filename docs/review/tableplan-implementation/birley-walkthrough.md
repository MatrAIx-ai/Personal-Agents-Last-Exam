# Birley Sandwiches storefront walkthrough

Exploratory visit for [PR #290, December 25 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932). Anonymous Chromium, London time, 25 December 2026 after 23:00 GMT. Desktop 1280 × 900, with a 390 × 844 spot check. This records the original storefront only. See the subsequent [Birley comparisons](../../../apps/tableplan/evidence/layout/birley/README.md) and [multi-day survey](../../../apps/tableplan/evidence/data/birley/README.md).

## Entry and schedule

Follow [Birleys Delivery](https://www.birleysandwiches.co.uk/order) to [Spoonfed store 215](https://api.getspoonfed.com/215/birley-sandwiches/). An orange bar with the Birleys logo and Login sits above a centred delivery panel. Search a postcode first. A successful search reveals a date and time selector. Continue appears after choosing a time. Opening [menus](https://api.getspoonfed.com/215/birley-sandwiches/menus/) without a selection gives a no-menus message and an unset date/time summary.

| Postcode test | Observed result |
| --- | --- |
| EC2M 1JJ, EC4N 8AF, EC4M 7LS, EC4A 3BF | All four reached scheduling |
| E14 5RB, E14 5EQ, E14 5AX | All three reached scheduling |
| SW1A 1AA | Also reached scheduling. A list of shop postcodes alone would exclude valid destinations |
| M1 1AE, B1 1BB | Outside normal delivery zone. Email/phone guidance replaced scheduling |

Reaching scheduling does not establish address-level eligibility or prove the same menu across zones. At EC2M 1JJ and E14 5RB, 30 December was the first selectable day, followed by 31 December and weekdays from 4 January. On 6 January 2027 the selector offered 12 half-hour slots from 08:00 through 13:30.

At EC2M 1JJ, entering Saturday 9 January 2027 or Saturday 26 December 2026 produced an empty time selector and no Continue button. No specific cutoff message appeared. Typing Wednesday 6 January restored all 12 slots.

The [merchant ordering page](https://www.birleysandwiches.co.uk/order) requests orders by 16:00 the previous day. The [store terms](https://api.getspoonfed.com/215/birley-sandwiches/terms/) separately specify two working hours of lead time. The day-after test was after 16:00 and also a holiday weekend. It cannot isolate which rule the application enforces. Repeat on an ordinary working day on both sides of 16:00 London time for the same next working day.

## Controlled menu comparison

Hold EC2M 1JJ and Wednesday 6 January 2027 fixed. Start a fresh session for each time. Both summaries showed London (Mark Lane). E14 5RB at 08:00 also showed that label and the same five category tabs. This label alone does not identify the fulfilling shop.

| Category group | 08:00 | 12:00 |
| --- | --- | --- |
| Breakfast Bundles, Breakfasts | 3 and 3 menu cards | Absent |
| Lunch Bundles, Sandwich Platters & Individual Sandwiches, Sharing Buffets & Grazing Platters, Salads - Sharing & Individual | Absent | 4, 2, 1 and 2 cards |
| Dessert Items, Savoury & Sweet Snacks, Drinks | Present | 3, 2 and 2 cards |
| Total visible categories | 5 | 7 |

Nine distinct categories across two times. The exact switch time, contents of shared categories across slots and day-to-day differences remain unverified. All seven lunch tabs and both breakfast-specific tabs opened. The desktop lunch landing showed horizontal tabs and four cards in the first row, three in the second. Two images were missing in the initial rendering despite image references. Recheck load completion before classifying any slot as intentionally blank. At mobile width the breakfast page exposed a navigation toggle and category dropdown.

Menu cards expand in place. The first lunch bundle exposed a quantity, salad choices and included components. Individual sandwiches were grouped by filling. Drinks and sandwiches had item counters and Add to Order. Adding again created another order line. The basket indicator showed three lines for seven units. Clicking the basket exposed Order Summary. No gathering or candidate editor intervened.

## Checkout boundary and amounts

EC2M 1JJ, 6 January at noon. A single soft drink followed by five sandwiches and then one more of the same sandwich gave the following results in GBP.

| Basket | Item subtotal | Charge | Tax | Total | Checkout |
| --- | ---: | ---: | ---: | ---: | --- |
| Drink | 2.10 | 0.00 | 0.42 | 2.52 | Disabled |
| Drink + 5 sandwiches | 34.60 | 0.00 | 0.42 | 35.02 | Disabled |
| Drink + 6 sandwiches | 41.10 | 0.00 | 0.42 | 41.52 | Enabled |

The displayed £35 minimum concerns item value. A tax-inclusive total above £35 was insufficient. Exact equality was not tested. The terms describe VAT-exclusive prices. The extra sandwiches did not increase tax in this basket. Do not infer a universal tax rate, minimum or delivery fee from this one selection.

[Checkout](https://api.getspoonfed.com/215/birley-sandwiches/checkout/) opened Login/Register with the eligible basket and also when opened directly in a fresh session. Registration offers a business/organisation choice and contact and credential fields. Back to order returned to menus. The password reset form is public. No form was submitted for registration, login or password reset. No purchase was made.

The terms require an active account and describe delivery and billing addresses, optional notes, payment by approved account or card, acceptance of terms and email confirmation. They reserve discretion to refuse changes within 24 hours. They do not establish an automatic cancellation cutoff. Authenticated checkout, payment, confirmation, order list/detail, modification, cancellation, delivery and invoice screens have no live visual verification here. Do not substitute demo captures for these pages.

## Use of evidence

The store's [License and Site Access and Copyrights sections](https://api.getspoonfed.com/215/birley-sandwiches/terms/) exclude collection or reuse of product listings, descriptions and prices, derivative use and automated extraction from the stated licence. They also identify images and logos as protected content. The current version omits the original pictures and menu prose. See [source restrictions](../../../apps/tableplan/README.md#source-material-and-licensing). No merchant assets, raw sessions or catalogue exports are attached to this note.

### Personal registration and permissions follow-up

Selecting No on the [personal registration form](https://api.getspoonfed.com/215/birley-sandwiches/register/) hides the organisation field. Empty-field validation requires first name, last name, telephone, email, password and confirmation. The separate mobile field is optional. No customer credentials or personal contact details belong in the evidence.

The merchant's [delivery contact](https://www.birleysandwiches.co.uk/contact) matches the contact in the storefront terms. A test tenant with sample orders would enable further comparisons without initiating a live transaction.

### Authenticated walkthrough, 25 December 2026 GMT

This second session extends the earlier anonymous observations. A personal registration opened My Account directly. Signing out and signing in again with the new credentials opened Single Orders. No email verification challenge appeared during these visits.

- [Single Orders](https://api.getspoonfed.com/215/birley-sandwiches/previous/) has an Orders rail with Single Orders and Profile, a Create new order action and an empty results area. Filter expands Date From, Date To and Filter For. The separate period menu defaults to six months with zero orders and offers one, two, three or six months, one year and All. Back to order appeared while a delivery selection was active.
- [Profile](https://api.getspoonfed.com/215/birley-sandwiches/profile/) contains name, email and additional email, phone and mobile, locale, marketing preference and password controls. No profile change was saved.
- Create new order led to scheduling. At EC2M 1JJ, 6 January 2027 12:00, adding six sandwiches at £6.50 gave £39.00 subtotal and total, zero tax and zero charge. Checkout entered the [authenticated flow](https://api.getspoonfed.com/215/birley-sandwiches/checkout/flow/). The new account had no saved address. A delivery address dialog opened automatically. Both address forms showed country, street lines, city and a prefilled postcode. The delivery form also had Deliver to. Neither form was saved.
- The checkout form showed special requests, building, room, prefilled contact and telephone, mobile, delivery instructions, One Time payment, billing address, PO, separate terms and marketing checkboxes and Confirm. The summary included a unit price, item removal, voucher entry and Add More Items. Address frames logged a WebForm_SaveScrollPositionSubmit reference error during loading. Both displayed fields, but save and payment behaviour remain untested.
- The test basket was cleared. A fresh login confirmed zero orders. No Confirm action, terms acceptance, payment or order creation took place. Only the empty orders state was observed. Populated order detail, reorder, amendment, cancellation, confirmation, delivery and invoice UI still require authorised sample records.

## 29 December 2026 · Follow-up comparison

The [gallery](../../../apps/tableplan/evidence/layout/birley/README.md) at that point paired 29 desktop states and 13 phone states. The new anonymous basket combines four egg and bacon sandwiches with two Coronation Chicken sandwiches using one menu action. The resulting two lines total £39.90. Saturday 2 January offered no times. At noon, Dessert Platters & Boxes appeared alongside cakes and fruit.

In a separate authenticated session the six-sandwich checkout totalled £39. The delivery form opened automatically. After closing it, the billing Add Address link opened a separate form. Both contain a country selector, four street lines, city, postcode and Save. Only delivery adds Deliver to after the postcode. The [delivery](../../../apps/tableplan/evidence/layout/birley/source-address.jpg) and [billing](../../../apps/tableplan/evidence/layout/birley/source-billing.jpg) images are masked captures of the embedded forms. Desktop and phone comparisons exclude the outer dialog and background. TablePlan uses fixed UK country text, labels the additional street lines individually, locks the scheduled delivery postcode and adds Cancel.

Some merchant script and stylesheet requests failed intermittently. Empty modal shells and incorrectly styled forms were excluded. The successful form captures still logged a WebForm_SaveScrollPositionSubmit error, so they establish field layout only. The follow-up checkout shows a blank banner area. Profile and checkout values were masked during capture. No profile edits, addresses, payments or orders were submitted to the merchant.

## Phase 9.7 · Basket and capture boundaries

On 29 December 2026 a fresh anonymous [basket replay](../../../apps/tableplan/scripts/birley-basket-reference.cjs) used EC2M 1JJ for noon on 6 January 2027. The sandwich menu was captured with details collapsed and quantities clear. Five egg sandwiches and one Coke gave £34.60 before VAT, £0.42 VAT and £35.02 total. The £35 minimum still required £0.40 before tax. Adding one more sandwich created a separate adjacent line and brought the total to £41.52. Both drawer states have desktop and phone captures. The replay stopped at the drawer.

The earlier authenticated captures still supply Profile and checkout. Pair the empty-address forms only. The earlier unsaved checkout is supplementary. No merchant address was saved. The 390 px merchant checkout extends to 405 px in its full-page image. We retained that overflow and the blank banner. The local header uses the bound account, the drawer offers explicit editing controls and the footer omits platform branding. These differences and unavailable post-order states remain visible in the gallery.

## 30 December 2026 · Order access and validation

At 11:06:15 UTC a fresh authenticated visit to [Single Orders](https://api.getspoonfed.com/215/birley-sandwiches/previous/) showed **6 Months (0)**, Filter, Create new order and Profile. There were no visible order rows or actions for summary, reorder, change or cancellation. This verifies the default period on this account only. The earlier [empty list](../../../apps/tableplan/evidence/layout/birley/source-orders.png) and [filter](../../../apps/tableplan/evidence/layout/birley/source-filter.png) remain the Birley references.

| State | Evidence and boundary |
| --- | --- |
| Empty list, filter and unsaved-address checkout | Observed at Birley. No address was saved. |
| Populated list, confirmation detail, change and cancellation prompt | [Spoonfed demo template](../../../apps/tableplan/evidence/layout/birley/compare.html#templates), store 1329, 2 December 2026. The demo change screen is editable checkout, while TablePlan shows the subsequent review. |
| Saved-address checkout and quote | Local simulation. The merchant form was left unsigned. |
| Confirmed changes, cancellation result, delivery and invoice | No Birley transaction evidence. TablePlan uses simulated records. |

The signed-in check stopped at the list. Validation attempts used a separate anonymous session. No order, payment or contact submission was made at Birley.

Both [validation attempts](../../../apps/tableplan/evidence/layout/birley/compare.html#bundle-error) used EC2M 1JJ, 6 January 2027 at noon, with a 1280 × 900 browser. One Classic Platter & Salad Lunch Bundle with no salad produced a red zero-selection message. The count stayed at zero.

The [quantity replay](../../../apps/tableplan/evidence/layout/birley/compare.html#quantity-error) first added four egg sandwiches and two Coronation Chicken sandwiches, then one egg and 99 chicken sandwiches. The merchant displayed “Basket updated”. The four lines totalled £734.45 (5 × £6.50 + 101 × £6.95). The observed result applies to an anonymous basket only. It does not establish a maximum quantity or whether checkout would accept it. TablePlan rejects the second batch because of its own 100-unit cap per product and leaves the first two lines intact.
