'use strict';
// The 12 hand-written cases of the delivered dataset (data/reference/cases.json), page by page.
// For each case: the operation answers as the case states; the page that shows that answer
// prints the same values (every value on it equals the operation's answer, read again over
// MCP), among them every value the case states but nulls, IDs and the kind of answer; and each
// of the six patient pages of the case's member,
// Benefits summary in every network and Limitations and exclusions with all five panels open,
// agrees with the operations in the same way.
const { CASES, checkParity, leaves, addressOf, caseArguments, caseMember, lineParam } = require('./support/dataset.cjs');
const { encoded, valueAt, fullName } = require('./support/pages.cjs');

const PANELS = ['deductible', 'waiting_periods', 'missing_tooth', 'coordination', 'alternate_benefits'];
const COMMON = ['periodic-exam', 'cleaning', 'bitewing-xrays', 'full-mouth-xrays'];

async function memberPages(t, memberId, lookupLines) {
  const base = `/patients/${memberId}`;
  await t.open(`${base}/eligibility`);
  await checkParity(t, `${memberId} Eligibility`);
  const { views } = await t.read('eligibility.get', { member_id: memberId });
  await t.open(`${base}/benefits`);
  await checkParity(t, `${memberId} Benefits summary, ${views[0].name}`);
  for (const view of views.slice(1)) {
    await t.open(`${base}/benefits?network=${view.id}`);
    await checkParity(t, `${memberId} Benefits summary, ${view.name}`);
  }
  await t.open(`${base}/limitations?${PANELS.map((panel) => `panel=${panel}`).join('&')}`);
  t.check(`${memberId} Limitations and exclusions: the five panels are open and read`,
    t.requests.filter((call) => call.name === fullName('benefits.panel')).length >= PANELS.length);
  await checkParity(t, `${memberId} Limitations and exclusions`);
  await t.open(`${base}/lookup?${lookupLines.map((line) => `line=${encodeURIComponent(line)}`).join('&')}`);
  await checkParity(t, `${memberId} Procedure lookup`);
  await t.open(`${base}/totals`);
  await checkParity(t, `${memberId} Totals`);
  await t.open(`${base}/history`);
  await checkParity(t, `${memberId} Service history`);
}

module.exports = CASES.map((c, index) => ({
  name: `Dataset case ${index + 1} (${c.test}), ${c.title}: its page shows what the case states, and the member's patient pages agree with the operations`,
  modes: ['dataset'],
  async run(t) {
    const args = await caseArguments(t, c.check);
    const answer = await t.read(c.check.operation, args);
    const expected = leaves(c.check.expect);
    const wrong = expected.filter(([field, value]) => encoded(valueAt(answer, field)) !== encoded(value));
    t.check(`${c.check.operation} answers as the case states${wrong.length ? ` (differs at ${wrong.map(([field]) => field).join(', ')})` : ''}`, wrong.length === 0);

    await t.open(addressOf(c.check.operation, args));
    const shown = await checkParity(t, `The ${c.check.operation} page`);
    const own = shown.filter((item) => item.call && fullName(item.call.name) === fullName(c.check.operation));
    // Every value the case states is printed, as stated, except a null (nothing to print), an ID
    // (pages show names) and the kind of answer (the page shows its text instead).
    const required = expected.filter(([field, value]) => value !== null && !/(^|\.)(id|answer)$/.test(field));
    const missing = required.filter(([field]) => !own.some((item) => item.field === field));
    const misprinted = expected.filter(([field, value]) => own.some((item) => item.field === field && item.value !== encoded(value)));
    t.check(`The page prints every value the case states, each as stated${missing.length ? ` (missing ${missing.map(([field]) => field).join(', ')})` : ''}${misprinted.length ? ` (differs at ${misprinted.map(([field]) => field).join(', ')})` : ''}`,
      missing.length === 0 && misprinted.length === 0);
    await t.shot(`case-${String(index + 1).padStart(2, '0')}-${c.id}`);

    const lookupLines = c.check.operation === 'procedures.lookup' ? args.lines.map(lineParam) : COMMON;
    await memberPages(t, caseMember(c), lookupLines);
  },
}));
