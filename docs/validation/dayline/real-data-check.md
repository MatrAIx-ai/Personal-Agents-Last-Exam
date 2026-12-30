# Real data: dayline mirroring Google News

Collected sources (dataset.json): wikipedia-current-events (2026-12-14), nasa (2026-12-14), usgs (2026-12-11), federal-reserve (2026-12-29), global-voices (2026-12-29), wikinews (2026-12-29), gov-uk (2026-12-29)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| editions | 2025-01 | 0 | 12 | 0 | 32 | real+mixed+filled 27% REVIEW |
| editions | 2025-02 | 0 | 12 | 0 | 22 | real+mixed+filled 35% REVIEW |
| editions | 2025-03 | 0 | 13 | 0 | 27 | real+mixed+filled 32% REVIEW |
| editions | 2025-04 | 0 | 13 | 0 | 60 | real+mixed+filled 18% REVIEW |
| editions | 2025-05 | 0 | 12 | 0 | 47 | real+mixed+filled 20% REVIEW |
| editions | 2025-06 | 0 | 12 | 0 | 51 | real+mixed+filled 19% REVIEW |
| editions | 2025-07 | 0 | 11 | 0 | 50 | real+mixed+filled 18% REVIEW |
| editions | 2025-08 | 0 | 12 | 0 | 43 | real+mixed+filled 22% REVIEW |
| editions | 2025-09 | 0 | 12 | 0 | 50 | real+mixed+filled 19% REVIEW |
| editions | 2025-10 | 0 | 10 | 0 | 25 | real+mixed+filled 29% REVIEW |
| editions | 2025-11 | 0 | 12 | 0 | 18 | real+mixed+filled 40% REVIEW |
| editions | 2025-12 | 0 | 11 | 0 | 21 | real+mixed+filled 34% REVIEW |
| editions | 2026-01 | 0 | 13 | 0 | 25 | real+mixed+filled 34% REVIEW |
| editions | 2026-02 | 0 | 11 | 0 | 20 | real+mixed+filled 35% REVIEW |
| editions | 2026-03 | 0 | 12 | 0 | 26 | real+mixed+filled 32% REVIEW |
| editions | 2026-04 | 0 | 11 | 0 | 55 | real+mixed+filled 17% REVIEW |
| editions | 2026-05 | 0 | 9 | 0 | 48 | real+mixed+filled 16% REVIEW |
| editions | 2026-06 | 0 | 8 | 0 | 46 | real+mixed+filled 15% REVIEW |
| editions | 2026-07 | 0 | 9 | 0 | 65 | real+mixed+filled 12% REVIEW |
| editions | 2026-08 | 0 | 9 | 0 | 42 | real+mixed+filled 18% REVIEW |
| editions | 2026-09 | 0 | 9 | 0 | 41 | real+mixed+filled 18% REVIEW |
| editions | 2026-10 | 0 | 9 | 0 | 67 | real+mixed+filled 12% REVIEW |
| editions | 2026-11 | 0 | 8 | 0 | 21 | real+mixed+filled 28% REVIEW |
| editions | 2026-12 | 0 | 88 | 0 | 38 | real+mixed 70% REVIEW |
| stories | all | 0 | 300 | 0 | 416 | real+mixed 42% REVIEW |
| outlets | all | 0 | 7 | 0 | 6 | real+mixed 54% REVIEW |
| front_pages | all | 0 | 0 | 0 | 11 | real+mixed 0% REVIEW |
| reading_history | all | 0 | 0 | 0 | 362 | private |
| reading_list | all | 0 | 0 | 0 | 19 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| editions | 598 | - | - | - | 2025-01 18, 2025-02 27, 2025-03 29, 2025-04 51, 2025-05 45, 2025-06 26, 2025-07 22, 2025-08 19, 2025-09 20, 2025-10 16, 2025-11 22, 2025-12 27, 2026-01 23, 2026-02 21, 2026-03 26, 2026-04 16, 2026-05 11, 2026-06 12, 2026-07 14, 2026-08 12, 2026-09 12, 2026-10 13, 2026-11 14, 2026-12 102 | 1278 | 213.7% |

## Seed clocks

- data/real-news/seed.json: 2026-12-30T00:08:02Z
- data/evaluation/seed.json: 2026-10-14T07:00:00-07:00

## Examples: the saved page with personal data redacted beside the stored record

- editions: wikipedia-current-events-7244cb2c4d, wikipedia-current-events-b4c9c5b49b
- stories: wp-german-economic-crisis-2022-present-2025-02

## Review notes (advisory)

- editions: filter outlet_id has values with fewer than 5 records: {'nasa': 2}

- editions: 24 months below 80% real (2025-01 to 2026-12)

- stories: below 80% real across all its records

- outlets: below 80% real across all its records

- front_pages: below 80% real across all its records

## Evidence checks

FAIL

- editions: local collection lacks pages
- editions: local collection lacks raw_files
- editions: local collection lacks raw_bytes
- editions: local collection lacks raw_list_sha256
- editions: local source cdc is not a collected source in dataset.json
- editions: catalogue without the product's own count
- stories: no local collection statistics in the manifest
- outlets: no collection date for its sources in dataset.json
- outlets: no local collection statistics in the manifest
- front_pages: no collection date for its sources in dataset.json
- front_pages: no local collection statistics in the manifest
- outlets: 7 mixed records lack source_id or page_sha256 (e.g. wikipedia-current-events, nasa, usgs)
- editions: 2 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. wikipedia-current-events-7244cb2c4d, wikipedia-current-events-b4c9c5b49b)
- stories: 1 drawn examples lack their side-by-side picture in evidence/data/examples/ (e.g. wp-german-economic-crisis-2022-present-2025-02)
- leak scan: 170 phone numbers outside 555-01xx (e.g. data/real-news/seed.json:stories[259].story_id; data/real-news/seed.json:editions[0].source.attribution; data/real-news/seed.json:editions[1].source.attribution)
- leak scan: 700 links outside example/test hosts (e.g. data/real-news/seed.json:editions[0].source.cited[0].url; data/real-news/seed.json:editions[0].source.cited[1].url; data/real-news/seed.json:editions[0].source.image.licence_url)
