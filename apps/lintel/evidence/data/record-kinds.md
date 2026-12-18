# Record kinds: Lintel, mirroring Zillow Rentals

Collected: 16 December 2026, 20:43, to 17 December 2026, 01:05 New York time, from my own browser session. Seeds: the 12 renter seeds in `fixtures/evaluation/` (four per city: Chicago, Austin, Philadelphia; clocks in `fixtures/evaluation/clocks.json`). The public records they share are listed once in `fixtures/evaluation/listing-catalog.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Listings (`listings`) | yes | yes | `zillow-rentals-pages`, https://www.zillow.com/chicago-il/rentals/ and the Austin and Philadelphia equivalents | 1,202 listings on 45 pages | 1,884 distinct (each city's catalog in its four seeds) | 0 / 1,056 / 828 / 0 | |
| Tour slots (`slots`) | yes | yes | | | 4,596 distinct | 0 / 0 / 0 / 4,596 | A listing page offers tour times only inside its request form, which was not used |
| Landlords (`landlords`) | yes | no | | | 72 | 0 / 0 / 0 / 72 | Invented to anonymise the listings; a listing page names a building, not its owner |
| Agents (`agents`) | yes | no | | | 52 | 0 / 0 / 0 / 52 | Invented; the saved pages name no agent |
| Tours | no | no | | | 72 | 0 / 0 / 0 / 72 | A renter's own bookings |
| Applications | no | no | | | 51 | 0 / 0 / 0 / 51 | A renter's own applications and the landlord's decisions |
| Fees (`ledger`) | no | no | | | 25 | 0 / 0 / 0 / 25 | A renter's own fees |
| Lease templates | no | no | | | 12 | 0 / 0 / 0 / 12 | Lease wording inside a tenancy |
| Leases | no | no | | | 15 | 0 / 0 / 0 / 15 | A renter's own lease |
| Renewal offers | no | no | | | 3 | 0 / 0 / 0 / 3 | A landlord's offer to one tenant |
| Notices to vacate | no | no | | | 3 | 0 / 0 / 0 / 3 | A tenant's own notice |
| Saved searches | no | no | | | 12 | 0 / 0 / 0 / 12 | A renter's own searches |
| Notifications | no | no | | | 326 | 0 / 0 / 0 / 326 | Sent to one renter |

The private counts are rows summed over the 12 seeds; they are checked in `real-data-accounts.json`. Landlords, agents and tour slots are public in Lintel but nothing was collected for them, so they are labelled `synthetic` with their reasons in `labels.json` and are not in the real-data manifest.

Every collected listing is `mixed`, not `real`: a results card does not show its posting date (except 58 single-unit cards) or the documents an application needs, so those fields are filled and named in the listing's label. Results cards also omit bathrooms, pets, lease terms, fees and the move-in date; for those listings these are filled from the same city's listing pages, picked by a hash of the listing so the choice is fixed. The `filled` listings are the market's earlier months: for each month from January 2025 to November 2026, 12 real listings per city are listed again under a new ID with the rent scaled back 3% a year, then leased within 21 to 50 days. Their labels name the listing they are based on.

Local collection, per record kind (written by `collect_stats.py` into `real-data.json`):

- `listings`: 1,202 listings from 45 raw files, 334,945,201 bytes, all `zillow-rentals-pages`. A listing page gives one listing per unit row (268 on 30 pages); a results card gives one listing per bedroom count with a published starting rent (934 on 15 pages). By month: 1,157 counted in the collection month, and 45 by the posting date a card showed, from October 2024 to November 2026. SHA-256 of the sorted file list with sizes: `62da989b0e3bb4b5bccf301935bf99b0ccbfe9a22923e681dc202300a2168c30`.

The pages were saved by hand as MHTML from a normal browser session: pages 1 to 5 of the rentals search in each city, each scrolled so all 41 cards loaded, and 10 listing pages per city across the price range. No script requested a page. The raw pages, the parsed file and the anonymiser stay on my machine, because the anonymiser holds the real-to-invented mapping of names and addresses. Publishing it would undo the anonymisation.

Anonymisation: building, landlord and agent names are invented and checked so that no real name appears as a whole word; each address keeps the real neighborhood but moves to another street in it (or another block of the same street) with a street number that no collected address has; descriptions are written from the facts; no URL, phone number, Zillow ID or photo is kept. The leak scan searched the seed files for 2,412 real names, addresses, phone numbers, URLs and listing IDs and found none. A building whose only name is its neighborhood or street (7 of them, such as "Lake View") is not searched by that name, because the seed keeps neighborhoods and streets on purpose.

Neighborhoods come from each city's public boundary file (`chicago-neighborhoods`, `austin-planning-areas`, `philadelphia-neighborhoods`): a card's map position is placed in a boundary; a card without one is matched by building name, street or ZIP code. 54 cards could not be placed and are left out.

How the seed was chosen from the local collection: every listing that could be read and placed, 1,056 of the 1,202 collected. A results card for a building that also has a saved listing page is used through the listing page only, a card repeating another card's address is used once, and a bedroom count shown without a rent is left out. Each city's whole catalog and market history is in each of its four renter seeds, so search, filters and the map see the full set.

The product's own count for the same query, from the first results page of each city: 15,344 rentals in Chicago, 23,715 in Austin and 14,321 in Philadelphia. The seed holds 587, 705 and 592 listings per city, the first five results pages and 10 listing pages of each.

Advisory notes from `check_real_data.py`: 61 neighborhoods have fewer than 5 listings (the boundary files are fine-grained, with 45 to 68 neighborhoods in use per city), and 5-bedroom listings number 3.
