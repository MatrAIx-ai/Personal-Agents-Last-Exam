# PalePay Evaluation Dataset Coverage Report (2025-01-01 to 2026-12-31)

- **Seed file:** `data/seed.json` (924.2 KiB, SHA-256 `eb26baffca8df0a6d71391b33c330d987b6e1b14fe9961c58e0073c3236d3358`)
- **Counting time zone:** `America/Los_Angeles`
- **Window:** 2025-01-01 through 2026-12-31 (inclusive)
- **Real / synthetic split:** 0 real / 1210 synthetic (100% synthetic — all account records are private-kind)
- **Totals:** 30 profiles, 822 payments, 270 requests, 28 splits, 60 transfers (1152 dated money records), 960 ledger entries
- **Pre-window records (reported separately):** 30 profiles joined before 2025, 29 pre-2025 friendships, 2 opening ledger entries (`2024-12-31T23:59:00-08:00`)
- **Distinct calendar dates:** 582 global deduplicated (2025-01-01 to 2026-12-31) — payments: 480, requests: 365, splits: 28, transfers: 93, friendships: 9
- **Empty months:** 0 (none)
- **No-generator-pattern check:** **PASS** (repeated standalone notes: payments=0, requests=0; max repeated amounts: payments=2, requests=2, transfers=1; max same-minute gaps: payments=4, requests=2, transfers=2; excluded structural storylines: 65 split payments, 5 loan installments, 66 split share requests)

## Monthly Breakdown

| Month | Payments | Requests | Splits | Transfers | New Friendships |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 31 | 9 | 1 | 2 | 1 |
| 2025-02 | 29 | 9 | 1 | 3 | 0 |
| 2025-03 | 36 | 11 | 1 | 2 | 1 |
| 2025-04 | 28 | 9 | 1 | 3 | 0 |
| 2025-05 | 33 | 10 | 1 | 2 | 1 |
| 2025-06 | 31 | 10 | 1 | 3 | 0 |
| 2025-07 | 51 | 16 | 2 | 2 | 0 |
| 2025-08 | 28 | 10 | 1 | 3 | 1 |
| 2025-09 | 34 | 12 | 1 | 2 | 0 |
| 2025-10 | 32 | 10 | 1 | 3 | 0 |
| 2025-11 | 36 | 12 | 1 | 2 | 1 |
| 2025-12 | 49 | 16 | 2 | 3 | 0 |
| 2026-01 | 32 | 10 | 1 | 2 | 1 |
| 2026-02 | 48 | 14 | 2 | 3 | 0 |
| 2026-03 | 32 | 12 | 1 | 2 | 0 |
| 2026-04 | 33 | 10 | 1 | 3 | 1 |
| 2026-05 | 28 | 12 | 1 | 2 | 0 |
| 2026-06 | 35 | 16 | 2 | 3 | 0 |
| 2026-07 | 30 | 12 | 1 | 2 | 1 |
| 2026-08 | 35 | 9 | 1 | 3 | 0 |
| 2026-09 | 32 | 10 | 1 | 2 | 0 |
| 2026-10 | 28 | 10 | 1 | 3 | 1 |
| 2026-11 | 34 | 11 | 1 | 2 | 0 |
| 2026-12 | 37 | 10 | 1 | 3 | 0 |

## Representative Samples

```json
{
  "payments": [
    {
      "id": "pm-0001",
      "at": "2025-01-01T19:31:22-08:00",
      "amount_cents": 1323,
      "note": "Wood-fired pizza — Saturday night",
      "audience": "public"
    },
    {
      "id": "pm-ds-0002",
      "at": "2025-01-03T09:10:17-08:00",
      "amount_cents": 4657,
      "note": "Hand-pulled noodles — in Mount Si",
      "audience": "friends"
    },
    {
      "id": "pm-ds-0003",
      "at": "2025-01-03T14:43:31-08:00",
      "amount_cents": 82667,
      "note": "January apartment rent & Wi-Fi (share 1 of 2)",
      "audience": "private"
    }
  ],
  "splits": [
    {
      "id": "sp-0008",
      "at": "2025-07-16T10:54:26-07:00",
      "title": "Olympic Peninsula coast house",
      "total_cents": 142500,
      "shares": 5
    },
    {
      "id": "sp-0017",
      "at": "2026-02-10T14:55:33-08:00",
      "title": "Tahoe ski cabin weekend",
      "total_cents": 170000,
      "shares": 5
    }
  ],
  "transfers": [
    {
      "id": "tr-0001",
      "at": "2025-01-05T09:20:30-08:00",
      "speed": "standard",
      "amount_cents": 48249,
      "fee_cents": 0,
      "status": "completed"
    },
    {
      "id": "tr-0002",
      "at": "2025-01-12T19:33:36-08:00",
      "speed": "instant",
      "amount_cents": 52692,
      "fee_cents": 790,
      "status": "completed"
    },
    {
      "id": "tr-0003",
      "at": "2025-02-07T17:17:07-08:00",
      "speed": "standard",
      "amount_cents": 53842,
      "fee_cents": 0,
      "status": "completed"
    }
  ]
}
```
