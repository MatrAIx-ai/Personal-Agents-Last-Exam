# Category Reference Parameters & Photo Provenance

This directory records the public, non-personal reference sources used to ground Cornerpost's category taxonomy and the openly licensed real photographs used across listings and reviews.

## Why listings and reviews are synthetic

Per the approved proposal (`proposals/environment/cornerpost-local-reviews.md`) and maintainer approval on PR #66:

- Customer reviews are personal data and are never scraped from Yelp or other review platforms.
- Attaching synthetic evaluation storylines (such as a late-2026 price-dispute spike, a burst of not-recommended reviews, or a temporary closure) to real businesses would misrepresent them.
- All 24 businesses, reviewer profiles, reviews, owner replies, questions, answers, listing changes, and user lists/notes/reports are **synthetic** and explicitly labeled as such in `dataset.json` and `evidence/data/`.

## Category reference parameters (`category-params.json` — `mixed` provenance)

`category-params.json` combines **8 real public reference sources** with **explicitly labeled synthetic simulation defaults**:

- **Observed from real public sources (SHA-256 recorded, raw files kept locally outside the repository):**
  1. Yelp Fusion API public business category list (`https://docs.developer.yelp.com/docs/resources-categories`, collected `2026-12-19`) — verified category aliases (`movers`, `plumbing`, `electricians`, `roofing`, `hvac`, `handyman`, `contractors`, `urgent_care`, `physicians`, `dentists`, `physicaltherapy`, `optometrists`, `homeservices`, `health`).
  2. Six official U.S. Census Bureau NAICS 2022 JSON definition responses (`https://www.census.gov/naics/resources/model/dataHandler.php?input=<code>&year=2022`, collected `2026-12-21`) for codes `484210`, `484121`, `238220`, `238210`, `621493`, and `621111`, with each verified official title and description excerpt stored in `category-params.json`.
  3. OpenStreetMap Wiki `Key:opening_hours` (`https://wiki.openstreetmap.org/wiki/Key:opening_hours`, collected `2026-12-19`) — 24-hour `HH:MM-HH:MM` operating-hours format convention.
- **Filled-in synthetic simulation defaults (NOT claimed as observed from NAICS, Yelp category list, or OSM):**
  - `typical_price_tiers`, `typical_hours`, and `seasonal_peak_months` are author-selected simulation defaults (`"simulation_parameters_provenance": "synthetic"`).

## Openly licensed photographs (`photos-manifest.json` — `real` provenance)

- 33 openly licensed real photographs (Public Domain, CC0, CC BY, CC BY-SA) downloaded from Wikimedia Commons (`2026-12-19`, with 4 moving photos replaced on `2026-12-21` to remove moving-company, carrier and dealership signage; manufacturer badges and license plates on stock vehicles remain) and visually inspected for zero identifiable faces and zero real business signage. Raw downloads stay locally outside the repository.
- All 33 photographs are recorded in `data/dataset.json` and `contribution/dataset.json`, resized to `800x533` JPEG (`<= 184 KiB` each) in `gui/public/photos/`, and credited in the GUI from `gui/public/photos/credits.json`.
- 20 of those photographs are also resized to `450x300` JPEG (`<= 27 KiB` each, `422.7 KiB` total decoded) in `assets/` and `data/assets/` and served through Core resource access via `cornerpost.reviews.photo.get`.

## Documented gaps

- No record-level listing or review data was scraped from `yelp.com` or any third-party review site (by design; see above).
- Operating hours, price tiers, and seasonal peak weights in `category-params.json` are synthetic simulation parameters rather than observed business statistics.
