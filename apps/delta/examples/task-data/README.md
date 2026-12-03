# Example task data

`examples/run.cjs` loads the package fixtures directly (identical content):
`fixtures/minimal.json`, `fixtures/binding.json`, `fixtures/policies.json`,
and `fixtures/clock.json` (2026-12-01T09:00:00-05:00). The copies in this
directory are provided for task authors who want a self-contained example
set: one SkyMiles account (Casey Rivera, member SM-2026-0001) starting with
60,000 miles and no eCredit, against the real delta.com snapshot in
`src/data/flights.json` (ATL to JFK Dec 3, 2026 - Jan 3, 2027; JFK to ATL
on Dec 9, 16, 23, 2026).
