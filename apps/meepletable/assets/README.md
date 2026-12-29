# Assets

- `pictures-manifest.json` — every shipped picture: the 3 cafe
  photographs under `gui/public/pictures/cafe/` and 116 game photographs
  under `gui/public/pictures/games/`. Each entry records file, source
  URL, source page, author, licence, licence basis, collection date,
  dimensions, bytes, SHA-256 and the credit shown on the page. Verify
  with `scripts/verify-pictures.py` (it checks CC0/CC BY/CC BY-SA
  licensing, credits, bytes/SHA-256, manifest/catalog agreement, orphan
  files and the coverage below).
- `picture-search-log.json` — a per-title search log for every one of
  the 184 games without a shipped photograph: the Wikimedia Commons
  and Flickr queries run on 2026-12-17, how many candidates each
  returned, the top candidates, and why no result could be used.
- `ui/logo.png` — authored dice logo, the one `header.logo` route binding
  the contribution validator permits (every GUI route asset slot must be
  `header.logo`, reviewer-only audience, `#example` entrypoint); it is the
  only asset in `contribution/assets.catalog.json`. `gui/public/favicon.ico`
  is the same logo at icon sizes.

Licence status:

- **Cafe photographs (3): openly licensed.** Wikimedia Commons photographs
  of Snakes & Lattes under CC BY 2.0 / CC BY-SA 4.0, with author, licence
  URL and source page in the manifest and a credit line shown in the GUI.
- **Game photographs (116 of 300): openly licensed.** Photos of the same
  games (box, components or play) from Wikimedia Commons and Flickr
  under CC0 / CC BY / CC BY-SA, collected 2026-12-16 to 2026-12-18
  (the Trouble photo was replaced on 2026-12-18 with a CC BY 2.0
  Flickr photo of the Pop-O-Matic game by Nico Paix, after the
  previous photo turned out to show a Battleship carrier),
  each visually checked against the game, with source, author and
  licence in the manifest and a credit on the library row (image title)
  and detail page (caption). Coverage: every game on the featured page
  (the first 25 in catalogue order) and every game in a seeded
  confirmed or checked-in reservation, an active session or the
  waiting list has a photo — the seeded visible records draw their
  games from the pictured pool, as real café bookings skew to featured
  titles, while historical completed/cancelled records still span the
  full catalogue — and 44 of the 50 most popular games (the first 50
  in catalogue order) have one. The six from that 50 without a photo
  (Decrypto, Secret Hitler, Canvas, Gizmos, 10 Days In Africa and
  1775 Rebellion) and the other 178 unpictured games each have a
  per-title entry in `picture-search-log.json`: they were searched on
  Wikimedia Commons and Flickr (licence-filtered to CC0/CC BY/CC BY-SA)
  and the candidates returned show a different subject with the same
  name, a diagram or screenshot, or people with no game components
  visible, so those games show no picture rather than a wrong or drawn
  one. The unlicensed box art removed on 2026-12-15 does not ship in
  any form.
- No generated pictures are shipped.
