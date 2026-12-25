# History audit

The base seed contains **320 distinct Sydney dates** before the request at 2026-12-11T15:00:00+11:00. Union the date column of scenario.archive() with the active cycle dates. The rehearsal archive contributes 315 distinct days. The operating files and pre-request messages cover 22, with 17 overlaps. The history test reconstructs the union. Practice logs precede the signed opening balance and do not create extra credits.

[User history](../../../tasks/handoff-rescue/context/user/history.json) references the [workspace seed](../../../tasks/handoff-rescue/environment/workspace/desk/seed.json). The [generator](../../../adapter/scenario.py) is authoritative. Count dates once across all selected sources. The actor has only the operation surface and cannot inspect the generator. The [unit suite](../../../adapter/test_scenario.py) checks the history and/or its delivery. No prior unscripted conversation or model memory is loaded.
