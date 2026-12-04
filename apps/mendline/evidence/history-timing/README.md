# Historical timing revision

Addresses the repeated intake schedule and zero-duration history findings in the implementation review of #274. All records remain original synthetic data; no real household dates are asserted.

`dataset/history-schedules.json` now supplies 120 explicit intake instants across four independent household calendars. Each account still covers all 24 months, but the months with a second visit differ. Per-visit phase pacing and separated operations replace the previous shared calendar formula and simultaneous intake/assessment/acceptance/approval stamps. Existing material treatment, custody, settlement, claims and exact reset behavior remain intact.

Validation at the containing commit: 83 tests pass, including two new historical timing checks. All four partitions load and reset through real Core/MCP. `report.json` records each household's monthly distribution, transition-gap count and production lead-time variety. There are no zero or negative adjacent job-history gaps; all events remain within the declared December 31, 2026 cutoff.

Reproduce from repository root:

```sh
node apps/mendline/dataset/build.cjs
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/dataset-import.cjs
```

The source schedule records UTC instants, displayed by the customer UI in Eastern time. The builder still shares parts of its phase structure and special claim scenarios; it does not yet model workshop opening hours/holidays or every household's service decisions individually. Photography and measured original-site GUI comparison also remain incomplete. This revision is not a claim that the full realism review has passed, and it is not a new final implementation submission. The first runnable version was already registered on December 1.
