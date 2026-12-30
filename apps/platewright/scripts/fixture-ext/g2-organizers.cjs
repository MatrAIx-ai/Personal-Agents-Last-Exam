'use strict';
// Fixture fragment of group g2, called by scripts/build-fixtures.cjs.
// minimal(data): add this group's seed records to the minimal household (in place).
// referenceBase(data): add seeded records to the reference household before the replay.
// steps(): extra replay steps [{at, order, tool, args}] or [{at, order, event}], before the loaded time.
module.exports = {minimal() {}, referenceBase() {}, steps: () => []};
