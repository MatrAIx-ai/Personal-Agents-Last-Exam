'use strict';
// Practice account (W6): the details on file with view-only access, a phone number
// change, two details changed in one save, rejected changes, a save after the account
// changed elsewhere, a save whose response is lost, and a save whose answers were all
// lost, sent again at once or after another save. Values come from the example scenes.
const { isDeepStrictEqual } = require('node:util');

// The form's label for each practice.update argument.
const LABEL = { phone: 'Phone', address: 'Address', contact_name: 'Contact name' };

const bare = ({ request_id: _requestId, expected_version: _expectedVersion, ...rest } = {}) => rest;
const detailsForm = (page) => page.getByRole('form', { name: 'Practice details' });
const input = (page, key) => detailsForm(page).getByLabel(LABEL[key], { exact: true });
const saveButton = (page) => detailsForm(page).getByRole('button', { name: 'Save changes' });
const valueAt = (result, field) => field.split('.').reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), result);
// data-value holds strings as they are and anything else as JSON.
const encoded = (value) => (typeof value === 'string' ? value : JSON.stringify(value === undefined ? null : value));

// Every value the page shows from a result: {field, value, text}.
function bound(page) {
  return page.locator('#page [data-field]').evaluateAll((elements) => elements.map((element) => ({
    field: element.dataset.field,
    value: element.dataset.value,
    text: element.matches('input, select, textarea') ? element.value : element.textContent,
  })));
}

const matches = (shown, result) => shown.length > 0 && shown.every((item) => item.value === encoded(valueAt(result, item.field)));
const textAt = (shown, field) => (shown.find((item) => item.field === field) || {}).text;
// The detail by its label with its old and new value, for every field of every change.
const historyShown = (shown, changes) => changes.every((change, saved) => change.fields.every((item, index) => {
  const at = `practice.changes.${saved}.fields.${index}`;
  return textAt(shown, `${at}.field`) === LABEL[item.field] && textAt(shown, `${at}.old_value`) === item.old_value
    && textAt(shown, `${at}.new_value`) === item.new_value;
}));

// An instant as a person in `timeZone` reads it: "11/18/2026 9:00 AM".
function inZone(iso, timeZone) {
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true,
  }).formatToParts(new Date(iso)).map((item) => [item.type, item.value]));
  return `${part.month}/${part.day}/${part.year} ${part.hour}:${part.minute} ${part.dayPeriod}`;
}

// Runs `action`, then waits until the page has been drawn again.
async function redrawn(t, action) {
  await t.page.locator('#page .page-body').evaluate((element) => { element.dataset.stale = ''; });
  await action();
  await t.page.locator('#page .page-body:not([data-stale])').waitFor();
  await t.ready();
}

// Saves, then waits for the page drawn again under the saved notice, so a notice from an
// earlier save in the same visit does not count.
async function saved(t) {
  await redrawn(t, () => saveButton(t.page).click());
  await t.page.locator('#flash').getByRole('status').filter({ hasText: 'Practice details saved.' }).waitFor();
}

// Saves `phone`; both attempts reach the App, but neither answer reaches the page, so the
// page says the save was not confirmed. Resolves with the two lost answers.
async function unconfirmedSave(t, update, phone) {
  const lost = [await t.drop((call) => call.name === update.name), await t.drop((call) => call.name === update.name)];
  await input(t.page, 'phone').fill(phone);
  await saveButton(t.page).click();
  await detailsForm(t.page).getByRole('alert').waitFor();
  await t.ready();
  return Promise.all(lost.map((drop) => drop.answer));
}

// Both attempts carry one request ID and reached the App, and the page says so.
async function unconfirmedShown(t, writes, answers) {
  return writes.length === 2 && isDeepStrictEqual(writes[0].arguments, writes[1].arguments)
    && answers.every((answer) => answer && answer.status === 'committed')
    && (await detailsForm(t.page).getByRole('alert').getAttribute('data-code')) === 'unconfirmed';
}

module.exports = [
  {
    name: 'Practice account: with view-only access the details, providers and change history are shown and Save is disabled',
    scene: 'practice-view',
    async run(t) {
      const { page } = t;
      const result = t.call('practice.get').result;
      const { practice } = result;
      await t.open('/practice');
      t.check('The page heading is Practice account', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Practice account');

      const shown = await bound(page);
      t.check('Every value on the page is the value at its path in the read', matches(shown, result));
      const fields = new Set(shown.map((item) => item.field));
      const expected = [
        'practice.name', 'practice.phone', 'practice.address', 'practice.contact_name', 'insurer.name', 'insurer.provider_services_phone',
        ...practice.providers.map((_, index) => `practice.providers.${index}.name`),
        ...practice.changes.flatMap((change, saved) => [`practice.changes.${saved}.at`,
          ...change.fields.flatMap((_, index) => ['field', 'old_value', 'new_value'].map((key) => `practice.changes.${saved}.fields.${index}.${key}`))]),
      ];
      t.check('The details, Provider Services, every provider and every change are shown', expected.every((field) => fields.has(field)));
      t.check('Every provider is listed by name', practice.providers.every((provider, index) => textAt(shown, `practice.providers.${index}.name`) === provider.name));
      t.check('The Provider Services phone is shown', textAt(shown, 'insurer.provider_services_phone') === result.insurer.provider_services_phone);
      t.check('Each change names the detail and shows the old and the new value', historyShown(shown, practice.changes));
      const text = await page.locator('body').innerText();
      const internal = [practice.practice_id, ...practice.providers.map((provider) => provider.id), ...practice.changes.map((change) => change.at),
        ...practice.changes.flatMap((change) => change.fields.map((item) => item.field)).filter((code) => code.includes('_'))];
      t.check('No internal ID, stored time or field code is on screen', internal.every((value) => !text.includes(value)));
      t.check('Change times read as a date and a time', shown.filter((item) => item.field.endsWith('.at'))
        .every((item) => /^\d{2}\/\d{2}\/\d{4} \d{1,2}:\d{2} [AP]M$/.test(item.text)));

      const save = saveButton(page);
      t.check('Save changes is disabled', await save.isDisabled());
      const reason = await save.evaluate((button) => {
        const described = document.getElementById(button.getAttribute('aria-describedby') || '');
        return described ? described.textContent : '';
      });
      t.check('The disabled button is described by a visible reason', /view only/i.test(reason) && await page.getByText(reason, { exact: true }).isVisible());
      let readOnly = true;
      for (const key of Object.keys(LABEL)) readOnly = readOnly && await input(page, key).evaluate((element) => element.readOnly);
      t.check('The fields are read only', readOnly);
      t.check('No write was sent', !t.requests.some((call) => call.name.endsWith('.practice.update')));
      await t.shot('practice-account-view-only');
    },
  },
  {
    name: 'Practice account: a changed phone number is saved and is still there after a reload',
    scene: 'practice-update-phone',
    async run(t) {
      const { page } = t;
      const before = t.call('practice.get').result;
      const update = t.call('practice.update');
      const after = t.after(update, 'practice.get').result;
      const phone = update.arguments.phone;
      t.check('The scene changes the phone number and reads it back', typeof phone === 'string' && phone !== before.practice.phone && after.practice.phone === phone);

      await t.open('/practice');
      t.check('The form shows the phone number on file', (await input(page, 'phone').inputValue()) === before.practice.phone);
      await t.shot('practice-account');

      await input(page, 'phone').fill(phone);
      await saved(t);
      const writes = t.requests.filter((call) => call.name === update.name);
      t.check('Saving sends one write with only the changed field', writes.length === 1 && isDeepStrictEqual(bare(writes[0].arguments), bare(update.arguments)));
      const position = t.responses.findIndex((response) => response.name === update.name);
      t.check('The write carries a request ID and the version of the last read',
        typeof writes[0].arguments.request_id === 'string' && writes[0].arguments.request_id.length > 0
        && position > 0 && isDeepStrictEqual(writes[0].arguments.expected_version, t.responses[position - 1].body.version));
      const shown = await bound(page);
      t.check('The page shows the account as read after the save', matches(shown, after) && (await input(page, 'phone').inputValue()) === after.practice.phone);
      t.check('The change history starts with the new change: Phone, the old and the new number',
        historyShown(shown, after.practice.changes) && after.practice.changes[0].fields.length === 1
        && textAt(shown, 'practice.changes.0.fields.0.field') === LABEL.phone
        && textAt(shown, 'practice.changes.0.fields.0.old_value') === before.practice.phone
        && textAt(shown, 'practice.changes.0.fields.0.new_value') === phone);
      await t.shot('practice-account-saved');

      await t.reload();
      t.check('After a reload the page still shows the saved phone number', (await input(page, 'phone').inputValue()) === after.practice.phone);
      t.check('The saved notice is not repeated after a reload', (await page.locator('#flash').getByRole('status').count()) === 0);
      if (t.mode === 'real') {
        const state = await t.state();
        t.check('The App state read over MCP holds the new phone number', state.practice.phone === after.practice.phone);
      }
    },
  },
  {
    name: 'Practice account: change times are shown in the portal time zone, also when the clock is spelled in UTC',
    scene: 'practice-update-phone',
    async run(t) {
      const { page } = t;
      const zone = t.call('practice.get').result.timezone;
      const update = t.call('practice.update');
      const after = t.after(update, 'practice.get').result;
      if (t.mode === 'real') {
        // Ninety minutes after the scene's save time, spelled in UTC as Infra may send it.
        await t.advanceTime(new Date(Date.parse(after.practice.changes[0].at) + 90 * 60000).toISOString());
      }
      await t.open('/practice');
      await input(page, 'phone').fill(update.arguments.phone);
      await saved(t);
      const at = t.mode === 'real' ? (await t.state()).practice.changes.slice(-1)[0].at : after.practice.changes[0].at;
      const cell = page.locator('#page [data-field="practice.changes.0.at"]');
      t.check('The newest change shows the saved instant in the portal zone', typeof zone === 'string'
        && (await cell.getAttribute('data-value')) === at && (await cell.innerText()) === inZone(at, zone));
      if (t.mode === 'real') t.check('The saved time was spelled in UTC', at.endsWith('Z'));
    },
  },
  {
    name: 'Practice account: two details changed in one save are sent as typed and come back trimmed',
    scene: 'practice-update-two-fields',
    async run(t) {
      const { page } = t;
      const update = t.call('practice.update');
      const after = t.after(update, 'practice.get').result;
      const typed = bare(update.arguments);
      await t.open('/practice');
      for (const [key, value] of Object.entries(typed)) await input(page, key).fill(value);
      await saved(t);

      const writes = t.requests.filter((call) => call.name === update.name);
      t.check('One write carries both details as typed', writes.length === 1 && isDeepStrictEqual(bare(writes[0].arguments), typed));
      const shown = await bound(page);
      t.check('The page shows the account as read after the save', matches(shown, after));
      t.check('The form shows the stored details', (await input(page, 'address').inputValue()) === after.practice.address
        && (await input(page, 'contact_name').inputValue()) === after.practice.contact_name);
      t.check('The newest save lists both details', isDeepStrictEqual(
        shown.filter((item) => /^practice\.changes\.0\.fields\.\d+\.field$/.test(item.field)).map((item) => item.value),
        after.practice.changes[0].fields.map((item) => item.field)));
      await t.reload();
      t.check('After a reload the stored details are still shown', matches(await bound(page), after));
      if (t.mode === 'real') {
        const state = await t.state();
        t.check('The App state holds both details', state.practice.address === after.practice.address && state.practice.contact_name === after.practice.contact_name);
      }
    },
  },
  {
    name: 'Practice account: a rejected change shows the reason, keeps what was typed and changes nothing',
    scene: 'practice-update-invalid',
    async run(t) {
      const { page } = t;
      const before = t.call('practice.get').result;
      const updates = t.calls('practice.update');
      const after = t.after(updates[updates.length - 1], 'practice.get').result;
      // The page never sends a save without a change, so only the attempts that change a detail are typed.
      const attempts = updates.filter((call) => Object.keys(bare(call.arguments)).length > 0);
      t.check('The scene rejects every attempt', updates.every((call) => call.result.status === 'invalid_input'));
      const initial = await t.state();
      await t.open('/practice');

      for (const attempt of attempts) {
        for (const key of Object.keys(LABEL)) await input(page, key).fill(before.practice[key]);
        const typed = bare(attempt.arguments);
        for (const [key, value] of Object.entries(typed)) await input(page, key).fill(value);
        await saveButton(page).click();
        await detailsForm(page).getByRole('alert').filter({ hasText: attempt.result.message }).waitFor();
        const sent = t.requests.filter((call) => call.name === attempt.name);
        t.check(`${Object.keys(typed).join(', ')}: only the changed detail was sent`, isDeepStrictEqual(bare(sent[sent.length - 1].arguments), typed));
        let kept = true;
        for (const [key, value] of Object.entries(typed)) kept = kept && (await input(page, key).inputValue()) === value;
        t.check(`${Object.keys(typed).join(', ')}: the reason is shown and the typed value is kept`, kept);
      }
      await t.shot('practice-account-rejected');

      for (const key of Object.keys(LABEL)) await input(page, key).fill(before.practice[key]);
      await saveButton(page).click();
      await detailsForm(page).getByRole('status').filter({ hasText: 'There are no changes to save.' }).waitFor();
      t.check('Saving without a change sends nothing', t.requests.filter((call) => call.name.endsWith('.practice.update')).length === attempts.length);

      await t.reload();
      t.check('After a reload the details on file are unchanged', matches(await bound(page), after) && isDeepStrictEqual(after.practice, before.practice));
      if (t.mode === 'real') {
        const state = await t.state();
        t.check('The App state is unchanged', isDeepStrictEqual(state.practice, initial.practice));
      }
    },
  },
  {
    name: 'Practice account: a save after the account changed elsewhere is refused, keeps what was typed and succeeds when sent again',
    scene: 'practice-update-phone',
    async run(t) {
      const { page } = t;
      const before = t.call('practice.get').result;
      const update = t.call('practice.update');
      const after = t.after(update, 'practice.get').result;
      const initial = await t.state();
      await t.open('/practice');
      await t.bumpVersion();
      await input(page, 'phone').fill(update.arguments.phone);
      await saveButton(page).click();
      const conflict = page.locator('#flash').getByRole('alert');
      await conflict.waitFor();
      await t.ready();

      const answers = () => t.responses.filter((response) => response.name === update.name);
      t.check('The save is refused as stale and the alert says so', answers().length === 1 && answers()[0].body.status === 'stale_version'
        && (await conflict.getAttribute('data-code')) === 'stale_version');
      t.check('The page read the account again', t.requests[t.requests.length - 1].name === t.call('practice.get').name);
      t.check('What was typed is kept', (await input(page, 'phone').inputValue()) === update.arguments.phone);
      t.check('The rest of the page shows the account as read again', matches(await bound(page), before));
      if (t.mode === 'real') t.check('Nothing was saved', JSON.stringify((await t.state()).practice) === JSON.stringify(initial.practice));
      await t.shot('practice-account-conflict');

      await saved(t);
      const writes = t.requests.filter((call) => call.name === update.name);
      const second = t.responses.lastIndexOf(answers()[1]);
      t.check('Saving again sends the typed phone with the version just read', writes.length === 2
        && isDeepStrictEqual(bare(writes[1].arguments), bare(update.arguments)) && answers()[1].body.status === 'committed'
        && isDeepStrictEqual(writes[1].arguments.expected_version, t.responses[second - 1].body.version));
      t.check('The page shows the saved phone number', (await input(page, 'phone').inputValue()) === after.practice.phone);
      if (t.mode === 'real') {
        const state = await t.state();
        t.check('The change was recorded once', state.practice.phone === after.practice.phone
          && state.practice.changes.length === initial.practice.changes.length + 1);
      }
    },
  },
  {
    name: 'Practice account: a save whose response is lost is sent once more with the same request ID',
    scene: 'practice-update-phone',
    async run(t) {
      const { page } = t;
      const update = t.call('practice.update');
      const after = t.after(update, 'practice.get').result;
      const initial = await t.state();
      await t.open('/practice');
      // The aborted response is expected and shows in the console as a failed load.
      t.allowConsole(/net::ERR_FAILED|Failed to load resource/);
      const lost = await t.drop((call) => call.name === update.name);
      await input(page, 'phone').fill(update.arguments.phone);
      await saved(t);

      const first = await lost.answer;
      const sent = t.requests.filter((call) => call.name === update.name);
      t.check('The write was sent twice', sent.length === 2);
      t.check('Both attempts carry the same request ID and expected version', isDeepStrictEqual(sent[0].arguments, sent[1].arguments));
      t.check('The first attempt was committed before its response was lost', first && first.status === 'committed');
      const answered = t.responses.filter((response) => response.name === update.name);
      t.check('The second attempt got the stored receipt', answered.length === 1 && answered[0].body.status === 'committed' && answered[0].body.duplicate === true);
      t.check('The page shows the saved phone number', (await input(page, 'phone').inputValue()) === after.practice.phone);
      if (t.mode === 'real') {
        const state = await t.state();
        t.check('The change was recorded once', state.practice.phone === after.practice.phone
          && state.practice.changes.length === initial.practice.changes.length + 1);
      }
    },
  },
  {
    name: 'Practice account: a save whose answers were all lost, sent again at once, keeps its request ID and is applied once',
    scene: 'practice-update-phone',
    async run(t) {
      const { page } = t;
      const update = t.call('practice.update');
      const after = t.after(update, 'practice.get').result;
      const initial = await t.state();
      await t.open('/practice');
      // The aborted responses are expected and show in the console as failed loads.
      t.allowConsole(/net::ERR_FAILED|Failed to load resource/);
      const answers = await unconfirmedSave(t, update, update.arguments.phone);
      const writes = () => t.requests.filter((call) => call.name === update.name);
      t.check('Both attempts carry one request ID and reached the App, and the page says the save was not confirmed',
        await unconfirmedShown(t, writes(), answers));

      await saved(t);
      const answered = t.responses.filter((response) => response.name === update.name);
      t.check('Sent again, the save keeps its request ID and version and gets the stored receipt', writes().length === 3
        && isDeepStrictEqual(writes()[2].arguments, writes()[0].arguments)
        && answered.length === 1 && answered[0].body.status === 'committed' && answered[0].body.duplicate === true);
      t.check('The page shows the saved phone number', (await input(page, 'phone').inputValue()) === after.practice.phone);
      if (t.mode === 'real') {
        const state = await t.state();
        t.check('The change was recorded once', state.practice.phone === after.practice.phone
          && state.practice.changes.length === initial.practice.changes.length + 1);
      }
    },
  },
  {
    name: 'Practice account: a save whose answers were all lost is a new save when sent again after another save',
    scene: 'practice-update-phone',
    // Three saves; the scene holds one, so only the real App can answer them.
    modes: ['real'],
    async run(t) {
      const { page } = t;
      const before = t.call('practice.get').result;
      const update = t.call('practice.update');
      const changed = update.arguments.phone;
      const initial = await t.state();
      await t.open('/practice');
      t.allowConsole(/net::ERR_FAILED|Failed to load resource/);
      const answers = await unconfirmedSave(t, update, changed);
      const writes = () => t.requests.filter((call) => call.name === update.name);
      t.check('Both attempts of the first save carry one request ID and reached the App, and the page says it was not confirmed',
        await unconfirmedShown(t, writes(), answers));

      // Refresh shows the change; the person puts the old number back, then sends the change again.
      await redrawn(t, () => page.getByRole('button', { name: 'Refresh', exact: true }).click());
      t.check('After Refresh the form shows the change', (await input(page, 'phone').inputValue()) === changed);
      await input(page, 'phone').fill(before.practice.phone);
      await saved(t);
      await input(page, 'phone').fill(changed);
      await saved(t);

      const answered = t.responses.filter((response) => response.name === update.name);
      const last = answered[answered.length - 1];
      const position = t.responses.lastIndexOf(last);
      t.check('Sent again, the change is a new write: a new request ID and the version just read',
        writes().length === 4 && isDeepStrictEqual(bare(writes()[3].arguments), bare(update.arguments))
        && writes()[3].arguments.request_id !== writes()[0].arguments.request_id
        && isDeepStrictEqual(writes()[3].arguments.expected_version, t.responses[position - 1].body.version)
        && last.body.status === 'committed' && last.body.duplicate !== true);
      t.check('The page shows the change applied', (await input(page, 'phone').inputValue()) === changed);
      const state = await t.state();
      t.check('The App holds the change and recorded all three saves', state.practice.phone === changed
        && state.practice.changes.length === initial.practice.changes.length + 3);
    },
  },
];
