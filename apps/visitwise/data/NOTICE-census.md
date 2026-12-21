# Notice: U.S. Census Bureau data

Source: **U.S. Census Bureau**, TIGER/Line® Shapefiles 2026, 2026 Gazetteer Files and the 2020 ZIP Code
Tabulation Area relationship files. Files, dates and SHA-256 values are listed in [PROVENANCE.md](PROVENANCE.md).

Visitwise uses these files for `data/zcta.json` (ZCTA internal points, land area and Census place names),
`data/slices.json` and the base maps in `gui/src/geo/la-westside.js` (the v1 Westside slice: county land, area water,
ZCTA outlines, primary and secondary roads, place labels) and `gui/src/geo/la-county.js` (all of Los Angeles County
for the v2 seeds: county land, area water, primary and secondary roads, place labels). The geometry was clipped and simplified by `tools/build-geo.cjs`; it is not the
Census Bureau's original geometry.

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
