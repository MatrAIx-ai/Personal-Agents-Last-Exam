'use strict';
// Business tests for Visitwise, one module per workflow. Run with `npm test` (node --test tests/business.test.cjs).
// App-only, at the clock in fixtures/clock.json. Most run on tests/fixtures/ (four cities of invented clinicians and one
// household); those that say so run on the package catalog and fixtures/minimal.json. Core, MCP, permissions, persistence
// and Mail delivery are tested from the repository root in tests/mcp/.

require('./workflows/model.cjs');          // seed validation, record hooks, contracts, package data and catalog, invariance, diagnostics
require('./workflows/search.cjs');         // 1. search, filters, list and map
require('./workflows/availability.cjs');   // 2. profile and availability (templates, exceptions, holds, occupancy, DST)
require('./workflows/booking.cjs');        // 3. hold and book for self or a dependent, every refusal in order
require('./workflows/holds.cjs');          //    hold status (holds.get), the household's active holds and the clock
require('./workflows/notices.cjs');        //    the booking notice and its Mail wire message
require('./workflows/visits.cjs');         // 4. reschedule, cancel, fees, plan and intake changes, calendar export, book again
require('./workflows/events.cjs');         // 5. slot.opened, slot.closed and provider.plan_dropped
require('./workflows/practice-events.cjs'); //   the other practice-side events, reminders, simulated reviews
require('./workflows/published.cjs');      //    published fields, listing-only clinicians, care sites, age eligibility
require('./workflows/listing.cjs');        //    language options, next available, accepts line, history text, every seed
require('./workflows/household.cjs');      // 6. household, saved providers, appointments, reviews, specialties
require('./workflows/family.cjs');         //    patients, insurance, own reviews, care team, notices read
require('./workflows/account.cjs');        //    profile, preferences, simulated sign-up, sign-in and password reset
require('./workflows/places.cjs');         // cities, places to search and every office's own clock
require('./workflows/filters.cjs');        // every filter, its options, and the two ways slots are read
require('./workflows/directory.cjs');      // the browse pages and the search box
require('./workflows/walk.cjs');           // what an agent that had not built the App ran into as a patient
require('./workflows/second-walk.cjs');    //    its second walk
require('./workflows/third-look.cjs');     //    and the third look
require('./workflows/well-guide.cjs');     // the Well Guide's list, from the visits of every kind of household
require('./workflows/perf.cjs');           // speed on the package catalog
require('./leak-check.test.cjs');           // tools/leak-check.cjs finds planted leaks and never passes having checked nothing
