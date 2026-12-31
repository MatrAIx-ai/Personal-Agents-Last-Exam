# Record kinds: Lintel, mirroring Zillow Rentals

Collected: 16 December 2026, 20:43, to 17 December 2026, 01:44, and 22 December 2026, 19:59 to 20:07, New York time, from my own browser session. Seeds: the 12 renter seeds in `fixtures/evaluation/` (four per city: Chicago, Austin, Philadelphia; clocks in `fixtures/evaluation/clocks.json`). The public records they share are listed once in `fixtures/evaluation/listing-catalog.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Listings (`listings`) | yes | yes | `zillow-rentals-pages`, https://www.zillow.com/chicago-il/rentals/ and the Austin and Philadelphia equivalents | 2,009 listings on 54 pages | 2,599 distinct (each city's catalog in its four seeds) | 0 / 1,771 / 828 / 0 | |
| Tour slots (`slots`) | yes | yes | | | 6,026 distinct | 0 / 0 / 0 / 6,026 | A listing page offers tour times only inside its request form, which was not used |
| Landlords (`landlords`) | yes | no | `zillow-rentals-pages` | building names of the listings | 600 | 0 / 597 / 0 / 3 | "The landlord" stands in where a listing publishes no building name |
| Agents (`agents`) | yes | no | | | 0 | 0 / 0 / 0 / 0 | The saved pages name no agent, and none is invented |
| Tours | no | no | | | 78 | 0 / 0 / 0 / 78 | A renter's own bookings |
| Applications | no | no | | | 54 | 0 / 0 / 0 / 54 | A renter's own applications and the landlord's decisions |
| Fees (`ledger`) | no | no | | | 31 | 0 / 0 / 0 / 31 | A renter's own fees and credits |
| Lease templates | no | no | | | 12 | 0 / 0 / 0 / 12 | Lease wording inside a tenancy |
| Leases | no | no | | | 15 | 0 / 0 / 0 / 15 | A renter's own lease |
| Renewal offers | no | no | | | 3 | 0 / 0 / 0 / 3 | A landlord's offer to one tenant |
| Landlord offers | no | no | | | 12 | 0 / 0 / 0 / 12 | A landlord's offer to one tenant |
| Notices to vacate | no | no | | | 3 | 0 / 0 / 0 / 3 | A tenant's own notice |
| Saved homes (`favorites`) | no | no | | | 60 | 0 / 0 / 0 / 60 | A renter's own saved homes |
| Messages | no | no | | | 36 | 0 / 0 / 0 / 36 | A renter's own conversation with a landlord |
| Saved searches | no | no | | | 12 | 0 / 0 / 0 / 12 | A renter's own searches |
| Notifications | no | no | | | 370 | 0 / 0 / 0 / 370 | Sent to one renter |

The private counts are rows summed over the 12 seeds; they are checked in the four `real-data-accounts-*.json` manifests, one per renter story. Tour slots are public in Lintel but nothing was collected for them, so they are labelled `synthetic` with their reason in `labels.json` and are not in a real-data manifest. Landlord records only repeat a listing's building name, so they are labelled but not a manifest kind of their own.

Every collected listing is `mixed`, not `real`: Zillow does not show the documents an application needs, and shows a posting date only on single-home cards (308 of the listings kept), so those values are Lintel's own and named in the listing's label. Everything else is the page's value or null. Results cards omit bathrooms, pets, lease terms, fees and the move-in date for most homes, so those stay null: of the 1,771 listings, 181 have an application fee, 123 a deposit, 265 a pet policy, 264 a move-in date, 265 a list of amenities, 113 an administration fee and 575 a bathroom count. The `filled` listings are the market's earlier months: for each month from January 2025 to November 2026, 12 real listings per city are listed again under a new ID with the rent scaled back 3% a year and without a unit, phone or link, then leased before the clock. Their labels name the listing they are based on.

Local collection, per record kind (written by `collect_stats.py` into `real-data.json`):

- `listings`: 2,009 listings from 54 raw files, 426,663,354 bytes, all `zillow-rentals-pages`. A listing page gives one listing per unit row (268 on 30 pages); a results card gives one listing per bedroom count with a published starting rent, or per single home (1,741 on 24 pages). 382 carry the posting date a card showed. SHA-256 of the sorted file list with sizes: `6d3dbda77b645ac05b48a0b31fd264652f920a1c40d8414fe4e41ea37e67cc4b`.

What is on the collector's machine beside what the App carries:

| City | Pages saved | Bytes | Listings collected | Listings in the App | With a published posting date |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chicago | 18 | 133,665,545 | 620 | 580 | 118 |
| Austin | 18 | 153,067,390 | 788 | 632 | 77 |
| Philadelphia | 18 | 139,930,419 | 601 | 559 | 113 |
| Total | 54 | 426,663,354 | 2,009 | 1,771 | 308 |

The other 1,463 listings read "Listing date: not published" in the App and sort after the dated ones. Their `listed_date_published` is false; `listed_at` still holds the time Lintel first saw them, because alerts for saved searches need one.

I saved every page by hand as MHTML from my own browser: pages 1 to 5 of the rentals search in each city, each scrolled so all 41 cards loaded; 10 listing pages per city across the price range; and, on 22 December, the first page of houses, of townhomes and of homes with five or more bedrooms in each city. For 52 of the 54 pages a browser assistant (Claude in Chrome) opened, filtered and scrolled the page in my signed-in Chrome, one page at a time, and I then saved it; I opened the first results page of Chicago and of Austin myself. Earlier versions of this file said that no script requested a page, which left that out. No bot check appeared on 22 December, and none was bypassed. The raw pages and the parsed file stay on my machine.

Public details: building names, addresses, map positions, phone numbers and page links are published business facts, so they are kept as published and declared in `public_fields`. No agent, resident or account detail was collected, so there are no non-public values to search for (`identifying_fields` is empty); the checker's built-in scan for emails, phones and links still covers every other field. Zillow's descriptions are not used. Its photographs load only on the collector's machine (`scripts/local-photos.py`) and none is committed; the 268 listings from listing pages have a short description written from the facts, the others none.

Neighborhoods come from each city's public boundary file (`chicago-neighborhoods`, `austin-planning-areas`, `philadelphia-neighborhoods`): a card's map position is placed in a boundary, and a listing page's by its results card. For 7 listings the neighborhood is matched by building name, street or ZIP code. 47 cards, all from the Austin pages, lie outside every boundary (the planning areas do not cover the whole city) and are left out. Up to 0.6.0 the position single-home cards publish was missed: 29 listings now have theirs, 18 of them with a corrected neighborhood, and 28 homes left out before are in.

How the seed was chosen from the local collection: every listing that could be read and placed and was posted before the seeds' clock, 1,771 of the 2,009 collected. A results card for a building that also has a saved listing page is used through the listing page only, a card repeating another card's address is used once, and a bedroom count shown without a rent is left out, as are 40 cards posted after the clock (17 December, 09:00), four without a published address and one whose rent is per bed. Each city's whole catalog and market history is in each of its four renter seeds, so search, filters and the map see the full set. (0.4.0 held 1,056: its build step kept too few of the bedroom rows a card shows.)

The product's own count beside Lintel's, for the same query:

| Query | Chicago: Zillow / Lintel | Austin: Zillow / Lintel | Philadelphia: Zillow / Lintel |
| --- | ---: | ---: | ---: |
| All rentals | 15,344 / 580 | 23,715 / 632 | 14,321 / 559 |
| Houses | 649 / 46 | 1,432 / 43 | 1,259 / 41 |
| Townhomes | 112 / 36 | 355 / 37 | 1,465 / 35 |
| 5 or more bedrooms | 119 / 35 | 261 / 30 | 360 / 41 |

The first row was read on 16 December, the others on 22 December. Each seed also holds its city's 276 filled listings of earlier months, all leased before the clock.

Advisory notes from `check_real_data.py`: 109 neighborhoods have fewer than 5 listings (the boundary files are fine-grained, with 73 to 96 neighborhoods in use per city), and so do the bedroom counts 8 (3) and 9 (2).
