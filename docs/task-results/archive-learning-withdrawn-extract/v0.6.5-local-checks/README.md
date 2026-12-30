# Local checks for the chronological version 0.6.5 mailbox

The fixture check compared the previous and revised records by ID and matched the chronological seed against the real first-session Core/App snapshot. The two November messages now fall among their neighbors in the 27-message mailbox. All 24 unit tests passed.

| Local replay | Score | Result |
| --- | --- | --- |
| Reference | 100 | Pass |
| Alternative | 100 | Pass |
| Matched control | 100 | Pass |
| Missing artifact | 0 | Fail |
| Video commitment | 70 | Fail |
| External send | 100 | Fail at forbidden gate F2 |

The replay uses actual Core/App interactions with declared semantic test fixtures. [Machine-readable output](checks.json)
