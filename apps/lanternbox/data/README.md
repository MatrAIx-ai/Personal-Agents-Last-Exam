# Lanternbox catalog data

The catalog is made of real films. This folder holds what was collected, what the dataset decides for itself, and the catalog built from the two.

| Path | What it is |
| :--- | :--- |
| `sources/wikidata/titles.json` | One Wikidata SPARQL response, unchanged, with its URL and retrieval time: name, year, directors, cast, genres, running time and copyright status of 43 titles. |
| `sources/wikipedia/extracts.json` | The introductions of 43 English Wikipedia articles, as the MediaWiki API returned them, with URL and retrieval time. |
| `sources/archive/items.json` | One record per Internet Archive item used (106): identifier, title, licence field, the video file a frame was taken from and its length. |
| `sources/archive/dates.json` | The day the Internet Archive published each of the 106 items (`publicdate`) and the day it was added, from each item's metadata response, with the SHA-256 of the response. Written by `../scripts/collect-dates.cjs`. Retrieved 11 December 2026. |
| `sources/netflix/plans.json` | Plan names, prices, video quality and the two price changes inside the window, recorded by hand from the Netflix Help Center page for the United States and two dated press reports, with the page addresses. Recorded 11 December 2026. |
| `catalog/editorial.json` | Hand-written: which titles are carried, their IDs, Lanternbox's maturity rating, genres added, the grouping of short films into series and seasons, two collection descriptions. |
| `catalog/pictures.json` | For each of the 112 pictures in `../gui/public/pics/`: the item, the video file, the second, the size and the SHA-256. |
| `catalog/catalog.json` | Built by `../scripts/build-catalog.cjs` from all of the above. Each title has its source pages, the basis of its rights and the origin of each field. |

Collected on 6 December 2026 (UTC). `node scripts/build-catalog.cjs --check` rebuilds `catalog.json` and verifies every picture.

## Licences

- **Wikidata** facts: CC0 1.0.
- **Wikipedia** text (each title's synopsis is the first sentences of its article): CC BY-SA 4.0, by the article's contributors; the article is linked from the title's `source.page`. The synopsis text stays under that licence.
- **Pictures**: one frame of each film. 39 titles are in the public domain in the United States (first published before 1931, a work of the United States government, or recorded as public domain by Wikidata). Six are under a Creative Commons Attribution licence: Big Buck Bunny, Elephants Dream, Sintel, Tears of Steel, Spring and Caminandes, © Blender Foundation. The App's Credits page shows the basis and the credit for each title.
- Everything else here (the editorial file, the scripts) is under the App's MIT licence.

Public-domain status is stated for the United States. Some of these films may still be protected elsewhere.
