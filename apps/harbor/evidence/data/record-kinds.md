# Record kinds: Harbor Hotels, mirroring a hotel group's loyalty booking site (World of Hyatt)

Collected: N/A for this App's own records; the approved plan (`proposals/environment/points-and-awards.md`, "Data and image collection") has no external data. One public page is reused from the Notify dataset for dates only: `opm-federal-holidays`, read 2026-11-30 (`data/dataset.json`). Seeds: `data/corpus/harbor-<member>.json` (6 accounts).
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Chicago.

Counts are over all 6 seeds. Kinds marked with * are held once per account, so the same rows repeat in every seed. Every record of every kind has a labelled row in `data/provenance.json`; [`data/real-share.md`](../../data/real-share.md) counts them by kind and by month.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Hotels* (name, city, time zone, category, cash rate, category changes, blackout nights) | yes | yes: categories and rates | `opm-federal-holidays` for three resorts' blackout nights | 0 | 120 (20 per seed) | 0 / 18 / 0 / 102 | Invented hotels in real cities; category, cash rate and yearly category changes are generated. Mixed = a resort whose blackout nights are real federal holiday dates |
| Award chart rows* (points and Points + Cash per category) | yes | no | none | 0 | 48 (8 per seed) | 0 / 0 / 0 / 48 | The invented program's own prices; no page was collected for them |
| Reservations | no | no |  |  | 84 | 0 / 6 / 0 / 78 | The account's own records; mixed = a stay dated on a real federal holiday |
| Free night certificates | no | no |  |  | 6 | 0 / 0 / 0 / 6 | The account's own records |
| Notices (confirmations, category changes, expiry warning) | no | no |  |  | 139 | 0 / 6 / 0 / 133 | The account's own records |
| Ledger entries | no | no |  |  | 69 | 0 / 2 / 0 / 67 | The account's own records |
| Card labels and card charges | no | no |  |  | 13 and 62 | 0 / 0 / 0 / 75 | The account's own records |

Local collection: none. No raw pages are kept, so there are no collection statistics, no seed selection and no product count to put beside the App's.

**Advisory notes.** Every public kind above is synthetic, against the default expectation of [`env-real-data`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/main/skills/env/skills/env-real-data) (80% real or mixed per public kind). That skill was published after this plan was approved and asks that new collection be agreed and recorded before an approved scope changes, so nothing was collected for this delivery and the question is put to the reviewer in the [validation notes](../../../../docs/validation/points-and-awards.md#remaining-work-after-v1). What could be grounded if the reviewer wants it: each hotel's category, cash rate and guest rating from the original's public results for the same city and night, with the hotel's name still invented (label `mixed`). That replaces the generated categories and rates, so the dataset, the demo account and the tests' numbers would change with it. Every business and person in the seeds is invented; no seed holds a link, a phone number or an ID of a real listing.

**Pictures.** The 20 hotel photographs of the site (`gui/site/img/hotels/`) are not seed records. They come from Wikimedia Commons under CC0, CC BY or CC BY-SA; `credits.json` beside them gives each one's source page, author, licence and the original file's SHA-1.

The full-window coverage and loading evidence is separate: [`docs/validation/points-and-awards-dataset-coverage.md`](../../../../docs/validation/points-and-awards-dataset-coverage.md).
