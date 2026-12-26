# Captures / pictures

Game pictures: 116 of the 300 games show an openly licensed photo of
the same game (box, components or play) from Wikimedia Commons /
Flickr under CC0 / CC BY / CC BY-SA, on the library row and the detail
page with a credit. The unlicensed box art removed on 2026-12-15 does
not ship. Every game on the featured page, in a seeded confirmed or
checked-in reservation, an active session or the waiting list has a
photo, as do 44 of the 50 most popular games; the other 184 games
were searched title by title on Wikimedia Commons and Flickr on
2026-12-17 and have a per-title entry in
`assets/picture-search-log.json` (queries, candidate counts, top
candidates, and why no result could be used), so those rows show no
picture rather than a wrong or drawn one. Each entry in
`assets/pictures-manifest.json` records source URL, source page,
author, licence, licence basis, collection date, dimensions, bytes,
SHA-256 and the on-page credit; `scripts/verify-pictures.py` checks
them all, including the coverage above.

Cafe pictures: 3 openly licensed Wikimedia Commons photographs of
Snakes & Lattes (CC BY 2.0 / CC BY-SA 4.0), credited in the manifest and
in the GUI; they replaced the 12 unlicensed cafe/menu photos collected
earlier. GUI screenshots from the control sweep are in
`evidence/validation/shots/`; reference/candidate layout pictures are in
`evidence/layout/shots-ref/` and `shots-app/`, including the declared
library page screenshot (`declared-library-page.jpg`).
