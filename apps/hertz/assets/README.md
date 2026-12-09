# Hertz package assets

This directory holds the package's binary assets (see `app.json` resources
and `contribution/assets.catalog.json`):

- `hero.jpg` — 1024 × 575 JPEG, 52650 bytes,
  sha256 `b9a6c8128f5d8b9cb78b25bf526652bc1d507d73fd95b0bacbca09145cd0bb37`.
- `economy.jpg` — 900 × 600 JPEG, 50768 bytes,
  sha256 `e73742417de431997507fef641440ad3abc2ff6cfb300a0313b2b18b7ead71c0`.
- `midsize.jpg` — 825 × 543 JPEG, 38199 bytes,
  sha256 `252760a77e7569bdef22784bd5ec292accdecdaba8b0117d8cf62a113db75f96`.
- `standard.jpg` — 630 × 350 JPEG, 35839 bytes,
  sha256 `b07915db20c7aa010c0bada55c3ee59bf116c66e34093f5d3dbbff1b2754d8f5`.
- `fullsize.jpg` — 1024 × 410 JPEG, 50172 bytes,
  sha256 `05eeacc294477fc07eba1e7c5040a2425f533eea693517dd19917826f7af919e`.
- `suv-midsize.jpg` — 1024 × 512 JPEG, 48316 bytes,
  sha256 `545122e5cbf3aef412074d31f934fe3d92360abbbadec2b4a63bef6d071c15a7`.
- `suv-standard.jpg` — 1000 × 667 JPEG, 66690 bytes,
  sha256 `ccb073741d0e7758bd5a38727deafe0f03eef5aedbf681b6ea028f893c6af667`.
- `suv-large.jpg` — 800 × 600 JPEG, 79300 bytes,
  sha256 `335948caecdd4b75957b52349839740086e962bd1adcaeb3d8c00591149a54e7`.
- `minivan.jpg` — 980 × 653 JPEG, 63130 bytes,
  sha256 `bde533cd8f507b46eb79fd989736e80b523a9f882a35551ac77db2e3b2fba9dd`.

They are downscaled JPEG renditions (at most 1024 px wide, quality 72;
WebP sources converted to JPEG) of the standalone Hertz mirror reference
client's photographs, 485,064 bytes in total, and are package-surface
assets (catalog subjects empty, access rule `app_surface`); no business
record owns them. The originals remain in the standalone mirror package.

No other assets ship with v1: the rate snapshot, location, class, and
extras data are JSON reference data under `src/data/`, and the reference
GUI lives under `gui/`.
