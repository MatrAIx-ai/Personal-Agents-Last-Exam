# The digital forecast beside weather.gov's own table

The hourly graph and the tabular forecast of a point show the values of the National Digital Forecast Database at the
grid cell under the point (`dev/ndfd.cjs`, source `ndfd`). To see that they are read as the weather service reads them,
the tabular forecasts of forecast.weather.gov were read for the same points and compared hour by hour.

- **When:** 30 December 2026, 20:32 in Phoenix (31 December, 03:32 UTC).
- **What:** the tabular forecast of each of the 76 forecast points (`FcstType=digital`), against the grid files in effect
  at the clock of the last seed, 31 December 2026 at 03:00 UTC, from `noaa-ndfd-pds`: the 2.5 km grid of the conterminous
  states, days 1 to 3.
- **How:** in every hour that the grid has: 39 hours a point, 2,964 in all.

At 72 of the 76 points, 2,808 hours:

| Element | Equal | Off by one | Hours | Why it differs |
| --- | ---: | ---: | ---: | --- |
| Sky cover (%) | 2,808 | 0 | 2,808 | — |
| Rain, thunder, snow, freezing rain, sleet (the page's words) | 2,808 | — | 2,808 | — |
| Temperature (°F) | 2,787 | 21 | 2,808 | rounding |
| Dewpoint (°F) | 2,783 | 25 | 2,808 | rounding |
| Surface wind (kt) | 2,754 | 54 | 2,808 | rounding |
| Gust (kt, or blank) | 2,685 | 8 | 2,808 | in 115 hours only one of the two prints a gust: the page leaves out small ones by rules that differ from office to office (New York's shows none of 19 knots, Chicago's shows one of 9), the App shows a gust from 16 knots on |
| Relative humidity (%) | 1,949 | 689 | 2,808 | the page works it out from temperature and dewpoint, the App prints the database's own field |

At the other four, Copper Mountain, Bellingham, Everett and Lancaster, the page reads the neighbouring cell of its own
grid; in the mountains and on the coast that is up to 4 °F, 4 % of sky or 3 knots of wind away.

**The chance of precipitation is another element.** The page prints one for the hour. The public archive has the chance for
twelve hours, so the App prints that, and its row says "12 hr".

**After the first 36 hours** the database has every third hour. The page fills the two between; the App leaves them out.
After the third day the App goes on with the hours of the forecast office's matrices, and says so under the graph and the table.

The page's words for the weather are those of the database one by one: definite and widespread rain are "Ocnl" in the
page's table, likely and numerous "Lkly", chance and scattered "Chc", slight chance and isolated "SChc". The App writes
"Def" for the first, as the page's graph does.
