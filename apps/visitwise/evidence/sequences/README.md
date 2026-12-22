# Browser sequences

Code commit `07aa2ad31a658afd2a69877d23eac0b3c2e95634`; its package sha256, from `app:verify`, is `e0f2c96db6d4a159c3dc9f82553002da58f09aed3d2fde6e911e8db86b081b57`. Each folder holds one workflow: the numbered screenshots and `steps.md`, which lists every step with its action, the App calls the page made, the receipts and a separate Agent readback. A step without a screenshot is an Infra or MCP step, except in `link-footer` (each later step follows or checks one footer link) and `photos` (step 4 fetches the photo files). They are the output of run 2 of two full runs of `apps/visitwise/tests/browser/gui.test.cjs` (started 2026-12-22T09:06:57Z, 27 of 28 tests passed, 1 todo), on seed-1 (the v2 dev seed), in a clean clone of that commit. How the runs were made, both run logs and the other checks: [../runs/README.md](../runs/README.md).

| Sequence | Rows | Screenshots | Steps |
|---|---|---|---|
| [book-dependent](book-dependent/steps.md) | 12 | 9 | 1 results; 2 profile-day; 3 held; 4 form; 5 confirmed; 6 appointments; 7 notice; 8–10 (no screenshot); 11 mail-inbox; 12 mail-message |
| [duplicate-retry](duplicate-retry/steps.md) | 4 | 4 | 1 form; 2 double-click; 3 second-form; 4 retried |
| [error-codes](error-codes/steps.md) | 10 | 10 | 1 intake-guard; 2 real-intake-required; 3 real-invalid-intake-answer; 4 real-invalid-visit-reason; 5 shown-not-accepting-new-patients; 6 shown-coverage-required; 7 shown-coverage-inactive; 8 shown-invalid-visit-reason; 9 shown-intake-required; 10 shown-invalid-intake-answer |
| [history-text](history-text/steps.md) | 6 | 6 | 1 booked; 2 intake-updated; 3 reminder-sent; 4 completed; 5 cancelled-by-practice; 6 cancelled-by-patient |
| [hold-expired](hold-expired/steps.md) | 6 | 5 | 1 held; 2 (no screenshot); 3 book-stale; 4 expired; 5 held-again; 6 booked |
| [independent-update](independent-update/steps.md) | 8 | 5 | 1 before; 2 (no screenshot); 3 not-yet; 4 opened; 5 (no screenshot); 6 closed; 7 (no screenshot); 8 mcp-saved |
| [language-filter](language-filter/steps.md) | 3 | 3 | 1 options; 2 lang-farsi; 3 lang-spanish |
| [link-footer](link-footer/steps.md) | 28 | 1 | 1 footer; 2–28 (no screenshot) |
| [navigation](navigation/steps.md) | 19 | 19 | 1 direct-home; 2 direct-results; 3 direct-provider; 4 direct-specialties; 5 direct-specialty; 6 direct-book; 7 direct-appointments; 8 direct-appointment; 9 deep-link-open; 10 deep-link-object-id; 11 back; 12 forward; 13 unknown-provider; 14 unknown-specialty; 15 unknown-appointment; 16 unknown-book; 17 unknown-path; 18 released; 19 released-back |
| [out-of-network-self-pay](out-of-network-self-pay/steps.md) | 5 | 5 | 1 profile; 2 held; 3 out-of-network; 4 self-pay; 5 booked |
| [pager](pager/steps.md) | 3 | 3 | 1 results-page-1; 2 results-page-2; 3 results-page-3 |
| [phone-width](phone-width/steps.md) | 16 | 16 | 1 home; 2 results; 3 results-plan; 4 profile; 5 profile-office; 6 specialties; 7 specialty; 8 booking; 9 appointments; 10 appointments-past; 11 saved; 12 appointment; 13 not-found; 14 unknown-clinician; 15 menu-site; 16 menu-app |
| [photos](photos/steps.md) | 6 | 5 | 1 results; 2 specialty; 3 profile; 4 (no screenshot); 5 no-photo-results; 6 no-photo-profile |
| [profile-availability](profile-availability/steps.md) | 13 | 12 | 1 sheet; 2 locations-plans; 3 reviews; 4 reviews-sorted; 5 availability; 6 other-location; 7 next-weeks; 8 day-times; 9 back; 10 hold-made; 11 hold-not-offered; 12 (no screenshot); 13 open-again |
| [refusals](refusals/steps.md) | 5 | 4 | 1 unknown-plan; 2 search-15-days; 3 unknown-provider; 4 availability-14-days; 5 (no screenshot) |
| [saved](saved/steps.md) | 5 | 5 | 1 profile; 2 saved; 3 list; 4 removed; 5 home |
| [search](search/steps.md) | 17 | 16 | 1 home; 2 suggest; 3 plan-picker; 4 results; 5 language; 6 saturday; 7 sorted; 8 broader; 9 page-2; 10 example-plan; 11 example-distance; 12 example-language; 13 example-saturday; 14 (no screenshot); 15 plan-dropped-search; 16 example-absent; 17 visit-network-note |
| [slot-taken](slot-taken/steps.md) | 6 | 5 | 1 held; 2 (no screenshot); 3 book-stale; 4 taken; 5 alternative-held; 6 booked |
| [specialty-directory](specialty-directory/steps.md) | 4 | 4 | 1 directory; 2 open-acupuncturists; 3 open-obgyns; 4 open-x-ray-facilities |
| [specialty-rows](specialty-rows/steps.md) | 3 | 2 | 1 (no screenshot); 2 row; 3 profile |
| [stale-two-tabs](stale-two-tabs/steps.md) | 8 | 8 | 1 tab-1-form; 2 tab-2-form; 3 tab-1-booked; 4 tab-2-stale; 5 tab-2-reloaded; 6 tab-1-saved; 7 tab-2-save-stale; 8 tab-2-save-reloaded |
| [control-sweep](control-sweep/report.md) | | | 529 control actions, 0 failed. Disabled controls: 9; out-of-scope (aria-disabled) controls: 20. Accessibility failures: 0. The refused management calls are in [denials.json](control-sweep/denials.json). |
