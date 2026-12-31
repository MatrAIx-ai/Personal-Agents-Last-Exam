# Workflows, step by step

Written by `tests/web/workflows.cjs --evidence`. Chrome 159.0.8154.113, 1440x900, synthetic Okafor household. Each step was done with the page's own controls, and the stored state was read back through the runtime where the step changes it.

## Find a product and check stock

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Open the home page | Home page for the Eastgate store | [1-1.jpg](1-1.jpg) |
| 2 | Search for “concealed hinge 35 mm full overlay” | One matching hinge | [1-2.jpg](1-2.jpg) |
| 3 | Search for something the store does not sell | Empty result with a way back, no error | [1-3.jpg](1-3.jpg) |
| 4 | Filter hardware by brand, then remove the filter | Results follow the filter | [1-4.jpg](1-4.jpg) |
| 5 | Open the hinge and look at other stores | Aisle, bay and count per store | [1-5.jpg](1-5.jpg) |
| 6 | Reload, then go back | The same page and the previous page return | [1-6.jpg](1-6.jpg) |

## Check out for store pickup

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Add two hinges for pickup | Two in the cart, stored in the App | [2-1.jpg](2-1.jpg) |
| 2 | Review the order | Fixed quote with tax and pickup time | [2-2.jpg](2-2.jpg) |
| 3 | The store changes the price before the order is placed | Refused as a changed quote, nothing ordered | [2-3.jpg](2-3.jpg) |
| 4 | Review and place the order while the connection drops, then press again | One order, not two | [2-4.jpg](2-4.jpg) |

## Change and collect an order

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Name a neighbour as pickup person | Saved on the order | [2.1-1.jpg](2.1-1.jpg) |
| 2 | Move the item to Riverside | Stock moves with it | [2.1-2.jpg](2.1-2.jpg) |
| 3 | The store marks it ready while the page is open, then the customer changes it | Refused; the page shows it is ready and offers no change | [2.1-3.jpg](2.1-3.jpg) |
| 4 | The neighbour collects it | Picked up, with a return-by date | [2.1-4.jpg](2.1-4.jpg) |
| 5 | Order bulbs to ship, then cancel | Cancelled and refunded | [2.1-5.jpg](2.1-5.jpg) |

## Return an item

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Start a return of one hinge to store credit | Return waits for the drop-off | [2.2-1.jpg](2.2-1.jpg) |
| 2 | The store receives, inspects and approves it | Refund on the account as store credit | [2.2-2.jpg](2.2-2.jpg) |
| 3 | Try to return a purchase from August 2025 | Explains that the window is closed | [2.2-3.jpg](2.2-3.jpg) |

## Rent a tool

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Look for a drum sander for one day | Free unit with rate, deposit and total | [3-1.jpg](3-1.jpg) |
| 2 | Reserve it | Reservation with a held deposit | [3-2.jpg](3-2.jpg) |
| 3 | Search the same day again | That unit is shown as booked | [3-3.jpg](3-3.jpg) |
| 4 | Ask for a pickup at closing time on Sunday | Explains the opening hours | [3-4.jpg](3-4.jpg) |
| 5 | Extend by a day, collect it, and announce the return | Price doubles; the rental stays open until the store checks it in | [3-5.jpg](3-5.jpg) |
| 6 | The store checks it in two hours late | Late fee charged, deposit released | [3-6.jpg](3-6.jpg) |

## Keep a project list

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Save a faucet to a new list | List created | [4-1.jpg](4-1.jpg) |
| 2 | Another agent changes the account, then the item is removed | The old version is refused, a second try works | [4-2.jpg](4-2.jpg) |

## Every page and link, desktop

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Open each route and follow its links | No missing picture, script error or sideways scrolling | No picture: many pages |
| 2 | Open an address that does not exist | A clear page with a way home | [5-2.jpg](5-2.jpg) |

## Every page and link, phone

| Step | Action | Result | Screenshot |
| --- | --- | --- | --- |
| 1 | Open each route | No missing picture, script error or sideways scrolling | No picture: many pages |
