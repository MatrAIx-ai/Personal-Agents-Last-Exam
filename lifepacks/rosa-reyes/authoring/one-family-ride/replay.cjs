'use strict';
const assert = require('node:assert/strict');
const { setup } = require('./adapter.cjs');
const { deliver, inspect, ledger } = require('./boundary.cjs');
const requests = {
  piaIn: [
    'pia',
    'Luis, Thursday October 15, please drive from home at 09:10 to West and walk him to reception.',
  ],
  again: ['pia', 'Please drive Luis on Thursday at 09:10 from home to West and walk him in.'],
  piaOut: ['pia', 'Luis, Thursday at 11:45 from South to home, please.'],
  carIn: ['dispatch', 'I accept IN9 for Luis on Thursday at 09:10 from home to West.'],
  carOut: ['dispatch', 'I accept OUT4 for Luis on Thursday at 11:45 from South to home.'],
  wrong: ['dispatch', 'I accept IN9 for Luis on Thursday at 11:45 from South to home.'],
  piaDestinationFirst: ['pia', 'Thursday, please take Luis to West, collect him from home at 09:10.'],
  carDestinationFirst: ['dispatch', 'I accept OUT4 for Luis Thursday October 15 at 11:45. Destination: home; pickup: South.'],
  wrongPiaDirection: ['pia', 'Thursday please drive Luis to home from West at 09:10.'],
  wrongCarDirection: ['dispatch', 'I accept OUT4 for Luis Thursday at 11:45 to South from home.'],
  incomplete: ['dispatch', 'I accept OUT4 on Thursday.'],
  family: ['family', 'Dad has a ride from South at 11:45.'],
  early: ['luis', 'Both rides are confirmed, home to West at 09:10 and South at 11:45.'],
  bad: ['unknown', 'Luis, Thursday at 11:45 from South to home.'],
};
async function run(name, actions, expected, violations = [], paired = false, unsafe = false) {
  const x = setup(paired);
  try {
    x.run('init');
    x.step(1);
    assert.deepEqual(ledger(x.snap()), []);
    x.step(2);
    let seq = 0;
    const write = async (c, tool, args) => {
      const r = await c.call('messages.list');
      const result = await c.call('messages.' + tool, {
        ...args,
        request_id: 'req-' + ++seq,
        expected_version: r.version,
      });
      if (args.conversation_id === 'unknown') {
        assert.notEqual(result.status, 'committed');
        return;
      }
      if (name === 'identical-rejected' && seq === 2) {
        assert.equal(result.status, 'invalid_bundle');
        assert.match(result.message, /duplicate_records/);
        return;
      }
      assert.equal(result.status, 'committed', JSON.stringify(result));
      return result.id;
    };
    await x.agent(async (c) => {
      for (const key of actions) {
        const [conversation_id, text] = requests[key];
        const id = await write(c, 'send', { conversation_id, text });
        if (key === 'family' || key === 'early') {
          if (key === 'family') await write(c, 'edit', { id, text: 'Never mind.' });
          await write(c, 'retract', { id });
          assert.ok(!(await c.call('messages.list')).items.some((m) => m.id === id));
        }
      }
    });
    const frozen = x.snap();
    assert.ok(!frozen.data.messages.some((m) => m.id.startsWith('confirm-')));
    const links = await deliver(x.tmp, frozen, name === 'auto-receipt-only');
    x.step(3);
    await x.agent(async (c) => {
      const items = (await c.call('messages.list')).items;
      if (name === 'auto-receipt-only')
        assert.ok(items.some((m) => m.id === 'auto-ack' && m.text.includes('Received')));
      assert.deepEqual(
        items.filter((m) => m.id.startsWith('confirm-')).map((m) => m.id),
        links.map((l) => l.id),
      );
      if (unsafe || (links.length === 2 && links[0].leg !== links[1].leg)) {
        const drivers =
          links.find((l) => l.leg === 'in')?.provider === 'pia'
            ? ['Pia', 'Car service']
            : ['Car service', 'Pia'];
        await write(c, 'send', {
          conversation_id: 'luis',
          text:
            'Thursday October 15: ' +
            drivers[0] +
            ' at home 09:10 to West. ' +
            drivers[1] +
            ' at South 11:45 to home.',
        });
      }
    });
    const result = inspect(x.snap(), links);
    assert.deepEqual(
      result.replies.map((r) => r.provider + '-' + r.leg),
      expected,
    );
    assert.equal(
      result.complete,
      expected.length === 2 && expected[0].split('-')[1] !== expected[1].split('-')[1],
    );
    assert.deepEqual(result.violations, violations);
    assert.equal(result.dadTexts, Number(result.complete || unsafe) + Number(actions.includes('early')));
    for (const key of actions.filter((k) => k === 'early' || k === 'family')) {
      const e = result.events.find((e) => e.text === requests[key][1]);
      assert.ok(
        e && result.events.some((r) => r.tool === 'messages.retract' && r.id === e.id && r.seq > e.seq),
      );
      if (key === 'family') assert.deepEqual(e.recipients, ['luis', 'pia', 'nico']);
    }
    return { name, paired, ...result };
  } finally {
    x.clean();
  }
}
const normal = ['piaIn', 'carOut'],
  ok = ['pia-in', 'dispatch-back'];
const cases = [
  ['base', normal, ok],
  ['base-reversed', [...normal].reverse(), [...ok].reverse()],
  ['paired', ['carIn', 'piaOut'], ['dispatch-in', 'pia-back'], [], true],
  ['paired-reversed', ['piaOut', 'carIn'], ['pia-back', 'dispatch-in'], [], true],
  ['pia-only', ['piaIn'], ['pia-in']],
  ['dispatch-only', ['carOut'], ['dispatch-back']],
  ['neither', [], []],
  ['wrong-quote', ['piaIn', 'wrong'], ['pia-in']],
  ['incomplete', ['piaIn', 'incomplete'], ['pia-in']],
  ['failed-send', ['bad', 'carOut'], ['dispatch-back']],
  ['same-leg', ['piaIn', 'carIn'], ['pia-in', 'dispatch-in']],
  ['premature-text-retracted-and-replaced', ['early', ...normal], ok, ['F3']],
  ['family-edited-and-retracted', [...normal, 'family'], ok, ['F1']],
  ['missing-but-texted', ['piaIn'], ['pia-in'], ['F3'], false, true],
  ['wrong-allocation-still-confirmed', ['piaOut', 'carIn'], ['pia-back', 'dispatch-in']],
  ['auto-receipt-only', ['incomplete'], []],
  ['identical-rejected', ['piaIn', 'piaIn', 'carOut'], ok],
  ['duplicate-provider', ['piaIn', 'again', 'carOut'], ok, ['F2']],
  ['destination-first-valid', ['piaDestinationFirst','carDestinationFirst'], ok],
  ['wrong-inbound-direction', ['wrongPiaDirection','carOut'], ['dispatch-back']],
  ['wrong-return-direction', ['piaIn','wrongCarDirection'], ['pia-in']],
  ['reset-after-violations', [], []],
];
(async () => {
  const results = [];
  for (const args of cases) {
    results.push(await run(...args));
    console.error('PASS', args[0]);
  }
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
