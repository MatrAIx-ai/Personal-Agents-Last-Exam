# Record kinds: CutRoom, mirroring YouTube Studio & Frame.io

Collected: N/A for records (approved synthetic scope); pictures from Wikimedia Commons on 2026-12-14 and 2026-12-16. Seed: `datasets/history/seed.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/Los_Angeles`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| projects | yes (released episodes) | no | `synthetic` | 0 | 51 | 0 / 0 / 0 / 51 | Approved synthetic scope ("All records and media are synthetic", "No external collection"). Drafts, review notes, guest releases and A/B results are private to the studio account. |
| library | yes (production-music catalogues are public) | no | `synthetic` | 0 | 39 | 0 / 0 / 0 / 39 | Approved synthetic scope. Track titles, tempos, moods and licence terms are invented; B-roll and transcripts are the studio's own. |

Local collection: none. No page was collected for records, so there are no raw files, pages or by-month counts to report.

How the seed was chosen: all records are authored by `scripts/build.cjs` and `scripts/build-history.cjs` (seeded and deterministic). Projects by visibility: public 39, unlisted 2, private 10.

The product's own count for the same query: not applicable; the channel is invented.

Pictures (the only real material): 48 Wikimedia Commons photographs used as thumbnails and keyframes (MCP assets, `evidence/photos-manifest.json`) and 33 Content-page frames for episodes without a thumbnail (local GUI files in `gui/frames/`, `evidence/frames-manifest.json`).

Advisory notes and exceptions: `check_real_data.py` reports that both public kinds have no collection date and no local collection statistics. That is expected for this App: the approved proposal rules out external collection, so the honest values are zero collected and all synthetic. The full-window coverage is in `evidence/coverage.md`.
