# Category Reference Parameters & Photo Provenance

This directory records the public, non-personal sources used to ground Cornerpost's November 15, 2026 synthetic baseline and the openly licensed real photographs used across listings and reviews.

## Why listings and reviews are synthetic

Per the approved proposal (`proposals/environment/cornerpost-local-reviews.md`) and maintainer approval on PR #66:

- Customer reviews are personal data and are never scraped from Yelp or other review platforms.
- Attaching synthetic evaluation storylines (such as a mid-2026 price-dispute spike, a burst of not-recommended reviews, or a temporary closure) to real businesses would misrepresent them.
- All 24 businesses, reviewer profiles, reviews, owner replies, questions, answers, listing changes, and user lists/notes/reports are **synthetic** and explicitly labeled as such in `dataset.json` and `evidence/data/`.

## Real public sources collected (2026-12-19)

1. **`category-params.json`** — Eight public non-personal reference pages collected on `2026-12-19T12:05:00-08:00` (raw HTML kept locally outside the repository, SHA-256 hashes recorded per source):
   - Yelp Fusion API public business category list (`https://docs.developer.yelp.com/docs/resources-categories`)
   - U.S. Census Bureau NAICS 2022 definitions for 484210 (Used Household and Office Goods Moving), 484121 (General Freight Trucking, Long-Distance), 238220 (Plumbing, Heating, and Air-Conditioning Contractors), 238210 (Electrical Contractors), 621493 (Freestanding Ambulatory Surgical and Emergency Centers / Urgent Care), and 621111 (Offices of Physicians)
   - OpenStreetMap Wiki `Key:opening_hours` format specification (`https://wiki.openstreetmap.org/wiki/Key:opening_hours`)
2. **`photos-manifest.json`** — 33 openly licensed real photographs (Public Domain, CC0, CC BY, CC BY-SA) downloaded from Wikimedia Commons on `2026-12-19T12:07:00-08:00` and visually inspected to ensure no identifiable faces or real business signage. Raw downloads stay locally outside the repository.
   - 33 resized listing/category photos (`800x533` JPEG, <= 184 KiB each) live in `gui/public/photos/` and are credited in the GUI from `gui/public/photos/credits.json`.
   - 20 resized review photo assets (`450x300` JPEG, <= 27 KiB each, 411.1 KiB total decoded) live in `assets/` and `data/assets/` and are served through Core's resource access via `cornerpost.reviews.photo.get`.

## Documented gaps

- No record-level listing or review data was scraped from yelp.com or any third-party review site (by design; see above).
- Public Yelp Help Center pages on `yelp-support.com` failed direct Python TLS verification on the collection host; public Yelp Fusion category documentation (`docs.developer.yelp.com`) and U.S. Census NAICS 2022 definitions were collected and hashed instead.
