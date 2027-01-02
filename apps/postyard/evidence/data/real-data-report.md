# Real data: postyard mirroring DEV and Mastodon

Collected sources (dataset.json): kubernetes-blog (2026-12-09), go-blog (2026-12-09), rust-blog (2026-12-09), wikimedia-hard-disk (?)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| posts | 2025-01 | 8 | 0 | 0 | 2 | real+mixed+filled 80% |
| posts | 2025-02 | 13 | 0 | 0 | 1 | real+mixed+filled 93% |
| posts | 2025-03 | 20 | 0 | 0 | 3 | real+mixed+filled 87% |
| posts | 2025-04 | 17 | 0 | 0 | 1 | real+mixed+filled 94% |
| posts | 2025-05 | 21 | 0 | 0 | 3 | real+mixed+filled 88% |
| posts | 2025-06 | 16 | 0 | 0 | 2 | real+mixed+filled 89% |
| posts | 2025-07 | 10 | 0 | 0 | 1 | real+mixed+filled 91% |
| posts | 2025-08 | 15 | 0 | 0 | 2 | real+mixed+filled 88% |
| posts | 2025-09 | 32 | 0 | 0 | 3 | real+mixed+filled 91% |
| posts | 2025-10 | 14 | 0 | 0 | 1 | real+mixed+filled 93% |
| posts | 2025-11 | 16 | 0 | 0 | 3 | real+mixed+filled 84% |
| posts | 2025-12 | 24 | 0 | 0 | 1 | real+mixed+filled 96% |
| posts | 2026-01 | 21 | 0 | 0 | 2 | real+mixed+filled 91% |
| posts | 2026-02 | 15 | 0 | 0 | 1 | real+mixed+filled 94% |
| posts | 2026-03 | 17 | 0 | 0 | 1 | real+mixed+filled 94% |
| posts | 2026-04 | 17 | 0 | 0 | 0 | real+mixed+filled 100% |
| posts | 2026-05 | 22 | 0 | 0 | 1 | real+mixed+filled 96% |
| posts | 2026-06 | 14 | 0 | 0 | 3 | real+mixed+filled 82% |
| posts | 2026-07 | 20 | 0 | 0 | 1 | real+mixed+filled 95% |
| posts | 2026-08 | 23 | 0 | 0 | 1 | real+mixed+filled 96% |
| posts | 2026-09 | 28 | 0 | 0 | 0 | real+mixed+filled 100% |
| posts | 2026-10 | 20 | 0 | 0 | 1 | real+mixed+filled 95% |
| posts | 2026-11 | 11 | 0 | 0 | 1 | real+mixed+filled 92% |
| posts | 2026-12 | 2 | 0 | 0 | 1 | real+mixed 67% REVIEW |
| notes | all | 0 | 0 | 0 | 150 | private |
| accounts | all | 0 | 0 | 0 | 50 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| posts | 416 | 416 | 416 | 5 MB | 2025-01 8, 2025-02 13, 2025-03 20, 2025-04 17, 2025-05 21, 2025-06 16, 2025-07 10, 2025-08 15, 2025-09 32, 2025-10 14, 2025-11 16, 2025-12 24, 2026-01 21, 2026-02 15, 2026-03 17, 2026-04 17, 2026-05 22, 2026-06 14, 2026-07 20, 2026-08 23, 2026-09 28, 2026-10 20, 2026-11 11, 2026-12 2 | 452 | 108.7% |

## Seed clocks

- examples/dataset/later-2026/seed.json: 2026-12-31T18:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- posts: ac-2003:p150, ac-2002:p33, ac-2001:p158

## Review notes (advisory)

- posts: 1 month below 80% real (2026-12)

## Evidence checks

FAIL

- leak scan: 2889 links outside example/test hosts (e.g. examples/dataset/later-2026/seed.json:accounts[47].links[0]; examples/dataset/later-2026/seed.json:accounts[47].bio; examples/dataset/later-2026/seed.json:accounts[48].links[0])
- leak scan: 9 phone numbers outside 555-01xx (e.g. examples/dataset/later-2026/seed.json:posts[6].revisions[0].body; examples/dataset/later-2026/seed.json:posts[69].revisions[0].body; examples/dataset/later-2026/seed.json:posts[111].revisions[0].body)
- leak scan: 9 email addresses outside example/test domains (e.g. examples/dataset/later-2026/seed.json:posts[145].revisions[0].body; examples/dataset/later-2026/seed.json:posts[145].revisions[0].body; examples/dataset/later-2026/seed.json:posts[176].revisions[0].body)
