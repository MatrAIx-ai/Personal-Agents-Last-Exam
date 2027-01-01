# Real data: lintel mirroring Zillow Rentals

Collected sources (dataset.json): zillow-rentals-pages (2026-12-16), chicago-neighborhoods (2026-12-17), austin-planning-areas (2026-12-17), philadelphia-neighborhoods (2026-12-17), new-york-nta (2026-12-31), los-angeles-neighborhoods (2026-12-31), houston-super-neighborhoods (2026-12-31), phoenix-villages (2026-12-31), san-antonio-subareas (2026-12-31), san-diego-community-plans (2026-12-31), dallas-neighborhoods (2026-12-31), san-jose-neighborhoods (2026-12-31), census-tiger-roads (2026-12-21), wikimedia-commons-photos (2026-12-21)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| listings | 2024-09 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| listings | 2024-10 | 0 | 1 | 0 | 0 | real+mixed+filled 100% |
| listings | 2025-01 | 0 | 0 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-02 | 0 | 0 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-03 | 0 | 1 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-04 | 0 | 1 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-05 | 0 | 2 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-06 | 0 | 2 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-07 | 0 | 0 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-08 | 0 | 0 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-09 | 0 | 0 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-10 | 0 | 2 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-11 | 0 | 1 | 50 | 0 | real+mixed+filled 100% |
| listings | 2025-12 | 0 | 1 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-01 | 0 | 2 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-02 | 0 | 2 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-03 | 0 | 3 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-04 | 0 | 3 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-05 | 0 | 3 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-06 | 0 | 4 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-07 | 0 | 7 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-08 | 0 | 16 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-09 | 0 | 25 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-10 | 0 | 226 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-11 | 0 | 1308 | 50 | 0 | real+mixed+filled 100% |
| listings | 2026-12 | 0 | 1152 | 0 | 0 | real+mixed 100% |
| tours | all | 0 | 0 | 0 | 60 | private |
| applications | all | 0 | 0 | 0 | 30 | private |
| ledger | all | 0 | 0 | 0 | 1 | private |
| leases | all | 0 | 0 | 0 | 10 | private |
| lease_templates | all | 0 | 0 | 0 | 10 | private |
| renewals | all | 0 | 0 | 0 | 10 | private |
| saved_searches | all | 0 | 0 | 0 | 30 | private |
| notifications | all | 0 | 0 | 0 | 166 | private |
| favorites | all | 0 | 0 | 0 | 60 | private |
| messages | all | 0 | 0 | 0 | 60 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 3809 | 78 | 78 | 660 MB | 2024-09 3, 2024-10 1, 2025-03 1, 2025-04 1, 2025-05 2, 2025-06 2, 2025-10 2, 2025-11 1, 2025-12 1, 2026-01 2, 2026-02 2, 2026-03 4, 2026-04 4, 2026-05 3, 2026-06 6, 2026-07 8, 2026-08 27, 2026-09 37, 2026-10 73, 2026-11 172, 2026-12 3457 | 3915 | 102.8% |

## Seed clocks

- fixtures/evaluation/chi-10.json: 2026-12-17T09:00:00-06:00
- fixtures/evaluation/phl-10.json: 2026-12-17T09:00:00-05:00
- fixtures/evaluation/nyc-10.json: 2026-12-31T09:00:00-05:00
- fixtures/evaluation/lax-10.json: 2026-12-31T09:00:00-08:00
- fixtures/evaluation/hou-10.json: 2026-12-31T09:00:00-06:00
- fixtures/evaluation/phx-10.json: 2026-12-31T09:00:00-07:00
- fixtures/evaluation/sat-10.json: 2026-12-31T09:00:00-06:00
- fixtures/evaluation/sdg-10.json: 2026-12-31T09:00:00-08:00
- fixtures/evaluation/dal-10.json: 2026-12-31T09:00:00-06:00
- fixtures/evaluation/sjc-10.json: 2026-12-31T09:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-phl-0234, lst-lax-0006, lst-hou-0105

## Review notes (advisory)

- listings: 3915 in the seed against 183 on the product (San Jose, CA rentals, property type Houses, the count in the title of results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Hegewisch': 1, 'Humboldt Park': 1, 'West Pullman': 4, 'Roseland': 2, 'West Chatham': 4, 'Portage Park': 1, 'Sauganash,Forest Glen': 1, 'Irving Park': 3, 'East Village': 3, 'North Lawndale': 3, 'Ashburn': 3, 'Jefferson Park': 1, 'Bucktown': 2, 'West Ridge': 2, 'United Center': 2, 'Clearing': 2, 'North Center': 4, 'Calumet Heights': 1, 'Douglas': 4, 'Montclare': 3, 'Bridgeport': 2, 'Dunning': 3, 'Auburn Gresham': 3, 'Pullman': 1, 'Avondale': 2, 'Riverdale': 1, 'Englewood': 2, 'Oakland': 2, 'Woodlawn': 1, 'Chicago Lawn': 1, 'Washington Heights': 3, 'South Deering': 1, "O'Hare": 3, 'Printers Row': 2, 'Norwood Park': 1, 'Garfield Ridge': 1, 'New City': 2, 'Morgan Park': 2, 'Beverly': 1, 'Hermosa': 1, 'Blue Bell Hill': 1, 'Fox Chase': 2, 'Lower Moyamensing': 4, 'Torresdale': 4, 'Cedarbrook': 1, 'Graduate Hospital': 1, 'Stanton': 2, 'Germantown, Westside': 3, 'Fern Rock': 2, 'Southwest Schuylkill': 1, 'Point Breeze': 2, 'Riverfront': 4, 'Grays Ferry': 2, 'Wissinoming': 1, 'Paschall': 2, 'Feltonville': 1, 'Somerton': 1, 'Ogontz': 3, 'Roxborough Park': 2, 'Modena': 2, 'Wynnefield': 4, 'Navy Yard': 4, 'Haddington': 2, 'East Poplar': 3, 'Mayfair': 2, 'Parkwood Manor': 2, 'Strawberry Mansion': 1, 'West Parkside': 1, 'Wissahickon Hills': 2, 'Wister': 3, 'Morrell Park': 2, 'Tacony': 3, 'Upper Roxborough': 2, 'Germantown, Morton': 3, 'Franklinville': 1, 'Elmwood': 1, 'Frankford': 1, 'Cedar Park': 3, 'Glenwood': 1, 'Mount Airy, East': 4, 'Burholme': 2, 'Aston-Woodbridge': 1, 'West Powelton': 1, 'Germantown, East': 2, 'West Passyunk': 2, 'Harrowgate': 1, 'Pennsport': 1, 'Bella Vista': 1, 'Summerdale': 1, 'Winchester Park': 1, 'Olney': 2, 'Carroll Park': 1, 'Garden Court': 2, 'Hunting Park': 1, 'Astoria (North)-Ditmars-Steinway': 3, 'Fort Greene': 4, 'Rosedale': 2, 'Bayside': 2, 'Old Astoria-Hallets Point': 4, 'College Point': 1, 'East Elmhurst': 3, 'Far Rockaway-Bayswater': 4, 'Morningside Heights': 4, 'East New York (North)': 4, 'Clinton Hill': 3, 'Astoria (East)-Woodside (North)': 3, 'Wakefield-Woodlawn': 2, 'Oakland Gardens-Hollis Hills': 2, 'Upper East Side-Lenox Hill-Roosevelt Island': 4, 'Corona': 1, 'South Ozone Park': 4, 'Bushwick (West)': 1, 'Forest Hills': 3, 'Gramercy': 1, 'Auburndale': 1, 'Marine Park-Mill Basin-Bergen Beach': 2, 'Brooklyn Heights': 2, 'Jamaica': 1, 'Glendale': 1, 'Bedford Park': 1, 'St. Albans': 1, 'Richmond Hill': 1, 'Westerleigh-Castleton Corners': 2, 'Pomonok-Electchester-Hillcrest': 1, 'Norwood': 3, 'Springfield Gardens (South)-Brookville': 1, 'Rosebank-Shore Acres-Park Hill': 1, 'Woodhaven': 1, 'Parkchester': 1, 'Cypress Hills': 1, 'Eastchester-Edenwald-Baychester': 1, 'West New Brighton-Silver Lake-Grymes Hill': 1, 'Todt Hill-Emerson Hill-Lighthouse Hill-Manor Heights': 1, "Annadale-Huguenot-Prince's Bay-Woodrow": 1, 'Brighton Beach': 1, 'Harbor City': 3, 'Broadway-Manchester': 3, 'Brentwood': 2, 'Carthay': 3, 'Koreatown': 3, 'Silver Lake': 3, 'Mar Vista': 2, 'Sawtelle': 2, 'Elysian Valley': 4, 'Hollywood Hills West': 3, 'Granada Hills': 4, 'West Los Angeles': 2, 'Pico-Union': 3, 'Montecito Heights': 1, 'Encino': 3, 'Reseda': 4, 'Pacific Palisades': 1, 'Mission Hills': 3, 'Adams-Normandie': 2, 'Century City': 2, 'Los Feliz': 3, 'Woodland Hills': 3, 'Hancock Park': 2, 'Harbor Gateway': 2, 'Lake View Terrace': 1, 'Toluca Lake': 1, 'Winnetka': 1, 'West Adams': 1, 'Lake Balboa': 2, 'Studio City': 1, 'Watts': 1, 'West Hills': 2, 'Playa Vista': 2, 'Sun Valley': 1, 'Sylmar': 1, 'Fairfax': 1, 'Cheviot Hills': 1, 'Panorama City': 1, 'Sunland': 1, 'Lazybrook / Timbergrove': 4, 'Greater Ost / South Union': 2, 'Northside/Northline': 4, 'University Place': 4, 'Museum Park': 3, 'Langwood': 2, 'East Little York / Homestead': 3, 'Lake Houston': 4, 'South Main': 3, 'Trinity / Houston Gardens': 3, 'Astrodome Area': 2, 'South Park': 1, 'Washington Avenue Coalition / Memorial Park': 1, 'Braeburn': 1, 'Pecan Park': 1, 'Denver Harbor / Port Houston': 1, 'Alhambra': 4, 'Southeast': 4, 'Rolling Oaks': 4, 'Carmel Valley': 2, 'San Ysidro': 2, 'Ocean Beach': 2, 'Mid-City:Eastern Area': 4, 'Scripps Miramar Ranch': 2, 'Serra Mesa': 4, 'Military Facilities': 4, 'Navajo': 4, 'Tierrasanta': 1, 'Sabre Springs': 1, 'Otay Mesa-Nestor': 2, 'Pacific Beach': 1, 'Mission Beach': 1, 'La Jolla': 1, 'Mid-City:Normal Heights': 1, 'Torrey Pines': 1, 'Westmoreland Heights': 3, 'Rylie': 4, 'Zoo Creek Park': 2, 'Lochwood': 3, 'Pleasant Grove "A Community Striving to Thrive"': 3, 'Northern Hills': 3, 'Stevens Park Village': 2, 'Richardson and North Dallas Coalition Organization': 3, 'Lake Ridge Estates': 3, 'Rawlins-Hall Group': 3, 'Victory Gardens NA & CW': 2, 'Casa View Oaks Neighborhood Watch': 1, 'Kleberg': 4, 'Council District 5': 3, 'Casa View Crime Watch 1130': 1, 'Love Field West': 3, 'Kessler Heights': 3, 'Elm Thicket - Northpark': 1, 'Downtown Residents Council': 4, 'Forest Lakes Greenbelt': 2, 'Lake Highlands Estates': 1, 'Bexar Street Connection': 1, 'Council District 7': 1, 'Kings Highway Conservation District': 1, 'Kidd Springs': 1, 'Forest Court': 1, 'Edgewood': 1, 'Almaden Lake': 3, 'Steindorf-Doerr': 2, 'Valley Fair': 3, 'Starbird': 2, 'Las Plumas': 4, 'Silver Creek Country Club': 3, 'Virginia and Martha': 3, 'Warm Springs': 1, 'River Glen': 4, 'The Woods': 3, 'Fruitdale': 2, 'Carson and Meadows': 3, 'Blackford': 4, 'Park View': 4, 'Coyote and Senter': 3, 'Moreland West': 2, 'Gramercy and Alexander': 2, 'Cherrywood': 3, 'North Willow Glen': 3, 'Shasta/Hanchett Park': 3, 'Winchester Lynnhaven': 4, 'Checkers': 3, 'Downtown and SOFA': 2, 'Communications Hill': 1, 'Rosemary': 3, 'Dentwood': 2, 'San Jose Country Club': 3, 'Ballbach and SOFA': 3, 'Murdock': 2, 'Parma': 2, 'Olinder-McKinley': 2, 'Roundtable': 2, 'Delmas Park': 3, 'Alexian and Jackson': 3, 'YB Lucretia': 3, 'Piedmont': 2, 'East Foothills': 2, 'Santa Teresa': 4, 'Los Alamitos': 1, 'Richmond Menker': 2, 'Evergreen Valley High': 2, 'Civic Center': 1, 'Sheppard': 1, 'Japantown and Hensley': 3, 'Guadalupe Oak Grove': 1, 'Horace Mann and SJSU': 4, 'Monroe': 2, 'Burbank': 1, 'Wooster and East Ct and West Ct': 1, 'Warner Heights': 1, 'Reed': 1, 'Berryessa Crossing': 1, 'Tamien': 1, 'English Estates': 1, 'Steinbeck and Allen': 3, 'North Berryessa': 2, 'Glider': 1, 'Northside-Empire Gardens': 1, 'Flickinger': 1, 'Vinci Park': 1, 'Cahalan': 1, 'The Willows': 1, 'Foxchase and Oakridge': 1}

- listings: filter bedrooms has values with fewer than 5 records: {'9': 1, '8': 4}

## Evidence checks

PASS
