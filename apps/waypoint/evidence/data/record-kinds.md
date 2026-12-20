# Record kinds: Waypoint Rewards, mirroring a bank's card-rewards portal (Chase Ultimate Rewards' transfer pages)

Collected: N/A for this App's own records; the approved plan (`proposals/environment/points-and-awards.md`, "Data and image collection") has no external data. One public page is reused from the Notify dataset for dates only: `opm-federal-holidays`, read 2026-11-30 (`data/dataset.json`). Seeds: `data/corpus/waypoint-<member>.json` (7 accounts).
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago.

Counts are over all 7 seeds. Kinds marked with * are held once per account, so the same rows repeat in every seed. Every record of every kind has a labelled row in `data/provenance.json`; [`data/real-share.md`](../../data/real-share.md) counts them by kind and by month.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Transfer partners* (rate, increment, minimum, delivery time) | yes: banks publish their partners and rates | no | none | 0 | 12 | 0 / 0 / 0 / 12 | The two partners are this Environment's own invented programs, Skyline Miles and Harbor Hotels, at 1:1 in steps of 1,000 |
| Transfer bonuses | yes: published as dated offers | yes | none | 0 | 36 | 0 / 0 / 0 / 36 | Invented offers of the invented programs |
| Ledger entries (card purchases, welcome and other bonuses, combines, transfers out) | no | no |  |  | 9991 | 0 / 0 / 0 / 9991 | The account's own records |
| Transfers to partners | no | no |  |  | 67 | 0 / 0 / 0 / 67 | The account's own records |
| Household combines | no | no |  |  | 6 | 0 / 0 / 0 / 6 | The account's own records |

Local collection: none. No raw pages are kept, so there are no collection statistics, no seed selection and no product count to put beside the App's.

**Advisory notes.** Every public kind above is synthetic, against the default expectation of [`env-real-data`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/skills/env/skills/env-real-data) (80% real or mixed per public kind). That skill was published after this plan was approved and asks that new collection be agreed and recorded before an approved scope changes, so nothing was collected for this delivery and the question is put to the reviewer in the [validation notes](../../../../docs/validation/points-and-awards.md#remaining-work-after-v1). What could be grounded if the reviewer wants it: transfer terms as banks publish them for their airline and hotel partners (rate, increment, minimum), kept as facts with the partners' names invented. The partners here would stay the two invented programs, since the workflow needs their Apps. Every business and person in the seeds is invented; no seed holds a link, a phone number or an ID of a real listing.

The full-window coverage and loading evidence is separate: [`docs/validation/points-and-awards-dataset-coverage.md`](../../../../docs/validation/points-and-awards-dataset-coverage.md).
