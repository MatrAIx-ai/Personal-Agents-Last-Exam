# The places of the ten cities

Written by `node dev/places-check.cjs`: every town and every ZIP code within 25 miles of a city's forecast point, typed into the App's search as a person would type it, at the default clock (2026-12-17T20:00:00-07:00). A place counts when the search answers with that very town or ZIP code and the forecast point it opens, at most 50 miles away, has a forecast. The rows are in `places.json`.

| City | Towns | ZIP codes | Places in all | Forecast points that answer | Not found | Some of them |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| New York, NY | 456 | 505 | 961 | 4 | 0 | Brooklyn, NY; Fresh Meadows, NY; New Providence, NJ; South Valley Stream, NY |
| Los Angeles, CA | 144 | 279 | 423 | 3 | 0 | Long Beach, CA; Pico Rivera, CA; Temple City, CA; Sunland, CA |
| Chicago, IL | 201 | 201 | 402 | 4 | 0 | Naperville, IL; North Lawndale, IL; Bellwood, IL; Oak Brook, IL |
| Houston, TX | 38 | 131 | 169 | 4 | 0 | Pasadena, TX; South Houston, TX; Pinehurst, TX; Roman Forest, TX |
| Phoenix, AZ | 31 | 111 | 142 | 3 | 0 | Mesa, AZ; Deer Valley, AZ; Encanto, AZ; Youngtown, AZ |
| Philadelphia, PA | 183 | 239 | 422 | 3 | 0 | Camden, NJ; Pine Hill, NJ; Kingston Estates, NJ; Upland, PA |
| San Antonio, TX | 34 | 77 | 111 | 3 | 0 | New Braunfels, TX; Lackland Air Force Base, TX; Bulverde, TX; Northcliff, TX |
| San Diego, CA | 32 | 72 | 104 | 5 | 0 | Chula Vista, CA; Poway, CA; Lakeside, CA; Sorrento Valley, CA |
| Dallas, TX | 75 | 151 | 226 | 3 | 0 | Arlington, TX; Wylie, TX; Forney, TX; Hickory Creek, TX |
| San Jose, CA | 56 | 97 | 153 | 4 | 0 | Fremont, CA; Newark, CA; North Fair Oaks, CA; Felton, CA |

A forecast exists at the 76 forecast points the offices write matrices for; a town between them shows the nearest one, by name and with its distance, as weather.gov shows the nearest grid square.
