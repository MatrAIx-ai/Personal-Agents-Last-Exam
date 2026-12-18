# Harbor evaluation dataset, 2025-2026

Six fictional members' Harbor accounts from December 2024 to December 2026: 349 records (84 reservations paid with points, Points + Cash, cash or a free-night certificate, 6 certificates, the 139 notices Harbor sent, and 20 hotels per account), plus each account's ledger; one account's points expire in May 2026 after 24 months without activity. Holiday trips and three resort hotels' blackout nights follow the real federal holiday dates; everything else is synthetic.

- `corpus/harbor-<member>.json`: `{seed, binding}` for one account; load it with `env.load_seed`, using `dataset.json` as `bundle.dataset` with `expected_counts.records` set to that seed's record count. 6 seeds, 349 App records.
- `dataset.json`: the `pale.dataset.v1` descriptor (the collected public page and the generator).
- `provenance.json`: each seed's file hash and record count, and each record's type, date, label (mixed or synthetic) and sources.

The files are generated, not edited: [`examples/workflows/points-trip/dataset/`](../../../examples/workflows/points-trip/dataset/README.md) has the generator (which plays each household's history through Waypoint, Skyline and Harbor's own tools and events), the source register and the scripts that load every seed through Core and count its dates. Coverage: [`docs/validation/points-and-awards-dataset-coverage.md`](../../../docs/validation/points-and-awards-dataset-coverage.md). `fixtures/minimal.json` is still the smoke fixture and is not part of this dataset.
