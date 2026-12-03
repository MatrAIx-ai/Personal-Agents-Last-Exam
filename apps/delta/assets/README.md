# Delta package assets

This directory holds the package's binary assets (see `app.json` resources
and `contribution/assets.catalog.json`):

- `hero.jpg` — the search-page hero photograph of the standalone Delta
  mirror Space's reference client (a Delta jet parked at the gate at
  sunset), 1600 × 900 JPEG, 137,127 bytes,
  sha256 `9f04dedc0ae5aa71499db28cc4fc7b19b94c7d6e4c893678b750e293b7ead5ef`.
  It is a package-surface asset (catalog subjects empty, access rule
  `app_surface`); no business record owns it.

No other assets ship with v1: the flight snapshot, airport list, and fee
table are JSON reference data under `src/data/`, and the reference GUI
lives under `gui/`.
