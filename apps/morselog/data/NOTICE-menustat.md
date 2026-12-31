# Notice: MenuStat (New York City)

The restaurant items of `catalog.json` whose IDs start with `rst-` are derived from **DOHMH MenuStat (Historical)**, dataset
`qgc5-ecnb` of NYC Open Data (https://data.cityofnewyork.us/d/qgc5-ecnb): the nutrition values that US restaurant chains
published in January 2017 and January 2018, collected by the New York City Department of Health and Mental Hygiene. Retrieved
from https://data.cityofnewyork.us/resource/qgc5-ecnb.csv on 2026-12-31 (65,219 rows).

NYC Open Data states: "Open Data belongs to all New Yorkers. There are no restrictions on the use of Open Data."
(https://www.nyc.gov/opendata/get-started/FAQs). The city's open data law lets it ask users to name the source and version
of a dataset and to describe any changes. The changes made here:

- a limited number of items for each chain, chosen by the rule in `tools/restaurant-foods.cjs`;
- values given per 100 g or per 100 ml where the table has a believable weight or volume of the item as served, rounded to 4
  significant digits, and per serving, as published, where it has none;
- names written out ("w/" as "with"), with the chain's usual spelling in front. The table's own name is kept as the source name.

Restaurants change their menus and recipes: today's values can differ. Chain and product names belong to their owners. Neither
they nor the City of New York endorse Morselog.
