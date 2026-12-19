# Browser sequences

Code commit `62fb11650445a5279e041a3e10a388c821243ed0`; its package sha256, from `app:verify`, is `a92011b564180695c20cc579d57606c3b1817a1f9119fb7ea64c392f0b228246`. Each folder holds one workflow: the numbered screenshots and `steps.md`, which lists every step with its action, the App calls the page made, the receipts and a separate Agent readback. They are the output of the second of two full runs of `apps/visitwise/tests/browser/gui.test.cjs` (started 2026-12-18T23:32:43Z,, 19 of 19 tests passed), on seed-1, in a clean clone of that commit. How the runs were made, both run logs and the other checks: [../runs/README.md](../runs/README.md).

| Sequence | Rows | Screenshots | Steps |
|---|---|---|---|
| [book-dependent](book-dependent/steps.md) | 12 | 9 | 1 results; 2 profile-day; 3 held; 4 form; 5 confirmed; 6 appointments; 7 notice; 8 (Infra or MCP step); 9 (Infra or MCP step); 10 (Infra or MCP step); 11 mail-inbox; 12 mail-message |
| [duplicate-retry](duplicate-retry/steps.md) | 4 | 4 | 1 form; 2 double-click; 3 second-form; 4 retried |
| [error-codes](error-codes/steps.md) | 13 | 13 | 1 new-patient-form; 2 not-accepting; 3 intake-guard; 4 real-intake-required; 5 real-invalid-intake-answer; 6 real-invalid-visit-reason; 7 real-coverage-inactive; 8 shown-not-accepting-new-patients; 9 shown-coverage-required; 10 shown-coverage-inactive; 11 shown-invalid-visit-reason; 12 shown-intake-required; 13 shown-invalid-intake-answer |
| [hold-expired](hold-expired/steps.md) | 6 | 5 | 1 held; 2 (Infra or MCP step); 3 book-stale; 4 expired; 5 held-again; 6 booked |
| [independent-update](independent-update/steps.md) | 8 | 5 | 1 before; 2 (Infra or MCP step); 3 not-yet; 4 opened; 5 (Infra or MCP step); 6 closed; 7 (Infra or MCP step); 8 mcp-saved |
| [navigation](navigation/steps.md) | 19 | 19 | 1 direct-home; 2 direct-results; 3 direct-provider; 4 direct-specialties; 5 direct-specialty; 6 direct-book; 7 direct-appointments; 8 direct-appointment; 9 deep-link-open; 10 deep-link-object-id; 11 back; 12 forward; 13 unknown-provider; 14 unknown-specialty; 15 unknown-appointment; 16 unknown-book; 17 unknown-path; 18 released; 19 released-back |
| [out-of-network-self-pay](out-of-network-self-pay/steps.md) | 5 | 5 | 1 profile; 2 held; 3 out-of-network; 4 self-pay; 5 booked |
| [profile-availability](profile-availability/steps.md) | 13 | 12 | 1 sheet; 2 locations-plans; 3 reviews; 4 reviews-sorted; 5 availability; 6 other-location; 7 next-weeks; 8 day-times; 9 back; 10 hold-made; 11 hold-not-offered; 12 (Infra or MCP step); 13 open-again |
| [refusals](refusals/steps.md) | 5 | 4 | 1 unknown-plan; 2 search-15-days; 3 unknown-provider; 4 availability-14-days; 5 (Infra or MCP step) |
| [saved](saved/steps.md) | 5 | 5 | 1 profile; 2 saved; 3 list; 4 removed; 5 home |
| [search](search/steps.md) | 14 | 14 | 1 home; 2 suggest; 3 plan-picker; 4 results; 5 mandarin; 6 saturday; 7 sorted; 8 broader; 9 page-2; 10 example-plan; 11 example-distance; 12 example-language; 13 example-saturday; 14 example-absent |
| [slot-taken](slot-taken/steps.md) | 6 | 5 | 1 held; 2 (Infra or MCP step); 3 book-stale; 4 taken; 5 alternative-held; 6 booked |
| [stale-two-tabs](stale-two-tabs/steps.md) | 8 | 8 | 1 tab-1-form; 2 tab-2-form; 3 tab-1-booked; 4 tab-2-stale; 5 tab-2-reloaded; 6 tab-1-saved; 7 tab-2-save-stale; 8 tab-2-save-reloaded |
| [control-sweep](control-sweep/report.md) | | | 359 control actions, 0 failed. Disabled controls: 8; out-of-scope (aria-disabled) controls: 14. Accessibility failures: 0. The refused management calls are in [denials.json](control-sweep/denials.json). |
