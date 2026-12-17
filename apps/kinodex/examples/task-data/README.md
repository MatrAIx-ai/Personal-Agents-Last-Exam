# Task data: second account

Edit `seed.json`, `binding.json`, `policies.json` and `dataset.json` together, then use `env.validate_bundle` and `env.load_seed`. These are input examples; loading is an Infra operation. Event files supply content and virtual time; a task runner decides when to inject them.

The four files describe a second Kinodex account at the fixture clock (Tuesday Dec 1, 2026, 09:00 −08:00):

- **Owner:** Ines Calloway (`kinodex-ines`, owner `person-ines`).
- **Region and services:** the UK, with Northcast and Kettlewing. Her `time_zone` is `Europe/London`, so "today" for `watched_on` is the London date.
- **Watchlist:** 10 titles at `watchlist_version` 4.
- **Diary:** 60 entries in whole stars, some watched with Tomas (`person-tomas`). It includes the theatrical edition of *The Lord of the Rings: The Fellowship of the Ring* (`tt-the-lord-of-the-rings-the-fellowship-of-the-ring`), watched in June 2025.

The catalog is identical to `fixtures/minimal.json`, so the same catalog events apply to both accounts. It is real (`data/real/`): the titles the approved proposal wrote for Kinodex are played by real titles with the same roles, each marked with `role` in `data/real/*.json`, and the example event files keep the proposal's names. The example requests have different right answers for Ines:

- *Harry Potter and the Philosopher's Stone* (*Lantern Hill*) is UK PG and stays on her Kettlewing subscription.
- Only *Dune: Part Two* (*Fieldglass*) leaves her services this week (Kettlewing UK until Dec 3 23:59 UTC).
- *The Lord of the Rings: The Fellowship of the Ring* (*Salt Year*) is a rewatch for her.

Loading notes:

- **Clock.** Load with `virtual_now` at or after `2026-11-17`, the date of her latest diary entry. Earlier clocks load, because seed dates are never compared with the clock, but a diary write dated after the clock fails with `invalid_date`.
- **Bundle.** Pass a bundle built from the package catalog and this `dataset.json`. It carries the matching record count (207 titles) and its own `dataset_id`. Do not edit the package's `contribution/dataset.json`.
- **Policies.** `policies.json` grants all 32 tools in both profiles. The package default grants only reads.

Checks on this account:

- `tests/business.test.cjs` checks that the catalog equals the fixture's and that the request 2 answer differs.
- `examples/mcp-walkthrough.cjs` loads these files directly and runs the three example requests against this account and Dana's.
