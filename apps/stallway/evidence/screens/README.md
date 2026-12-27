# Screens in order

Made by `node apps/stallway/tests/web.browser.cjs --evidence` with real clicks and typing. Each part has its own run and starts from the packaged seed. "Version" is the revision of the App's data when the picture was taken; it rises by one with every write or event. `index.json` holds the same list for programs.

runtime/web 1.6.0, Chromium 141.0.7390.37, 1280 × 900 and 390 × 844. Account: stallway-vega (synthetic).

## W1. Look around

A search, then price and size filters, then a store, a product and a saved list. The store was followed and unfollowed on the way, so the version is 2 at the product. Adding without a size is refused. An empty result has a way back.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [w1-look-01.png](w1-look-01.png) | Start: home, with parcels under way, sales, followed stores and saved items | `#/` | 0 |
| [w1-look-02.png](w1-look-02.png) | Search every store for "boots" | `#/search?q=boots` | 0 |
| [w1-look-03.png](w1-look-03.png) | Filter by price and size, then sort by price | `#/search?q=boots&max=120&size=7.5&sort=price_low` | 0 |
| [w1-look-04.png](w1-look-04.png) | Nothing found | `#/search?q=zeppelin` | 0 |
| [w1-look-05.png](w1-look-05.png) | Stores with a sale | `#/stores?sale=1` | 0 |
| [w1-look-06.png](w1-look-06.png) | Explore: departments and what is rated best | `#/explore` | 0 |
| [w1-look-07.png](w1-look-07.png) | A department | `#/category/bed-bath` | 0 |
| [w1-look-08.png](w1-look-08.png) | Deals in one department | `#/deals?dept=lighting` | 2 |
| [w1-look-09.png](w1-look-09.png) | A store: its sale and its own shipping and return terms | `#/store/porchlight` | 2 |
| [w1-look-10.png](w1-look-10.png) | A product: no size chosen, so it is not added | `#/product/womens-daniella-block-heel-ankle-bootie` | 4 |
| [w1-look-11.png](w1-look-11.png) | Size chosen and added; the bag count goes from 4 to 5 | `#/product/womens-daniella-block-heel-ankle-bootie?size=5` | 5 |
| [w1-look-12.png](w1-look-12.png) | Save to a new list with a note | `#/product/womens-daniella-block-heel-ankle-bootie?size=5` | 5 |
| [w1-look-13.png](w1-look-13.png) | Outcome: the new list | `#/saved?list=Winter` | 6 |
| [w1-look-14.png](w1-look-14.png) | All filters at the side | `#/search?q=boots` | 7 |
| [w1-look-15.png](w1-look-15.png) | Suggestions while typing | `#/` | 7 |
| [w1-look-16.png](w1-look-16.png) | The menu of a store | `#/store/tilde` | 7 |

## W2. The bag

Quantity, codes and options change the total of one store and leave the others alone. Another store's code and an ended code are refused with the reason. After two events the bag shows the lower price and then that it is sold out.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [w2-bag-01.png](w2-bag-01.png) | Start: one bag, a block per store | `#/bag` | 0 |
| [w2-bag-02.png](w2-bag-02.png) | Two more pairs: shipping becomes free | `#/bag` | 2 |
| [w2-bag-03.png](w2-bag-03.png) | A code from one store applies to that store only | `#/bag` | 3 |
| [w2-bag-04.png](w2-bag-04.png) | Refused: another store's code | `#/bag` | 3 |
| [w2-bag-05.png](w2-bag-05.png) | Refused: a code that has ended | `#/bag` | 3 |
| [w2-bag-06.png](w2-bag-06.png) | Another option chosen in the bag | `#/bag` | 7 |
| [w2-bag-07.png](w2-bag-07.png) | After two events: the price fell, then it sold out | `#/bag` | 9 |
| [w2-bag-08.png](w2-bag-08.png) | Outcome: an empty bag | `#/bag` | 12 |

## W3. Checkout

Address, shipping method, card, gift message and credit; the total follows each choice. An expired card cannot pay. The price rises after the page was read: the order is not placed and the new total is shown. The second press places it.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [w3-checkout-01.png](w3-checkout-01.png) | Start: checkout at one store | `#/checkout/field-ferrule` | 0 |
| [w3-checkout-02.png](w3-checkout-02.png) | Send it to Mateo: no sales tax in Oregon | `#/checkout/field-ferrule?to=adr-mateo` | 0 |
| [w3-checkout-03.png](w3-checkout-03.png) | Express shipping: price and dates change | `#/checkout/field-ferrule?to=adr-mateo&ship=express` | 0 |
| [w3-checkout-04.png](w3-checkout-04.png) | Not possible: the card has expired | `#/checkout/field-ferrule?to=adr-mateo&ship=express&pay=pay-old` | 0 |
| [w3-checkout-05.png](w3-checkout-05.png) | Gift message and credit | `#/checkout/field-ferrule?to=adr-mateo&ship=express&pay=pay-joint&gift=For%20the%20honeymoon.&credit=1` | 0 |
| [w3-checkout-06.png](w3-checkout-06.png) | Stopped: the price changed meanwhile, and the new total is shown | `#/checkout/field-ferrule?to=adr-mateo&ship=express&pay=pay-joint&gift=For%20the%20honeymoon.` | 1 |
| [w3-checkout-07.png](w3-checkout-07.png) | Outcome: the order | `#/order/ord-r1?placed=1` | 2 |

## W4. Orders and parcels

All stores in one list, filtered by person and date, down to one parcel and its scans. A carrier event changes the page from under way to delivered.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [w4-parcels-01.png](w4-parcels-01.png) | Start: orders of every store | `#/orders` | 0 |
| [w4-parcels-02.png](w4-parcels-02.png) | Orders for one person since November 1 | `#/orders?for=Luc%C3%ADa%20Vega&from=2026-11-01` | 0 |
| [w4-parcels-03.png](w4-parcels-03.png) | An order with a late parcel | `#/order/ord-0116` | 0 |
| [w4-parcels-04.png](w4-parcels-04.png) | The parcel and its scans | `#/parcel/pcl-0119` | 0 |
| [w4-parcels-05.png](w4-parcels-05.png) | All parcels under way | `#/parcels` | 0 |
| [w4-parcels-06.png](w4-parcels-06.png) | After the event: delivered | `#/parcel/pcl-0123` | 1 |
| [w4-parcels-07.png](w4-parcels-07.png) | Messages from stores | `#/notices?kind=message` | 4 |

## W5. Cancel, return, report

A cancellation, a problem report with a replacement, and a return with its exact refund. Too late to cancel is explained. Empty words are refused and what was chosen stays.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [w5-after-01.png](w5-after-01.png) | Cancelling: what is given back | `#/order/ord-r1?placed=1` | 1 |
| [w5-after-02.png](w5-after-02.png) | Cancelled, with the refund | `#/order/ord-r1?placed=1` | 2 |
| [w5-after-03.png](w5-after-03.png) | Not possible: the time to cancel has ended | `#/order/ord-0126` | 2 |
| [w5-after-04.png](w5-after-04.png) | Reporting a lost parcel | `#/report/ord-0117?parcel=pcl-0118` | 2 |
| [w5-after-05.png](w5-after-05.png) | The report on the order | `#/order/ord-0117` | 3 |
| [w5-after-06.png](w5-after-06.png) | The replacement parcel | `#/parcel/pcl-r1` | 4 |
| [w5-after-07.png](w5-after-07.png) | Choosing what goes back, with the exact refund | `#/return/ord-0115` | 4 |
| [w5-after-08.png](w5-after-08.png) | The return on the order | `#/order/ord-0115` | 5 |
| [w5-after-09.png](w5-after-09.png) | Returns still to send | `#/returns?status=requested` | 6 |
| [w5-after-10.png](w5-after-10.png) | A return after the store refunded it | `#/order/ord-0111` | 8 |

## Account

Addresses, cards, credit. A short ZIP code stays in the form. A form that was open while something else changed is read again and keeps its text.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [account-01.png](account-01.png) | Addresses, cards and credit | `#/you` | 0 |
| [account-02.png](account-02.png) | Refused: a short ZIP code stays in the form | `#/you` | 0 |
| [account-03.png](account-03.png) | Stopped: something changed after the form was opened | `#/you` | 2 |

## Phone width

The same purchase at 390 pixels.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [phone-01.png](phone-01.png) | Phone: home | `#/` | 0 |
| [phone-02.png](phone-02.png) | Phone: search with filters | `#/search?q=throw%20pillow&stock=1` | 0 |
| [phone-03.png](phone-03.png) | Phone: product | `#/product/whipstitch-edge-decorative-throw-pillow?color=Grey%20with%20Red%20Whipstitch` | 0 |
| [phone-04.png](phone-04.png) | Phone: bag | `#/bag` | 1 |
| [phone-05.png](phone-05.png) | Phone: checkout | `#/checkout/dovecote` | 1 |
| [phone-06.png](phone-06.png) | Phone: the order | `#/order/ord-r1?placed=1` | 2 |
| [phone-07.png](phone-07.png) | Phone: orders | `#/orders` | 2 |
| [phone-08.png](phone-08.png) | Phone: a late parcel | `#/parcel/pcl-0119` | 2 |

## Read-only policy

With the `scenario` policy the page has no writing buttons.

| Picture | Step | Address in the page | Version |
| --- | --- | --- | --- |
| [read-only-01.png](read-only-01.png) | Read-only policy: the same order without its buttons | `#/order/ord-0117` | 0 |
