'use strict';
// Business tests for Morselog, one module per workflow. Run with `npm test` (node --test tests/business.test.cjs).
// The package data (data/*.json, built by the DATA tools) is used as shipped.

require('./workflows/model.cjs');        // seed validation, record hooks, contracts, package data, invariance, diagnostics
require('./workflows/diary.cjs');        // 1. log, convert, pin versions, edit/delete, copy, notes, completed days, totals
require('./workflows/foods.cjs');        // 2. search, custom foods (version chain, archive), recipes
require('./workflows/no-weight.cjs');    // 2b. restaurant foods whose weight is not published
require('./workflows/targets.cjs');      // 3. dated targets, defaults, professional limits
require('./workflows/biometrics.cjs');   // 4. readings, units, plausibility
require('./workflows/events.cjs');       // 5. device import and catalog corrections
require('./workflows/activity.cjs');     // 6. exercise, water, fasting
require('./workflows/body.cjs');         // 7. profile, goals, measures, macro scheduler, settings
require('./workflows/meals.cjs');        // 8. recipes, saved meals, repeating items, suggestions
require('./workflows/reports.cjs');      // 9. dashboard, reports, export
require('./workflows/sharing.cjs');      // 10. grants, preview, proposals, notices
require('./workflows/cycle.cjs');        // 11. the menstrual cycle, and the time of day on an entry
require('./workflows/walk.cjs');         // what an agent that had not built the App found wrong, on the diaries where it was seen
require('./workflows/perf.cjs');         // size per 1,000 entries and read speed on a large account
require('./workflows/coverage.cjs');     // where the foods of a seed come from, as tools/coverage.cjs counts them
require('./workflows/users.cjs');        // the hundred users of seeds/index.json: believable each, and no two alike
