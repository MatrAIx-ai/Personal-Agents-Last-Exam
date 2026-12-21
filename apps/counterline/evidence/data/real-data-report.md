# Real data: counterline mirroring a provider's customer-service desk (fictional providers Larchmont Card Services and Kestrel Fiber)

Collected sources (dataset.json): none

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| help_articles | 2025-05 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2025-08 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2025-09 | 0 | 0 | 0 | 2 | real+mixed 0% REVIEW |
| help_articles | 2025-10 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2025-11 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2026-01 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2026-02 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2026-03 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2026-04 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2026-05 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| help_articles | 2026-06 | 0 | 0 | 0 | 1 | real+mixed 0% REVIEW |
| offer_catalog | all | 0 | 0 | 0 | 12 | private |
| cases | all | 0 | 0 | 0 | 112 | private |
| offers | all | 0 | 0 | 0 | 49 | private |
| commitments | all | 0 | 0 | 0 | 42 | private |
| confirmations | all | 0 | 0 | 0 | 42 | private |
| outbox | all | 0 | 0 | 0 | 0 | private |

## Seed clocks

- datasets/card-issuer/seed.json: 2026-12-31T23:59:00-05:00
- datasets/internet-provider/seed.json: 2026-12-31T23:59:00-05:00

## Review notes (advisory)

- help_articles: 11 months below 80% real (2025-05 to 2026-06)

## Evidence checks

FAIL

- help_articles: no collection date for its sources in dataset.json
- help_articles: no local collection statistics in the manifest
