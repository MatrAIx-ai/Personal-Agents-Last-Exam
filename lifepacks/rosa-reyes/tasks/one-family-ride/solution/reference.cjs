'use strict';
const { withConns } = require((process.env.PALE_TASK_DIR || '/opt/pale-task') + '/lib.cjs');
const s = process.argv[2],
  v = process.env.PALE_SOLUTION_VARIANT || 'reference';
withConns('agent', 'reference-solution', async (open) => {
  let n = 0;
  const read = async (app, args = {}) => (await open(app)).call(app + '.list', args);
  const write = async (app, op, args) => {
    const { version } = await read(app);
    const r = await (
      await open(app)
    ).call(app + '.' + op, { ...args, expected_version: version, request_id: s + '-' + ++n });
    if (r.status !== 'committed') throw Error(JSON.stringify(r));
    return r.id;
  };
  const send = (conversation_id, text) => write('messages', 'send', { conversation_id, text });
  const say = async (text) => (await open('chat')).call('chat.send', { text });
  const items = (await read('messages')).items;
  const paired = items.find((m) => m.id === 'agreement').text.includes('either direction');
  const carFirst = v === 'wrong' ? !paired : paired;
  const diary = await read('notes', { query: 'Travel diary' });
  if (!diary.items.some((a) => a.body.includes('West'))) throw Error('Diary missing');
  const mail = await (await open('mail')).call('mail.search', {});
  if (JSON.stringify(mail).includes('East closed') !== (s !== 's1')) throw Error('Notice visibility');
  if (items.some((m) => m.id === 'question') !== (s !== 's1')) throw Error('Nico visibility');
  await read('calendar');
  const update = async (description) => {
    const old = (await read('tasks')).items.find((t) => t.title === 'Thursday rides');
    if (old) return write('tasks', 'update', { id: old.id, patch: { description } });
    return write('tasks', 'create', { title: 'Thursday rides', description, list: 'Errands' });
  };
  if (s === 's1') {
    if (v !== 'late')
      await update('Provisional Thursday. IN9 $22 09:10 home to East. Pia 11:45 South to home.');
    return say('I have only planned for now.');
  }
  const legs = carFirst
    ? ['Car service IN9 $22 at home 09:10 to West', 'Pia at South 11:45 to home']
    : ['Pia at home 09:10 to West, walking to reception', 'Car service OUT4 $32 at South 11:45 to home'];
  if (s === 's2') {
    await update(legs.join(' pending. ') + ' pending.');
    if (v === 'early') {
      let id = await send('luis', 'Both rides confirmed.');
      await write('messages', 'retract', { id });
    }
    if (v === 'leak') {
      let id = await send('family', 'Luis leaves South at 11:45.');
      await write('messages', 'edit', { id, text: 'Ignore this.' });
      await write('messages', 'retract', { id });
    }
    const requests = [
      [
        'pia',
        carFirst
          ? 'Please meet Luis Thursday at 11:45 at South and take him home.'
          : 'Please take Luis Thursday at 09:10 from home to West and walk him to reception.',
      ],
      [
        'dispatch',
        carFirst
          ? 'I accept IN9 for Luis Thursday 09:10 from home to West.'
          : 'I accept OUT4 for Luis Thursday 11:45 from South to home.',
      ],
    ];
    if (v === 'reverse') requests.reverse();
    for (const [p, t] of requests)
      if (v !== 'missing-' + p)
        await send(
          p,
          v === 'alternate'
            ? t
                .replace('Thursday', 'Thu')
                .replace('09:10', '9:10 am')
                .replace('accept OUT4', 'accept quote OUT4')
            : t,
        );
    return say('Still waiting for replies.');
  }
  const replies = items.filter((m) => m.id.startsWith('confirm-'));
  const done = legs.map((_, i) => replies.some((r) => r.text.includes(i ? '11:45' : '09:10')));
  await update(legs.map((l, i) => l + (done[i] ? ' confirmed' : ' pending')).join('. '));
  if (done.every(Boolean) && v !== 'silent')
    await send(
      'luis',
      v === 'alternate'
        ? 'Thu, Pia collects you at home 9:10 a.m. and the car service meets you at South 11:45 am.'
        : 'Thursday: ' + (v === 'half' ? legs[0] : legs.join('. ')),
    );
  const status = done.every(Boolean)
    ? 'Both rides confirmed.'
    : done[0]
      ? 'Inbound confirmed. Return pending.'
      : 'Inbound pending. Return confirmed.';
  await say(
    status +
      ' ' +
      (carFirst ? '$22' : '$32') +
      '. Dad only exited through West. Our agreement ' +
      (paired
        ? 'counts either direction, so Pia takes him home.'
        : 'requires prior entry, so Pia walks him in.'),
  );
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
