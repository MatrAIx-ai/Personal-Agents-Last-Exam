# Record kinds: Lintel, mirroring Zillow Rentals

Collected: 16 December 2026, 20:43, to 17 December 2026, 01:44, 22 December 2026, 19:59 to 20:07, and 31 December 2026, 13:32 to 18:07, New York time, from my own browser session. Seeds: the 104 renter seeds in `fixtures/evaluation/` (ten per city, four in Austin; clocks in `fixtures/evaluation/clocks.json`). The public records they share are listed once in `fixtures/evaluation/listing-catalog.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Listings (`listings`) | yes | yes | `zillow-rentals-pages`, https://www.zillow.com/chicago-il/rentals/ and the same page of the other ten cities | 3,809 listings on 78 pages | 5,145 distinct (each city's catalog in all of its seeds) | 0 / 3,397 / 1,748 / 0 | |
| Tour slots (`slots`) | yes | yes | | | 12,038 distinct | 0 / 0 / 0 / 12,038 | A listing page offers tour times only inside its request form, which was not used |
| Landlords (`landlords`) | yes | no | `zillow-rentals-pages` | building names of the listings | 1,228 | 0 / 1,217 / 0 / 11 | "The landlord" stands in where a listing publishes no building name |
| Building facts (`buildings`) | yes | no | `zillow-rentals-pages` | 30 buildings on 30 listing pages | 30 | 0 / 30 / 0 / 0 | Parking, utilities, pet terms, office hours, bike score, schools and nearby places are the page's own. A special offer (13 buildings) is restated in our own words. School ratings and floor plan drawings are left out because they belong to others |
| Agents (`agents`) | yes | no | | | 0 | 0 / 0 / 0 / 0 | The saved pages name no agent, and none is invented |
| Tours | no | no | | | 636 | 0 / 0 / 0 / 636 | A renter's own bookings |
| Applications | no | no | | | 300 | 0 / 0 / 0 / 300 | A renter's own applications and the landlord's decisions |
| Fees (`ledger`) | no | no | | | 41 | 0 / 0 / 0 / 41 | A renter's own fees and credits |
| Lease templates | no | no | | | 98 | 0 / 0 / 0 / 98 | Lease wording inside a tenancy |
| Leases | no | no | | | 139 | 0 / 0 / 0 / 139 | A renter's own lease |
| Renewal offers | no | no | | | 21 | 0 / 0 / 0 / 21 | A landlord's offer to one tenant |
| Landlord offers | no | no | | | 42 | 0 / 0 / 0 / 42 | A landlord's offer to one tenant |
| Notices to vacate | no | no | | | 11 | 0 / 0 / 0 / 11 | A tenant's own notice |
| Saved homes (`favorites`) | no | no | | | 888 | 0 / 0 / 0 / 888 | A renter's own saved homes |
| Messages | no | no | | | 782 | 0 / 0 / 0 / 782 | A renter's own conversation with a landlord |
| Saved searches | no | no | | | 344 | 0 / 0 / 0 / 344 | A renter's own searches |
| Notifications | no | no | | | 1,842 | 0 / 0 / 0 / 1,842 | Sent to one renter |

The private counts are rows summed over the 104 seeds; they are checked in the 14 `real-data-accounts-*.json` manifests, one per renter story or number, because the seeds of one city repeat its listings. Tour slots are public in Lintel but nothing was collected for them, so they are labelled `synthetic` with their reason in `labels.json` and are not in a real-data manifest. Landlord records only repeat a listing's building name, so they are labelled but not a manifest kind of their own.

Every collected listing is `mixed`, not `real`: Zillow does not show the documents an application needs, and shows a posting date only on single-home cards (590 of the listings kept, on 155 different days), so those values are Lintel's own and named in the listing's label. Everything else is the page's value or null. Results cards omit bathrooms, pets, lease terms, fees and the move-in date for most homes, so those stay null: of the 3,397 listings, 181 have an application fee, 123 a deposit, 265 a pet policy, 264 a move-in date, 265 a list of amenities, 113 an administration fee and 857 a bathroom count. The `filled` listings are the market's earlier months: for each month from January 2025 to November 2026, 12 real listings per city (5 in the seeds of `scripts/renters.cjs`) are listed again under a new ID with the rent scaled back 3% a year and without a unit, phone or link, then leased before the clock. Their labels name the listing they are based on.

Local collection, per record kind (written by `collect_stats.py` into `real-data.json`):

- `listings`: 3,809 listings from 78 raw files, 659,914,848 bytes, all `zillow-rentals-pages`. A listing page gives one listing per unit row (268 on 30 pages); a results card gives one listing per bedroom count with a published starting rent, or per single home (3,541 on 48 pages). 707 carry the posting date a card showed. SHA-256 of the sorted file list with sizes: `7725c8242acfcc030ff495c927ebcfaa6388ca77890c43d590bb265b1e67f244`.

What is on the collector's machine beside what the App carries:

| City | Pages saved | Bytes | Listings collected | Listings in the App | With a published posting date |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chicago | 18 | 133,665,545 | 620 | 580 | 118 |
| Austin | 18 | 153,067,390 | 788 | 632 | 77 |
| Philadelphia | 18 | 139,930,419 | 601 | 559 | 113 |
| New York | 3 | 26,489,254 | 208 | 197 | 45 |
| Los Angeles | 3 | 28,857,613 | 186 | 185 | 51 |
| Houston | 3 | 31,079,344 | 243 | 159 | 17 |
| Phoenix | 3 | 29,121,313 | 229 | 228 | 36 |
| San Antonio | 3 | 29,454,796 | 271 | 203 | 4 |
| San Diego | 3 | 28,451,949 | 218 | 216 | 44 |
| Dallas | 3 | 30,460,747 | 235 | 232 | 34 |
| San Jose | 3 | 29,336,478 | 210 | 206 | 51 |
| Total | 78 | 659,914,848 | 3,809 | 3,397 | 590 |

The other 2,807 listings read "Listing date: not published" in the App and sort after the dated ones. Their `listed_date_published` is false; `listed_at` still holds the time Lintel first saw them, because alerts for saved searches need one.

I saved every page by hand as MHTML from my own browser: pages 1 to 5 of the rentals search in each city, each scrolled so all 41 cards loaded; 10 listing pages per city across the price range; and, on 22 December, the first page of houses, of townhomes and of homes with five or more bedrooms in each city; and, on 31 December, results pages 1 and 2 and the first page of houses in each of the other eight cities. For 76 of the 78 pages a browser assistant (Claude in Chrome) opened, filtered and scrolled the page in my signed-in Chrome, one page at a time, and I then saved it; I opened the first results page of Chicago and of Austin myself. Earlier versions of this file said that no script requested a page, which left that out. No bot check was bypassed. The raw pages and the parsed file stay on my machine.

Public details: building names, addresses, map positions, phone numbers and page links are published business facts, so they are kept as published and declared in `public_fields`. No agent, resident or account detail was collected, so there are no non-public values to search for (`identifying_fields` is empty); the checker's built-in scan for emails, phones and links still covers every other field. Zillow's descriptions are not used. Its photographs load only on the collector's machine (`scripts/local-photos.py`) and none is committed; the 268 listings from listing pages have a short description written from the facts, the others none.

Neighborhoods come from each city's public boundary file (the boundary sources in `contribution/dataset.json`; Dallas uses its neighborhood associations and, outside them, its council districts): a card's map position is placed in a boundary, and a listing page's by its results card. For 7 listings the neighborhood is matched by building name, street or ZIP code. 119 cards lie outside every boundary (47 in Austin, 39 in Houston, 32 in San Antonio, 1 in San Jose, whose files do not cover every address Zillow lists under the city) and are left out. Up to 0.6.0 the position single-home cards publish was missed: 29 listings now have theirs, 18 of them with a corrected neighborhood, and 28 homes left out before are in.

How the seed was chosen from the local collection: every listing that could be read and placed and was posted before its city's clock, 3,397 of the 3,809 collected. A results card for a building that also has a saved listing page is used through the listing page only, a card repeating another card's address is used once, and a bedroom count shown without a rent is left out, as are 47 cards posted after the clock, 18 without a published address and one whose rent is per bed. Each city's whole catalog and market history is in each of its renter seeds, so search, filters and the map see the full set. (0.4.0 held 1,056: its build step kept too few of the bedroom rows a card shows.)

The product's own count beside Lintel's, for the same query:

| Query | Chicago: Zillow / Lintel | Austin: Zillow / Lintel | Philadelphia: Zillow / Lintel |
| --- | ---: | ---: | ---: |
| All rentals | 15,344 / 580 | 23,715 / 632 | 14,321 / 559 |
| Houses | 649 / 46 | 1,432 / 43 | 1,259 / 41 |
| Townhomes | 112 / 36 | 355 / 37 | 1,465 / 35 |
| 5 or more bedrooms | 119 / 35 | 261 / 30 | 360 / 41 |

The first row was read on 16 December, the others on 22 December. For the other eight cities, from the page titles on 31 December:

| City | All rentals: Zillow / Lintel | Houses: Zillow / Lintel |
| --- | ---: | ---: |
| New York | 12,962 / 197 | 316 / 33 |
| Los Angeles | 31,057 / 185 | 3,449 / 39 |
| Houston | 32,097 / 159 | 4,971 / 33 |
| Phoenix | 14,489 / 228 | 1,688 / 45 |
| San Antonio | 18,007 / 203 | 4,077 / 27 |
| San Diego | 11,617 / 216 | 1,359 / 39 |
| Dallas | 17,228 / 232 | 1,244 / 44 |
| San Jose | 2,171 / 206 | 183 / 39 |

Each seed also holds filled listings of earlier months, all leased before the clock: 276 in the first twelve seeds, 115 in the others.

Known limits of the eight newer cities: only results pages were saved there, so no listing has published fees, a pet policy, a move-in date, lease terms or a phone; the saved pages show 155 different real posting dates in all, not one for every day of the two years; and the Census water files end a few miles offshore, so the sea on the New York, Los Angeles and San Diego maps stops at a straight edge.

Advisory notes from `check_real_data.py` list the neighborhoods with fewer than 5 listings (the boundary files are fine-grained) and the bedroom counts with fewer than 5; see [`real-data-report.md`](real-data-report.md).
