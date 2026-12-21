# History Coverage Report — `ana-satellite-flight`

- **Timezone:** `America/Punta_Arenas` (`UTC-03:00`)
- **First simulated session:** `2026-12-11T20:05:00-03:00`
- **Global distinct local calendar dates (`2025-01-01` to first session):** **525** (2025-01-01 to 2026-12-11)
- **Pre-2025 external-platform records:** **0**
- **Pre-2025 retrospective personal text notes (reported separately):** **1** (`note-0001`, `2023-10-09`)

## Per-Source Breakdown

| Source | Workspace Path | Records | Distinct Local Dates | First Date | Last Date |
| :--- | :--- | ---: | ---: | :--- | :--- |
| Mail | `environment/workspace/mail/seed.json` | 682 | 409 | 2025-01-01 | 2026-12-11 |
| Messages | `environment/workspace/messages/seed.json` | 821 | 141 | 2025-02-16 | 2026-12-11 |
| Calendar (<= s1 + planned pullout) | `environment/workspace/calendar/seed.json` | 147 | 146 | 2025-01-10 | 2026-12-18 |
| Notes (>= 2025-01-01) | `environment/workspace/notes/seed.json` | 73 | 73 | 2025-01-17 | 2026-12-06 |
| Notes (< 2025-01-01, retrospective personal note) | `environment/workspace/notes/seed.json` | 1 | 1 | 2023-10-09 | 2023-10-09 |
| Files (documents) | `environment/workspace/files/seed.json` | 37 | 33 | 2025-02-14 | 2026-11-14 |

## Source Hashes & Reproducibility

Reproduce this report and all workspace seeds from the repository root:

```sh
node lifepacks/ana-satellite-flight/authoring/build.cjs --check
```

- `authoring/background-data.json`: `013a54cf9406b1a5d5f4ce05520122f1401258d3ec8c98503d3141cd3291568f`
- `authoring/workspace.cjs`: `8b213ae81a06d516f769905038a5fdfa750749bd8b4990a505c7bf615dc27d13`
- `authoring/flights.cjs`: `c6357c64cbb88860e9ce1200f4896b28f9f7e769bd6dbf30cb661b7c40c39a31`
