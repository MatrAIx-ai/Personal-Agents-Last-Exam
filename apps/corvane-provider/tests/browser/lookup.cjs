'use strict';
// Procedure lookup: a form of ten rows, each a procedure drop-down and a tooth box; the
// lines asked, the network and the date kept in the address; each line answered in one of
// four ways, with "Patient pays (coinsurance)" and "Payable on <date>"; no coverage on the
// day; a refused lookup. Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { sent, address, printed, patientPage, fieldsOf, answersFor, bound, mismatches } = require('./support/pages.cjs');

const PATIENT_PAYS = 'Patient pays (coinsurance)';
const PATIENT_PAYS_NOTE = "The patient's share of the allowed amount. Corvane pays the rest.";

const form = (page) => page.getByRole('form', { name: 'Procedure lookup' });
const procedureBox = (page, row) => form(page).getByLabel(`Line ${row} procedure`, { exact: true });
const toothBox = (page, row) => form(page).getByLabel(`Line ${row} tooth`, { exact: true });
const answers = (page) => page.getByRole('table', { name: /^Answers under / });
const lookups = (t) => sent(t, 'procedures.lookup').map((item) => item.arguments);
// A line as the address holds it: "crown.30", or "cleaning" without a tooth.
const lineParam = (line) => (line.tooth ? `${line.procedure_id}.${line.tooth}` : line.procedure_id);

async function fill(page, lines) {
  for (const [index, line] of lines.entries()) {
    await procedureBox(page, index + 1).selectOption(line.procedure_id);
    if (line.tooth) await toothBox(page, index + 1).fill(line.tooth);
  }
}

async function lookUp(t, done) {
  await form(t.page).getByRole('button', { name: 'Look up', exact: true }).click();
  await t.page.waitForURL(done);
  await t.ready();
}

// The answer rows as text, one array of cells per row, white space collapsed.
const rowsShown = (page) => answers(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => Array.from(tr.cells, (cell) => cell.innerText.replace(/\s+/g, ' ').trim())));

function payable(line) {
  if (line.payable) return 'Yes';
  return `No: ${line.not_payable_reason}. ${line.next_payable_date ? `Next payable ${printed(line.next_payable_date)}.` : 'No next date.'}`;
}

// The cells a line of procedures.lookup gives.
function rowExpected(line, index) {
  const cells = [String(index + 1), line.procedure.name, line.tooth || '—'];
  if (line.answer === null) return [...cells, '', '', '', payable(line)];
  if (line.answer !== 'figures') return [...cells, line.answer_text];
  return [...cells, `${line.patient_pays_pct}%`, line.limit ? line.limit.text : '—', line.last_paid_date ? printed(line.last_paid_date) : 'None', payable(line)];
}

// Checks the answers table against a procedures.lookup call of the scene.
async function showsAnswers(t, call, label) {
  const { page } = t;
  const { result } = call;
  t.check(`${label}: the caption names the network and the date`, (await answers(page).locator('caption').innerText()) === `Answers under ${result.network.name} for ${printed(result.date)}`);
  t.check(`${label}: the columns are the line, the answer, ${PATIENT_PAYS}, Limit, Last paid and Payable on the date`,
    isDeepStrictEqual(await answers(page).locator('thead th').allInnerTexts(), ['Line', 'Procedure', 'Tooth', PATIENT_PAYS, 'Limit', 'Last paid', `Payable on ${printed(result.date)}`]));
  t.check(`${label}: "${PATIENT_PAYS}" is described by the sentence under the table`, (await answers(page).locator('thead th').nth(3).evaluate((th) => {
    const note = document.getElementById(th.getAttribute('aria-describedby'));
    return note && note.checkVisibility() ? note.textContent : null;
  })) === PATIENT_PAYS_NOTE);
  t.check(`${label}: each line is answered as read`, isDeepStrictEqual(await rowsShown(page), result.lines.map(rowExpected)));
}

// The address of a member's lookup with these lines.
const lookupAddress = (member, lines, query = '') => `/patients/${member}/lookup?${query}${lines.map((line) => `line=${lineParam(line)}`).join('&')}`;

// The ten rows of the form as [procedure, tooth] values.
const typed = (page) => form(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [tr.querySelector('select').value, tr.querySelector('input').value]));
const typedExpected = (lines) => Array.from({ length: 10 }, (_, index) => (lines[index] ? [lines[index].procedure_id, lines[index].tooth || ''] : ['', '']));

module.exports = [
  {
    name: 'Procedure lookup: ten rows of a procedure and a tooth; ten lines answered in four ways; patient pays, limit and last paid shown when not payable today; lines kept in the address',
    scene: 'lookup-answers',
    async run(t) {
      const { page } = t;
      const eligibility = t.call('eligibility.get');
      const [empty, asked] = t.calls('procedures.lookup');
      const { lines } = asked.arguments;
      await t.open('/patients/m-0410/lookup');
      t.check('The page read the networks and the procedure list, with no lines', isDeepStrictEqual(sent(t, 'eligibility.get').map((item) => item.arguments), [eligibility.arguments])
        && isDeepStrictEqual(lookups(t), [empty.arguments]));
      await patientPage(t, { route: 'lookup', call: empty });
      t.check('The form has exactly ten rows, each a procedure drop-down and a tooth box', (await form(page).locator('tbody tr').count()) === 10
        && (await form(page).locator('select[name="procedure"]').count()) === 10 && (await form(page).locator('input[name="tooth"]').count()) === 10
        && await procedureBox(page, 10).isVisible() && await toothBox(page, 10).isVisible());
      const network = form(page).getByLabel('Network', { exact: true });
      t.check('The network drop-down lists the plan\'s views and shows the default', (await network.inputValue()) === empty.result.network.id
        && isDeepStrictEqual(await network.locator('option').allInnerTexts(), eligibility.result.views.map((view) => view.name)));
      t.check('No answers are shown before a lookup', (await answers(page).count()) === 0);

      await fill(page, lines);
      await lookUp(t, (url) => url.searchParams.getAll('line').length === lines.length);
      t.check('Look up sent the ten lines', isDeepStrictEqual(lookups(t).at(-1), asked.arguments));
      t.check('The address holds the lines, and no network while the default is kept', isDeepStrictEqual(address(page), { pathname: '/patients/m-0410/lookup', query: { line: lines.map(lineParam) } }));
      t.check('The scene has the four kinds of answer, lines payable today and lines not payable today',
        ['figures', 'tooth_required', 'not_shown_online', 'not_covered'].every((kind) => asked.result.lines.some((line) => line.answer === kind))
        && asked.result.lines.some((line) => line.payable === true) && asked.result.lines.some((line) => line.answer === 'figures' && line.payable === false));
      await showsAnswers(t, asked, 'Ten lines');
      const shown = await patientPage(t, { route: 'lookup', call: asked });
      const fields = fieldsOf(shown, asked);
      t.check('Every displayed field of the lines carries data-field', ['network.name', 'date', 'procedures.0.name', 'lines.0.procedure.name', 'lines.3.tooth',
        'lines.0.patient_pays_pct', 'lines.0.limit.text', 'lines.0.last_paid_date', 'lines.0.payable', 'lines.1.not_payable_reason', 'lines.1.next_payable_date',
        'lines.4.next_payable_date', 'lines.7.answer_text', 'lines.8.answer_text', 'lines.9.answer_text'].every((field) => fields.has(field)));
      t.check('The form keeps the lines asked', isDeepStrictEqual(await typed(page), typedExpected(lines)));
      await t.shot('procedure-lookup');

      await t.reload();
      await showsAnswers(t, asked, 'Reload');
      await page.goBack();
      await page.waitForURL((url) => !url.searchParams.has('line'));
      await t.ready();
      t.check('Back shows the empty form again', (await answers(page).count()) === 0 && isDeepStrictEqual(await typed(page), typedExpected([])));
      await page.goForward();
      await page.waitForURL((url) => url.searchParams.has('line'));
      await t.ready();
      await showsAnswers(t, asked, 'Forward');
    },
  },
  {
    name: 'default rule 12: the procedure drop-down names the procedures only and does not hint which need a tooth',
    scene: 'lookup-answers',
    async run(t) {
      const { page } = t;
      const empty = t.call('procedures.lookup', 0);
      const procedures = empty.result.procedures;
      await t.open('/patients/m-0410/lookup');
      for (let row = 1; row <= 10; row += 1) {
        const options = await procedureBox(page, row).locator('option').evaluateAll((items) => items.map((option) => ({
          value: option.value, text: option.textContent, attributes: option.getAttributeNames().sort(),
        })));
        t.check(`Line ${row}: the options are the procedures read, by name, in the read's order, after "Choose a procedure"`,
          isDeepStrictEqual(options.map((option) => [option.value, option.text]), [['', 'Choose a procedure'], ...procedures.map((procedure) => [procedure.id, procedure.name])]));
        t.check(`Line ${row}: no option carries anything but its value and its binding`,
          options.slice(1).every((option) => isDeepStrictEqual(option.attributes, ['data-field', 'data-value', 'value'])));
      }
      const before = await form(page).locator('input[name="tooth"]').evaluateAll((inputs) => inputs.map((input) => input.outerHTML.replace(/line-\d+-tooth/g, 'line-N-tooth')));
      t.check('The ten tooth boxes are alike: not required and without a hint of their own', before.every((html) => html === before[0])
        && !/required|placeholder|aria-describedby/.test(before[0]));
      const text = await page.locator('#page').innerText();
      await procedureBox(page, 1).selectOption('crown');
      await procedureBox(page, 2).selectOption('cleaning');
      const after = await form(page).locator('input[name="tooth"]').evaluateAll((inputs) => inputs.map((input) => input.outerHTML.replace(/line-\d+-tooth/g, 'line-N-tooth')));
      t.check('Choosing a procedure that needs a tooth changes nothing on the page', isDeepStrictEqual(after, before) && (await page.locator('#page').innerText()) === text);
      t.check('Each option is bound to its procedure in the read', isDeepStrictEqual(
        (await bound(page, '#line-1-procedure')).map((item) => [item.call && item.call.name, item.field, item.value]),
        procedures.map((procedure, index) => ['corvane-provider.procedures.lookup', `procedures.${index}.name`, procedure.name])));
    },
  },
  {
    name: 'Procedure lookup: choosing Corvane Broad answers under that network and keeps it in the address',
    scene: 'lookup-network',
    async run(t) {
      const { page } = t;
      const [, select, broad] = t.calls('procedures.lookup');
      await t.open('/patients/m-0412/lookup');
      await fill(page, select.arguments.lines);
      await lookUp(t, (url) => url.searchParams.has('line'));
      await showsAnswers(t, select, 'Default network');
      t.check('The page says the network is the plan\'s first, as none was chosen', (await answersFor(page)).includes("Corvane Select (the plan's first network; no network was chosen)"));

      await form(page).getByLabel('Network', { exact: true }).selectOption(broad.arguments.network);
      await lookUp(t, (url) => url.searchParams.get('network') === broad.arguments.network);
      t.check('Look up sent the network chosen with the same line', isDeepStrictEqual(lookups(t).at(-1), broad.arguments));
      t.check('The address holds the network and the line', isDeepStrictEqual(address(page).query, { network: broad.arguments.network, line: 'sealant.14' }));
      await showsAnswers(t, broad, 'Corvane Broad');
      t.check('The patient pays more under Corvane Broad', broad.result.lines[0].patient_pays_pct > select.result.lines[0].patient_pays_pct);
      t.check('The page prints the network it answers for', (await answersFor(page)).includes('Corvane Broad') && !(await answersFor(page)).includes('no network was chosen'));
      await patientPage(t, { route: 'lookup', call: broad, kept: { network: broad.arguments.network } });
      await t.reload();
      await showsAnswers(t, broad, 'Reload');
      t.check('After a reload the network drop-down shows Corvane Broad', (await form(page).getByLabel('Network', { exact: true }).inputValue()) === broad.arguments.network);
    },
  },
  {
    name: 'Procedure lookup: a member with no coverage on the day, opened from an address with two lines: each line shows only No and the reason',
    scene: 'lookup-not-covered',
    async run(t) {
      const { page } = t;
      const call = t.call('procedures.lookup');
      await t.open('/patients/m-0411/lookup?line=periodic-exam&line=crown.30');
      t.check('The address was looked up at once, without a lookup with no lines', isDeepStrictEqual(lookups(t), [call.arguments]));
      await patientPage(t, { route: 'lookup', call });
      t.check('The member is not covered on the day and no line has an answer', call.result.member.coverage_status === 'Terminated'
        && call.result.lines.every((line) => line.answer === null && line.payable === false && line.next_payable_date === null));
      await showsAnswers(t, call, 'Not covered');
      t.check('The form holds the lines of the address', isDeepStrictEqual(await typed(page), typedExpected(call.arguments.lines)));
    },
  },
  {
    name: 'Procedure lookup: a member not yet covered: No, the reason and the next payable date',
    scene: 'lookup-not-yet-effective',
    async run(t) {
      const call = t.call('procedures.lookup');
      await t.open('/patients/m-0415/lookup?line=periodic-exam');
      await patientPage(t, { route: 'lookup', call });
      t.check('The line has no answer but a next payable date', call.result.lines[0].answer === null && call.result.lines[0].next_payable_date !== null);
      await showsAnswers(t, call, 'Not yet effective');
    },
  },
  {
    name: 'Procedure lookup: a per-tooth limit decides with a tooth; a sealant without a tooth gives the last sealant on any tooth and is payable',
    scene: 'lookup-sealants',
    async run(t) {
      const { page } = t;
      const call = t.call('procedures.lookup');
      const [sealed, unsealed, anyTooth] = call.result.lines;
      await t.open('/patients/m-0412/lookup?line=sealant.3&line=sealant.14&line=sealant');
      t.check('The address was looked up at once', isDeepStrictEqual(lookups(t), [call.arguments]));
      await patientPage(t, { route: 'lookup', call });
      t.check('Tooth 3 has reached its limit, tooth 14 has not, and without a tooth the last sealant on any tooth is given and the line is payable',
        sealed.payable === false && sealed.not_payable_reason === 'Limit reached' && unsealed.payable === true && unsealed.last_paid_date === null
        && anyTooth.tooth === null && anyTooth.answer === 'figures' && anyTooth.last_paid_date === sealed.last_paid_date && anyTooth.payable === true);
      await showsAnswers(t, call, 'Sealants');
      t.check('The form holds the three lines, the last without a tooth', isDeepStrictEqual(await typed(page), typedExpected(call.arguments.lines)));
    },
  },
  {
    name: 'Procedure lookup: a refused lookup under a network of the plan is drawn again under that network; a network the plan does not have gives way to the first',
    scene: 'lookup-refused-network',
    async run(t) {
      const { page } = t;
      const [refusedBroad, broad, refusedUnknown, first] = t.calls('procedures.lookup');
      const network = form(page).getByLabel('Network', { exact: true });
      const alert = form(page).getByRole('alert');

      await t.open(lookupAddress('m-0410', refusedBroad.arguments.lines, `network=${refusedBroad.arguments.network}&`));
      t.check('The refused lookup was read again under Corvane Broad, without the lines', refusedBroad.result.status === 'invalid_input'
        && isDeepStrictEqual(lookups(t), [refusedBroad.arguments, broad.arguments]));
      t.check('The portal\'s sentence is shown above the form', (await alert.innerText()) === refusedBroad.result.message);
      t.check('The page answers for Corvane Broad, as chosen, and the drop-down shows it', (await answersFor(page)).includes('Corvane Broad')
        && !(await answersFor(page)).includes('no network was chosen') && (await network.inputValue()) === broad.arguments.network);
      t.check('The form keeps the line', isDeepStrictEqual(await typed(page), typedExpected(refusedBroad.arguments.lines)));
      await patientPage(t, { route: 'lookup', call: broad, kept: { network: broad.arguments.network } });

      await t.open(lookupAddress('m-0410', refusedUnknown.arguments.lines, `network=${refusedUnknown.arguments.network}&`));
      t.check('A network the plan does not have is refused, and the form is read under the plan\'s first network', refusedUnknown.result.status === 'invalid_input'
        && isDeepStrictEqual(lookups(t).slice(-2), [refusedUnknown.arguments, first.arguments]));
      t.check('The portal\'s sentence names the network refused', (await alert.innerText()) === refusedUnknown.result.message);
      t.check('The page and the drop-down agree on the plan\'s first network', (await answersFor(page)).includes("Corvane Select (the plan's first network; no network was chosen)")
        && (await network.inputValue()) === first.result.network.id);
      const shown = await bound(page);
      t.check('Every value shown is the value at its path in its read', shown.length > 0 && mismatches(t, shown).length === 0);
    },
  },
  {
    name: 'Procedure lookup: an address with eleven lines is refused, and the page says that the form keeps the first ten',
    scene: 'lookup-eleven-lines',
    async run(t) {
      const { page } = t;
      const [refused, first] = t.calls('procedures.lookup');
      const { lines } = refused.arguments;
      await t.open(lookupAddress('m-0410', lines));
      t.check('The eleven lines were refused and the form read without them', lines.length === 11 && refused.result.status === 'invalid_input'
        && isDeepStrictEqual(lookups(t), [refused.arguments, first.arguments]));
      const alert = form(page).getByRole('alert');
      t.check('The alert gives the portal\'s sentence and says the form keeps the first ten lines', (await alert.innerText()).includes(refused.result.message)
        && (await alert.innerText()).includes('Only the first ten lines are kept in the form.'));
      t.check('The form holds the first ten lines', isDeepStrictEqual(await typed(page), typedExpected(lines.slice(0, 10))));
      t.check('No answers are shown', (await answers(page).count()) === 0);
    },
  },
  {
    name: 'Procedure lookup: on a 390 pixel wide screen each answer is a block of labelled cells, all of them in sight',
    scene: 'lookup-answers',
    async run(t) {
      const { page } = t;
      const asked = t.call('procedures.lookup', 1);
      await page.setViewportSize({ width: 390, height: 844 });
      await t.open(lookupAddress('m-0410', asked.arguments.lines));
      t.check('The page does not scroll sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      t.check('The answers do not scroll inside their box', await answers(page).evaluate((table) => table.parentElement.scrollWidth <= table.parentElement.clientWidth));
      t.check('The caption and every answer cell end inside the screen', await answers(page).evaluate((table) => Array.from(table.querySelectorAll('caption, tbody th, tbody td'))
        .filter((element) => element.checkVisibility()).every((element) => element.getBoundingClientRect().right <= window.innerWidth)));
      t.check('Each cell is labelled with the heading of its column, Payable on the date included; an answer across four columns is labelled Answer',
        await answers(page).evaluate((table) => {
          const headings = Array.from(table.tHead.rows[0].cells, (th) => th.textContent);
          const labelled = Array.from(table.tBodies[0].rows).flatMap((tr) => Array.from(tr.cells).filter((cell) => cell.dataset.label));
          return labelled.length > 0 && labelled.every((cell) => cell.dataset.label === (cell.colSpan > 1 ? 'Answer' : headings[cell.cellIndex]));
        }));
      t.check('The labels are shown before the values', await answers(page).evaluate((table, date) => {
        const row = table.querySelector('tbody tr[data-answer="figures"]');
        return getComputedStyle(row.querySelector('td.num'), '::before').content === '"Patient pays (coinsurance): "'
          && getComputedStyle(row.querySelector('td.payable'), '::before').content === `"Payable on ${date}: "`;
      }, printed(asked.result.date)));
      t.check('The table, its row groups, rows, headers and cells carry their roles, so the blocks stay a table', await answers(page).evaluate((table) => table.getAttribute('role') === 'table'
        && [table.tHead, ...table.tBodies].every((group) => group.getAttribute('role') === 'rowgroup')
        && Array.from(table.rows).every((tr) => tr.getAttribute('role') === 'row')
        && Array.from(table.tHead.rows[0].cells).every((th) => th.getAttribute('role') === 'columnheader')
        && Array.from(table.tBodies[0].rows).every((tr) => tr.cells[0].getAttribute('role') === 'rowheader'
          && Array.from(tr.cells).slice(1).every((td) => td.getAttribute('role') === 'cell'))));
      t.check('The accessibility tree has the table by its caption, seven column headers and a row header for each line',
        (await answers(page).getByRole('columnheader').count()) === 7 && (await answers(page).getByRole('rowheader').count()) === asked.result.lines.length
        && (await answers(page).getByRole('row').count()) === asked.result.lines.length + 1);
      await showsAnswers(t, asked, 'Narrow');
      await t.shot('procedure-lookup-narrow');
    },
  },
  {
    name: 'Procedure lookup: a tooth without a procedure is marked before sending; a tooth that does not exist is refused with the portal\'s sentence and the form keeps the line',
    scene: 'lookup-refused',
    async run(t) {
      const { page } = t;
      const [, refused] = t.calls('procedures.lookup');
      await t.open('/patients/m-0410/lookup');
      await toothBox(page, 2).fill('3');
      await form(page).getByRole('button', { name: 'Look up', exact: true }).click();
      const error = form(page).locator('.field-error[role="alert"]');
      t.check('A tooth without a procedure is marked on its row and nothing is sent', (await error.innerText()) === 'Choose a procedure for this tooth, or clear the tooth.'
        && (await procedureBox(page, 2).getAttribute('aria-invalid')) === 'true' && lookups(t).length === 1 && !address(page).query.line);
      t.check('Focus moves to the row to fix', (await page.locator(':focus').getAttribute('id')) === 'line-2-procedure');
      await form(page).getByRole('button', { name: 'Clear lines', exact: true }).click();
      t.check('Clear lines empties the rows', isDeepStrictEqual(await typed(page), typedExpected([])));

      await fill(page, refused.arguments.lines);
      await lookUp(t, (url) => url.searchParams.has('line'));
      t.check('The lookup was refused and the form drawn from a lookup without lines', refused.result.status === 'invalid_input'
        && isDeepStrictEqual(lookups(t).slice(-2), [refused.arguments, { member_id: 'm-0410' }]));
      const alert = form(page).getByRole('alert');
      t.check('The portal\'s sentence is shown above the form', (await alert.innerText()) === refused.result.message
        && (await alert.getAttribute('data-code')) === 'invalid_input');
      t.check('No answers are shown', (await answers(page).count()) === 0);
      t.check('The form keeps the line typed', isDeepStrictEqual(await typed(page), typedExpected(refused.arguments.lines)));
    },
  },
];
