'use strict';
// Limitations and exclusions: five panels, closed at first; opening one reads it
// (benefits.panel) once; the open panels are kept in the address, so a reload or a shared
// link opens and reads them again. Values come from the example scene.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, printed, patientPage, bound, mismatches } = require('./support/pages.cjs');

const TITLES = ['How the deductible applies', 'Waiting periods', 'Missing tooth clause', 'Coordination of benefits', 'Alternate benefits'];
const toggles = (page) => page.locator('#page .collapsible-toggle');
const expanded = (page) => toggles(page).evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-expanded')));
const panelArgs = (t) => sent(t, 'benefits.panel').map((item) => item.arguments);

// The open panel's text and plan version line, as {text, version}.
async function panelShown(page, title) {
  const region = page.getByRole('region', { name: title, exact: true });
  return { text: await region.locator('[data-field="panel.text"]').innerText(), version: await region.locator('.note').innerText() };
}

const panelExpected = (call) => ({
  text: call.result.panel.text.split(/\n\s*\n/).map((part) => part.trim()).join('\n\n'),
  version: `Plan version in force from ${printed(call.result.plan_version.effective_from)}.`,
});

async function toggle(t, title) {
  await t.page.getByRole('button', { name: title, exact: true }).click();
  await t.page.waitForFunction(() => !document.querySelector('#page .collapsible-region .loading'));
  await t.ready();
}

module.exports = [
  {
    name: 'Limitations and exclusions: five panels closed at first; opening one reads it once; the open panels stay in the address across reload and direct access',
    scene: 'limitations-panels',
    async run(t) {
      const { page } = t;
      const header = t.call('eligibility.get');
      const panels = t.calls('benefits.panel');
      const callFor = (id) => panels.find((call) => call.arguments.panel === id);
      await t.open('/patients/m-0410/limitations');
      t.check('The header is read with eligibility.get and no panel is read', isDeepStrictEqual(sent(t, 'eligibility.get').map((item) => item.arguments), [header.arguments])
        && panelArgs(t).length === 0);
      await patientPage(t, { route: 'limitations', call: header });
      t.check('The five panels are listed in order, each a button that is not expanded', isDeepStrictEqual(await toggles(page).allInnerTexts(), TITLES)
        && isDeepStrictEqual(await expanded(page), Array(5).fill('false')));

      const waiting = callFor('waiting_periods');
      await toggle(t, 'Waiting periods');
      t.check('Opening Waiting periods sent one benefits.panel for it', isDeepStrictEqual(panelArgs(t), [waiting.arguments]));
      t.check('Only Waiting periods is expanded', isDeepStrictEqual(await expanded(page), ['false', 'true', 'false', 'false', 'false']));
      t.check('The panel shows the text of the plan version in force', isDeepStrictEqual(await panelShown(page, 'Waiting periods'), panelExpected(waiting))
        && waiting.result.panel.title === 'Waiting periods');
      t.check('The address holds the open panel', isDeepStrictEqual(address(page), { pathname: '/patients/m-0410/limitations', query: { panel: 'waiting_periods' } }));
      await t.shot('limitations');

      await toggle(t, 'Waiting periods');
      await toggle(t, 'Waiting periods');
      t.check('Closing and opening again reads nothing more', panelArgs(t).length === 1
        && isDeepStrictEqual(await expanded(page), ['false', 'true', 'false', 'false', 'false']));

      for (const title of ['How the deductible applies', 'Missing tooth clause', 'Coordination of benefits', 'Alternate benefits']) await toggle(t, title);
      const ids = panels.map((call) => call.arguments.panel);
      t.check('Each panel was read once, when opened', isDeepStrictEqual(panelArgs(t), panels.map((call) => call.arguments)));
      for (const call of panels) {
        t.check(`${call.result.panel.title}: the panel shows its text`, TITLES.includes(call.result.panel.title)
          && isDeepStrictEqual(await panelShown(page, call.result.panel.title), panelExpected(call)));
      }
      t.check('The address lists the open panels in page order', isDeepStrictEqual(address(page).query.panel,
        ['deductible', 'waiting_periods', 'missing_tooth', 'coordination', 'alternate_benefits']) && ids.length === 5);
      const shown = await bound(page);
      t.check('Every value shown is the value at its path in its read', shown.length > 0 && mismatches(t, shown).length === 0);

      await t.reload();
      await page.waitForFunction(() => !document.querySelector('#page .collapsible-region .loading'));
      t.check('A reload opens the five panels again and reads each once more', isDeepStrictEqual(await expanded(page), Array(5).fill('true'))
        && panelArgs(t).length === 10);
      for (const call of panels) t.check(`${call.result.panel.title}: shown again after the reload`, isDeepStrictEqual(await panelShown(page, call.result.panel.title), panelExpected(call)));

      await t.open('/patients/m-0410/limitations?panel=coordination');
      await page.waitForFunction(() => !document.querySelector('#page .collapsible-region .loading'));
      t.check('A link with one panel opens that panel only', isDeepStrictEqual(await expanded(page), ['false', 'false', 'false', 'true', 'false'])
        && isDeepStrictEqual(await panelShown(page, 'Coordination of benefits'), panelExpected(callFor('coordination'))));
    },
  },
];
