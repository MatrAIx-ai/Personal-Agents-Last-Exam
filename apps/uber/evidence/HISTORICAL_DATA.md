# Evaluation data

The [geography index](../data/history/reference-anchors.json) records real public places and road networks from dated December 2026 OpenStreetMap snapshots. City collection manifests identify the extracts and hashes. OSRM derives static route lengths and travel times. USGS Topo images are display assets. Geography is fixed across the simulation and does not establish conditions on historical trip dates.

Private Uber account records are unavailable. Synthetic accounts protect rider privacy and allow exact reset. Each pilot contains 336 trips, 336 quotes and 312 receipts over 24 months. Across ten independent accounts this is 3,360 trips, 3,360 quotes and 3,120 receipts. The trip and receipt records are entirely synthetic. Fares and demand patterns are authored.

The unit is one distinct local calendar date with at least one trip created, including cancelled and unavailable requests. Convert each trip's `created_at` to its city timezone, take the date, and count the set across 2025 and 2026. The gap count is 730 minus that count. Every month has records. Per-city coverage reports include monthly breakdowns. Use the city-specific [generation and cutoff commands](../data/history/README.md) to reproduce the reports. Never sum local date counts into a single national rider history.

| Pilot and coverage | Zone | First date | Last date | Active dates | Gaps | Inputs |
| --- | --- | --- | --- | ---: | ---: | --- |
| [Chicago](../data/history/coverage.json) | America/Chicago | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/history/manifest.json) |
| [New York](../data/cities/new-york/history/coverage.json) | America/New_York | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/new-york/history/manifest.json) |
| [Los Angeles](../data/cities/los-angeles/history/coverage.json) | America/Los_Angeles | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/los-angeles/history/manifest.json) |
| [San Francisco](../data/cities/san-francisco/history/coverage.json) | America/Los_Angeles | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/san-francisco/history/manifest.json) |
| [Seattle](../data/cities/seattle/history/coverage.json) | America/Los_Angeles | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/seattle/history/manifest.json) |
| [Boston](../data/cities/boston/history/coverage.json) | America/New_York | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/boston/history/manifest.json) |
| [Washington, DC](../data/cities/washington-dc/history/coverage.json) | America/New_York | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/washington-dc/history/manifest.json) |
| [Miami](../data/cities/miami/history/coverage.json) | America/New_York | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/miami/history/manifest.json) |
| [Dallas](../data/cities/dallas/history/coverage.json) | America/Chicago | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/dallas/history/manifest.json) |
| [Atlanta](../data/cities/atlanta/history/coverage.json) | America/New_York | 2025-01-01 | 2026-12-30 | 312 | 418 | [Hashes](../data/cities/atlanta/history/manifest.json) |
