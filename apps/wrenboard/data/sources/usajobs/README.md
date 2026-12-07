# USAJOBS Historic JOA source pages

The real partition of Wrenboard's data: public federal job announcements returned by the Historic JOA endpoint of USAJOBS, the U.S. Office of Personnel Management's job site.

- **Endpoint:** `https://data.usajobs.gov/api/historicjoa` (documentation: https://developer.usajobs.gov/api-reference/get-api-historicjoa). No credentials are needed.
- **Terms:** USAJOBS API Terms of Service, https://developer.usajobs.gov/guides/terms-of-use. The data are Public Data under an open license that allows copying, adapting and redistribution; users are asked not to present altered data as official and not to imply endorsement.
- **Not official, not current.** These files are a dated copy. Wrenboard is not operated, sponsored or endorsed by OPM or USAJOBS. To apply for a federal job, use the official announcement at `https://www.usajobs.gov/job/<control number>`.

## Files

- `historicjoa-<series>-<from>-<to>.json`: the body of one response, unchanged, byte for byte.
- `index.json`: for each page its file name, query URL, occupational series, window of opening dates, retrieval time (UTC), number of records and SHA-256.

## Queries

One request per window, with `PositionSeries`, `StartPositionOpenDate` and `EndPositionOpenDate`. The windows were fixed before the retrieval:

| Series | Window in each month from January 2025 to October 2026 | November 2026 | December 2026 |
| :--- | :--- | :--- | :--- |
| 1530 Statistics | days 1 to 5 | days 1 to 30 (the anchor month) | days 1 to 3 (no announcement) |
| 1560 Data Science | days 1 to 2 | days 1 to 2 | — |
| 1515 Operations Research | days 1 to 5 | days 1 to 5 | — |

A window that has no announcement answers with HTTP 204 and no body, so it has no file. For a month in which these windows returned fewer than three announcements, wider windows were queried in this fixed order until the month had three: 1530 days 6 to 15, 1515 days 6 to 15, 1530 days 16 to 28, 1515 days 16 to 28, 1560 days 3 to 15. `index.json` marks those pages with `"pass": 2` (April and October 2025). Two more pages, marked `"pass": 3`, were added for the days around the fixture clock and for the first days of December: series 1560 opened 16 to 20 November 2026 and 1 to 3 December 2026. Series 0343, named in the plan, is left out: its volume would have multiplied the size of these pages.

## From a page to a posting

`scripts/usajobs.cjs` does the whole mapping; nothing is edited by hand. `node scripts/usajobs.cjs --check` verifies every hash, compares every mapped posting with its raw record field by field, and fails if a record has a field or a value that could name or reach a person. An announcement returned by two queries is kept once.

| Posting field | From |
| :--- | :--- |
| `title` | `positionTitle` |
| employer and its parent | `hiringAgencyName`, `hiringDepartmentName` (IDs from the two codes) |
| `location` | `positionlocations`: up to three places; beyond that the first two and a count |
| `salary_min`, `salary_max` | `minimumSalary`, `maximumSalary` when `salaryType` is "Per Year"; otherwise not stated |
| `telework_eligible` | `teleworkEligible` (`Y` is true), copied and never read as remote |
| `work_mode` | always `unknown`: the source has no fully-remote field |
| `posted_at` | 00:00:00 America/New_York on `positionOpenDate`: a date-only approximation, `posted_at_precision: date` |
| `closes_at` | 23:59:59 America/New_York on `positionExpireDate`, or on `positionCloseDate` when there is none |
| `source_record` | `usajobsControlNumber`, `announcementNumber`, the agency and department names, `jobcategories`, `payScale`, the grades, the three dates, the retrieval time and the official link |

What these records cannot represent in Wrenboard: applications, employer-side statuses, interviews, offers, recruiters and messages. A federal posting can be searched, read, saved and matched by a saved search, and nothing else.

## This retrieval

52 pages, retrieved on 3 December 2026, with 277 distinct usable announcements: at least three opened in every month from January 2025 to November 2026, 35 in November 2026 (three of them on 18 November, the day of the fixture clock) and six in December 2026. `teleworkEligible` is `N` in every record. Two records are left out because their expire date is before their open date.
