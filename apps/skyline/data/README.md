# Skyline evaluation dataset, 2025-2026

Six fictional members' Skyline accounts from December 2024 to December 2026: 149 records (70 award bookings, 35 round trips booked both ways, with per-segment seats, cancellations and schedule changes, and the 79 notices Skyline sent), plus each account's ledger and the flights and award-chart rows of the itineraries its member searched. Holiday trips and three resort hotels' blackout nights follow the real federal holiday dates; everything else is synthetic.

- `corpus/skyline-<member>.json`: `{seed, binding}` for one account; load it with `env.load_seed`, using `dataset.json` as `bundle.dataset` with `expected_counts.records` set to that seed's record count. 6 seeds, 149 App records.
- `dataset.json`: the `pale.dataset.v1` descriptor (the collected public page and the generator).
- `provenance.json`: each seed's file hash and record count, and each record's type, date, label (mixed or synthetic) and sources.

The files are generated, not edited: [`examples/workflows/points-trip/dataset/`](../../../examples/workflows/points-trip/dataset/README.md) has the generator (which plays each household's history through Waypoint, Skyline and Harbor's own tools and events), the source register and the scripts that load every seed through Core and count its dates. Coverage: [`docs/validation/points-and-awards-dataset-coverage.md`](../../../docs/validation/points-and-awards-dataset-coverage.md). `fixtures/minimal.json` is still the smoke fixture and is not part of this dataset.
