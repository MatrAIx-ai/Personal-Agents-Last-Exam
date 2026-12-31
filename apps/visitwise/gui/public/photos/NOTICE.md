# Provider photos

Made for version 2 of Visitwise and unchanged since; `node tools/build-photos.cjs --check` compares them with the catalog.

- **What:** 25 provider portraits, `z<zocdoc id>.webp`, 140 x 140 px, WebP quality 72, 57.7 KiB in all.
- **Source:** Zocdoc provider portraits as published on the provider's Zocdoc profile or results-page listing, saved in the
  author's own browser session (pages saved 2026-12-18). Cropped to a square and resized; not otherwise altered.
- **Licence:** the portraits remain the property of the providers and Zocdoc. They are included as published listing
  photos for this benchmark's local GUI only, recorded in `evidence/data/real-data.json` (`pictures`). No other use is granted.
- **Tie to the catalog:** each provider's `photo` in `data/catalog/la.json` gives this file's byte count and SHA-256.
- **Tools:** ImageMagick 6.9.10-97 Q16 x86_64 2026-11-17; cwebp 1.6.0.
