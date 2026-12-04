# Example task data

`examples/run.cjs` loads the package fixtures directly (identical
content): `fixtures/minimal.json`, `fixtures/binding.json`,
`fixtures/policies.json`, and `fixtures/clock.json`
(2026-12-01T09:00:00-05:00). The copies in this directory are provided
for task authors who want a self-contained example set: one Expedia
account (Casey Rivera, member OK-2026-0001) starting with no bookings
and a zero OneKeyCash balance, against the real expedia.com snapshot in
`src/data/offers.json` (five Washington DC anchor properties, check-in
Dec 3, 2026 - Jan 3, 2027).
