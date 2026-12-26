# Browser sequence

Captured in execution order at 1280 × 800. The [receipt log](../browser.json) carries the route, visible version and last Core decision at each step. Repeated versions indicate pure reads or rejected actions.

|Step|App epoch.revision|Feedback|
|---|---|---|
|[W1-01-directory](W1-01-directory.jpg)|2.0|See visible record|
|[W1-02-filter](W1-02-filter.jpg)|2.0|See visible record|
|[W1-03-station](W1-03-station.jpg)|2.0|See visible record|
|[W1-04-residual](W1-04-residual.jpg)|2.0|See visible record|
|[W1-05-reload](W1-05-reload.jpg)|2.0|See visible record|
|[W1-06-unsupported](W1-06-unsupported.jpg)|2.0|datum_not_supported · NAVD88 is unavailable at 9414792|
|[W1-07-extrema](W1-07-extrema.jpg)|2.0|See visible record|
|[W1-08-turns](W1-08-turns.jpg)|2.0|See visible record|
|[W2-01-profiles](W2-01-profiles.jpg)|2.0|See visible record|
|[W2-02-invalid](W2-02-invalid.jpg)|2.0|impossible_clearance_bounds · Minimum water must be below maximum water.|
|[W2-03-edit](W2-03-edit.jpg)|2.0|impossible_clearance_bounds · Minimum water must be below maximum water.|
|[W2-04-persisted](W2-04-persisted.jpg)|2.1|See visible record|
|[W3-01-search](W3-01-search.jpg)|2.1|See visible record|
|[W3-02-windows](W3-02-windows.jpg)|2.1|See visible record|
|[W3-03-preview](W3-03-preview.jpg)|2.1|See visible record|
|[W3-04-persisted](W3-04-persisted.jpg)|2.2|See visible record|
|[W3-05-export](W3-05-export.jpg)|2.2|See visible record|
|[W4-01-watch](W4-01-watch.jpg)|2.2|See visible record|
|[W4-02-active](W4-02-active.jpg)|2.3|Saved · watch-15 · revision 3|
|[W4-03-unsafe](W4-03-unsafe.jpg)|2.4|See visible record|
|[W4-04-episode](W4-04-episode.jpg)|2.4|See visible record|
|[W4-05-acknowledged](W4-05-acknowledged.jpg)|2.5|Saved · alert-1 · revision 5|
|[W4-06-blocked](W4-06-blocked.jpg)|2.5|window_clearance_violated · max_water_exceeded at 2026-11-20T13:00:00Z deficit 0.144 ft|
|[W6-01-reschedule](W6-01-reschedule.jpg)|2.5|window_clearance_violated · max_water_exceeded at 2026-11-20T13:00:00Z deficit 0.144 ft|
|[W6-02-moved](W6-02-moved.jpg)|2.6|Saved · plan-43 · revision 6|
|[W5-01-start](W5-01-start.jpg)|2.6|See visible record|
|[W5-02-stale](W5-02-stale.jpg)|2.7|stale_version · The observed version is stale; read the current state before retrying.|
|[W5-03-degraded](W5-03-degraded.jpg)|2.7|See visible record|
|[W5-04-blocked](W5-04-blocked.jpg)|2.7|live_gauge_unavailable · Live residual required. Choose another gauge or allow harmonic-only.|
|[W5-05-restored](W5-05-restored.jpg)|2.9|See visible record|
|[W6-03-archived](W6-03-archived.jpg)|2.10|Saved · profile-4 · revision 10|
|[W6-04-cancelled](W6-04-cancelled.jpg)|2.11|See visible record|
|[W6-05-terminal](W6-05-terminal.jpg)|2.11|plan_already_terminal · Cancelled or elapsed plans are final.|
|[W4-07-paused](W4-07-paused.jpg)|2.12|See visible record|
|[W4-08-resumed](W4-08-resumed.jpg)|2.14|Saved · watch-15 · revision 14|
|[W4-09-batch](W4-09-batch.jpg)|2.14|See visible record|
|[W4-10-advisory](W4-10-advisory.jpg)|2.15|See visible record|
|[W6-06-completed](W6-06-completed.jpg)|2.15|plan_already_terminal · Cancelled or elapsed plans are final.|
