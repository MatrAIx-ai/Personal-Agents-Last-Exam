'use strict';
// Business tests for Visitwise, one module per workflow. Run with `npm test` (node --test tests/business.test.cjs).
// App-only: the package data (data/*.json) and fixtures/minimal.json at the clock in fixtures/clock.json. Core, MCP,
// permissions, persistence and Mail delivery are tested from the repository root in tests/mcp/.

require('./workflows/model.cjs');          // seed validation, record hooks, contracts, package data, invariance, diagnostics
require('./workflows/search.cjs');         // 1. search, filters, list and map
require('./workflows/availability.cjs');   // 2. profile and availability (templates, exceptions, holds, occupancy, DST)
require('./workflows/booking.cjs');        // 3. hold and book for self or a dependent, every refusal in order
require('./workflows/holds.cjs');          //    hold status (holds.get), the household's active holds and the clock
require('./workflows/notices.cjs');        //    the booking notice and its Mail wire message
require('./workflows/events.cjs');         // 5. slot.opened, slot.closed and provider.plan_dropped
require('./workflows/seed-v2.cjs');        //    seed shape v2 published fields, discovery-only providers, age eligibility
require('./workflows/listing.cjs');        //    language options, next available, accepts line, history text, seeds 1..N
require('./workflows/household.cjs');      // 6. household, saved providers, appointments, reviews, specialties
require('./workflows/perf.cjs');           // speed on a full-size generated seed
