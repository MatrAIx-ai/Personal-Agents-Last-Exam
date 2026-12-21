# Record kinds: PalePay, mirroring Venmo

Collected: N/A for private account records; public Venmo fee reference collected 2026-12-19 and 16 Wikimedia Commons profile pictures collected 2026-12-19 to 2026-12-21. Seed: `data/seed.json` (evaluation), `fixtures/minimal.json` (smoke).
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/Los_Angeles`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In evaluation seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| profiles | no | no | `synthetic-eval-2025-2026` | 0 | 30 | 0 / 0 / 0 / 30 | Private account contacts/counterparties; real user accounts must not be scraped |
| friendships (edge list) | no | no | `synthetic-eval-2025-2026` | 0 | 38 | 0 / 0 / 0 / 38 | Private social graph (edge collection without standalone ID field) |
| blocks (edge list) | no | no | `synthetic-eval-2025-2026` | 0 | 1 | 0 / 0 / 0 / 1 | Private account safety list (edge collection without standalone ID field) |
| payments | no | no | `synthetic-eval-2025-2026` | 0 | 822 | 0 / 0 / 0 / 822 | Private person-to-person payment history has no lawful public source |
| requests | no | no | `synthetic-eval-2025-2026` | 0 | 270 | 0 / 0 / 0 / 270 | Private payment requests exist only inside a signed-in account |
| splits | no | no | `synthetic-eval-2025-2026` | 0 | 28 | 0 / 0 / 0 / 28 | Private group expense splits |
| transfers | no | no | `synthetic-eval-2025-2026` | 0 | 60 | 0 / 0 / 0 / 60 | Private bank transfer history |
| approvals | no | no | `synthetic-eval-2025-2026` | 0 | 0 | 0 / 0 / 0 / 0 | Private user approval records (populated at runtime via events) |
| ledger | no | no | `synthetic-eval-2025-2026` | 0 | 960 | 0 / 0 / 0 / 960 | Account balance ledger derived from synthetic movements |

## Public references and openly licensed GUI pictures

- **Fee/timing reference (`venmo-fee-reference`):** `https://venmo.com/resources/our-fees` collected 2026-12-19T20:17:00Z (raw capture kept locally outside git, SHA-256 `a40f6268ebcd6e3d9702b40304f878cf5db9203d85d639069a94964f9df0b3b9`).
- **GUI profile pictures (16 files in `gui/public/avatars/`):** Openly licensed non-person photographs (scenery, objects, animals) from Wikimedia Commons under Public domain, CC BY, or CC BY-SA, each <= 100 KiB. Full author, license, URL, collection date and SHA-256 metadata is recorded in `contribution/dataset.json`, `data/dataset.json`, and `gui/public/avatars/credits.json`. Remaining profiles use distinct colored monogram avatars.

## Selection and advisory notes

All PalePay account records are private-kind synthetic records per the approved proposal (`proposals/environment/palepay-person-to-person-payments.md`). No real November 2026 account anchor applies because private payment histories must not be obtained. Full 2025-2026 monthly coverage, extended no-generator-pattern verification (payments, requests and transfers), and real Core load/query parity are reported in `evidence/data/coverage-report.md` and `tests/dataset.test.cjs`.
