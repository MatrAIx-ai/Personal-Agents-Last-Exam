'use strict';
// Helpers for the tests of Estimates, Claims, Provider Services messages and Documents and
// notices. Not a test file: it lives in a subfolder, which tests/browser.cjs does not load.
const { isDeepStrictEqual } = require('node:util');
const { bound, fullName, mismatches, unbound } = require('./pages.cjs');

// A write's arguments without the two the page adds to every write.
const bare = ({ request_id: _requestId, expected_version: _expectedVersion, ...rest } = {}) => rest;

// The scene from just after a write: mismatches() compares a value with the first scene
// call of its read, and after a committed write the same read comes again with the record
// as the write left it.
const since = (t, write) => ({ calls: (name) => t.calls(name).filter((call) => call.index > write.index) });

// Checks that every value on the page is the value at its path in the read its region names,
// looked up in `scene` (the test's scene, or since(t, write)), and that no date, amount or
// percentage is shown outside a value. Returns the values shown.
async function checkValues(t, at, scene = t) {
  const shown = await bound(t.page);
  t.check(`${at}: every value shown is the value at its path in its read`, shown.length > 0 && mismatches(scene, shown).length === 0);
  t.check(`${at}: no date, amount or percentage is shown outside a value`, (await unbound(t.page)).length === 0);
  return shown;
}

// The text of the element a disabled control names in aria-describedby.
const reasonOf = (control) => control.evaluate((element) => {
  const described = document.getElementById(element.getAttribute('aria-describedby') || '');
  return described ? described.textContent : '';
});

// The control is disabled and the view-only reason it names is on screen.
async function deniedWithReason(page, control) {
  if (!(await control.isDisabled())) return false;
  const reason = await reasonOf(control);
  return /view only/i.test(reason) && page.getByText(reason, { exact: true }).first().isVisible();
}

// A send that met a conflict and was sent again: the first answer is stale_version, the page
// read `read` between the two sends, and the second send, with a new request ID and the
// version of the answer just before it, is stored. `write` is the scene's write.
function checkResent(t, { write, read }) {
  const answers = t.responses.filter((response) => response.name === write.name);
  const sends = t.requests.map((call, index) => ({ call, index })).filter((entry) => entry.call.name === write.name);
  const stored = t.responses.findIndex((response) => response.name === write.name && response.body.status === 'committed');
  t.check('The first send is refused as stale', answers.length === 2 && answers[0].body.status === 'stale_version');
  t.check(`The page reads ${read} again before the second send`, sends.length === 2
    && t.requests.slice(sends[0].index + 1, sends[1].index).some((call) => call.name === fullName(read)));
  t.check('The second send carries a new request ID and the version just read, and is stored', stored > 0
    && t.responses[stored - 1].body.status === 'ok'
    && isDeepStrictEqual(sends[1].call.arguments.expected_version, t.responses[stored - 1].body.version)
    && sends[1].call.arguments.request_id !== sends[0].call.arguments.request_id
    && isDeepStrictEqual(bare(sends[1].call.arguments), bare(write.arguments)));
}

module.exports = { bare, since, checkValues, reasonOf, deniedWithReason, checkResent };
