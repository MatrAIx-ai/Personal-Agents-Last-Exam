# Notice: U.S. Census Bureau data

Source: **U.S. Census Bureau**, TIGER/Line® Shapefiles 2026, 2026 Gazetteer Files, the 2020 ZIP Code Tabulation Area
relationship files, the American Community Survey 2020-2024 (population, table B01003) and the Census Geocoder. The files and their SHA-256 values are in `tools/census-inputs.json`; the
addresses are in [PROVENANCE.md](PROVENANCE.md).

Visitwise uses them for `data/zcta.json` (ZIP code points, land area and Census place names), the ten base maps
`gui/src/geo/<city>.js` (county land, area water, roads, place labels), the city boundaries that decide which offices are
inside a city, the towns and some points of `data/places.json`, and the offices' map points in `data/catalog/`. The maps' geometry was clipped and simplified by
`tools/build-geo.cjs`; it is not the Census Bureau's original geometry.

Two other public-domain sources stand beside it: neighborhood names and points come from the Geographic Names Information
System of the U.S. Board on Geographic Names (U.S. Geological Survey), and Canada, Mexico with their main roads, and distant
lakes and towns on the maps are made with Natural Earth.

**TIGER/Line® is a registered trademark of the U.S. Census Bureau.** Visitwise is not a Census Bureau product and is
not endorsed by the Census Bureau. The name TIGER/Line is used here only to say where the map data comes from.

## Terms relied on

TIGER/Line 2026 Technical Documentation, Chapter 1
(https://www2.census.gov/geo/pdfs/maps-data/data/tiger/tgrshp2026/TGRSHP2026_TechDoc_Ch1.pdf), as quoted in the
approved proposal (`proposals/environment/visitwise.md`, line 105):

> §1.2: "Copyright protection is not available for any work of the United States Government (Title 17 U.S.C.,
> Section 105). Thus, you are free to reproduce census materials as you see fit. We would ask, however, that you
> cite the Census Bureau as the source."
>
> The 2026 TIGER/Line metadata adds that "acknowledgement must be given to the U.S. Census Bureau as the source".

§1.1 of the same document (read 2026-12-18) asks for this notice in any repackaging:

> "TIGER/Line® is a registered trademark of the Census Bureau. TIGER/Line cannot be used as or within the
> proprietary product names of any commercial product including or otherwise relevant to Census Bureau data and may
> only be used to refer to the nature of such a product. The Census Bureau requests that any repackaging of the
> TIGER/Line Shapefile data, documentation, and other files accompanying it for distribution include a conspicuously
> placed statement to this effect on the product's cover, the first page of the website, or elsewhere of comparable
> visibility."
