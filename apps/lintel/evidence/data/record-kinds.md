# Record kinds: Lintel, mirroring Zillow Rentals

Collected: 16 December 2026, 20:43, to 17 December 2026, 01:05 New York time, from my own browser session. Seeds: the 12 renter seeds in `fixtures/evaluation/` (four per city: Chicago, Austin, Philadelphia; clocks in `fixtures/evaluation/clocks.json`). The public records they share are listed once in `fixtures/evaluation/listing-catalog.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Listings (`listings`) | yes | yes | `zillow-rentals-pages`, https://www.zillow.com/chicago-il/rentals/ and the Austin and Philadelphia equivalents | 1,619 listings on 45 pages | 2,268 distinct (each city's catalog in its four seeds) | 0 / 1,440 / 828 / 0 | |
| Tour slots (`slots`) | yes | yes | | | 5,364 distinct | 0 / 0 / 0 / 5,364 | A listing page offers tour times only inside its request form, which was not used |
| Landlords (`landlords`) | yes | no | `zillow-rentals-pages` | building names of the listings | 545 | 0 / 543 / 0 / 2 | "The landlord" stands in where a listing publishes no building name |
| Agents (`agents`) | yes | no | | | 0 | 0 / 0 / 0 / 0 | The saved pages name no agent, and none is invented |
| Tours | no | no | | | 78 | 0 / 0 / 0 / 78 | A renter's own bookings |
| Applications | no | no | | | 54 | 0 / 0 / 0 / 54 | A renter's own applications and the landlord's decisions |
| Fees (`ledger`) | no | no | | | 31 | 0 / 0 / 0 / 31 | A renter's own fees and credits |
| Lease templates | no | no | | | 12 | 0 / 0 / 0 / 12 | Lease wording inside a tenancy |
| Leases | no | no | | | 15 | 0 / 0 / 0 / 15 | A renter's own lease |
| Renewal offers | no | no | | | 3 | 0 / 0 / 0 / 3 | A landlord's offer to one tenant |
| Landlord offers | no | no | | | 12 | 0 / 0 / 0 / 12 | A landlord's offer to one tenant |
| Notices to vacate | no | no | | | 3 | 0 / 0 / 0 / 3 | A tenant's own notice |
| Saved searches | no | no | | | 12 | 0 / 0 / 0 / 12 | A renter's own searches |
| Notifications | no | no | | | 354 | 0 / 0 / 0 / 354 | Sent to one renter |

The private counts are rows summed over the 12 seeds; they are checked in the four `real-data-accounts-*.json` manifests, one per renter story. Tour slots are public in Lintel but nothing was collected for them, so they are labelled `synthetic` with their reason in `labels.json` and are not in a real-data manifest. Landlord records only repeat a listing's building name, so they are labelled but not a manifest kind of their own.

Every collected listing is `mixed`, not `real`: Zillow does not show the documents an application needs, and shows a posting date only on some single-unit cards (25 of the listings kept), so those values are Lintel's own and named in the listing's label. Everything else is the page's value or null. Results cards omit bathrooms, pets, lease terms, fees and the move-in date for most homes, so those stay null: of the 1,440 listings, 181 have an application fee, 123 a deposit, 265 a pet policy, 264 a move-in date, 265 a list of amenities, 113 an administration fee and 293 a bathroom count. The `filled` listings are the market's earlier months: for each month from January 2025 to November 2026, 12 real listings per city are listed again under a new ID with the rent scaled back 3% a year and without a unit, phone or link, then leased before the clock. Their labels name the listing they are based on.

Local collection, per record kind (written by `collect_stats.py` into `real-data.json`):

- `listings`: 1,619 listings from 45 raw files, 334,945,201 bytes, all `zillow-rentals-pages`. A listing page gives one listing per unit row (268 on 30 pages); a results card gives one listing per bedroom count with a published starting rent, or per single home (1,351 on 15 pages). 58 are counted by the posting date a card showed, from October 2024 on; the other 1,561 in the collection month. SHA-256 of the sorted file list with sizes: `62da989b0e3bb4b5bccf301935bf99b0ccbfe9a22923e681dc202300a2168c30`.

The pages were saved by hand as MHTML from a normal browser session: pages 1 to 5 of the rentals search in each city, each scrolled so all 41 cards loaded, and 10 listing pages per city across the price range. No script requested a page. The raw pages and the parsed file stay on my machine.

Public details: building names, addresses, map positions, phone numbers and page links are published business facts, so they are kept as published and declared in `public_fields`. No agent, resident or account detail was collected, so there are no non-public values to search for (`identifying_fields` is empty); the checker's built-in scan for emails, phones and links still covers every other field. Zillow's descriptions and photos are not used; the 268 listings from listing pages have a short description written from the facts, the others none.

Neighborhoods come from each city's public boundary file (`chicago-neighborhoods`, `austin-planning-areas`, `philadelphia-neighborhoods`): a card's map position is placed in a boundary; a card without one is matched by building name, street or ZIP code. 54 cards could not be placed and are left out.

How the seed was chosen from the local collection: every listing that could be read and placed, 1,440 of the 1,619 collected. A results card for a building that also has a saved listing page is used through the listing page only, a card repeating another card's address is used once, and a bedroom count shown without a rent is left out. Each city's whole catalog and market history is in each of its four renter seeds, so search, filters and the map see the full set. (0.4.0 held 1,056: its build step kept too few of the bedroom rows a card shows.)

The product's own count for the same query, from the first results page of each city: 15,344 rentals in Chicago, 23,715 in Austin and 14,321 in Philadelphia. The seed holds 738, 816 and 714 listings per city (276 of each are filled earlier months), the first five results pages and 10 listing pages of each.

Advisory notes from `check_real_data.py`: 56 neighborhoods have fewer than 5 listings (the boundary files are fine-grained, with 45 to 68 neighborhoods in use per city), and there is one 5-bedroom listing.
