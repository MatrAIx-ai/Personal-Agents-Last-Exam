'use strict';
// Every generic component of gui/lib/ui.js, mounted once inside the running portal,
// with the markup the pages and the Task's agent rely on: tabs, collapsible panels,
// tables with header cells, alerts, labelled fields, disabled actions with a reason,
// data-field binding, and the money, date and percent formats.
const { isDeepStrictEqual } = require('node:util');

const SCENE = 'practice-view';

module.exports = [
  {
    name: 'Components: each generic component of ui.js renders with its semantic markup',
    scene: SCENE,
    async run(t) {
      const { page } = t;
      const zone = t.call('practice.get').result.timezone;
      await t.open('/practice');
      const computed = await page.evaluate(async (portalZone) => {
        const ui = await import('/lib/ui.js');
        const lab = ui.h('div', { id: 'component-lab', class: 'stack' });
        document.body.append(lab);
        window.lab = { loads: 0, selected: [], page: null };
        const views = ui.tabs({
          label: 'Lab views',
          id: 'lab-tabs',
          selected: 'b',
          items: [{ id: 'a', label: 'View A' }, { id: 'b', label: 'View B', field: 'views.1.name' }, { id: 'c', label: 'View C' }],
          onSelect: (id, panel) => { window.lab.selected.push(id); panel.replaceChildren(`Panel ${id}`); },
        });
        views.panel.append('Panel b');
        const form = ui.h('form', { 'aria-label': 'Lab form', novalidate: true },
          ui.field({ label: 'Lab date', name: 'date', type: 'date', value: '2026-11-18', hint: 'The date to answer for.' }),
          ui.field({ label: 'Lab procedure', name: 'procedure', type: 'select', placeholder: 'Choose a procedure', value: 'p2', options: [{ group: 'Lab group', options: [{ value: 'p1', label: 'Lab exam' }] }, { value: 'p2', label: 'Lab crown' }] }),
          ui.field({ label: 'Lab note', name: 'note', type: 'textarea', value: 'Line one' }),
          ui.radios({ legend: 'Lab search by', name: 'by', value: 'id', options: [{ value: 'id', label: 'Lab member ID' }, { value: 'name', label: 'Lab name' }] }),
          ui.checkbox({ label: 'Lab include', name: 'include', checked: true }),
          ui.button({ label: 'Lab submit', type: 'submit' }),
          ui.button({ label: 'Lab denied', deniedReason: 'Lab reason sentence.' }),
          ui.linkButton({ href: '/claims/new', label: 'Lab new claim' }));
        ui.append(lab, [
          ui.section({
            title: 'Lab section',
            children: ui.facts([
              { label: 'Lab member', value: 'M-7', field: 'member.id', raw: 'M-7' },
              { label: 'Lab maximum', value: ui.money(150000, { field: 'annual_max_cents' }) },
            ], { label: 'Lab facts' }),
          }),
          ui.subnav({ label: 'Lab pages', items: [{ href: '/practice', label: 'Lab here', current: true }, { href: '/practice?lab=1', label: 'Lab there' }] }),
          ui.table({
            caption: 'Lab lines',
            rowsField: 'lines',
            columns: [
              { key: 'name', label: 'Procedure', field: 'name', header: true },
              { key: 'paid_cents', label: 'Corvane paid', field: 'paid_cents', format: 'money', align: 'end' },
              { key: 'patient_pays_pct', label: 'Patient pays (coinsurance)', field: 'patient_pays_pct', format: 'percent', align: 'end' },
              { key: 'last_paid', label: 'Last paid', field: 'last_paid', format: 'date' },
            ],
            rows: [
              { name: 'Lab cleaning', paid_cents: 123456, patient_pays_pct: 20, last_paid: '2026-02-03' },
              { name: 'Lab filling', paid_cents: 0, patient_pays_pct: 0, last_paid: null },
            ],
          }),
          ui.table({ caption: 'Lab empty', columns: [{ key: 'x', label: 'Lab column' }], rows: [], empty: 'Lab nothing here.' }),
          views.element,
          ui.collapsible({ title: 'Lab panel', id: 'lab-panel', load: async () => { window.lab.loads += 1; return ui.prose('Lab first paragraph.\n\nLab second paragraph.'); } }),
          ui.collapsible({ title: 'Lab broken panel', load: async () => { throw new TypeError('Lab loader defect'); } }),
          ui.notice({ kind: 'error', text: 'Lab error message', code: 'lab_code' }),
          ui.notice({ kind: 'success', text: 'Lab saved' }),
          form,
          ui.badge('Lab active', { tone: 'success', field: 'member.status', raw: 'active' }),
          ui.pager({ page: 2, pageCount: 3, label: 'Lab pages of results', onPage: (next) => { window.lab.page = next; } }),
          ui.loading('Lab loading'),
          ui.empty('Lab empty state'),
        ]);
        ui.setFieldError(form.querySelector('.field'), 'Lab field error');
        let style = 'allowed';
        try { ui.h('div', { style: 'color: red' }); } catch { style = 'blocked'; }
        // Times: the zone the shell set from practice.get, then fixed lab zones; the
        // browser itself runs in a zone 21 hours ahead of Phoenix.
        const instant = '2026-11-19T05:30:00Z';
        const atBoot = ui.formatDateTime(instant);
        ui.setTimeZone(portalZone);
        const inPortalZone = ui.formatDateTime(instant);
        ui.setTimeZone('America/Phoenix');
        const phoenix = [ui.formatDateTime(instant), ui.formatDate(instant), ui.formatDateTime('2026-11-18T14:05:00-07:00'),
          ui.formatDateTime('2026-11-19t05:30:00z'), ui.formatDateTime('2026-11-18T09:00:00')];
        ui.setTimeZone('America/New_York');
        const newYork = ui.formatDateTime('2026-11-18T14:05:00-07:00');
        // Without the zone an instant's day is unknown; a time without an offset is portal time.
        ui.setTimeZone(null);
        const withoutZone = [() => ui.formatDateTime(instant), () => ui.formatDate(instant), () => ui.formatDateTime('2026-11-18T23:45:00')]
          .map((format) => { try { return format(); } catch { return 'refused'; } });
        let unknownZone = 'accepted';
        try { ui.setTimeZone('Nowhere/Lab'); } catch { unknownZone = 'rejected'; }
        ui.setTimeZone(portalZone);
        ui.report({ name: 'CallError', code: 'invalid_input', message: 'Lab expected outcome' });
        ui.report({ name: 'CallError', code: 'invalid_arguments', message: 'Lab page defect' });
        return {
          money: [ui.formatMoney(123456), ui.formatMoney(-500), ui.formatMoney(0), ui.formatMoney(7)],
          date: ui.formatDate('2026-02-03'),
          times: { atBoot, inPortalZone, phoenix, newYork, withoutZone, unknownZone },
          percent: ui.formatPercent(80),
          humanize: ui.humanize('not_yet_effective'),
          parse: [ui.parseMoney('$1,234.5'), ui.parseMoney('12'), ui.parseMoney('1.234'), ui.parseMoney(''), ui.parseMoney('1,2,3'), ui.parseMoney('12,345.67')],
          errors: [
            ui.errorText({ code: 'invalid_input', message: 'Lab sentence for the form.' }),
            ui.errorText({ code: 'invalid_seed', message: 'Data does not match schemas/seed.schema.json' }),
            ui.errorText({}),
          ],
          values: ui.formValues(form),
          path: ui.getPath({ lines: [{ a: { b: 5 } }] }, 'lines.0.a.b'),
          style,
        };
      }, zone);

      t.check('Money, date and percent formats', isDeepStrictEqual(computed.money, ['$1,234.56', '-$5.00', '$0.00', '$0.07'])
        && computed.date === '02/03/2026' && computed.percent === '80%');
      t.check('The shell shows times in the zone practice.get names', typeof zone === 'string' && computed.times.atBoot === computed.times.inPortalZone);
      t.check('Times are shown in the portal zone, never the browser zone', isDeepStrictEqual(computed.times.phoenix,
        ['11/18/2026 10:30 PM', '11/18/2026', '11/18/2026 2:05 PM', '11/18/2026 10:30 PM', '11/18/2026 9:00 AM'])
        && computed.times.newYork === '11/18/2026 4:05 PM');
      t.check('Without the zone an instant is refused, not shown on a guessed day, and an unknown zone is refused',
        isDeepStrictEqual(computed.times.withoutZone, ['refused', 'refused', '11/18/2026 11:45 PM']) && computed.times.unknownZone === 'rejected');
      t.check('Codes without a label read as words', computed.humanize === 'Not yet effective');
      t.check('Amounts typed by a person become cents', isDeepStrictEqual(computed.parse, [123450, 1200, null, null, null, 1234567]));
      t.check('An App sentence reaches the screen, internal texts do not', computed.errors[0] === 'Lab sentence for the form.'
        && computed.errors[1] === computed.errors[2] && !computed.errors[1].includes('schema'));
      t.allowConsole(/Lab page defect|Lab loader defect/);
      t.check('A defect is logged to the console, an expected outcome is not', t.browserErrors.some((line) => line.includes('invalid_arguments: Lab page defect'))
        && !t.browserErrors.some((line) => line.includes('Lab expected outcome')));
      t.check('Form values are collected by name', isDeepStrictEqual(computed.values, { date: '2026-11-18', procedure: 'p2', note: 'Line one', by: 'id', include: 'on' }));
      t.check('data-field paths resolve against a result', computed.path === 5);
      t.check('The element builder refuses style attributes', computed.style === 'blocked');

      const lab = page.locator('#component-lab');
      const lines = lab.getByRole('table', { name: 'Lab lines' });
      t.check('A table is named by its caption and has column header cells', (await lines.locator('thead th[scope="col"]').count()) === 4);
      t.check('A table can have row header cells', (await lines.locator('tbody th[scope="row"]').count()) === 2);
      const paid = lines.locator('[data-field="lines.0.paid_cents"]');
      t.check('A table cell carries its result path and raw value', (await paid.innerText()) === '$1,234.56' && (await paid.getAttribute('data-value')) === '123456');
      const missing = lines.locator('[data-field="lines.1.last_paid"]');
      t.check('An empty value shows a dash and keeps its raw value', (await missing.innerText()) === '—' && (await missing.getAttribute('data-value')) === 'null');
      t.check('A table without rows says so', await lab.getByRole('table', { name: 'Lab empty' }).getByText('Lab nothing here.').isVisible());

      const tablist = lab.getByRole('tablist', { name: 'Lab views' });
      const tab = (name) => tablist.getByRole('tab', { name, exact: true });
      t.check('Tabs are a tablist of tab buttons', (await tablist.getByRole('tab').count()) === 3);
      t.check('The selected tab is marked and labels the tab panel',
        (await tab('View B').getAttribute('aria-selected')) === 'true'
        && (await tab('View A').getAttribute('aria-selected')) === 'false'
        && (await lab.getByRole('tabpanel', { name: 'View B' }).innerText()) === 'Panel b');
      t.check('A tab label from a result carries its path', (await tab('View B').getAttribute('data-field')) === 'views.1.name');
      await tab('View B').focus();
      await page.keyboard.press('ArrowRight');
      t.check('Arrow keys move between tabs', await tab('View C').evaluate((element) => element === document.activeElement));
      await page.keyboard.press('Enter');
      t.check('Enter selects the focused tab', (await tab('View C').getAttribute('aria-selected')) === 'true'
        && (await page.evaluate(() => window.lab.selected.join())) === 'c'
        && (await lab.getByRole('tabpanel', { name: 'View C' }).innerText()) === 'Panel c');
      await page.keyboard.press('ArrowRight');
      t.check('Arrow keys wrap around', await tab('View A').evaluate((element) => element === document.activeElement));
      await page.keyboard.press('End');
      t.check('End moves to the last tab', await tab('View C').evaluate((element) => element === document.activeElement));

      const toggle = lab.getByRole('button', { name: 'Lab panel' });
      t.check('A collapsible panel starts closed and fetches nothing', (await toggle.getAttribute('aria-expanded')) === 'false'
        && (await lab.getByRole('region', { name: 'Lab panel' }).count()) === 0
        && (await page.evaluate(() => window.lab.loads)) === 0);
      await toggle.click();
      const region = lab.getByRole('region', { name: 'Lab panel' });
      await region.getByText('Lab second paragraph.').waitFor();
      t.check('Opening the panel loads its content once', (await toggle.getAttribute('aria-expanded')) === 'true'
        && (await region.locator('p').count()) === 2 && (await page.evaluate(() => window.lab.loads)) === 1);
      await toggle.click();
      t.check('Closing the panel hides it', (await toggle.getAttribute('aria-expanded')) === 'false' && (await region.count()) === 0);
      await toggle.click();
      t.check('Opening it again does not load again', (await toggle.getAttribute('aria-expanded')) === 'true' && (await page.evaluate(() => window.lab.loads)) === 1);
      await lab.getByRole('button', { name: 'Lab broken panel' }).click();
      const broken = lab.getByRole('region', { name: 'Lab broken panel' }).getByRole('alert');
      await broken.waitFor();
      t.check('A panel whose loader fails shows an alert without internals and logs the defect',
        !(await broken.innerText()).includes('Lab loader defect') && t.browserErrors.some((line) => line.includes('Lab loader defect')));

      const alert = lab.getByRole('alert').filter({ hasText: 'Lab error message' });
      t.check('An error notice is an alert with its code', (await alert.count()) === 1 && (await alert.getAttribute('data-code')) === 'lab_code');
      t.check('A success notice is a status message', (await lab.getByRole('status').filter({ hasText: 'Lab saved' }).count()) === 1);
      t.check('A loading message is a status message', (await lab.getByRole('status').filter({ hasText: 'Lab loading' }).count()) === 1);

      const date = lab.getByLabel('Lab date', { exact: true });
      t.check('A field is labelled and described by its hint and its error',
        (await date.inputValue()) === '2026-11-18' && (await date.getAttribute('aria-invalid')) === 'true'
        && (await date.evaluate((input) => input.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id).textContent).join(' | ')))
          === 'The date to answer for. | Lab field error');
      t.check('A field error is an alert', (await lab.getByRole('alert').filter({ hasText: 'Lab field error' }).count()) === 1);
      const procedure = lab.getByLabel('Lab procedure', { exact: true });
      t.check('A select keeps its value and option groups', (await procedure.inputValue()) === 'p2' && (await procedure.locator('optgroup[label="Lab group"] option').count()) === 1);
      t.check('A text area is labelled', (await lab.getByLabel('Lab note', { exact: true }).inputValue()) === 'Line one');
      t.check('Radio buttons are a named group', (await lab.getByRole('group', { name: 'Lab search by' }).getByRole('radio').count()) === 2
        && await lab.getByRole('radio', { name: 'Lab member ID' }).isChecked());
      t.check('A checkbox is labelled', await lab.getByRole('checkbox', { name: 'Lab include' }).isChecked());
      const denied = lab.getByRole('button', { name: 'Lab denied' });
      t.check('A denied action is disabled and described by its reason', await denied.isDisabled()
        && (await denied.evaluate((button) => document.getElementById(button.getAttribute('aria-describedby')).textContent)) === 'Lab reason sentence.');
      t.check('An allowed action can be a link styled as a button', (await lab.getByRole('link', { name: 'Lab new claim' }).getAttribute('href')) === '/claims/new');

      const nav = lab.getByRole('navigation', { name: 'Lab pages', exact: true });
      t.check('A secondary navigation marks the current page', (await nav.getByRole('link', { name: 'Lab here' }).getAttribute('aria-current')) === 'page'
        && (await nav.getByRole('link', { name: 'Lab there' }).getAttribute('aria-current')) === null);
      t.check('Facts are a named group holding a description list of terms and values',
        (await lab.getByRole('group', { name: 'Lab facts' }).locator('dl.facts dt').allTextContents()).join('|') === 'Lab member|Lab maximum'
        && (await lab.locator('dl.facts [data-field="member.id"]').innerText()) === 'M-7');
      t.check('A bound amount shows money and keeps cents', (await lab.locator('[data-field="annual_max_cents"]').innerText()) === '$1,500.00'
        && (await lab.locator('[data-field="annual_max_cents"]').getAttribute('data-value')) === '150000');
      const badge = lab.locator('[data-field="member.status"]');
      t.check('A badge shows a label and keeps the code', (await badge.innerText()) === 'Lab active' && (await badge.getAttribute('data-value')) === 'active');
      const pager = lab.getByRole('navigation', { name: 'Lab pages of results' });
      await pager.getByRole('button', { name: 'Next' }).click();
      t.check('The pager reports its page and moves on', (await pager.innerText()).includes('Page 2 of 3') && (await page.evaluate(() => window.lab.page)) === 3);
      t.check('No element anywhere has a style attribute', (await page.locator('[style]').count()) === 0);
      await t.shot('components');
    },
  },
];
