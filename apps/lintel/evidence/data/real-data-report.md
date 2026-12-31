# Real data: lintel mirroring Zillow Rentals

Collected sources (dataset.json): zillow-rentals-pages (2026-12-16), chicago-neighborhoods (2026-12-17), austin-planning-areas (2026-12-17), philadelphia-neighborhoods (2026-12-17), new-york-nta (2026-12-31), los-angeles-neighborhoods (2026-12-31), houston-super-neighborhoods (2026-12-31), phoenix-villages (2026-12-31), san-antonio-subareas (2026-12-31), san-diego-community-plans (2026-12-31), dallas-neighborhoods (2026-12-31), san-jose-neighborhoods (2026-12-31), census-tiger-roads (2026-12-21), wikimedia-commons-photos (2026-12-21)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| listings | 2024-09 | 0 | 3 | 0 | 0 | real+mixed+filled 100% |
| listings | 2024-10 | 0 | 1 | 0 | 0 | real+mixed+filled 100% |
| listings | 2025-01 | 0 | 0 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-02 | 0 | 0 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-03 | 0 | 1 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-04 | 0 | 1 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-05 | 0 | 2 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-06 | 0 | 2 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-07 | 0 | 0 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-08 | 0 | 0 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-09 | 0 | 0 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-10 | 0 | 2 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-11 | 0 | 1 | 76 | 0 | real+mixed+filled 100% |
| listings | 2025-12 | 0 | 1 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-01 | 0 | 2 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-02 | 0 | 2 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-03 | 0 | 3 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-04 | 0 | 3 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-05 | 0 | 3 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-06 | 0 | 4 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-07 | 0 | 8 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-08 | 0 | 25 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-09 | 0 | 32 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-10 | 0 | 355 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-11 | 0 | 1628 | 76 | 0 | real+mixed+filled 100% |
| listings | 2026-12 | 0 | 1318 | 0 | 0 | real+mixed 100% |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 3809 | 78 | 78 | 660 MB | 2024-09 3, 2024-10 1, 2025-03 1, 2025-04 1, 2025-05 2, 2025-06 2, 2025-10 2, 2025-11 1, 2025-12 1, 2026-01 2, 2026-02 2, 2026-03 4, 2026-04 4, 2026-05 3, 2026-06 6, 2026-07 8, 2026-08 27, 2026-09 37, 2026-10 73, 2026-11 172, 2026-12 3457 | 5145 | 135.1% |

## Seed clocks

- fixtures/evaluation/listing-catalog.json: 2026-12-31T09:00:00-05:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-chi-0350, lst-chi-0396, lst-aus-0025

## Review notes (advisory)

- listings: 5145 in the seed against 183 on the product (San Jose, CA rentals, property type Houses, the count in the title of results page 1)

- listings: filter neighborhood has values with fewer than 5 records: {'Barton Creek Mall': 4, 'East Congress': 3, 'Franklin Park': 4, 'Garrison Park': 1, 'Govalle': 3, 'Heritage Hills': 2, 'Mckinney': 4, 'Rmma': 3, 'South Brodie': 4, 'St. Edwards': 3, 'Wooten': 1, 'Central East Austin': 1, 'Galindo': 1, 'Harris Branch': 3, 'Lbj': 1, 'Old West Austin': 1, 'Parker Lane': 4, 'South Manchaca': 2, 'South River City': 1, 'West Austin Ng': 1, 'Westover Hills': 2, 'Windsor Road': 1, 'Avondale': 4, 'Bucktown': 4, 'Douglas': 4, 'Englewood': 3, 'Montclare': 3, 'North Center': 4, 'North Lawndale': 3, "O'Hare": 4, 'Printers Row': 3, 'United Center': 2, 'West Ridge': 3, 'Ashburn': 3, 'Auburn Gresham': 3, 'Beverly': 1, 'Bridgeport': 2, 'Calumet Heights': 1, 'Chicago Lawn': 1, 'Clearing': 2, 'Dunning': 3, 'East Village': 3, 'Garfield Ridge': 1, 'Hegewisch': 1, 'Hermosa': 1, 'Humboldt Park': 1, 'Irving Park': 3, 'Jefferson Park': 1, 'Morgan Park': 2, 'New City': 2, 'Norwood Park': 1, 'Oakland': 2, 'Portage Park': 1, 'Pullman': 1, 'Riverdale': 1, 'Roseland': 2, 'Sauganash,Forest Glen': 1, 'South Deering': 1, 'Washington Heights': 3, 'West Pullman': 4, 'Woodlawn': 1, 'Bexar Street Connection': 1, 'Casa View Crime Watch 1130': 1, 'Casa View Oaks Neighborhood Watch': 1, 'Council District 5': 3, 'Council District 7': 1, 'Downtown Residents Council': 4, 'Edgewood': 1, 'Elm Thicket - Northpark': 1, 'Forest Court': 1, 'Forest Lakes Greenbelt': 2, 'Kessler Heights': 3, 'Kidd Springs': 1, 'Kings Highway Conservation District': 1, 'Kleberg': 4, 'Lake Highlands Estates': 1, 'Lake Ridge Estates': 3, 'Lochwood': 3, 'Love Field West': 3, 'Northern Hills': 3, 'Pleasant Grove "A Community Striving to Thrive"': 3, 'Rawlins-Hall Group': 3, 'Richardson and North Dallas Coalition Organization': 3, 'Rylie': 4, 'Stevens Park Village': 2, 'Victory Gardens NA & CW': 2, 'Westmoreland Heights': 3, 'Zoo Creek Park': 2, 'Astrodome Area': 2, 'Braeburn': 1, 'Denver Harbor / Port Houston': 1, 'East Little York / Homestead': 3, 'Greater Ost / South Union': 2, 'Lake Houston': 4, 'Langwood': 2, 'Lazybrook / Timbergrove': 4, 'Museum Park': 3, 'Northside/Northline': 4, 'Pecan Park': 1, 'South Main': 3, 'South Park': 1, 'Trinity / Houston Gardens': 3, 'University Place': 4, 'Washington Avenue Coalition / Memorial Park': 1, 'Adams-Normandie': 2, 'Broadway-Manchester': 3, 'Carthay': 3, 'Century City': 2, 'Cheviot Hills': 1, 'Elysian Valley': 4, 'Encino': 3, 'Fairfax': 1, 'Granada Hills': 4, 'Hancock Park': 2, 'Harbor City': 3, 'Harbor Gateway': 2, 'Hollywood Hills West': 3, 'Koreatown': 3, 'Lake Balboa': 2, 'Lake View Terrace': 1, 'Los Feliz': 3, 'Mar Vista': 2, 'Mission Hills': 3, 'Montecito Heights': 1, 'Pacific Palisades': 1, 'Panorama City': 1, 'Pico-Union': 3, 'Playa Vista': 2, 'Reseda': 4, 'Sawtelle': 2, 'Silver Lake': 3, 'Studio City': 1, 'Sun Valley': 1, 'Sunland': 1, 'Sylmar': 1, 'Toluca Lake': 1, 'Watts': 1, 'West Adams': 1, 'West Hills': 2, 'West Los Angeles': 2, 'Winnetka': 1, 'Woodland Hills': 3, "Annadale-Huguenot-Prince's Bay-Woodrow": 1, 'Astoria (East)-Woodside (North)': 3, 'Astoria (North)-Ditmars-Steinway': 3, 'Auburndale': 1, 'Bayside': 2, 'Bedford Park': 1, 'Brighton Beach': 1, 'Brooklyn Heights': 2, 'Bushwick (West)': 1, 'Clinton Hill': 3, 'College Point': 1, 'Corona': 1, 'Cypress Hills': 1, 'East Elmhurst': 3, 'East New York (North)': 4, 'Eastchester-Edenwald-Baychester': 1, 'Far Rockaway-Bayswater': 4, 'Forest Hills': 3, 'Fort Greene': 4, 'Glendale': 1, 'Gramercy': 1, 'Jamaica': 1, 'Marine Park-Mill Basin-Bergen Beach': 2, 'Morningside Heights': 4, 'Norwood': 3, 'Oakland Gardens-Hollis Hills': 2, 'Old Astoria-Hallets Point': 4, 'Parkchester': 1, 'Pomonok-Electchester-Hillcrest': 1, 'Richmond Hill': 1, 'Rosebank-Shore Acres-Park Hill': 1, 'Rosedale': 2, 'South Ozone Park': 4, 'Springfield Gardens (South)-Brookville': 1, 'St. Albans': 1, 'Todt Hill-Emerson Hill-Lighthouse Hill-Manor Heights': 1, 'Upper East Side-Lenox Hill-Roosevelt Island': 4, 'Wakefield-Woodlawn': 2, 'West New Brighton-Silver Lake-Grymes Hill': 1, 'Westerleigh-Castleton Corners': 2, 'Woodhaven': 1, 'Burholme': 2, 'Somerton': 1, 'Fox Chase': 2, 'Garden Court': 2, 'Germantown, Morton': 3, 'Blue Bell Hill': 1, 'Germantown, Westside': 4, 'Harrowgate': 2, 'Modena': 2, 'Morrell Park': 4, 'Navy Yard': 4, 'Parkwood Manor': 3, 'Paschall': 4, 'Roxborough Park': 4, 'Strawberry Mansion': 2, 'Tacony': 4, 'Upper Roxborough': 2, 'West Parkside': 1, 'Wissahickon Hills': 3, 'Wister': 4, 'Wynnefield': 4, 'Aston-Woodbridge': 1, 'Bella Vista': 1, 'Carroll Park': 1, 'Cedar Park': 3, 'Cedarbrook': 1, 'Elmwood': 1, 'Feltonville': 1, 'Fern Rock': 2, 'Frankford': 1, 'Franklinville': 1, 'Germantown, East': 2, 'Glenwood': 1, 'Graduate Hospital': 1, 'Grays Ferry': 2, 'Haddington': 2, 'Hunting Park': 1, 'Ogontz': 3, 'Olney': 2, 'Pennsport': 1, 'Point Breeze': 2, 'Southwest Schuylkill': 1, 'Stanton': 2, 'Summerdale': 1, 'West Passyunk': 2, 'West Powelton': 1, 'Winchester Park': 1, 'Wissinoming': 1, 'Alhambra': 4, 'Rolling Oaks': 4, 'Carmel Valley': 2, 'La Jolla': 1, 'Mid-City:Eastern Area': 4, 'Mid-City:Normal Heights': 1, 'Military Facilities': 4, 'Mission Beach': 1, 'Navajo': 4, 'Ocean Beach': 2, 'Otay Mesa-Nestor': 2, 'Pacific Beach': 1, 'Sabre Springs': 1, 'San Ysidro': 2, 'Scripps Miramar Ranch': 2, 'Serra Mesa': 4, 'Tierrasanta': 1, 'Torrey Pines': 1, 'Alexian and Jackson': 3, 'Almaden Lake': 3, 'Ballbach and SOFA': 3, 'Berryessa Crossing': 1, 'Blackford': 4, 'Burbank': 1, 'Cahalan': 1, 'Carson and Meadows': 3, 'Checkers': 3, 'Cherrywood': 3, 'Civic Center': 1, 'Communications Hill': 1, 'Coyote and Senter': 3, 'Delmas Park': 3, 'Dentwood': 2, 'Downtown and SOFA': 2, 'East Foothills': 2, 'English Estates': 1, 'Evergreen Valley High': 2, 'Flickinger': 1, 'Foxchase and Oakridge': 1, 'Fruitdale': 2, 'Glider': 1, 'Gramercy and Alexander': 2, 'Guadalupe Oak Grove': 1, 'Horace Mann and SJSU': 4, 'Japantown and Hensley': 3, 'Las Plumas': 4, 'Los Alamitos': 1, 'Monroe': 2, 'Moreland West': 2, 'Murdock': 2, 'North Berryessa': 2, 'North Willow Glen': 3, 'Northside-Empire Gardens': 1, 'Olinder-McKinley': 2, 'Park View': 4, 'Parma': 2, 'Piedmont': 2, 'Reed': 1, 'Richmond Menker': 2, 'River Glen': 4, 'Rosemary': 3, 'Roundtable': 2, 'San Jose Country Club': 3, 'Santa Teresa': 4, 'Shasta/Hanchett Park': 3, 'Sheppard': 1, 'Silver Creek Country Club': 3, 'Starbird': 2, 'Steinbeck and Allen': 3, 'Steindorf-Doerr': 2, 'Tamien': 1, 'The Willows': 1, 'The Woods': 3, 'Valley Fair': 3, 'Vinci Park': 1, 'Virginia and Martha': 3, 'Warm Springs': 1, 'Warner Heights': 1, 'Winchester Lynnhaven': 4, 'Wooster and East Ct and West Ct': 1, 'YB Lucretia': 3}

- listings: filter bedrooms has values with fewer than 5 records: {'9': 2}

## Evidence checks

PASS
