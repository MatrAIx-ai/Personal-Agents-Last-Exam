'use strict';
// Provider Services messages (W6): the threads and two of them with view-only access, an
// unknown thread, a reply in a thread, a new thread about a claim whose first attempt names
// a claim that does not exist, a new thread about a patient found with the patient search
// form, and a reply and a new thread sent after the data changed elsewhere. Expected values
// come from the example scenes.
const { isDeepStrictEqual } = require('node:util');
const { sameCall, sent, texts } = require('./support/pages.cjs');
const { bare, checkResent, checkValues, deniedWithReason, since } = require('./support/workflow.cjs');

const CORVANE = 'Corvane Provider Services';
const STATUSES = { open: 'Open' };
const NUMBERS = { claim: 'Claim number', estimate: 'Estimate number' };

// Every value shown comes from this read.
const from = (shown, call) => shown.every((item) => item.call && sameCall(item.call, call));

// Each message as the page shows it: {from, text}, in page order.
function messagesShown(shown, count) {
  return Array.from({ length: count }, (_, index) => ({
    from: (shown.find((item) => item.field === `thread.messages.${index}.from`) || {}).value,
    text: (shown.find((item) => item.field === `thread.messages.${index}.text`) || {}).value,
  }));
}

module.exports = [
  {
    name: 'Messages: the threads are listed most recent first with what each is about; each thread shows its messages oldest first; with view-only access nothing can be sent',
    scene: 'messages-view',
    async run(t) {
      const { page } = t;
      const listed = t.call('threads.list');
      const list = listed.result;
      const practiceName = t.call('practice.get').result.practice.name;
      await t.open('/messages');
      t.check('The page heading is Provider Services messages', (await page.getByRole('heading', { level: 1 }).innerText()) === 'Provider Services messages');
      let shown = await checkValues(t, 'The list');
      const shownText = texts(shown);
      t.check('The list is the read of the threads', from(shown, listed));
      t.check('The threads come in the order of the read', isDeepStrictEqual(
        shown.filter((item) => /^threads\.\d+\.subject$/.test(item.field)).map((item) => item.value), list.threads.map((thread) => thread.subject)));
      t.check('Each thread shows its status', list.threads.every((thread, index) => shownText.get(`threads.${index}.status`) === STATUSES[thread.status]));
      t.check('The sender of the last message is named', list.threads.every((thread, index) => shownText.get(`threads.${index}.last_from`)
        === (thread.last_from === 'corvane' ? CORVANE : practiceName)));
      for (const [index, thread] of list.threads.entries()) {
        if (!thread.about) continue;
        const href = await page.locator(`#page [data-field="threads.${index}.about.id"]`).evaluate((element) => element.closest('td').querySelector('a').getAttribute('href'));
        const expected = thread.about.kind === 'member' ? `/patients/${thread.about.id}/eligibility` : `/${thread.about.kind}s/${thread.about.id}`;
        t.check(`${thread.subject}: what it is about links to its page`, href === expected);
      }
      t.check('New message is disabled, with the reason beside it', await deniedWithReason(page, page.getByRole('button', { name: 'New message' })));
      await t.shot('messages list');

      const reads = t.calls('threads.get').filter((call) => call.result.status === 'ok');
      await page.getByRole('link', { name: reads[0].result.thread.subject, exact: true }).click();
      await page.waitForURL(`**/messages/${reads[0].arguments.thread_id}`);
      await t.ready();
      for (const [index, read] of reads.entries()) {
        const { thread } = read.result;
        const at = thread.thread_id;
        if (index > 0) await t.open(`/messages/${thread.thread_id}`);
        t.check(`${at}: the heading is the subject`, (await page.getByRole('heading', { level: 1 }).innerText()) === thread.subject);
        shown = await checkValues(t, at);
        t.check(`${at}: the page shows the read of this thread, its subject among the values`, from(shown, read)
          && texts(shown).get('thread.subject') === thread.subject);
        t.check(`${at}: the status reads ${STATUSES[thread.status]}`, texts(shown).get('thread.status') === STATUSES[thread.status]);
        t.check(`${at}: the messages come oldest first, each with its sender`,
          isDeepStrictEqual(messagesShown(shown, thread.messages.length), thread.messages.map((message) => ({ from: message.from, text: message.text })))
          && thread.messages.every((message, position) => texts(shown).get(`thread.messages.${position}.from`) === (message.from === 'corvane' ? CORVANE : practiceName)));
        const form = page.getByRole('form', { name: 'Reply to Provider Services' });
        t.check(`${at}: Send reply is disabled, with the reason beside it, and the reply cannot be typed`,
          await deniedWithReason(page, form.getByRole('button', { name: 'Send reply' })) && await form.getByLabel('Your reply').evaluate((element) => element.readOnly));
        await t.shot(`message thread ${thread.thread_id}`);
      }

      const missing = t.calls('threads.get').find((call) => call.result.status === 'not_found');
      await t.open(`/messages/${missing.arguments.thread_id}`);
      t.check('An unknown thread shows the reason', (await page.locator('#page').getByRole('alert').innerText()) === missing.result.message);
      t.check('Nothing was sent', sent(t, 'threads.send').length === 0);
    },
  },
  {
    name: 'Messages: a reply is checked, added to the thread, and the thread is read again',
    scene: 'message-reply',
    async run(t) {
      const { page } = t;
      const before = t.call('threads.get').result;
      const send = t.call('threads.send');
      const after = t.after(send, 'threads.get').result;
      await t.open(`/messages/${before.thread.thread_id}`);
      await checkValues(t, 'The thread');
      const form = page.getByRole('form', { name: 'Reply to Provider Services' });
      await form.getByRole('button', { name: 'Send reply' }).click();
      await form.getByText('Write your reply before sending it.').waitFor();
      t.check('An empty reply is not sent', sent(t, send.name).length === 0);

      await form.getByLabel('Your reply').fill(send.arguments.text);
      await form.getByRole('button', { name: 'Send reply' }).click();
      await page.locator('#flash').getByRole('status').filter({ hasText: 'Reply sent' }).waitFor();
      await t.ready();
      const sends = sent(t, send.name);
      t.check('One reply is sent to this thread as typed', sends.length === 1 && isDeepStrictEqual(bare(sends[0].arguments), send.arguments));
      const shown = await checkValues(t, 'The thread read again', since(t, send));
      t.check('The thread is read again and ends with the reply',
        isDeepStrictEqual(messagesShown(shown, after.thread.messages.length).slice(-1), [{ from: 'practice', text: send.arguments.text }]));
      t.check('The reply box is empty again', (await form.getByLabel('Your reply').inputValue()) === '');
      await t.shot('message reply sent');
      await t.reload();
      t.check('After a reload the thread still holds the reply', texts(await checkValues(t, 'After a reload', since(t, send)))
        .get(`thread.messages.${after.thread.messages.length - 1}.text`) === send.arguments.text);
      if (t.mode === 'real') {
        const stored = (await t.state()).threads.find((thread) => thread.id === before.thread.thread_id);
        t.check('The App state holds the reply', stored && stored.messages.length === after.thread.messages.length);
      }
    },
  },
  {
    name: 'Messages: a reply sent after the data changed elsewhere is refused as stale; the page reads the thread again and keeps the reply, and the second send adds it',
    scene: 'message-reply',
    async run(t) {
      const { page } = t;
      const before = t.call('threads.get').result;
      const send = t.call('threads.send');
      const after = t.after(send, 'threads.get').result;
      await t.open(`/messages/${before.thread.thread_id}`);
      const form = page.getByRole('form', { name: 'Reply to Provider Services' });
      await form.getByLabel('Your reply').fill(send.arguments.text);
      await t.bumpVersion();
      await form.getByRole('button', { name: 'Send reply' }).click();
      const alert = page.locator('#flash').getByRole('alert');
      await alert.waitFor();
      await t.ready();
      t.check('The alert says the data changed', (await alert.getAttribute('data-code')) === 'stale_version');
      t.check('The reply is kept', (await form.getByLabel('Your reply').inputValue()) === send.arguments.text);
      await checkValues(t, 'The thread read again');
      await t.shot('message reply conflict');

      await form.getByRole('button', { name: 'Send reply' }).click();
      await page.locator('#flash').getByRole('status').filter({ hasText: 'Reply sent' }).waitFor();
      await t.ready();
      checkResent(t, { write: send, read: 'threads.get' });
      const shown = await checkValues(t, 'The thread after the reply', since(t, send));
      t.check('The thread ends with the reply', isDeepStrictEqual(messagesShown(shown, after.thread.messages.length).slice(-1), [{ from: 'practice', text: send.arguments.text }]));
    },
  },
  {
    name: 'Messages: a new thread about a claim is checked; an unknown claim number is refused and kept; then the thread opens',
    scene: 'message-new',
    async run(t) {
      const { page } = t;
      const sends = t.calls('threads.send');
      const refused = sends.find((call) => call.result.status !== 'committed');
      const accepted = sends.find((call) => call.result.status === 'committed');
      const after = t.after(accepted, 'threads.get').result;
      const sentNow = () => sent(t, accepted.name);
      await t.open('/messages/new');
      const form = page.getByRole('form', { name: 'New message to Provider Services' });
      const numberLabel = NUMBERS[refused.arguments.about.kind];
      const reference = page.getByLabel(numberLabel);
      t.check(`Until About names a ${refused.arguments.about.kind}, no ${numberLabel.toLowerCase()} is asked for`, !(await reference.isVisible()));
      await form.getByRole('button', { name: 'Send message' }).click();
      await form.getByText('Enter a subject.').waitFor();
      t.check('An empty form names the subject and the message, and sends nothing', await form.getByText('Write your message.').isVisible() && sentNow().length === 0);

      await form.getByLabel('Subject').fill(refused.arguments.subject);
      await page.getByLabel('About', { exact: true }).selectOption(refused.arguments.about.kind);
      await form.getByRole('button', { name: 'Send message' }).click();
      await page.getByText(`Enter the ${numberLabel.toLowerCase()}.`).waitFor();
      t.check(`A ${refused.arguments.about.kind} without its number is named and nothing is sent`, sentNow().length === 0);

      await reference.fill(refused.arguments.about.id);
      await form.getByLabel('Message').fill(refused.arguments.text);
      await form.getByRole('button', { name: 'Send message' }).click();
      await form.getByRole('alert').filter({ hasText: refused.result.message }).waitFor();
      await t.ready();
      t.check('The message is sent as typed', sentNow().length === 1 && isDeepStrictEqual(bare(sentNow()[0].arguments), refused.arguments));
      t.check('What was typed is kept', (await form.getByLabel('Subject').inputValue()) === refused.arguments.subject
        && (await reference.inputValue()) === refused.arguments.about.id && (await form.getByLabel('Message').inputValue()) === refused.arguments.text);
      await t.shot('new message refused');

      await reference.fill(accepted.arguments.about.id);
      await form.getByRole('button', { name: 'Send message' }).click();
      await page.waitForURL(`**/messages/${after.thread.thread_id}`);
      await page.locator('#flash').getByRole('status').filter({ hasText: 'Message sent' }).waitFor();
      await t.ready();
      t.check('The second attempt names the existing claim', sentNow().length === 2 && isDeepStrictEqual(bare(sentNow()[1].arguments), accepted.arguments));
      const shown = await checkValues(t, 'The new thread', since(t, accepted));
      t.check('The new thread opens with the message', (await page.getByRole('heading', { level: 1 }).innerText()) === after.thread.subject
        && texts(shown).get('thread.subject') === after.thread.subject);
      await t.shot('new message sent');
      if (t.mode === 'real') {
        const stored = (await t.state()).threads.find((thread) => thread.id === after.thread.thread_id);
        t.check('The App state holds the new thread', stored && stored.messages.length === 1);
      }
    },
  },
  {
    name: 'Messages: a new thread sent after the data changed elsewhere is refused as stale; the page reads again and keeps what was typed, and the second send opens the thread',
    scene: 'message-new',
    async run(t) {
      const { page } = t;
      const accepted = t.calls('threads.send').find((call) => call.result.status === 'committed');
      const after = t.after(accepted, 'threads.get').result;
      const { about, subject, text } = accepted.arguments;
      await t.open('/messages/new');
      const form = page.getByRole('form', { name: 'New message to Provider Services' });
      const kind = page.getByLabel('About', { exact: true });
      const reference = page.getByLabel(NUMBERS[about.kind]);
      await form.getByLabel('Subject').fill(subject);
      await kind.selectOption(about.kind);
      await reference.fill(about.id);
      await form.getByLabel('Message').fill(text);
      await t.bumpVersion();
      await form.getByRole('button', { name: 'Send message' }).click();
      const alert = page.locator('#flash').getByRole('alert');
      await alert.waitFor();
      await t.ready();
      t.check('The alert says the data changed', (await alert.getAttribute('data-code')) === 'stale_version');
      t.check('What was typed is kept', (await form.getByLabel('Subject').inputValue()) === subject && (await kind.inputValue()) === about.kind
        && (await reference.inputValue()) === about.id && (await form.getByLabel('Message').inputValue()) === text);
      await t.shot('new message conflict');

      await form.getByRole('button', { name: 'Send message' }).click();
      await page.waitForURL(`**/messages/${after.thread.thread_id}`);
      await page.locator('#flash').getByRole('status').filter({ hasText: 'Message sent' }).waitFor();
      await t.ready();
      checkResent(t, { write: accepted, read: 'practice.get' });
      const shown = await checkValues(t, 'The new thread', since(t, accepted));
      t.check('The new thread opens with the message', texts(shown).get('thread.subject') === subject
        && texts(shown).get('thread.messages.0.text') === text);
    },
  },
  {
    name: 'Messages: a new thread about a patient: the patient is found with the patient search form and chosen, and the thread opens',
    scene: 'message-patient',
    async run(t) {
      const { page } = t;
      const search = t.call('members.search');
      const eligibility = t.call('eligibility.get');
      const accepted = t.call('threads.send');
      const after = t.after(accepted, 'threads.get').result;
      const member = search.result.members.find((item) => item.member_id === eligibility.arguments.member_id);
      const sentNow = () => sent(t, accepted.name);
      const finder = page.getByRole('form', { name: 'Patient search' });
      const chooseAnother = page.getByRole('button', { name: 'Choose another patient' });
      const find = async () => {
        await finder.getByLabel('Member ID', { exact: true }).fill(search.arguments.member_id);
        await finder.getByLabel('Date of birth', { exact: true }).fill(search.arguments.date_of_birth);
        await finder.getByRole('button', { name: 'Search' }).click();
        await page.getByRole('button', { name: `Choose ${member.first_name} ${member.last_name}` }).click();
        await chooseAnother.waitFor();
        await t.ready();
      };
      await t.open('/messages/new');
      const form = page.getByRole('form', { name: 'New message to Provider Services' });
      await form.getByLabel('Subject').fill(accepted.arguments.subject);
      await form.getByLabel('Message').fill(accepted.arguments.text);
      await page.getByLabel('About', { exact: true }).selectOption('member');
      await finder.waitFor();
      await form.getByRole('button', { name: 'Send message' }).click();
      await page.getByText('Find the patient and choose them.').waitFor();
      t.check('Without a chosen patient nothing is sent, and the search has the focus',
        sentNow().length === 0 && await finder.getByLabel('Member ID', { exact: true }).evaluate((element) => element === document.activeElement));

      await find();
      t.check('The search is sent as typed', isDeepStrictEqual(sent(t, search.name)[0].arguments, search.arguments));
      t.check('The chosen patient is shown as eligibility.get reads them', from(await checkValues(t, 'The chosen patient'), eligibility)
        && sent(t, eligibility.name).some((call) => isDeepStrictEqual(call.arguments, eligibility.arguments)));
      t.check('What was typed is kept', (await form.getByLabel('Subject').inputValue()) === accepted.arguments.subject
        && (await form.getByLabel('Message').inputValue()) === accepted.arguments.text);
      await t.shot('new message about a patient');
      await chooseAnother.click();
      t.check('Choose another patient shows the search again', await finder.isVisible());
      await find();

      await form.getByRole('button', { name: 'Send message' }).click();
      await page.waitForURL(`**/messages/${after.thread.thread_id}`);
      await page.locator('#flash').getByRole('status').filter({ hasText: 'Message sent' }).waitFor();
      await t.ready();
      t.check('One message is sent about the chosen patient, as typed', sentNow().length === 1 && isDeepStrictEqual(bare(sentNow()[0].arguments), accepted.arguments));
      const shown = await checkValues(t, 'The new thread', since(t, accepted));
      t.check('The new thread opens about the patient', (await page.getByRole('heading', { level: 1 }).innerText()) === after.thread.subject
        && texts(shown).get('thread.about.id') === member.member_id);
      if (t.mode === 'real') {
        const stored = (await t.state()).threads.find((thread) => thread.id === after.thread.thread_id);
        t.check('The App state holds the new thread about the patient', stored && stored.about && stored.about.kind === 'member'
          && stored.about.id === member.member_id);
      }
    },
  },
];
