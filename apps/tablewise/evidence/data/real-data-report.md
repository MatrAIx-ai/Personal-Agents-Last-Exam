# Real data: tablewise mirroring OpenTable

Collected sources (dataset.json): opentable (2026-12-16), opentable-search (2026-12-08), commons-photos (2026-12-28)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| venues | all | 0 | 236 | 0 | 0 | real+mixed 100% |
| slots | 2025-01 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-02 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-03 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-04 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-05 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-06 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-07 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-08 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-09 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-10 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-11 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2025-12 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-01 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-02 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-03 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-04 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-05 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-06 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-07 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-08 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-09 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-10 | 0 | 0 | 0 | 4 | real+mixed+filled 0% REVIEW |
| slots | 2026-11 | 0 | 0 | 0 | 646 | real+mixed+filled 0% REVIEW |
| slots | 2026-12 | 0 | 234 | 0 | 20 | real+mixed 92% |
| grants | all | 0 | 0 | 0 | 1 | private |
| holds | all | 0 | 0 | 0 | 0 | private |
| previews | all | 0 | 0 | 0 | 0 | private |
| reservations | all | 0 | 0 | 0 | 96 | private |
| receipts | all | 0 | 0 | 0 | 216 | private |
| inquiries | all | 0 | 0 | 0 | 0 | private |
| quotes | all | 0 | 0 | 0 | 0 | private |
| refunds | all | 0 | 0 | 0 | 24 | private |
| notices | all | 0 | 0 | 0 | 0 | private |
| history | all | 0 | 0 | 0 | 0 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| venues | 236 | 64 | 64 | 3 MB | 2026-12 236 | 236 | 100.0% |
| slots | 258 | 2 | 2 | 2 MB | 2026-12 258 | 988 | 382.9% |

## Distributions, local collection against the seed

- venues.cuisine (distance 0%): Italian 18%→18%, American 10%→10%, Californian 9%→9%, Japanese 7%→7%, Mexican 6%→6%, Steakhouse 5%→5%, Contemporary American 4%→4%, Mediterranean 4%→4%
- venues.neighborhood (distance 0%): Downtown 21%→21%, Hollywood 14%→14%, West Hollywood 8%→8%, Beverly Hills 5%→5%, Koreatown 3%→3%, Century City 3%→3%, Culver City 3%→3%, Beverly / Fairfax / La Brea / Third St. 3%→3%

## Seed clocks

- fixtures/evaluation.json: 2027-01-01T00:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- venues: venue-67, venue-188
- slots: observed-68-1830

## Review notes (advisory)

- venues: 236 in the seed against 667 on the product (Los Angeles, 2026-12-08, 19:00, party of two (viewport))

- venues: filter cuisine has values with fewer than 5 records: {'Middle Eastern': 3, 'Breakfast': 3, 'French American': 1, 'Southeast Asian': 1, 'Asian': 4, 'Izakaya': 1, 'Soul food': 1, 'Oyster Bar': 1, 'Pizzeria': 3, 'Sports Bar': 2, 'Contemporary Asian': 2, 'Persian': 3, 'Wine Bar': 2, 'Brazilian Steakhouse': 2, 'Korean': 2, 'Brazilian': 1, 'Central African': 1, 'Unspecified': 1, 'French / Japanese': 2, 'European': 1, 'Latin American': 1, 'Thai': 3, 'Indian': 3, 'Café': 1, 'Seafood': 4, 'Peruvian': 1, 'African': 1, 'Argentinean': 2, 'Contemporary Korean': 1, 'Prime Rib': 1, 'Chinese': 2, 'Modern European': 1, 'Tapas / Small Plates': 1, 'Moroccan': 1, 'Indonesian': 1, 'Spanish': 4, 'Polish': 1, 'Bar / Lounge / Bottle Service': 1, 'Contemporary Mexican': 1, 'Lounge': 2, 'Contemporary French': 1, 'International': 1, 'Cocktail Bar': 1, 'Steak': 1}

- venues: filter neighborhood has values with fewer than 5 records: {'Westlake': 1, 'East Hollywood': 4, 'Echo Park': 3, 'West Covina': 1, 'Venice': 2, 'Hollywood Hills': 1, 'Studio City': 4, 'View Park': 1, 'Burbank': 3, 'South Los Angeles': 4, 'Long Beach': 2, 'Toluca Lake': 1, 'Mid-City': 3, 'Sherman Oaks': 4, 'Hermosa Beach': 2, 'Montrose': 1, 'Brentwood': 4, 'Eagle Rock': 1, 'Glassell Park': 1, 'Sawtelle': 2, 'Artesia': 1, 'Atwater Village': 1, 'Alhambra': 1, 'Manhattan Beach': 2, 'Encino': 1, 'Flower District': 1, 'Whittier': 1, 'Westwood': 2, 'Pasadena': 2, 'Calabasas': 1, 'El Segundo': 1, 'Woodland Hills': 1, 'Northeast Los Angeles': 1, 'Malibu': 1}

- slots: 23 months below 80% real (2025-01 to 2026-11)

## Evidence checks

FAIL

- leak scan: 18 phone numbers outside 555-01xx (e.g. fixtures/evaluation.json:venues[33].listing.source_hashes[1]; fixtures/evaluation.json:venues[33].listing.page_sha256; fixtures/evaluation.json:venues[38].listing.source_hashes[1])
