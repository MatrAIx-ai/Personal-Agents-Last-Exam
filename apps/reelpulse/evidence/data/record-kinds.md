# Record kinds: ReelPulse, mirroring Instagram Professional Dashboard & TikTok Studio

Collected: N/A for records (approved synthetic scope); pictures from Wikimedia Commons (`evidence/photos-manifest.json`). Seed: `datasets/history/seed.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/Los_Angeles`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| posts | yes (published posts) | no | `synthetic-posts` | 0 | 67 | 0 / 0 / 0 / 67 | Approved synthetic scope ("All records and media are synthetic", "No external collection"). Drafts and scheduled posts are also private to the account. |
| comments | yes (on published posts) | no | `synthetic-posts` | 0 | 281 | 0 / 0 / 0 / 281 | Approved synthetic scope. Follower comments, creator replies and spam are authored; spam uses invented handles, no links. Stored inside their posts, so `check_real_data.py` counts them with posts. |
| sponsors | no | no | `synthetic-private` | 0 | 9 | 0 / 0 / 0 / 9 | Private creator sponsorship briefs, embargoes and promo terms; platforms never publish them. |

Local collection: none. No page was collected for records, so there are no raw files, pages or by-month counts to report.

How the seed was chosen: all records are authored by `scripts/build-fixtures.cjs` and `scripts/build-history.cjs` (seeded and deterministic) from the series plan in `scripts/history-posts.json`. Posts by status: published 58, draft 6, scheduled 3.

The product's own count for the same query: not applicable; the account is invented.

Pictures (the only real material): 47 Wikimedia Commons photographs used as post media (MCP assets, `evidence/photos-manifest.json`).

Advisory notes and exceptions: `check_real_data.py` reports that the public posts kind has no collection date and no local collection statistics. That is expected for this App: the approved proposal rules out external collection, so the honest values are zero collected and all synthetic. The full-window coverage is in `evidence/coverage.md`.
