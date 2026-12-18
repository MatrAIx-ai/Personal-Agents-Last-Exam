'use strict';
// Estimates (W4) and Claims (W5), the same tests for both: the list and its status filter,
// a page for each state with the amount headings and the reason of a denied line, an unknown
// number, the new form opened directly (the patient found with the patient search form) and
// with view-only access, a new request (entries checked, a refused line, the receipt), cancel
// or void, and a new request, cancel or void after the data changed elsewhere. Expected values
// come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { bound, fullName, money, sameCall, sent, texts } = require('./support/pages.cjs');
const { bare, checkResent, checkValues, deniedWithReason, since } = require('./support/workflow.cjs');

const KINDS = [
  {
    title: 'Estimates', heading: 'Estimate', noun: 'estimate', base: '/estimates', rows: 'estimates', item: 'estimate', id: 'estimate_id',
    list: 'estimates.list', get: 'estimates.get', create: 'estimates.request', close: 'estimates.cancel',
    newLabel: 'New estimate request', formName: 'Estimate request', numberLabel: 'Estimate number', submit: 'Send estimate request', dateKey: 'planned_date', dateLabel: 'Planned date',
    stamp: 'requested_at', closeLabel: 'Cancel estimate', open: 'pending', closed: 'cancelled', receipt: 'Estimate request sent', closedNotice: 'Estimate cancelled',
    amounts: [['Corvane would pay', 'corvane_would_pay_cents'], ['Patient would owe', 'patient_would_owe_cents']],
    statuses: { pending: 'Pending', answered: 'Answered', expired: 'Expired', cancelled: 'Cancelled' },
    scenes: { view: 'estimates-view', create: 'estimate-request', close: 'estimate-cancel' },
  },
  {
    title: 'Claims', heading: 'Claim', noun: 'claim', base: '/claims', rows: 'claims', item: 'claim', id: 'claim_id',
    list: 'claims.list', get: 'claims.get', create: 'claims.submit', close: 'claims.void',
    newLabel: 'New claim', formName: 'Claim', numberLabel: 'Claim number', submit: 'Submit claim', dateKey: 'date_of_service', dateLabel: 'Date of service',
    stamp: 'submitted_at', closeLabel: 'Void claim', open: 'received', closed: 'voided', receipt: 'Claim submitted', closedNotice: 'Claim voided',
    amounts: [['Corvane paid', 'corvane_paid_cents'], ['Patient owes', 'patient_owes_cents']],
    statuses: { received: 'Received', processed: 'Processed', voided: 'Voided' },
    scenes: { view: 'claims-view', create: 'claim-submit', close: 'claim-void' },
  },
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Every value shown comes from this read.
const from = (shown, call) => shown.every((item) => item.call && sameCall(item.call, call));

// The data-field of each body cell under the column headed `label`, and of the totals cell
// under it. A cell may span columns: the footer's first cell spans Line, Procedure and Tooth,
// and the reason of a denied line spans the four amount columns.
function columnFields(table, label) {
  return table.evaluate((element, heading) => {
    const heads = Array.from(element.querySelectorAll('thead th')).map((th) => th.textContent.trim());
    const index = heads.indexOf(heading);
    if (index < 0) return null;
    const cellAt = (row) => {
      let end = 0;
      for (const cell of row.children) {
        end += cell.colSpan || 1;
        if (end > index) return cell;
      }
      return null;
    };
    const fieldOf = (cell) => {
      const node = cell && (cell.dataset.field ? cell : cell.querySelector('[data-field]'));
      return node ? node.dataset.field : null;
    };
    const foot = element.querySelector('tfoot tr');
    return {
      body: Array.from(element.querySelectorAll('tbody tr')).map((tr) => fieldOf(cellAt(tr))),
      total: foot ? fieldOf(cellAt(foot)) : null,
    };
  }, label);
}

// Fills in the procedure lines from row first + 1 on, adding rows as needed.
async function fillLines(form, lines, first = 0) {
  for (const [index, line] of lines.entries()) {
    const n = first + index + 1;
    if ((await form.getByLabel(`Line ${n} procedure`).count()) === 0) await form.getByRole('button', { name: 'Add a line' }).click();
    await form.getByLabel(`Line ${n} procedure`).selectOption(line.procedure_id);
    await form.getByLabel(`Line ${n} tooth`).fill(line.tooth || '');
    await form.getByLabel(`Line ${n} fee`).fill(money(line.fee_cents));
  }
}

// Every row of the form as it stands, {procedure_id, tooth, fee}; typed() gives a request's
// lines the same way.
async function rowsOf(form) {
  const rows = [];
  for (let n = 1; (await form.getByLabel(`Line ${n} procedure`).count()) > 0; n += 1) {
    rows.push({
      procedure_id: await form.getByLabel(`Line ${n} procedure`).inputValue(),
      tooth: await form.getByLabel(`Line ${n} tooth`).inputValue(),
      fee: await form.getByLabel(`Line ${n} fee`).inputValue(),
    });
  }
  return rows;
}
const typed = (lines) => lines.map((line) => ({ procedure_id: line.procedure_id, tooth: line.tooth || '', fee: money(line.fee_cents) }));

function tests(k) {
  const statusOf = (shown, path) => texts(shown).get(`${path}.status`);
  return [
    {
      name: `${k.title}: the list shows every ${k.noun} newest first with its status and totals, and the status filter stays in the address`,
      scene: k.scenes.view,
      async run(t) {
        const { page } = t;
        const listed = t.calls(k.list).find((call) => isDeepStrictEqual(call.arguments, {}));
        const all = listed.result;
        const filter = t.calls(k.list).find((call) => call.arguments.status);
        const ids = (shown) => shown.filter((item) => new RegExp(`^${k.rows}\\.\\d+\\.${k.id}$`).test(item.field)).map((item) => item.value);
        await t.open(k.base);
        t.check(`The page heading is ${k.title}`, (await page.getByRole('heading', { level: 1 }).innerText()) === k.title);
        let shown = await checkValues(t, 'The list');
        t.check(`The list is the read of every ${k.noun}`, from(shown, listed));
        t.check('The rows come in the order of the read, newest first', isDeepStrictEqual(ids(shown), all[k.rows].map((row) => row[k.id])));
        t.check('Each status reads as a word', all[k.rows].every((row, index) => statusOf(shown, `${k.rows}.${index}`) === k.statuses[row.status]));
        const table = page.locator('#page table');
        for (const [label, key] of k.amounts) {
          const cells = await columnFields(table, label);
          t.check(`The column "${label}" holds ${key} on every row`, cells !== null
            && cells.body.every((field, index) => field === `${k.rows}.${index}.${key}`));
        }
        const text = await page.locator('#page').innerText();
        const internal = all[k.rows].flatMap((row) => [row.provider.id, row[k.stamp]]);
        t.check('No provider ID or stored time is on screen', internal.every((value) => !text.includes(value)));
        t.check(`${k.newLabel} is disabled, with the reason beside it`, await deniedWithReason(page, page.getByRole('button', { name: k.newLabel })));
        await t.shot(`${k.title} list`);

        const label = k.statuses[filter.arguments.status];
        await page.getByRole('navigation', { name: `${k.title} by status` }).getByRole('link', { name: label, exact: true }).click();
        await page.waitForURL(new RegExp(`${escape(k.base)}\\?status=${filter.arguments.status}$`));
        await t.ready();
        shown = await checkValues(t, `The list filtered to ${label}`);
        t.check(`The filter ${label} reads only those ${k.noun}s`, isDeepStrictEqual(t.requests[t.requests.length - 1].arguments, filter.arguments)
          && from(shown, filter) && isDeepStrictEqual(ids(shown), filter.result[k.rows].map((row) => row[k.id])));
        t.check('The chosen filter is marked as current', (await page.getByRole('link', { name: label, exact: true }).getAttribute('aria-current')) === 'page');
        await t.reload();
        t.check('After a reload the list is still filtered', from(await checkValues(t, 'After a reload'), filter)
          && isDeepStrictEqual(t.requests[t.requests.length - 1].arguments, filter.arguments));
        await page.goBack();
        await page.waitForURL(new RegExp(`${escape(k.base)}$`));
        await t.ready();
        t.check('Back shows the whole list again', isDeepStrictEqual(ids(await bound(page)), all[k.rows].map((row) => row[k.id])));
      },
    },
    {
      name: `${k.title}: a page for each state shows the ${k.noun}, its lines under "${k.amounts[0][0]}" and "${k.amounts[1][0]}", and its totals`,
      scene: k.scenes.view,
      async run(t) {
        const { page } = t;
        const reads = t.calls(k.get).filter((call) => call.result.status === 'ok');
        t.check(`The scene has a ${k.noun} in every state`, Object.keys(k.statuses).every((status) => reads.some((call) => call.result[k.item].status === status)));
        const denied = reads.flatMap((call) => call.result[k.item].lines).filter((line) => line.outcome === 'denied');
        t.check('Every denied line in the scene has a reason and no amounts', denied.every((line) => line.reason
          && ['allowed_cents', 'deductible_cents', ...k.amounts.map(([, key]) => key)].every((key) => line[key] === null)));
        await t.open(k.base);
        await page.getByRole('link', { name: reads[0].arguments[k.id], exact: true }).click();
        await page.waitForURL(`**${k.base}/${reads[0].arguments[k.id]}`);
        await t.ready();
        for (const [index, read] of reads.entries()) {
          const item = read.result[k.item];
          const at = `${item[k.id]} (${item.status})`;
          if (index > 0) await t.open(`${k.base}/${item[k.id]}`);
          t.check(`${at}: the heading names the ${k.noun}`, (await page.getByRole('heading', { level: 1 }).innerText()) === `${k.heading} ${item[k.id]}`);
          const shown = await checkValues(t, at);
          t.check(`${at}: the page shows the read of this ${k.noun}, its number among the values`, from(shown, read)
            && texts(shown).get(`${k.item}.${k.id}`) === item[k.id]);
          t.check(`${at}: the status reads ${k.statuses[item.status]}`, statusOf(shown, k.item) === k.statuses[item.status]);
          t.check(`${at}: every line and every total is shown`, item.lines.every((_, line) => shown.some((entry) => entry.field === `${k.item}.lines.${line}.procedure.name`))
            && ['fee_cents', ...k.amounts.map(([, key]) => key)].every((key) => shown.some((entry) => entry.field === `${k.item}.totals.${key}`)));
          t.check(`${at}: the pricing network is shown only once it is priced`, shown.some((entry) => entry.field === `${k.item}.network.name`) === Boolean(item.network));
          const table = page.locator('#page table');
          // On a denied line the reason stands under each amount heading.
          const expected = (line, key) => `${k.item}.lines.${line}.${item.lines[line].outcome === 'denied' ? 'reason' : key}`;
          for (const [label, key] of [['Allowed', 'allowed_cents'], ['Deductible', 'deductible_cents'], ...k.amounts]) {
            const cells = await columnFields(table, label);
            t.check(`${at}: the column "${label}" holds ${key} on every line (the reason on a denied one) and in the total`, cells !== null
              && cells.body.length === item.lines.length && cells.body.every((field, line) => field === expected(line, key))
              && cells.total === `${k.item}.totals.${key}`);
          }
          for (const [line, entry] of item.lines.entries()) {
            if (entry.outcome !== 'denied') continue;
            const row = await table.locator('tbody tr').nth(line).innerText();
            t.check(`${at}: line ${entry.line_no} is denied, so its reason stands in place of the amounts and no $0.00 is shown`,
              row.includes(entry.reason) && !row.includes('$0.00'));
          }
          const close = page.getByRole('button', { name: k.closeLabel });
          if (item.status === k.open) t.check(`${at}: ${k.closeLabel} is disabled, with the reason beside it`, await deniedWithReason(page, close));
          else t.check(`${at}: there is no ${k.closeLabel} button`, (await close.count()) === 0);
          t.check(`${at}: Ask Provider Services is disabled, with the reason beside it`, await deniedWithReason(page, page.getByRole('button', { name: 'Ask Provider Services' })));
          await t.shot(`${k.noun} ${item[k.id]} ${item.status}`);
        }
      },
    },
    {
      name: `${k.title}: an unknown number says so; the new ${k.noun} form opened directly asks for the patient first, and with view-only access it cannot be sent`,
      scene: k.scenes.view,
      async run(t) {
        const { page } = t;
        const missing = t.calls(k.get).find((call) => call.result.status === 'not_found');
        await t.open(`${k.base}/${missing.arguments[k.id]}`);
        t.check('An unknown number shows the reason', (await page.locator('#page').getByRole('alert').innerText()) === missing.result.message);
        t.check(`A link leads back to all ${k.noun}s`, (await page.locator('#page').getByRole('link', { name: `All ${k.noun}s` }).getAttribute('href')) === k.base);

        const search = t.call('members.search');
        const lookup = t.call('procedures.lookup');
        const providers = t.call('practice.get').result.practice.providers;
        await t.open(`${k.base}/new`);
        const step = page.getByRole('region', { name: 'Find the patient' });
        const finder = step.getByRole('form', { name: 'Patient search' });
        t.check('Opened directly, the form first asks for the patient with the patient search form', await finder.isVisible());
        t.check('No procedure list is read before a patient is chosen', sent(t, lookup.name).length === 0);
        if (search.arguments.member_id) {
          await finder.getByLabel('Member ID', { exact: true }).fill(search.arguments.member_id);
        } else {
          await finder.getByLabel('Name and date of birth').check();
          await finder.getByLabel('Last name', { exact: true }).fill(search.arguments.last_name);
          await finder.getByLabel('First name', { exact: true }).fill(search.arguments.first_name);
        }
        await finder.getByLabel('Date of birth', { exact: true }).fill(search.arguments.date_of_birth);
        await finder.getByRole('button', { name: 'Search' }).click();
        const member = search.result.members.find((item) => item.member_id === lookup.arguments.member_id);
        const choose = step.getByRole('button', { name: `Choose ${member.first_name} ${member.last_name}` });
        await choose.waitFor();
        await checkValues(t, 'The search results');
        const searched = sent(t, search.name);
        t.check('The search is sent as typed', searched.length === 1 && isDeepStrictEqual(searched[0].arguments, search.arguments));
        await t.shot(`new ${k.noun} find the patient`);
        await choose.click();
        await page.waitForURL(`**${k.base}/new?member=${member.member_id}`);
        await t.ready();
        t.check('Choosing the patient opens the form for them, as the procedure list read them', from(await checkValues(t, 'The form'), lookup)
          && sent(t, lookup.name).some((call) => isDeepStrictEqual(call.arguments, lookup.arguments)));
        t.check('Choose another patient goes back to the search', (await page.getByRole('link', { name: 'Choose another patient' }).getAttribute('href')) === `${k.base}/new`);
        const form = page.getByRole('form', { name: k.formName });
        t.check('The provider list holds the practice\'s providers', isDeepStrictEqual(
          await form.getByLabel('Treating provider').locator('option').allInnerTexts(), ['Choose a provider', ...providers.map((item) => item.name)]));
        t.check('The procedure list holds every procedure, by name', isDeepStrictEqual(
          await form.getByLabel('Line 1 procedure').locator('option').allInnerTexts(), ['Choose a procedure', ...lookup.result.procedures.map((item) => item.name)]));
        t.check(`${k.submit} is disabled, with the reason beside it`, await deniedWithReason(page, form.getByRole('button', { name: k.submit })));
        t.check('The entries cannot be changed', await form.getByLabel('Treating provider').isDisabled()
          && await form.getByRole('button', { name: 'Add a line' }).isDisabled());
        await t.shot(`new ${k.noun} view only`);
        t.check('Nothing was sent', sent(t, k.create).length === 0);
      },
    },
    {
      name: `${k.title}: a new ${k.noun} from a patient's page: entries are checked, a refused line keeps what was typed and is the row the refusal names, then the receipt and the new ${k.noun}`,
      scene: k.scenes.create,
      async run(t) {
        const { page } = t;
        const lookup = t.call('procedures.lookup');
        const writes = t.calls(k.create);
        const refused = writes.find((call) => call.result.status !== 'committed');
        const accepted = writes.find((call) => call.result.status === 'committed');
        const created = accepted.result[k.item];
        const after = t.after(accepted, k.get).result;
        const sends = () => sent(t, k.create);
        await t.open(`${k.base}/new?member=${lookup.arguments.member_id}`);
        await checkValues(t, 'The form');
        const form = page.getByRole('form', { name: k.formName });
        const submit = form.getByRole('button', { name: k.submit });
        await t.shot(`new ${k.noun}`);

        await submit.click();
        await form.getByText('Choose the treating provider.').waitFor();
        t.check('An empty form names each missing entry', await form.getByText(`Enter the ${k.dateLabel.toLowerCase()}.`).isVisible()
          && await form.getByText('Add at least one procedure.').isVisible());
        t.check('The first missing entry has the focus', await form.getByLabel('Treating provider').evaluate((element) => element === document.activeElement));

        // Row 1 stays empty and the lines start on row 2.
        await form.getByLabel('Treating provider').selectOption(refused.arguments.provider_id);
        await form.getByLabel(k.dateLabel).fill(refused.arguments[k.dateKey]);
        await fillLines(form, refused.arguments.lines, 1);
        await form.getByLabel('Line 2 fee').fill('twelve');
        await submit.click();
        await form.getByText('Enter the fee in dollars, for example 125.00.').waitFor();
        t.check('A fee that is not an amount is named and nothing is sent', sends().length === 0);

        await form.getByLabel('Line 2 fee').fill(money(refused.arguments.lines[0].fee_cents));
        await submit.click();
        await form.getByRole('alert').filter({ hasText: refused.result.message }).waitFor();
        await t.ready();
        t.check('The request is sent with the lines as typed, fees in cents, without the empty row', sends().length === 1
          && isDeepStrictEqual(bare(sends()[0].arguments), refused.arguments));
        t.check('The refusal shows the reason', (await form.getByRole('alert').innerText()) === refused.result.message);
        const named = Number(/^Line (\d+) /.exec(refused.result.message)[1]);
        t.check(`The empty row is gone, so row ${named} is the line the refusal names`, isDeepStrictEqual(await rowsOf(form), typed(refused.arguments.lines))
          && (await form.getByLabel(`Line ${named} procedure`).inputValue()) === refused.arguments.lines[named - 1].procedure_id);
        t.check('What was typed is kept', (await form.getByLabel('Treating provider').inputValue()) === refused.arguments.provider_id
          && (await form.getByLabel(k.dateLabel).inputValue()) === refused.arguments[k.dateKey]);
        await t.shot(`new ${k.noun} refused`);

        await fillLines(form, accepted.arguments.lines);
        await submit.click();
        await page.waitForURL(`**${k.base}/${created[k.id]}`);
        await page.locator('#flash').getByRole('status').filter({ hasText: k.receipt }).waitFor();
        await t.ready();
        const position = t.responses.findIndex((response) => response.name === accepted.name && response.body.status === 'committed');
        t.check('The second request carries the tooth, a new request ID and the version of the last read', sends().length === 2
          && isDeepStrictEqual(bare(sends()[1].arguments), accepted.arguments)
          && sends()[1].arguments.request_id !== sends()[0].arguments.request_id
          && isDeepStrictEqual(sends()[1].arguments.expected_version, t.responses[position - 1].body.version));
        t.check(`The receipt names the new ${k.noun}`, (await page.locator('#flash').innerText()).includes(created[k.id]));
        const shown = await checkValues(t, `The new ${k.noun}`, since(t, accepted));
        t.check(`The page shows the new ${k.noun} as read`, (await page.getByRole('heading', { level: 1 }).innerText()) === `${k.heading} ${created[k.id]}`
          && texts(shown).get(`${k.item}.${k.id}`) === created[k.id] && statusOf(shown, k.item) === k.statuses[after[k.item].status]);
        await t.shot(`new ${k.noun} receipt`);
        await t.reload();
        await checkValues(t, 'After a reload', since(t, accepted));
        t.check('After a reload the receipt is not repeated', (await page.locator('#flash').getByRole('status').count()) === 0);
        if (t.mode === 'real') {
          const stored = (await t.state())[k.rows].find((record) => record.id === created[k.id]);
          t.check(`The App state holds the new ${k.noun} with its lines`, stored && stored.status === after[k.item].status
            && stored.lines.length === accepted.arguments.lines.length);
        }
      },
    },
    {
      name: `${k.title}: a new ${k.noun} sent after the data changed elsewhere is refused as stale; the page reads again and keeps what was typed, and the second send is stored`,
      scene: k.scenes.create,
      async run(t) {
        const { page } = t;
        const lookup = t.call('procedures.lookup');
        const accepted = t.calls(k.create).find((call) => call.result.status === 'committed');
        const created = accepted.result[k.item];
        await t.open(`${k.base}/new?member=${lookup.arguments.member_id}`);
        const form = page.getByRole('form', { name: k.formName });
        await form.getByLabel('Treating provider').selectOption(accepted.arguments.provider_id);
        await form.getByLabel(k.dateLabel).fill(accepted.arguments[k.dateKey]);
        await fillLines(form, accepted.arguments.lines);
        await t.bumpVersion();
        await form.getByRole('button', { name: k.submit }).click();
        const alert = page.locator('#flash').getByRole('alert');
        await alert.waitFor();
        await t.ready();
        t.check('The alert says the data changed', (await alert.getAttribute('data-code')) === 'stale_version');
        t.check('The form is drawn again with what was typed', (await form.getByLabel('Treating provider').inputValue()) === accepted.arguments.provider_id
          && (await form.getByLabel(k.dateLabel).inputValue()) === accepted.arguments[k.dateKey]
          && isDeepStrictEqual(await rowsOf(form), typed(accepted.arguments.lines)));
        await checkValues(t, 'The form after the conflict');
        await t.shot(`new ${k.noun} conflict`);

        await form.getByRole('button', { name: k.submit }).click();
        await page.waitForURL(`**${k.base}/${created[k.id]}`);
        await page.locator('#flash').getByRole('status').filter({ hasText: k.receipt }).waitFor();
        await t.ready();
        checkResent(t, { write: accepted, read: 'procedures.lookup' });
        const shown = await checkValues(t, `The new ${k.noun}`, since(t, accepted));
        t.check(`The page shows the new ${k.noun}`, texts(shown).get(`${k.item}.${k.id}`) === created[k.id]);
      },
    },
    {
      name: `${k.title}: ${k.closeLabel} on a ${k.statuses[k.open].toLowerCase()} ${k.noun} reads it again and shows it ${k.statuses[k.closed].toLowerCase()}`,
      scene: k.scenes.close,
      async run(t) {
        const { page } = t;
        const close = t.call(k.close);
        const id = close.arguments[k.id];
        await t.open(`${k.base}/${id}`);
        t.check(`The ${k.noun} is ${k.statuses[k.open]}`, statusOf(await checkValues(t, `The ${k.noun}`), k.item) === k.statuses[k.open]);
        await page.getByRole('button', { name: k.closeLabel }).click();
        await page.locator('#flash').getByRole('status').filter({ hasText: k.closedNotice }).waitFor();
        await t.ready();
        const closes = sent(t, k.close);
        const position = t.responses.findIndex((response) => response.name === close.name);
        t.check('One write is sent for this number with the version of the last read', closes.length === 1 && isDeepStrictEqual(bare(closes[0].arguments), close.arguments)
          && isDeepStrictEqual(closes[0].arguments.expected_version, t.responses[position - 1].body.version));
        t.check('The notice names the number', (await page.locator('#flash').innerText()).includes(id));
        const shown = await checkValues(t, `The ${k.noun} read again`, since(t, close));
        t.check(`The page reads the ${k.noun} again and shows it ${k.statuses[k.closed]}`, statusOf(shown, k.item) === k.statuses[k.closed]
          && t.requests[t.requests.length - 1].name === fullName(k.get));
        t.check(`${k.closeLabel} is gone`, (await page.getByRole('button', { name: k.closeLabel }).count()) === 0);
        await t.shot(`${k.noun} ${k.closed}`);
        await t.reload();
        t.check(`After a reload the ${k.noun} is still ${k.statuses[k.closed]}`,
          statusOf(await checkValues(t, 'After a reload', since(t, close)), k.item) === k.statuses[k.closed]);
        if (t.mode === 'real') {
          const stored = (await t.state())[k.rows].find((record) => record.id === id);
          t.check(`The App state holds the ${k.noun} as ${k.closed}`, stored && stored.status === k.closed);
        }

        await page.getByRole('link', { name: 'Ask Provider Services' }).click();
        await page.waitForURL(`**/messages/new?${k.noun}=${id}`);
        await t.ready();
        t.check(`Ask Provider Services opens a new message about this ${k.noun}`, (await page.getByLabel('About', { exact: true }).inputValue()) === k.noun
          && (await page.getByLabel(k.numberLabel).inputValue()) === id);
      },
    },
    {
      name: `${k.title}: ${k.closeLabel} after the data changed elsewhere is refused as stale, and succeeds once the page has read the ${k.noun} again`,
      scene: k.scenes.close,
      async run(t) {
        const { page } = t;
        const close = t.call(k.close);
        await t.open(`${k.base}/${close.arguments[k.id]}`);
        await t.bumpVersion();
        await page.getByRole('button', { name: k.closeLabel }).click();
        const alert = page.locator('#flash').getByRole('alert');
        await alert.waitFor();
        await t.ready();
        t.check('The alert says the data changed', (await alert.getAttribute('data-code')) === 'stale_version');
        const shown = await checkValues(t, `The ${k.noun} read again`);
        t.check(`The page read the ${k.noun} again and it is still ${k.statuses[k.open]}`, t.requests[t.requests.length - 1].name === fullName(k.get)
          && statusOf(shown, k.item) === k.statuses[k.open]);
        await page.getByRole('button', { name: k.closeLabel }).click();
        await page.locator('#flash').getByRole('status').filter({ hasText: k.closedNotice }).waitFor();
        await t.ready();
        checkResent(t, { write: close, read: k.get });
        t.check(`The page shows the ${k.noun} ${k.statuses[k.closed]}`,
          statusOf(await checkValues(t, `The ${k.noun} after the second try`, since(t, close)), k.item) === k.statuses[k.closed]);
      },
    },
  ];
}

module.exports = KINDS.flatMap(tests);
