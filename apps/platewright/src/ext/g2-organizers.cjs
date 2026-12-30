'use strict';
// Extension point for implementation group g2 (see r3 DESIGN-F1 "Parallel work plan").
// READS / WRITES: operation name (without "platewright.") -> handler(ctx, data, args).
// validateSeed(ctx, data): throws invalid_seed for records this group owns.
// records / objects: business records and their IDs, appended after the base ones.
// codes: error codes this group adds (they join the documented set in tests/inputs-table.cjs).
module.exports = {READS: {}, WRITES: {}, validateSeed() {}, records: () => [], objects: () => [], codes: []};
