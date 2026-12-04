# Historical timing revision

Addresses the repeated intake schedule and zero-duration history findings in the implementation review of #274. All records remain original synthetic data; no real household dates are asserted.

`dataset/history-schedules.json` now supplies 120 explicit intake instants across four independent household calendars. Each account still covers all 24 months, but the months with a second visit differ. Per-visit phase pacing and separated operations replace the previous shared calendar formula and simultaneous intake/assessment/acceptance/approval stamps. Existing material treatment, custody, settlement, claims and exact reset behavior remain intact.

Validation at the containing commit: 88 tests pass, including seven historical timing/variation checks. All four partitions load and reset through real Core/MCP. `report.json` records each household's monthly distribution, transition-gap count and production lead-time variety. There are no zero or negative adjacent job-history gaps; all events remain within the declared December 31, 2026 cutoff.

Reproduce from repository root:

```sh
node apps/mendline/dataset/build.cjs
node apps/mendline/dataset/analyze-history.cjs
node --test apps/mendline/tests/*.test.cjs
node apps/mendline/tests/dataset-import.cjs
```

The source schedule records UTC instants, displayed by the customer UI in Eastern time. The builder still shares parts of its phase structure and recurring item-visit order; holidays and each household's service decisions are not individually modeled. All 48 household textiles now have intake photographs; measured original-site GUI comparison and independent realism review remain incomplete. This revision is not a claim that the full realism review has passed, and it is not a new final implementation submission. The first runnable version was already registered on December 1.


Historical operations now use an explicit fictional Monday–Saturday, 09:00–17:00 America/New_York service calendar. A candidate outside those hours moves to the next opening. Each action also follows the actual previous action by at least its authored per-visit gap, so a Sunday rollover cannot cause a later phase to precede an earlier one. Spring and autumn DST boundaries are tested. The runtime App still accepts online requests independently of these fixture-authoring choices.

When adjacent planned return phases collapse to the same next opening, the booking retains at least a four-hour window. One real generated Devin history exposed a too-short two-hour window during this revision; it was corrected before publication. The tests check every delivered return/recovery against its actual booked window and completed production against its promised end date. `report.json` is reproducible with `dataset/analyze-history.cjs` and hashes the four delivered seeds. All histories remain within the December 31, 2026 dataset cutoff.


`dataset/history-cases.json` now defines household-specific exceptional histories rather than using shared job-number tests. Their combinations differ as well as their positions: Devin has no repeated recovery, Cam has no unresolved final claim, and Lee has neither a partial-work cancellation nor a reassessment. Replacement and carrier visits are explicit per-household lists. Preconditions reject conflicting cancelled/later-work plans and replacement of Cam's rental stock. `report.json` derives exceptional job IDs from actual delivered state; four unique action-sequence signatures and rare-event combinations are verified. Coverage is now 997 linked records, not the previous 1005; the smaller count reflects removed duplicate scenario coverage, not missing unreported records. Shared nominal phases and recurring item order still limit realism, so this is not final dataset acceptance.

[Visit-specific request evidence](../history-briefs/README.md) replaces the repeated later-visit sentence. Timing and all other seed fields remain unchanged; `report.json` hashes have been refreshed for the new request text.
