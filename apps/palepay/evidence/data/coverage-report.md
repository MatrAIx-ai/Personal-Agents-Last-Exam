# PalePay Evaluation Dataset Coverage Report (2025-01-01 to 2026-12-31)

- **Seed file:** `data/seed.json` (854.1 KiB, SHA-256 `3d381a7a4ad3bca4ad54c68dc826af93e9370dbe51c448fcfb4e02eaf7a21cb5`)
- **Counting time zone:** `America/Los_Angeles`
- **Window:** 2025-01-01 through 2026-12-31 (inclusive)
- **Real / synthetic split:** 0 real / 1132 synthetic (100% synthetic — all account records are private-kind)
- **Totals:** 30 profiles, 752 payments, 262 requests, 28 splits, 60 transfers (1074 dated money records), 888 ledger entries
- **Pre-window records (reported separately):** 30 profiles joined before 2025, 29 pre-2025 friendships, 2 opening ledger entries (`2024-12-31T23:59:00-08:00`)
- **Distinct calendar dates:** 566 global deduplicated (2025-01-01 to 2026-12-27) — payments: 470, requests: 342, splits: 28, transfers: 94, friendships: 9
- **Empty months:** 0 (none)
- **No-generator-pattern check:** **PASS** (repeated standalone notes: payments=0, requests=0; max repeated amounts: payments=2, requests=2, transfers=1; max same-minute gaps: payments=3, requests=2, transfers=1; excluded structural storylines: 113 split payments, 5 loan installments, 114 split share requests)

## Monthly Breakdown

| Month | Payments | Requests | Splits | Transfers | New Friendships |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 28 | 10 | 1 | 2 | 1 |
| 2025-02 | 28 | 10 | 1 | 3 | 0 |
| 2025-03 | 28 | 11 | 1 | 2 | 1 |
| 2025-04 | 31 | 11 | 1 | 3 | 0 |
| 2025-05 | 28 | 9 | 1 | 2 | 1 |
| 2025-06 | 31 | 11 | 1 | 3 | 0 |
| 2025-07 | 38 | 16 | 2 | 2 | 0 |
| 2025-08 | 29 | 10 | 1 | 3 | 1 |
| 2025-09 | 32 | 10 | 1 | 2 | 0 |
| 2025-10 | 29 | 9 | 1 | 3 | 0 |
| 2025-11 | 29 | 11 | 1 | 2 | 1 |
| 2025-12 | 39 | 15 | 2 | 3 | 0 |
| 2026-01 | 33 | 11 | 1 | 2 | 1 |
| 2026-02 | 39 | 15 | 2 | 3 | 0 |
| 2026-03 | 30 | 10 | 1 | 2 | 0 |
| 2026-04 | 30 | 9 | 1 | 3 | 1 |
| 2026-05 | 29 | 11 | 1 | 2 | 0 |
| 2026-06 | 32 | 14 | 2 | 3 | 0 |
| 2026-07 | 32 | 9 | 1 | 2 | 1 |
| 2026-08 | 29 | 11 | 1 | 3 | 0 |
| 2026-09 | 31 | 9 | 1 | 2 | 0 |
| 2026-10 | 28 | 10 | 1 | 3 | 1 |
| 2026-11 | 33 | 11 | 1 | 2 | 0 |
| 2026-12 | 36 | 9 | 1 | 3 | 0 |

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
      "id": "pm-ds-0003",
      "at": "2025-01-03T10:52:58-08:00",
      "amount_cents": 85600,
      "note": "January apartment rent & Wi-Fi (share 1 of 4)",
      "audience": "private"
    },
    {
      "id": "pm-0002",
      "at": "2025-01-03T15:08:10-08:00",
      "amount_cents": 9002,
      "note": "Pharmacy run near West Seattle (Jan 2)",
      "audience": "friends"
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
      "at": "2025-01-07T13:29:05-08:00",
      "speed": "instant",
      "amount_cents": 44180,
      "fee_cents": 663,
      "status": "completed"
    },
    {
      "id": "tr-0002",
      "at": "2025-01-14T09:53:19-08:00",
      "speed": "standard",
      "amount_cents": 25546,
      "fee_cents": 0,
      "status": "completed"
    },
    {
      "id": "tr-0003",
      "at": "2025-02-07T12:00:58-08:00",
      "speed": "instant",
      "amount_cents": 23103,
      "fee_cents": 347,
      "status": "completed"
    }
  ]
}
```
