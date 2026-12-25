# History audit

The base seed contains **302 distinct Sydney dates** before the request at 2026-09-08T08:00:00+10:00. Union the seven site logs, the dated library slips and the pre-opening office records. The weekly observations on staggered weekdays cover 301 consecutive local dates through 7 September. The notebook of 4 May 2025 adds one. The signed return history, cover ledger and key changes determine the transfer. The 08:00 request and later notices are excluded.

[User history](../../../tasks/seed-circle/context/user/history.json) references the [workspace seed](../../../tasks/seed-circle/environment/workspace/desk/seed.json). The [generator](../../../adapter/scenario.py) is authoritative. Count dates once across all selected sources. The actor has only the operation surface and cannot inspect the generator. The [unit suite](../../../adapter/test_scenario.py) checks the history and/or its delivery. No prior unscripted conversation or model memory is loaded.
