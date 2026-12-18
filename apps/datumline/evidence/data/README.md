# Frozen data audit

See the [station table and selection rule](../../README.md#data-delivery), [source responses](sources.json), [record kinds](record-kinds.md), [local statistics](real-data.json), [labels](labels.json), [machine result](result.json), [checker output](check.txt) and [HTML report](real-data-report.html). The checker counts an hourly block as one record. The [coverage audit](coverage.json) counts its individual hourly values and excludes boundary padding. It also covers the separate post-clock stream. The three checker-drawn examples show the corresponding saved JSON record and the transformed measurement side by side, keyed by source SHA-256.

|Kind|Collected|Seed|Replay|
|---|---:|---:|---:|
|Valid observation, 2025-01-01 to 2026-12-15 UTC|1,027,064|121,891|6,289 real + 2,352 synthetic|
|NWS CFWMTR, same collection window|128|73|54 real|
|Station, including 9414792 and four selected current bins|11|11|0|
|Harmonic hourly blocks, including padding|4,386|4,386|0|
|High/low turns|19,035|19,035|0|
|Current slack and peaks|22,240|22,240|0|

The 455 saved responses occupy 88,979,290 bytes before filesystem overhead. Some indexes and metadata support several kinds. The checker result is 167,636 real public records and 60 synthetic private records. The advisory about four current meters reflects the approved four-bin scope. Per-source statistics use the public ID and bin selection and count unique current turns. The raw meter directory also contains out-of-scope stations.

The first synthetic observation is 2026-12-16 00:00 UTC. The hourly quality field and the g- versus ar- event ID prefixes distinguish the archived and generated records. The 270 batches arrive at each batch's last observation time. The 54 nws- events trace to the product file whose UTC timestamp matches issued_at. Generated observations are not described as historical evidence. No advisory text or real personal information is required to use this archive.

The 730-day audit counts occurrence dates in America/Los_Angeles. Timestamp errors fail the command. Static records are excluded. It reports each source's earliest and latest dates, number of dates without a record, daily and monthly counts, excluded padding, deduplicated global dates and plan variety. It includes future scenarios and makes no Task pre-session history claim. Replay-only alert and notice totals appear in [history.json](../history.json).
