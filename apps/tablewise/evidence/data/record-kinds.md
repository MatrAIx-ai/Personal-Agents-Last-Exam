# Tablewise record kinds

OpenTable, Los Angeles. The evaluation window runs from January 2025 through December 2026. All month boundaries use America/Los_Angeles. The table labels `fixtures/evaluation.json` at 2027-01-01T00:00:00-08:00. The last column counts the same kinds in `fixtures/minimal.json`.

| Kind | Public | Time-sensitive | Source | Local | Evaluation | Real / mixed / filled / synthetic | Reason for simulation | Default |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: |
| venues | yes | no | opentable, opentable-search | 236 | 236 | 0 / 236 / 0 / 0 | Local party limits and terms | 236 |
| slots | yes | yes | opentable-search, authored | 258 | 988 | 0 / 234 / 0 / 754 | No observed sitting for this service. Local test inventory only. | 898 |
| grants | no | no | authored | — | 1 | 0 / 0 / 0 / 1 | Local authorization limits | 1 |
| holds | no | no | authored | — | 0 | 0 / 0 / 0 / 0 | Diner's temporary seat claims | 0 |
| previews | no | no | authored | — | 0 | 0 / 0 / 0 / 0 | Diner's booking estimates | 0 |
| reservations | no | no | authored | — | 96 | 0 / 0 / 0 / 96 | Diner's bookings and nested changes | 6 |
| receipts | no | no | authored | — | 216 | 0 / 0 / 0 / 216 | Generated receipts for those bookings | 12 |
| inquiries | no | no | authored | — | 0 | 0 / 0 / 0 / 0 | Private event requests | 0 |
| quotes | no | no | authored | — | 0 | 0 / 0 / 0 / 0 | Individual event proposals | 0 |
| refunds | no | no | authored | — | 24 | 0 / 0 / 0 / 24 | Diner's repayment events | 0 |
| notices | no | no | authored | — | 0 | 0 / 0 / 0 / 0 | Diner's outbound messages | 0 |
| history | no | no | authored | — | 0 | 0 / 0 / 0 / 0 | Diner's past visits | 21 |

## What the counts mean

Retain all 236 distinct Los Angeles listings in the archive. Keep the 55 profiles with published addresses and restaurant links first. The 181 remaining cards have names, cuisines and neighborhoods but no verified street address or profile URL. Preserve unknown values. Match the December 8 search by exact business name, cuisine and neighborhood. Keep different locations of a chain separate.

The local index contains 71 files (3,868,261 bytes). The [source manifest](../../fixtures/source-manifest.json) gives every URL, size and SHA-256. The [skill manifest](real-data.json) counts one primary page per parsed row. Secondary pages can supply menu items, contacts, ratings and reviews. Their digests remain in `listing.source_hashes`.

The [viewport](../layout/shots/reference-search.jpg) reports **667** restaurants for December 8 at 7 pm, party of two. The separate [full-page capture](../../../../docs/validation/tablewise-review/reference/opentable-search.jpg) reports **751** for that query. The visible 50 cards contain 234 time buttons. Tablewise has 234 of those times at **50** matching restaurants. The other profiles have no verified availability for that search. Neither product total is a count of captured records.

Each dated `listing.search_card` stores its own ratings and counts. The 50 cards include 49 booking totals, 12 badges and 49 bonus-point labels. Umaya's booking total is absent. The later mobile captures and the desktop viewport are outside this transcription. See the [snapshot notes](../../PROVENANCE.md).

The December 16 archive at 19:30 for two reports 194 open restaurants. Its 24 visible cards each reported no online availability. These negative observations count toward the local total only. They do not establish that a restaurant was sold out. There is no public sitting sample for four or eight, or for any other evening.

The [default seed](../../fixtures/minimal.json) at 2026-11-24T09:00:00-08:00 uses the same businesses. It labels earlier profile views `filled` and excludes reviews on or after the clock. The recorded time buttons are replayed as a scenario. The product does not disclose capacity or release rules. The 2025–26 private history and other service schedules are synthetic. The [default labels](default-labels.json) are separate from the evaluation labels to avoid double-counting shared IDs.

## Attributes attached to listings

Counts below describe fields inside the venue records. The report never counts them as extra restaurants. Each dated rating has an editorial summary. No reviewer names or quotations are included. The earlier Javier’s aggregate and category scores become visible on December 8.

The archive contains 230 paired ratings and counts. Seven counts are explicitly zero. Six full profiles lack a pair. The price filter has 80 sourced values and 156 unknowns. The [source notes](../../PROVENANCE.md) describe the separate observations for Leona’s and Katsumura.

| Field | Venues | Evaluation facts | Default facts |
| --- | ---: | ---: | ---: |
| address | 55 | 55 | 55 |
| phone | 53 | 53 | 53 |
| website | 54 | 54 | 54 |
| lat | 24 | 24 | 24 |
| photo_url | 24 | 24 | 24 |
| stars | 230 | 230 | 230 |
| rating_snapshot | 1 | 1 | 0 |
| band | 80 | 80 | 80 |
| booked | 207 | 207 | 207 |
| menu | 23 | 1367 | 1367 |
| dishes | 21 | 57 | 57 |
| experiences | 21 | 50 | 50 |
| offers | 5 | 7 | 7 |
| private_rooms | 26 | 83 | 83 |
| reviews | 6 | 13 | 9 |

## Filter coverage

Directory columns cover all parsed profile and area cards. The last two columns compare the December 8 search for two on the same visible sample, using each venue once even if it offers several times. OpenTable displayed 50 cards on the first page. Full per-filter totals across all pages are unknown. Price-band codes 2, 3 and 4 represent up to $30, $31–50 and $50 or more, respectively. An em dash indicates no records for that value.

| Filter | Value | Local directory | Seed | Under five in seed | OpenTable first page | Matching seed results |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| neighborhood | Alhambra | 1 | 1 | yes | — | — |
| neighborhood | Artesia | 1 | 1 | yes | — | — |
| neighborhood | Arts District | 5 | 5 |  | 1 | 1 |
| neighborhood | Atwater Village | 1 | 1 | yes | — | — |
| neighborhood | Beverly / Fairfax / La Brea / Third St. | 6 | 6 |  | 1 | 1 |
| neighborhood | Beverly Hills | 12 | 12 |  | — | — |
| neighborhood | Brentwood | 4 | 4 | yes | — | — |
| neighborhood | Burbank | 3 | 3 | yes | 1 | 1 |
| neighborhood | Calabasas | 1 | 1 | yes | — | — |
| neighborhood | Central Los Angeles | 6 | 6 |  | — | — |
| neighborhood | Century City | 7 | 7 |  | 2 | 2 |
| neighborhood | Culver City | 7 | 7 |  | — | — |
| neighborhood | Downtown | 50 | 50 |  | 29 | 29 |
| neighborhood | Eagle Rock | 1 | 1 | yes | — | — |
| neighborhood | East Hollywood | 4 | 4 | yes | 3 | 3 |
| neighborhood | Echo Park | 3 | 3 | yes | 1 | 1 |
| neighborhood | El Segundo | 1 | 1 | yes | — | — |
| neighborhood | Encino | 1 | 1 | yes | — | — |
| neighborhood | Flower District | 1 | 1 | yes | — | — |
| neighborhood | Glassell Park | 1 | 1 | yes | — | — |
| neighborhood | Glendale | 5 | 5 |  | — | — |
| neighborhood | Hermosa Beach | 2 | 2 | yes | — | — |
| neighborhood | Hollywood | 32 | 32 |  | 4 | 4 |
| neighborhood | Hollywood Hills | 1 | 1 | yes | — | — |
| neighborhood | Koreatown | 8 | 8 |  | 3 | 3 |
| neighborhood | Long Beach | 2 | 2 | yes | — | — |
| neighborhood | Malibu | 1 | 1 | yes | — | — |
| neighborhood | Manhattan Beach | 2 | 2 | yes | — | — |
| neighborhood | Mid-City | 3 | 3 | yes | — | — |
| neighborhood | Montrose | 1 | 1 | yes | — | — |
| neighborhood | Northeast Los Angeles | 1 | 1 | yes | — | — |
| neighborhood | Pasadena | 2 | 2 | yes | — | — |
| neighborhood | Santa Monica | 5 | 5 |  | — | — |
| neighborhood | Sawtelle | 2 | 2 | yes | — | — |
| neighborhood | Sherman Oaks | 4 | 4 | yes | — | — |
| neighborhood | Silver Lake | 6 | 6 |  | 2 | 2 |
| neighborhood | South Los Angeles | 4 | 4 | yes | 1 | 1 |
| neighborhood | Studio City | 4 | 4 | yes | — | — |
| neighborhood | Toluca Lake | 1 | 1 | yes | — | — |
| neighborhood | Venice | 2 | 2 | yes | — | — |
| neighborhood | View Park | 1 | 1 | yes | — | — |
| neighborhood | West Covina | 1 | 1 | yes | — | — |
| neighborhood | West Hollywood | 19 | 19 |  | 1 | 1 |
| neighborhood | West Los Angeles | 6 | 6 |  | — | — |
| neighborhood | Westlake | 1 | 1 | yes | 1 | 1 |
| neighborhood | Westwood | 2 | 2 | yes | — | — |
| neighborhood | Whittier | 1 | 1 | yes | — | — |
| neighborhood | Woodland Hills | 1 | 1 | yes | — | — |
| cuisine | African | 1 | 1 | yes | — | — |
| cuisine | American | 23 | 23 |  | 4 | 4 |
| cuisine | Argentinean | 2 | 2 | yes | — | — |
| cuisine | Asian | 4 | 4 | yes | 1 | 1 |
| cuisine | Bar / Lounge / Bottle Service | 1 | 1 | yes | — | — |
| cuisine | Brazilian | 1 | 1 | yes | 1 | 1 |
| cuisine | Brazilian Steakhouse | 2 | 2 | yes | 2 | 2 |
| cuisine | Breakfast | 3 | 3 | yes | — | — |
| cuisine | Café | 1 | 1 | yes | — | — |
| cuisine | Californian | 21 | 21 |  | 2 | 2 |
| cuisine | Central African | 1 | 1 | yes | 1 | 1 |
| cuisine | Chinese | 2 | 2 | yes | — | — |
| cuisine | Cocktail Bar | 1 | 1 | yes | — | — |
| cuisine | Contemporary American | 10 | 10 |  | 3 | 3 |
| cuisine | Contemporary Asian | 2 | 2 | yes | — | — |
| cuisine | Contemporary French | 1 | 1 | yes | — | — |
| cuisine | Contemporary Korean | 1 | 1 | yes | — | — |
| cuisine | Contemporary Mexican | 1 | 1 | yes | — | — |
| cuisine | European | 1 | 1 | yes | — | — |
| cuisine | French | 6 | 6 |  | 1 | 1 |
| cuisine | French / Japanese | 2 | 2 | yes | 1 | 1 |
| cuisine | French American | 1 | 1 | yes | 1 | 1 |
| cuisine | Indian | 3 | 3 | yes | — | — |
| cuisine | Indonesian | 1 | 1 | yes | — | — |
| cuisine | International | 1 | 1 | yes | — | — |
| cuisine | Italian | 42 | 42 |  | 10 | 10 |
| cuisine | Izakaya | 1 | 1 | yes | 1 | 1 |
| cuisine | Japanese | 17 | 17 |  | 6 | 6 |
| cuisine | Korean | 2 | 2 | yes | 1 | 1 |
| cuisine | Latin American | 1 | 1 | yes | — | — |
| cuisine | Lounge | 2 | 2 | yes | — | — |
| cuisine | Mediterranean | 10 | 10 |  | 2 | 2 |
| cuisine | Mexican | 15 | 15 |  | 3 | 3 |
| cuisine | Middle Eastern | 3 | 3 | yes | 2 | 2 |
| cuisine | Modern European | 1 | 1 | yes | — | — |
| cuisine | Moroccan | 1 | 1 | yes | — | — |
| cuisine | Oyster Bar | 1 | 1 | yes | 1 | 1 |
| cuisine | Persian | 3 | 3 | yes | — | — |
| cuisine | Peruvian | 1 | 1 | yes | — | — |
| cuisine | Pizzeria | 3 | 3 | yes | — | — |
| cuisine | Polish | 1 | 1 | yes | — | — |
| cuisine | Prime Rib | 1 | 1 | yes | — | — |
| cuisine | Seafood | 4 | 4 | yes | — | — |
| cuisine | Soul food | 1 | 1 | yes | 1 | 1 |
| cuisine | Southeast Asian | 1 | 1 | yes | 1 | 1 |
| cuisine | Spanish | 4 | 4 | yes | — | — |
| cuisine | Sports Bar | 2 | 2 | yes | — | — |
| cuisine | Steak | 1 | 1 | yes | — | — |
| cuisine | Steakhouse | 12 | 12 |  | 4 | 4 |
| cuisine | Sushi | 6 | 6 |  | — | — |
| cuisine | Tapas / Small Plates | 1 | 1 | yes | — | — |
| cuisine | Thai | 3 | 3 | yes | — | — |
| cuisine | Unspecified | 1 | 1 | yes | 1 | 1 |
| cuisine | Wine Bar | 2 | 2 | yes | — | — |
| band | 2 | 14 | 14 |  | 8 | 8 |
| band | 3 | 52 | 52 |  | 35 | 35 |
| band | 4 | 14 | 14 |  | 7 | 7 |
| band | unknown | 156 | 156 |  | — | — |

## Interpretation

Single-market coverage, small filter groups and low public schedule shares remain gaps. The available captures favor Downtown and Hollywood. Price bands are unknown on 156 area cards. The skill reports these gaps even when the evidence checks pass. [Source and reproduction notes](../../PROVENANCE.md) document the collection boundaries.
