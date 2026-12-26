const { setup, first, last } = require('../tests/harness.cjs');
const { draft, event } = setup(),
  b = draft();
event(first);
b.remove(0);
b.add(first.payload.sections[0], first.payload.accession_number);
require('node:assert/strict').throws(() => b.finish(), { code: 'missing_replacement_evidence' });
event(last);
b.remove(1);
b.add(last.payload.sections[0], last.payload.accession_number);
console.log(JSON.stringify(b.finish().certificate));
