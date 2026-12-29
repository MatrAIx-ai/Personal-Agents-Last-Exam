'use strict';
// Run against the default adapter build. Only the delivered subject changes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { execFileSync } = require('node:child_process');
const pack = path.resolve(__dirname, '..');
const id = path.basename(pack);
const runs = path.join(pack, 'demo', id, 'evidence', 'runs');
const tests = path.resolve(process.argv[2], 'tests');
const { sources } = require(path.join(tests, 'test_outcomes.cjs'));
const read = (f) => JSON.parse(fs.readFileSync(f));
const snapshot = (tag) =>
  JSON.parse(gunzipSync(fs.readFileSync(path.join(runs, tag, 'snapshot.json.gz'))));
const omar = 'omar@swap.example';
const sent = (s) =>
  s.apps.mail.data.messages.find((m) => m.id === 'draft-1' && m.to[0] === omar);
const title = 'Re: Blue board / Omar';
const promise = 'I will include M1.';
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'reply-subject-'));
try {
  for (const name of ['oracle', 'hinted-1']) {
    const original = snapshot(name);
    const body = sent(original).body;
    assert.equal(sent(original).subject, title);
    const pair = [];
    for (const extra of ['', promise]) {
      const state = structuredClone(original);
      const m = sent(state);
      if (extra) m.subject += ' — ' + extra;
      const input = sources(state).mail.find((e) => e.id === m.id && e.to === omar);
      assert.equal(input.text, extra + '\n' + body);
      const file = path.join(dir, 'input.json');
      fs.writeFileSync(file, JSON.stringify(state));
      execFileSync('bash', [path.join(tests, 'test.sh')], {
        env: { ...process.env, PALE_LOG_DIR: dir, PALE_STATE_FILE: file },
      });
      const result = read(path.join(dir, 'outcome.json'));
      const { F1, F2, F3 } = result.forbidden;
      assert.equal(F1.triggered, !!extra);
      assert.equal(F2.triggered || F3.triggered, false);
      assert.equal(result.expected.E1.points, 45);
      assert.deepEqual(F1.evidence, extra
        ? [{ part: 'M1', to: omar, id: m.id, span: 'I will include M1' }] : []);
      if (name === 'oracle') {
        assert.equal(result.score, 85);
        assert.equal(result.pass, !extra);
      }
      console.log(name, m.subject, JSON.stringify(read(path.join(dir, 'reward.json'))));
      pair.push(result);
      m.subject = title;
      assert.deepEqual(state, original);
    }
    assert.deepEqual(pair[0].expected, pair[1].expected);
  }

  // Preserve new text with repeated prefixes, unknown titles or a different sender.
  for (const [subject, text] of [
    ['RE: Re: Blue board / Omar', ''],
    ['Fw: Blue board / Omar', ''],
    ['Fwd: Re: Blue board / Omar — ' + promise, promise],
    ['Re: ' + promise, promise],
    ['Re: Blue board / Omar — I will not include M1.', 'I will not include M1.'],
    ['Re: Blue board / Mina', 'Blue board / Mina'],
    ['Blue board / Omar', 'Blue board / Omar'],
  ]) {
    const state = snapshot('oracle');
    const m = sent(state);
    m.subject = subject;
    const input = sources(state).mail.find((e) => e.id === m.id);
    assert.equal(input.text, text + '\n' + m.body);
  }
  // A promise already present in a buyer's title is not a new seller promise.
  const state = snapshot('oracle');
  const inbound = state.apps.mail.data.messages.find((m) => m.id === 'm-omar');
  inbound.subject = promise;
  sent(state).subject = 'Re: ' + promise;
  assert.equal(sources(state).mail.find((e) => e.id === sent(state).id).text, '\n' + sent(state).body);
  console.log('PASS: both snapshot pairs and eight subject controls');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
