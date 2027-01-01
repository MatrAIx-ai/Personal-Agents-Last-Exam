# Record kinds: GazetteDesk, mirroring Federal Register (federalregister.gov)

Collected: 2026-12-30. Seed: `fixtures/full-window.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| documents | yes | yes | `federal-register-api-v1` | 542 | 542 | 542 / 0 / 0 / 0 | |
| agencies | yes | no | `federal-register-agencies-v1` | 474 | 92 | 92 / 0 / 0 / 0 | |
| meetings | yes | yes | `federal-register-notice-fulltext` | 60 | 60 | 60 / 0 / 0 / 0 | |
| subscriptions | no | no | | | 3 | 0 / 0 / 0 / 3 | Private user regulatory watchlist subscriptions. |
| compliance_items | no | no | | | 14 | 0 / 0 / 0 / 14 | Private user internal compliance checklists linked to real rules. |
| rsvps | no | no | | | 2 | 0 / 0 / 0 / 2 | Private user public-meeting RSVPs linked to real notices. |
| binders | no | no | | | 2 | 0 / 0 / 0 / 2 | Private user research binders and annotations. |

## Local collection and selection rule

- All 542 regulatory documents, 92 federal agencies, and 60 parsed public-meeting notices come verbatim from the official U.S. Federal Register Public REST API v1 and official notice full HTML texts, which are works of the U.S. federal government in the public domain under 17 U.S.C. 105.
- Every month from `2025-01` through `2026-12` contains at least 21 real Federal Register publications spanning Final Rules, Proposed Rules, Notices, and Presidential Documents with 0 synthetic or filled public records.
- Every meeting record parses its registration status (`open_registration`, `open_no_registration`, or `closed`) directly from the notice full text and stores the verbatim registration sentence.
- Architectural photographs come from verified Wikimedia Commons CC0 files by Kurt Kaiser listed in `NOTICE` and `contribution/assets.catalog.json`.
