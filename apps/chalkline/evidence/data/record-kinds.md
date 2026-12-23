# Record kinds: Chalkline, mirroring Movement Climbing + Fitness (Portland)

Collected: 2026-12-17 (public pages, after the revised scope was agreed on the PR).
Seed: `dataset/seeds/gym-001.json`. Window: 2025-01-01 to 2026-12-31.
Counting timezone: America/Los_Angeles. Clock: 2026-11-15T09:00:00-08:00.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| gyms | yes | no | movement-portland-public | 1 | 1 | 0 / 1 / 0 / 0 | public business facts per #633 |
| plans | yes | no | movement-portland-public | 8 | 8 | 0 / 8 / 0 / 0 | seven priced products + trial |
| classes | yes | no | movement-portland-public | 10 | 10 | 0 / 10 / 0 / 0 | |
| walls | yes | no | movement-portland-public | 6 | 6 | 0 / 6 / 0 / 0 | |
| routes | yes | no | movement-portland-public | 278 current | 720 | 0 / 278 / 442 / 0 | retired sets filled, not published |
| competitions (calendar) | yes | yes | movement-portland-public | 17 records | 40 | 0 / 17 / 23 / 0 | competition history filled |
| memberships | no | no | | | 900 | 0 / 0 / 0 / 900 | members' own accounts |
| certifications | no | no | | | 700 | 0 / 0 / 0 / 700 | members' own records; classes are public |
| guest_passes | no | no | | | 900 | 0 / 0 / 0 / 900 | members' own passes; terms are in plans |
| sends | no | no | | | 3000 | 0 / 0 / 0 / 3000 | members' own send logs |
| registrations | no | no | | | 0 | 0 / 0 / 0 / 0 | created by workflows |
| notifications | no | no | | | 0 | 0 / 0 / 0 / 0 | generated at run time |

Local collection, per record kind: records by source and by month, pages, raw
files and total size, collection dates, and the SHA-256 of the sorted raw file
list are in `real-data.json`; the raw pages stay on the contributor's machine.

How the seed was chosen from the local collection: everything published was
kept (all classes, plans and October-December calendar records); the current route set is sized
to the published 149 rope + 129 boulder counts with generated colour/grade per
route. Member histories are fictional and concentrated on the focus member.

The product's own count for the same query: 149 rope routes and 129 bouldering
problems, 30,500 sq ft, 50 ft walls (Portland climbing page, 2026-12-17).

Advisory notes and exceptions: the trial price is published only as less
than two day passes, so it is left null rather than invented; the other seven
products carry their published prices. Class session capacity is an
operational setting. The full-window coverage report is in
`evidence/dataset/coverage.json` (see `scripts/coverage.cjs`).
