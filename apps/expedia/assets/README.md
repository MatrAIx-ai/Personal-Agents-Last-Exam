# Expedia package assets

This directory holds the package's binary assets (see `app.json`
resources and `contribution/assets.catalog.json`):

- `hero.jpg` — the search-page hero photograph of the standalone
  Expedia mirror Space's reference client, 1200 × 600 JPEG,
  222,656 bytes,
  sha256 `9bd962eae4c508deef7862791a32d80b99d5d475978fc869915c582bf4f78718`.
  It is a package-surface asset (catalog subjects empty, access rule
  `app_surface`); no business record owns it.

No other assets ship with v1: the hotel snapshot, property policies,
daily results lists, and Vrbo fee reference are JSON data under
`src/data/`, and the reference GUI lives under `gui/`.
