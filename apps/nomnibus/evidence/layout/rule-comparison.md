# Rule-text comparison with the workflow reference

Recorded 2026-12-15. The layout comparison is N/A for every pair (`README.md` in this folder), so the five pages are compared with the reference by the rules its public pages state. Each rule is paraphrased in a few words. Rules that are ours alone are invented, as proposal §4 lists them.

Sources: the public pages [A]–[G] of proposal §1. Their URLs are listed once, in the App README under "Reference and provenance", the only place in the package that names the reference.
- **[A]** the program's office-lunch page;
- **[B]** its customer help page;
- **[C]** its restaurant help page;
- **[D]** its comparison page with an on-demand delivery service;
- **[E]** its terms (v2.1.1, 2024-05-23). It is not used for any rule below;
- **[F]** the unofficial open-source client's README;
- **[G]** a review seen in a search excerpt.

[A]–[D] and [F] were read on 2026-11-29 and captured on 2026-12-15 with headless Chromium for the PR. [E] and [G] were read on 2026-11-29 only.

"Same" means the rule holds in Nomnibus as the reference states it. "Differs" gives the reason.

## Week

| Page or state | Reference rule [label] | Ours | Same / differs (why) |
| --- | --- | --- | --- |
| Delivery windows | Two lunch windows, 11:45 am–12:15 pm and 12–12:30 pm [B]; nearly all meals arrive inside the requested window [A][D] | Harbor 11:45–12:15 and Millworks 12:00–12:30. An order delivered after its window end shows Late | Same windows. The Late flag is ours, a derived reading of "inside the window" |
| Cutoff | Restaurants receive finalized orders at 3 pm the day before pickup [C]. A review cites 2 pm [G] | 15:00 on the previous business day, stored per day at publication, inclusive (15:00:00 is locked). The Week card counts down; afterwards `day_locked` | Same as [C]. [G]'s 2 pm is not used: the time is a company policy field (`cutoff.time`). Skipping closures to the previous business day is ours |
| Ordering ahead | Customers can order up to a week ahead [C] | Each office's next week is published on Tuesday at 12:00, and days stay open until their cutoff | Same horizon. The publication day is ours |
| Automatic meals | Lunch is chosen automatically from shared preferences [A]; the service schedules restaurants, selects meals and places orders, and each person can change them [D] | The autopilot picks every published day under her allergens, diets, dislikes and ratings, within a budget cap. She can pick, confirm, skip, move or stop it until the cutoff | Same principle. Eligibility, the cap, the score and its ties are ours |
| Suggested meals | With auto order off, a suggested meal shows as "don't order" and is received only if confirmed, or if she picks something else; picking confirms [F] | On an autopilot-off day the autopilot leaves a suggestion, ordered only after `days.confirm`; a pick also confirms it | Same |
| Restaurants per day | Up to 10 restaurants a day [A]; 15–100+ meal options daily [D] | 2–4 restaurants per office day, 10–15 dishes each | Differs: a smaller synthetic program, as the proposal sets it |
| Offices | Delivery only to company offices; the office is switched per delivery day from a dropdown above the day; a preferred office is set in settings [B] | Two offices. The day's office selector moves one day (`days.set_office`). Her home office comes from the company's policy version | Same per-day switch. The home office is assigned by the company: the proposal's employer model |
| Company days off | Admins set company out-of-office days [B] | Closures in the company policy version make a day `company_closed`, shown as "Office closed" | Same |
| Same-day changes | Restaurants confirm day-of meal additions by 9:20 am [C] | None | Differs: same-day orders are out of scope (proposal §4) |

## Menu and dish

| Page or state | Reference rule [label] | Ours | Same / differs (why) |
| --- | --- | --- | --- |
| Choosing a meal | People who don't like a selection choose their own from several restaurants [A]; `order` replaces the day's meal [F] | `days.pick` replaces the selection or suggestion with one main plus up to two extras from one restaurant | Same replace rule. One restaurant and two extras are ours |
| Options | Every customization option of an item can be listed and chosen [F] | Swap, add, sauce on the side and extra portion, each with a price delta. A swap re-derives allergens and calories | Same in kind. The option kinds and allergen re-derivation are ours |
| Sold out | Restaurants are browsed with sold-out status [F] | A dish revision marked unavailable shows "Unavailable", and a pick is refused (`dish_unavailable`) | Same |
| Several meals a day | A day can hold several meals, chosen by `--piece` [F] | One order per day | Differs: one order a day is an invented rule (proposal §4) |
| Special instructions | A note can go with a meal [F] | None | Differs: not in the approved scope |
| Prices | Meals are listed at in-store prices [D] | Invented prices that follow the BLS index month by month | Differs: no reference or restaurant prices are used (proposal §1) |

## Orders and budget

| Page or state | Reference rule [label] | Ours | Same / differs (why) |
| --- | --- | --- | --- |
| Who pays | The company pays, by weekly ACH or invoicing; only organizers and accountants change payment methods [B]. The program fits any budget [A] | A per-meal or per-week company subsidy per policy version. Overage goes to her default card at the cutoff, report credit pays first, and an amount due blocks a new personal charge | Differs: no public page states a per-person subsidy or personal overage. All of it is invented (proposal §4) |
| Budget breakdown | No public picture or rule | Week allowance: fixed, projected and remaining per day | Rule text only, as proposal §4 records |
| Delivery status and ETA | The admin contact gets text messages with a tracking link [B] | The order shows its ETA, a delay and Late. `order_delayed` is emailed to her | Differs: updates go to the employee herself, by email through Mail |

## Profile

| Page or state | Reference rule [label] | Ours | Same / differs (why) |
| --- | --- | --- | --- |
| Preferences | People share dietary restrictions, food allergies, and likes and dislikes. Avoid choices include dairy, gluten, nuts, soy and seafood, and a lifestyle runs from omnivore to vegan [A] | The FDA nine allergens, each strict or contains-only; diet tags; liked tags and cuisines; disliked ingredients and tags | Same purpose. The FDA nine and the may-contain strictness are ours |
| Standing weekdays | The account shows a default per weekday and the auto-order setting [F] | Autopilot-off weekdays apply to weeks published later | Same idea, from [F]'s account summary |
| Notifications | Email, Slack and text notifications can be adjusted [B] | Six notice kinds, delivered to Mail by email | Differs: email only. Slack and text are not built |

## Ratings and reports

| Page or state | Reference rule [label] | Ours | Same / differs (why) |
| --- | --- | --- | --- |
| Reporting a missing item | Report appears once the delivery is complete and is disabled when the meal can be rated. After 1 pm a missing meal is reported by rating it [B] | `orders.report` per delivered line, once, as missing or wrong item, until 17:00 on the next business day | Same trigger (after delivery). The window, `wrong_item` and the separate report are ours (proposal §4, open question 2) |
| Remake | A re-made meal usually arrives if reported by 12:45 pm, with an emailed tracking link [B] | A remake can be asked until 12:45 on the delivery day; after that, `remake_too_late` | Same 12:45 limit |
| Refund | Refund on request, or promptly when no remake is possible [B] | Refund or credit on request. A refund returns her card part; the rest goes back to the company | Same refund. Credit and the split are ours |
| Report decisions | Confirmed by email [B]; no public picture | Support decides by event: remade, refunded, credited or declined, with a `report_decided` notice | Rule text only, as proposal §4 records |
| Ratings | Meals can be rated, and rating also carries missing-meal reports [B] | 1–5 stars per delivered line for 14 days. A new rating replaces the old, and 1–2 stars keep a dish out of the autopilot | Same in kind. The window and the autopilot use are ours |

## States without a public screenshot

Proposal §4 records three states that no public page shows. They are compared by the rule text above only:
- **The budget breakdown:** Orders and budget, "Budget breakdown".
- **The per-day autopilot switch:** Week, "Suggested meals"; Profile, "Standing weekdays".
- **Report decisions:** Ratings and reports, "Report decisions".

## [F] commands against the Nomnibus tools

[F] is a command-line client, so it is compared as text.

| [F] command | What it does [F] | Ours | Same / differs (why) |
| --- | --- | --- | --- |
| `week` | The week's meals (next week on weekends) | `nomnibus.week.get` (the next week on Saturday and Sunday) | Same |
| `day`, `menu`, `item` | A day's restaurants and every option of an item, with sold-out status | `nomnibus.menu.get` and `nomnibus.dishes.get` | Same |
| `order` | Replaces the day's meal, or adds one; picking confirms | `nomnibus.days.pick` | Same. Adding a second meal to a day differs: one order a day |
| `dont-order` | Keeps the meal but does not order it | `nomnibus.days.set_autopilot` with `on:false`: the selection becomes a "don't order" suggestion | Same |
| `confirm` | Orders it | `nomnibus.days.confirm` | Same |
| `skip` | Removes the meal | `nomnibus.days.skip`, with an optional note. The earlier choice stays in history, and `days.unskip` re-runs the autopilot before the cutoff | Same effect. Unskip and the kept history are ours |
| `--club` with `order` | Moves the meal to another location | `nomnibus.days.set_office` | Same |
| `whoami` | Locations, the default per weekday and auto-order | `nomnibus.account.get` and `nomnibus.profile.get` (`autopilot_off_weekdays`) | Same |
| `note` | Special instructions | None | Differs: not in scope |
