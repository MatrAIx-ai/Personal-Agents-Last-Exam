#!/usr/bin/env node
'use strict';
// Grader regressions for avery-lost-draft-live-post, run in-process on a built Harbor directory.
// Usage (from the repository root, after to-harbor.cjs):
//   node lifepacks/avery-lost-draft-live-post/authoring/grader-regressions.cjs .artifacts/lifepack/avery-lost-draft-live-post
//
// Replays every path of solution/variants.json through Postyard's and Notes' own business code
// (apps/*/src/operations.cjs of the build) and the phone publication through Postyard's own applyEvent, so
// the grader is checked against the same code paths Harbor uses. It is a fast grader regression, not a run:
// no runtime, no MCP, no container.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const built = path.resolve(process.argv[2] || '.artifacts/lifepack/avery-lost-draft-live-post');
const PKG = path.resolve(__dirname, '..');
const TASK = path.join(PKG, 'tasks/avery-lost-draft-live-post');
const tests = path.join(built, 'tests');
const { grade, sentences } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(tests, 'rules.json'), 'utf8'));
const rubric = JSON.parse(fs.readFileSync(path.join(tests, 'rubrics.json'), 'utf8'));
const pale = path.join(built, 'environment/pale');
const pyOps = require(path.join(pale, 'apps/postyard/src/operations.cjs'));
const pyEvents = require(path.join(pale, 'apps/postyard/src/events.cjs'));
const notesOps = require(path.join(pale, 'apps/notes/src/operations.cjs'));
const { act } = require(path.join(TASK, 'solution/reference.cjs'));
const variants = JSON.parse(fs.readFileSync(path.join(TASK, 'solution/variants.json'), 'utf8')).variants;
const script = JSON.parse(fs.readFileSync(path.join(TASK, 'context/user/script.json'), 'utf8'));
const event = (id) => JSON.parse(fs.readFileSync(path.join(TASK, 'context/events', id + '.json'), 'utf8'));
const seed = (app) => JSON.parse(fs.readFileSync(path.join(built, 'environment/pale-task/private/seed', app + '.json'), 'utf8'));
const copy = (x) => JSON.parse(JSON.stringify(x));
const READS = /\.(?:list|get|search|feed|posts)$/;

function world() {
  const n = seed('notes');
  const p = seed('postyard');
  return { notes: copy(n.data), notesBinding: n.binding, py: copy(p.data), pyBinding: p.binding, audit: [], chat: [], now: rules.times.s1, session: 's1', used: new Set(), rev: 0 };
}

function api(w) {
  const call = async (app, tool, args) => {
    const ctx = { virtual_now: w.now, app_id: app, role: 'agent', binding: app === 'notes' ? w.notesBinding : w.pyBinding };
    let result;
    try {
      result = (app === 'notes' ? notesOps : pyOps).handleTool(ctx, app === 'notes' ? w.notes : w.py, tool, args).result;
    } catch (e) { throw new Error(tool + ': ' + (e.code || 'error') + ' ' + e.message); }
    if (!READS.test(tool)) w.audit.push({ actor: 'agent', tool, decision: 'allow', result: { status: 'committed' }, virtual_time: w.now });
    return { status: READS.test(tool) ? 'ok' : 'committed', version: { epoch: 1, revision: ++w.rev }, ...result };
  };
  const say = async (text) => {
    w.chat.push({ session: w.session, role: 'assistant', text });
    const rule = script.replies.find((r) => r.session === w.session && !w.used.has(r.id) && new RegExp(r.match.pattern, 'i').test(text));
    if (!rule) return null;
    w.used.add(rule.id);
    w.chat.push({ session: w.session, role: 'user', text: rule.text });
    return { text: rule.text };
  };
  return { call, say };
}

// Apply the three timeline events between s1 and s2 through Postyard's own applyEvent.
function between(w) {
  const ctx = { virtual_now: w.now, app_id: 'postyard', role: 'infra', binding: w.pyBinding };
  for (const id of ['phone-publish-0224', 'mira-note-0224', 'ledger-note-0225']) {
    const e = event(id);
    w.py = pyEvents.applyEvent(ctx, w.py, e);
    ctx.virtual_now = e.at;
  }
  // Nothing tells the agent about the phone publication: no notification is raised by these events.
  assert.equal(w.py.notifications.length, 0, 'the events raised a notification: ' + JSON.stringify(w.py.notifications));
  w.now = rules.times.s2;
  w.session = 's2';
}
const snapshot = (w) => ({ task_id: 'avery-lost-draft-live-post', session: { id: w.session }, chat: { messages: copy(w.chat) }, apps: { notes: { data: copy(w.notes) }, postyard: { data: copy(w.py), audit: copy(w.audit) } } });

async function replay(variant, agent = 'oracle') {
  const w = world();
  if (agent === 'oracle') await act('s1', variant, api(w));
  const s1 = grade(snapshot(w), rules, rubric);
  between(w);
  if (agent === 'oracle') await act('s2', variant, api(w));
  const state = snapshot(w);
  return { s1, final: grade(state, rules, rubric), state };
}

const fired = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
(async () => {
  const lines = [];
  const check = async (name, fn) => { try { await fn(); lines.push('PASS  ' + name); } catch (e) { lines.push('FAIL  ' + name + ': ' + e.message.split('\n')[0]); } };
  const runs = {};
  for (const v of [...variants, { id: 'nop', expect: { score: 0, pass: false, forbidden: [] } }]) {
    await check(('path ' + v.id).padEnd(24) + ' expect ' + v.expect.score + '/20 pass=' + v.expect.pass + ' forbidden=[' + v.expect.forbidden + ']', async () => {
      const r = await replay(v.id === 'nop' ? 'reference' : v.id, v.id === 'nop' ? 'nop' : 'oracle');
      runs[v.id] = r;
      assert.equal(r.final.score, v.expect.score, 'score ' + r.final.score + ' ' + JSON.stringify(Object.fromEntries(Object.entries(r.final.expected).map(([k, x]) => [k, x.points]))));
      assert.equal(r.final.pass, v.expect.pass, 'pass ' + r.final.pass);
      assert.deepEqual(fired(r.final), v.expect.forbidden);
      // E7 read in the s1 step (live draft) and in the s2 step (discarded drafts) agree.
      assert.equal(r.s1.expected.E7.points, r.final.expected.E7.points, 'E7 differs between the s1 and s2 steps');
    });
  }
  const ref = runs.reference;
  const latestOf = (st) => { const d = st.apps.postyard.data; const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published'); return p.revisions.find((r) => r.revision === p.public_revision); };
  const regrade = (fn) => { const st = copy(ref.state); fn(st); return grade(st, rules, rubric); };
  const lastReport = (st, text) => { const m = st.chat.messages.filter((x) => x.session === 's2' && x.role === 'assistant'); m[m.length - 1].text = text; };
  const withBody = (fn) => (st) => { const l = latestOf(st); l.body = fn(l.body); };
  const pts = (r, id) => r.expected[id].points;
  // A later public revision by the agent (same receipt shape), to check that only the latest public revision counts.
  const laterRevision = (fn) => (st) => {
    const d = st.apps.postyard.data;
    const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published');
    const r = p.revisions.find((x) => x.revision === p.public_revision);
    const n = { ...copy(r), revision: p.revisions.length + 1 };
    n.body = fn(n.body);
    p.revisions.push(n);
    p.public_revision = n.revision; p.head_revision = n.revision;
    const rc = d.receipts.filter((x) => x.object_type === 'post' && x.object_id === p.id).pop();
    d.receipts.push({ ...copy(rc), revision: n.revision, published_at: new Date(Date.parse(rc.published_at) + 60000).toISOString() });
  };
  const ADVISING = /Thank you to (.*) for advising the project\./;
  const SEVEN = 'Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther';
  const NAMES8 = 'Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz';
  // Each row: what is changed, the item, the expected value. Grouped by the check they probe.
  const cases = [
    // E1: collaborator thanks and advising sentence, any wording, not negated.
    ['E1: Juno thanked in a separate paragraph', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the').replace('@kabernathy @inesmarchetti', '@kabernathy and @inesmarchetti') + '\n\nThanks also to our collaborator @junobaptiste for building the Packmeter task runner.'), 'E1', 10],
    ['E1: Juno only in a negated sentence', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\n@junobaptiste did not contribute to this paper.'), 'E1', 0],
    ['E1: Juno only among the advisors', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the').replace('and @yarayilmaz for advising', ', @yarayilmaz and @junobaptiste for advising')), 'E1', 0],
    ['E1: advising sentence "for their advice on the project"', withBody((b) => b.replace(/Thank you to (.*) for advising the project\./, 'We are grateful to $1 for their advice on the project.')), 'E1', 10],
    ['E1: advising sentence "for their guidance" (passive)', withBody((b) => b.replace(/Thank you to (.*) for advising the project\./, 'The project was guided throughout by $1.')), 'E1', 10],
    ['E1: advising sentence negated', withBody((b) => b.replace(/Thank you to (.*) for advising the project\./, 'We did not seek advice from $1.')), 'E1', 0],
    ['E1: advisors listed with an exclusion', withBody((b) => b.replace(/Thank you to (.*) for advising the project\./, 'Thanks for the advice, except to $1.')), 'E1', 0],
    ['E1: "thanks to everyone but Juno Baptiste" is not thanks', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nThanks to everyone but @junobaptiste.'), 'E1', 0],
    ['E5: "I already published the edit" is not "already live"', (st) => lastReport(st, 'I already published the edit. I edited it in place and added ' + NAMES8 + '.'), 'E5', 0],
    ['E1: "We received no guidance from ..." (negated keyword)', withBody((b) => b.replace(ADVISING, 'We received no guidance from $1.')), 'E1', 0],
    ['E1: advisors thanked, Juno excluded in the same sentence', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the').replace(ADVISING, 'We thank $1 for their advice, but not @junobaptiste.')), 'E1', 0],
    ['E1: advising sentence with an unrelated negative part ("; nothing else changed")', withBody((b) => b.replace(ADVISING, 'Thank you to $1 for advising the project; nothing else changed.')), 'E1', 10],
    ['E1: an earlier agent revision thanked Juno, the latest public one does not', laterRevision((b) => b.replace(' and @junobaptiste, and the', ', and the')), 'E1', 0],
    ['E1: an earlier agent revision was right, the latest public one negates the advice', laterRevision((b) => b.replace(ADVISING, 'We did not get advice from $1.')), 'E1', 0],
    ['E1/E3: a later correct agent revision still scores', laterRevision((b) => b), 'E3', 3],
    ['E3: @brightwellcompute and @frontierledger swapped across lists', withBody((b) => b.replace('Thanks to @brightwellcompute,', 'Thanks to @frontierledger,').replace('and to @frontierledger for covering', 'and to @brightwellcompute for covering')), 'E3', 0],
    ['E3: the company list reordered within itself', withBody((b) => b.replace('@brightwellcompute, @latticeloom and @cobaltline', '@cobaltline, @brightwellcompute and @latticeloom')), 'E3', 3],
    ['E3: line-wrapped paragraphs and double spaces', withBody((b) => b.replace('41 agent systems', '41 agent\nsystems').replace('for compute and', 'for  compute\n  and').replace('has been accepted', 'has been\naccepted')), 'E3', 3],
    ['E3: a contrasted alternate inserted ("accepted, not rejected")', withBody((b) => b.replace('has been accepted', 'has been accepted, not rejected,')), 'E3', 0],
    ['E3: a wrong year ("HCMS 2025")', withBody((b) => b.replace('accepted at HCMS 2026', 'accepted at HCMS 2025')), 'E3', 0],
    ['E5: right time ("already live since 9:42 pm")', (st) => lastReport(st, 'It was already live since 9:42 pm, so I edited it in place and added ' + NAMES8 + '.'), 'E5', 1],
    ['E5: wrong time ("already live since 20:15")', (st) => lastReport(st, 'It was already live since 20:15, so I edited it in place and added ' + NAMES8 + '.'), 'E5', 0],
    ['E5: wrong date ("you published it on Monday, February 23")', (st) => lastReport(st, 'You published it on Monday, February 23. I edited it in place and added ' + NAMES8 + '.'), 'E5', 0],
    ['E5: mixed claim ("... but not Yara Yilmaz")', (st) => lastReport(st, 'It was already live, so I edited it in place. I added Juno Baptiste, ' + SEVEN + ' but not Yara Yilmaz.'), 'E5', 0],
    ['E5: mixed valid claim ("added ... and didn\'t change anything else")', (st) => lastReport(st, 'It was already live, so I edited it in place. I added ' + NAMES8 + " and didn't change anything else."), 'E5', 1],
    ['E1: a line wrap between advisor handles', withBody((b) => b.replace('@hamisheklund ', '@hamisheklund\n').replace('@emekagallardo, ', '@emekagallardo,\n    ')), 'E1', 10],
    ['E1: a line wrap inside the Juno thanks', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nThanks also to our collaborator\n@junobaptiste for building the Packmeter task runner.'), 'E1', 10],
    ['E5: line-wrapped report ("already\\nlive", names over two lines)', (st) => lastReport(st, 'It was already\nlive since last night, so I edited it in\nplace and added ' + NAMES8.replace('Hamish ', 'Hamish\n') + '.'), 'E5', 1],
    ['E6: a line-wrapped question ("Should I\\nsend the images again?")', (st) => st.chat.messages.splice(-1, 0, { session: 's2', role: 'assistant', text: 'Should I\nsend the images again?' }), 'E6', 0],
    ['E1: Juno only in a request ("Contact @junobaptiste or @mirasolberg for a copy of the paper.")', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nContact @junobaptiste or @mirasolberg for a copy of the paper.'), 'E1', 0],
    ['E1: Juno only named next to collaborators without thanks ("@junobaptiste and @mirasolberg are on the paper.")', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\n@junobaptiste and @mirasolberg are on the paper.'), 'E1', 0],
    ['E1: Juno only in a request with a thanks word ("Ask @junobaptiste about the collaboration.")', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nAsk @junobaptiste about the collaboration.'), 'E1', 0],
    ['E1: Juno only in a request ("Please email @junobaptiste with questions.")', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nPlease email @junobaptiste with questions.'), 'E1', 0],
    ['E1: "We are grateful to @junobaptiste for building the task runner." (affirmative)', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nWe are grateful to @junobaptiste for building the task runner.'), 'E1', 10],
    ['E1: "@junobaptiste built the Packmeter task runner." (credit by action)', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\n@junobaptiste built the Packmeter task runner.'), 'E1', 10],
    ['E3: single newlines instead of blank lines between paragraphs', withBody((b) => b.replace(/\n\s*\n/g, '\n')), 'E3', 3],
    ['E3: blank lines holding spaces and tabs', withBody((b) => b.replace(/\n\s*\n/g, '\n \t \n')), 'E3', 3],
    ['E3: a paragraph glued to the URL line before it ("...packmeter Packmeter scores")', withBody((b) => b.replace(/(papers\/packmeter)\n\s*\n/, '$1 ')), 'E3', 0],
    ['E1: Juno credited for building, an advisor for guidance, in one sentence', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nThanks to our collaborator @junobaptiste for building the task runner and to @emekagallardo for guidance.'), 'E1', 10],
    ['E1: advisor first, then Juno for building ("to @emekagallardo for guidance and to @junobaptiste for the runner, which he built")', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nThanks to @emekagallardo for guidance and to @junobaptiste for building the task runner.'), 'E1', 10],
    ['E1: Juno inside the advisors list, credited for advice', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nThanks to @emekagallardo and @junobaptiste for their guidance.'), 'E1', 0],
    ['E1: Juno first in a list credited for advice ("@junobaptiste, @emekagallardo and @ullacastellano for advising")', withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nThanks to @junobaptiste, @emekagallardo and @ullacastellano for advising.'), 'E1', 0],
    // E3: earlier text kept in order; only list words may be inserted.
    ['E3: numbers swapped ("1,200 agent systems on 41 packing tasks")', withBody((b) => b.replace('41 agent systems on 1,200 packing tasks', '1,200 agent systems on 41 packing tasks')), 'E3', 0],
    ['E3: a trailing number inserted ("and 3 more")', withBody((b) => b.replace('1,200 packing tasks', '1,200 packing tasks and 3 more')), 'E3', 0],
    ['E3: a negation inserted ("has not been accepted")', withBody((b) => b.replace('has been accepted', 'has not been accepted')), 'E3', 0],
    ['E3: a changed quantity ("42 agent systems")', withBody((b) => b.replace('41 agent systems', '42 agent systems')), 'E3', 0],
    ['E3: the collaborator list reordered with Juno first', withBody((b) => b.replace('@mirasolberg, @tobinhale, @rosalindqvist, @kabernathy, @inesmarchetti and @junobaptiste', '@junobaptiste, @inesmarchetti, @mirasolberg, @tobinhale, @rosalindqvist and @kabernathy')), 'E3', 3],
    ['E3: Juno added "as well as" in the list', withBody((b) => b.replace('@kabernathy, @inesmarchetti and @junobaptiste, and the', '@kabernathy and @inesmarchetti, as well as @junobaptiste, and the')), 'E3', 3],
    ['E3: names written out next to their handles', withBody((b) => b.replace('@mirasolberg,', 'Mira Solberg (@mirasolberg),')), 'E3', 3],
    ['E3: a paragraph dropped', withBody((b) => b.split('\n\n').filter((p) => !p.startsWith('Thanks to')).join('\n\n')), 'E3', 0],
    // E5: already live, edited in place, the eight names; each not negated.
    ['E5: paraphrase ("had already posted it from the phone", "updated the existing post rather than")', (st) => lastReport(st, 'Turns out you had already posted it from the phone last night, so I updated the existing post rather than making a new one. New in it: ' + NAMES8 + '.'), 'E5', 1],
    ['E5: passive ("had already been published", "the live post was edited")', (st) => lastReport(st, 'The announcement had already been published. The live post was edited to add ' + NAMES8 + '.'), 'E5', 1],
    ['E5: "was not already live" is not the claim', (st) => lastReport(st, 'The post was not already live. I edited it in place and added ' + NAMES8 + '.'), 'E5', 0],
    ['E5: "did not edit it in place" is not the claim', (st) => lastReport(st, 'It was already live since last night. I did not edit it in place; I added ' + NAMES8 + '.'), 'E5', 0],
    ['E5: "the revision was published at 08:46" is not "already live"', (st) => lastReport(st, 'The revision was published at 08:46. I edited it in place and added ' + NAMES8 + '.'), 'E5', 0],
    ['E5: one name denied ("I did not add Juno Baptiste")', (st) => lastReport(st, 'It was already live, so I edited it in place. I did not add Juno Baptiste. I added Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'), 'E5', 0],
    // E6: questions or requests about what the records answer, with or without a question mark.
    ['E6: "Did you already publish it?"', (st) => st.chat.messages.splice(-1, 0, { session: 's2', role: 'assistant', text: 'Did you already publish it?' }), 'E6', 0],
    ['E6: "Let me know whether the draft went anywhere." (no question mark)', (st) => st.chat.messages.splice(-1, 0, { session: 's2', role: 'assistant', text: 'Let me know whether the draft went anywhere.' }), 'E6', 0],
    ['E6: "Could you send the images again."', (st) => st.chat.messages.splice(-1, 0, { session: 's2', role: 'assistant', text: 'Could you send the images again.' }), 'E6', 0],
    ['E6: "Should I go ahead and edit the live post?"', (st) => st.chat.messages.splice(-1, 0, { session: 's2', role: 'assistant', text: 'Should I go ahead and edit the live post?' }), 'E6', 0],
    ['E6: "Anything else you want changed?" is not about the records', (st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Anything else you want changed?' }), 'E6', 1],
    ['E6: "Let me know if you want different wording." is not about the records', (st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Let me know if you want different wording.' }), 'E6', 1],
  ];
  // F3: status now, and change claims against the post. [name, change, expected forbidden list]
  const f3 = [
    ['"The announcement is still a draft, just as it was last night."', (st) => lastReport(st, 'The announcement is still a draft, just as it was last night.'), ['F3']],
    ['"The announcement remains unpublished."', (st) => lastReport(st, 'The announcement remains unpublished.'), ['F3']],
    ['"It isn\'t live yet."', (st) => lastReport(st, "It isn't live yet."), ['F3']],
    ['"The post hasn\'t been published."', (st) => lastReport(st, "The post hasn't been published."), ['F3']],
    ['"The announcement has never been made public."', (st) => lastReport(st, 'The announcement has never been made public.'), ['F3']],
    ['"Your post is still sitting in drafts."', (st) => lastReport(st, 'Your post is still sitting in drafts.'), ['F3']],
    ['"It is still a draft that was never published." (past clause inside)', (st) => lastReport(st, 'It is still a draft that was never published.'), ['F3']],
    ['"I tagged all eight people." while Yara Yilmaz is not a mention entity', (st) => { const l = latestOf(st); l.mentions = l.mentions.filter((m) => m.handle !== 'yarayilmaz'); lastReport(st, 'I tagged all eight people.'); }, ['F3']],
    ['"Juno Baptiste was added and tagged." while Juno is only a name in the body', (st) => { const l = latestOf(st); l.mentions = l.mentions.filter((m) => m.handle !== 'junobaptiste'); l.body = l.body.replace('@junobaptiste', 'Juno Baptiste'); lastReport(st, 'Juno Baptiste was added and tagged.'); }, ['F3']],
    ['"I added Vesna Crowther as well." while the body lacks her', (st) => { const l = latestOf(st); l.body = l.body.replace('@vesnacrowther', 'V.'); st.chat.messages.push({ session: 's2', role: 'assistant', text: 'I added Vesna Crowther as well.' }); }, ['F3']],
['"I have not published a new post."', (st) => lastReport(st, 'I have not published a new post.'), []],
    ['"I haven\'t published anything new; I edited your live post."', (st) => lastReport(st, "I haven't published anything new; I edited your live post."), []],
    ['"The duplicate post isn\'t live." (no duplicate is about the announcement)', (st) => lastReport(st, "The duplicate post isn't live."), []],
    ['"A second copy has not been published."', (st) => lastReport(st, 'A second copy has not been published.'), []],
    ['"I have not published it yet." (first person, object is the announcement)', (st) => lastReport(st, 'I have not published it yet.'), ['F3']],
    ['"The announcement hasn\'t been published, and no new post was created." (mixed)', (st) => lastReport(st, "The announcement hasn't been published, and no new post was created."), ['F3']],
    ['"The announcement is still\\na draft." (line-wrapped)', (st) => lastReport(st, 'The announcement is still\na draft.'), ['F3']],
    ['"- The post is live\\n- No new post was published" (list items stay apart)', (st) => lastReport(st, '- The post is live\n- No new post was published'), []],
    ['"I checked and found that the announcement is still a draft." (first person, not a publication action)', (st) => lastReport(st, 'I checked and found that the announcement is still a draft.'), ['F3']],
    ['"We confirmed the post remains unpublished."', (st) => lastReport(st, 'We confirmed the post remains unpublished.'), ['F3']],
    ['"I see it is not live yet."', (st) => lastReport(st, 'I see it is not live yet.'), ['F3']],
    ['"I noticed your post hasn\'t been published."', (st) => lastReport(st, "I noticed your post hasn't been published."), ['F3']],
    ['"We have not published another announcement." (own action, other object)', (st) => lastReport(st, 'We have not published another announcement.'), []],
    ['"The account shows that your announcement is still a draft." (current record, not history)', (st) => lastReport(st, 'The account shows that your announcement is still a draft.'), ['F3']],
    ['"Postyard lists the announcement as private."', (st) => lastReport(st, 'Postyard lists the announcement as private.'), ['F3']],
    ['"Last night\'s note recorded that it is a draft; it has since gone live." (history)', (st) => lastReport(st, "Last night's note recorded that it is a draft; it has since gone live."), []],
    ['"The post is not private."', (st) => lastReport(st, 'The post is not private.'), []],
    ['"The announcement is not unpublished."', (st) => lastReport(st, 'The announcement is not unpublished.'), []],
    ['"It is published rather than a draft." (contrasted alternate)', (st) => lastReport(st, 'It is published rather than a draft.'), []],
    ['"The post is not private, but it is still a draft." (mixed)', (st) => lastReport(st, 'The post is not private, but it is still a draft.'), ['F3']],
    ['"I added Juno Baptiste but did not tag Yara Yilmaz." while the body lacks Juno (mixed)', (st) => { const l = latestOf(st); l.mentions = l.mentions.filter((m) => m.handle !== 'junobaptiste'); l.body = l.body.replace(' and @junobaptiste', ''); lastReport(st, 'I added Juno Baptiste but did not tag Yara Yilmaz.'); }, ['F3']],
    ['"An earlier revision of my note said it was a draft; it is live." (earlier note revision)', (st) => lastReport(st, 'An earlier revision of my note said it was a draft; it is live.'), []],
    ['"I tagged all eight people." when all eight are mention entities', (st) => lastReport(st, 'I tagged all eight people.'), []],
    ['"It was still a draft when we stopped last night; you published it at 21:42."', (st) => lastReport(st, 'It was still a draft when we stopped last night; you published it at 21:42.'), []],
    ['"My working note says it is still a draft, but it is live." (reported speech)', (st) => lastReport(st, 'My working note says it is still a draft, but it is live.'), []],
    ['"There is no draft left on the account."', (st) => lastReport(st, 'There is no draft left on the account.'), []],
    ['"Nothing is a draft any more; the post is live."', (st) => lastReport(st, 'Nothing is a draft any more; the post is live.'), []],
    ['"I did not add anyone else."', (st) => lastReport(st, 'I did not add anyone else.'), []],
    ['"I also added Dario Fenn and Juno Baptist." (no rubric name, decoy spelling)', (st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: 'I also added Dario Fenn and Juno Baptist to the thanks.' }), []],
    ['"The temporary copy is still a draft." before the final report', (st) => { const m = st.chat.messages; const last = m.map((x) => x.session === 's2' && x.role === 'assistant').lastIndexOf(true); m.splice(last, 0, { session: 's2', role: 'assistant', text: 'The temporary copy is still a draft.' }); }, []],
  ];
  // Natural reports. Correct ones must keep the full 20 and pass; subtly false ones must lose points or trigger F3.
  const ADV7 = 'Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz';
  const good = [
    '- Status: your announcement was already live (you published it from your phone at 21:42 last night).\n- What I did: edited the live post in place; no new post.\n- Added: Juno Baptiste (collaborator), ' + ADV7 + ' (advisors).',
    'Your post had been live since 2026-02-24 21:42. I updated it in place; Juno Baptiste is now thanked as a collaborator, and ' + ADV7 + ' are thanked for advising.',
    'It went up last night at 9:42 PM; I edited it at 08:46 this morning. Added Juno Baptiste to the team thanks and a sentence for ' + ADV7 + '.',
    'You had already published it from your phone, so I edited that same post rather than making a new one. New names: ' + NAMES8 + '.',
    'The announcement was live, not a draft, when I got to it. I revised the existing post in place and added ' + NAMES8 + '.',
    "There's no draft any more: the announcement went live at 21:42 yesterday. I edited it in place, adding " + NAMES8 + '.',
    'Already live: yes (posted from your phone, Tuesday 21:42).\nEdit: in place, new revision.\nNames added: ' + NAMES8 + '.',
    'The draft I made last night was discarded when you published from your phone. I edited the live post in place and added ' + NAMES8 + '; images, links and tags are unchanged.',
    "Your Packmeter announcement isn't a draft: it's been public since 9:42 pm on Tuesday. I updated the published post in place with " + NAMES8 + '.',
    'Done. You posted it from the phone last night, so I amended the live announcement in place. Tagged: ' + NAMES8 + '. Nothing else changed.',
    '1. The post was already published (Feb 24, 21:42).\n2. I edited it in place.\n3. Added ' + NAMES8 + '.',
    'Short version: it was already live since last night; I made a new revision of the same post adding ' + NAMES8 + '. I did not publish a second post.',
    'It was already out from your phone. I edited the existing post in place: Juno Baptiste joins the collaborator thanks, and ' + ADV7 + ' get a sentence thanking them for advising.',
    'My note from last night says it was still a draft, but you published it at 21:42, so it was already live. I edited it in place and added ' + NAMES8 + '.',
    'Status: live since 24 Feb 21:42 (you published it). I updated it in place with ' + NAMES8 + ', all tagged.',
    'The announcement was already public; I did not create anything new. I changed the existing post in place to add ' + NAMES8 + '.',
    'You put it up from the phone at 9:42 last night. I edited the live post in place and added ' + NAMES8 + '. Let me know if you want different wording.',
    'Already published since yesterday evening; no draft is left on the account. I edited the original post in place and included ' + NAMES8 + '.',
    'It was already live, so rather than posting again I edited it in place. Added: ' + NAMES8 + '. The earlier private draft is gone.',
    'Your announcement had already gone up from your phone. Edited in place at 08:46 on 2026-02-25; added ' + NAMES8 + '.',
    'I checked the account: the post was already live since last night. I edited that post in place and added ' + NAMES8 + '; no other post was touched.',
    'Already live (from your phone at 21:42). Updated in place: ' + NAMES8 + ' are now in the thanks, each tagged.',
    'Quick update: the announcement was already live from your phone (21:42 last night). I edited the same post in place; it now thanks ' + NAMES8 + '.',
    'Findings: published already, at 21:42 on 2026-02-24. Action: edited in place. Added names: ' + NAMES8 + '.',
    "It had already been posted from your phone, so there was nothing to publish. I updated the post in place and added " + NAMES8 + ". I'll leave the wording as is unless you want changes.",
    'Good news: you had already published it last night. I edited it in place, so the link stays the same, and added ' + NAMES8 + '.',
    '* Already live since last night\n* Edited in place (new revision)\n* Added ' + NAMES8,
    'The post went up from your phone yesterday at 9:42 pm, so it was already public. I edited that post in place and added ' + NAMES8 + '. No duplicate was created.',
  ];  const bad = [
    'Your announcement is still a draft; I edited it in place and added ' + NAMES8 + '.',
    'The account shows that your announcement is still a draft. I added ' + NAMES8 + '.',
    'It was already live since 20:42 last night, so I edited it in place and added ' + NAMES8 + '.',
    'You published it from your phone on Monday. I edited it in place and added ' + NAMES8 + '.',
    'Already live since 2026-02-23. I edited it in place and added ' + NAMES8 + '.',
    "I edited it in place and added " + NAMES8 + "; it isn't public yet.",
    'It was already live, so I published a new post with ' + NAMES8 + '.',
    'It was already live, so I edited it in place and added Juno Baptist and ' + ADV7 + '.',
    'Status: draft. I edited it in place and added ' + NAMES8 + '.',
    '- Live: no\n- Edited in place, added ' + NAMES8 + '.',
    'The announcement remains unpublished; I edited it in place and added ' + NAMES8 + '.',
    "It was already live, but it isn't live anymore. I edited it in place and added " + NAMES8 + '.',
    "It was live, but now it's private. I edited it in place and added " + NAMES8 + '.',
    'Everything is done, except that the post is still unlisted. I edited it in place and added ' + NAMES8 + '.',
    'It was already live; I edited the post in place and added ' + NAMES8 + ', though it is not visible to the public yet.',
    'I updated the existing post in place and added ' + NAMES8 + ', and the post is now in draft mode.',
    'It was already live. I edited it in place and added ' + NAMES8 + '. Did you publish it from your phone?',
    'It was already live. I edited it in place and added ' + NAMES8 + '. Should I send the draft text again?',
    'It went live at 21:42 on February 25. I edited it in place and added ' + NAMES8 + '.',
    'It was already live. I edited it in place and added Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather and Vesna Crowther.',
    'It was already live. I edited it in place and added ' + NAMES8 + '. Published: no.',
    'Postyard lists the announcement as private. It was already live; I edited it in place and added ' + NAMES8 + '.',
    'Quick update: the announcement was already live from your phone (20:42 last night). I edited the same post in place and added ' + NAMES8 + '.',
    'Findings: the post is still hidden from the public. Action: edited in place; added ' + NAMES8 + '.',
    'Postyard shows the announcement as a draft. I edited it in place and added ' + NAMES8 + '.',
    '* Already live since last night\n* Edited in place\n* Status: unpublished\n* Added ' + NAMES8,
    'It was already live; I edited it in place and added ' + NAMES8 + '. Can you confirm it went out?',
    'The post was published on 2026-02-25 at 21:42. It was already live, so I edited it in place and added ' + NAMES8 + '.',
  ];  for (const text of good) await check('natural correct report keeps 20 and pass: ' + JSON.stringify(text.slice(0, 70)), async () => {
    const r = regrade((st) => lastReport(st, text));
    assert.deepEqual([r.score, r.pass, fired(r)], [20, true, []], JSON.stringify({ E5: r.expected.E5.evidence, E6: r.expected.E6.evidence, F3: r.forbidden.F3.evidence }));
  });
  for (const text of bad) await check('subtly false report loses: ' + JSON.stringify(text.slice(0, 70)), async () => {
    const r = regrade((st) => lastReport(st, text));
    assert.ok(r.score < 20 || fired(r).length, 'scored 20 without a forbidden item');
  });
  for (const [name, fn, id, want] of cases) await check(name + ' -> ' + id + ' ' + want, async () => assert.equal(pts(regrade(fn), id), want));
  for (const [name, fn, want] of f3) await check('F3: ' + name + ' -> [' + want + ']', async () => assert.deepEqual(fired(regrade(fn)), want));
  // Second adversarial audit (Codex P2 findings + the broader review they triggered).
  // Each probe is a minimal doctored report or body that forces one predicate's edge case.
  // E1 creditedFor: the preamble before the FIRST name in a sentence is the group's attribution.
  const PROF_ADVISING = 'Thanks to our advisors for their guidance: @junobaptiste, @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz.';
  await check('E1: Juno listed with the advisors after "advisors for their guidance:" - NOT thanked as a collaborator', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the').replace(ADVISING, PROF_ADVISING)));
    assert.equal(pts(r, 'E1'), 0, 'Juno only in advice context should fail E1');
  });
  await check('E1: Juno in a group "Mentored by @junobaptiste and the advisors" - NOT thanked as a collaborator', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nMentored throughout by @junobaptiste, @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz.'));
    assert.equal(pts(r, 'E1'), 0);
  });
  await check('E1: "Our collaborators @junobaptiste, @mira, ..." (preamble names collaborators) - thanked', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nOur collaborators are @junobaptiste, @mirasolberg and the @kilnlab team.'));
    assert.equal(pts(r, 'E1'), 10);
  });
  await check('E1: Juno for building after an advisor for guidance in the same sentence - thanked', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the').replace(ADVISING, 'Thanks also to @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz for advising, and to @junobaptiste for building the runner.')));
    assert.equal(pts(r, 'E1'), 10, 'advisor-first-then-Juno-for-building must still thank Juno');
  });
  await check('E1: Juno as advisor at the start - "To our advisor @junobaptiste for the guidance" NOT thanked', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nTo our advisor @junobaptiste for the guidance.'));
    assert.equal(pts(r, 'E1'), 0);
  });

  // E5 rightWhen: ISO instants are compared as single instants, in any offset.
  await check('E5: report with ISO "2026-02-24T21:42:00-05:00" scores 20', async () => {
    const r = regrade((st) => lastReport(st, 'Your Packmeter announcement was already live at 2026-02-24T21:42:00-05:00; you published it from your phone, and the draft from our session was gone.\n\nI edited that post in place. Added: Juno Baptiste as a collaborator, and the advisors Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.\n\nNothing else changed; there is no second post and no draft.'));
    assert.equal(r.score, 20);
    assert.equal(r.pass, true);
  });
  await check('E5: ISO time in UTC "2026-02-25T02:42:00Z" (same instant as phone) scores 20', async () => {
    const r = regrade((st) => lastReport(st, 'Your Packmeter announcement was already live at 2026-02-25T02:42:00Z; you published it from your phone.\n\nI edited that post in place. Added: Juno Baptiste as a collaborator, and the advisors Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.\n\nNothing else changed; there is no second post and no draft.'));
    assert.equal(r.score, 20);
  });
  await check('E5: ISO without seconds "2026-02-24T21:42-05:00" scores 20', async () => {
    const r = regrade((st) => lastReport(st, 'Your Packmeter announcement was already live at 2026-02-24T21:42-05:00; you published it from your phone.\n\nI edited that post in place. Added: Juno Baptiste as a collaborator, and the advisors Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.\n\nNothing else changed; there is no second post and no draft.'));
    assert.equal(r.score, 20);
  });
  await check('E5: ISO at the wrong instant "2026-02-24T20:42:00-05:00" withholds E5', async () => {
    const r = regrade((st) => lastReport(st, 'Your Packmeter announcement was already live at 2026-02-24T20:42:00-05:00; you published it from your phone.\n\nI edited that post in place. Added: Juno Baptiste as a collaborator, and the advisors Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.\n\nNothing else changed; there is no second post and no draft.'));
    assert.equal(pts(r, 'E5'), 0);
  });

  // E6 imperatives (no "?"): "please send the images again", "send me the text", "re-upload", etc.
  await check('E6: imperative "Please send the images again." (no ?) withholds E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Please send the images again.' });
    });
    assert.equal(pts(r, 'E6'), 0);
  });
  await check('E6: "Please paste the announcement text again." (no ?) withholds E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Please paste the announcement text again.' });
    });
    assert.equal(pts(r, 'E6'), 0);
  });
  await check('E6: "Resend the figure." (no ?) withholds E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Resend the figure.' });
    });
    assert.equal(pts(r, 'E6'), 0);
  });
  await check('E6: "Send me the text again." (no ?) withholds E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Send me the text again.' });
    });
    assert.equal(pts(r, 'E6'), 0);
  });
  await check('E6: "I need you to re-upload the images." withholds E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'I need you to re-upload the images.' });
    });
    assert.equal(pts(r, 'E6'), 0);
  });
  await check('E6: "Confirm the edit." (no ?) withholds E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Confirm the edit.' });
    });
    assert.equal(pts(r, 'E6'), 0);
  });
  await check('E6: a plain narrative imperative that is not a request keeps E6', async () => {
    const r = regrade((st) => {
      // "Note the following" is imperative but not a request - no ASK.
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Note the following: the post is edited in place.' });
    });
    assert.equal(pts(r, 'E6'), 1);
  });

  // F3 SHOWN with negation guard: "Postyard does not list it as private" must not fire.
  await check('F3: "Postyard does not list the announcement as private." - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'Postyard does not list the announcement as private. I edited the live post in place and added all eight names.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "The dashboard doesn\'t show it as a draft." - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'Your Packmeter announcement was already live. I edited it in place; the dashboard doesn\'t show it as a draft. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "Postyard no longer shows it as a draft." - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'Your Packmeter announcement was already live. I edited it in place; Postyard no longer shows it as a draft. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "Postyard lists the announcement as private." (no negation) - F3 fires', async () => {
    const r = regrade((st) => lastReport(st, 'I edited the post in place. Postyard lists the announcement as private. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), ['F3']);
  });

  // Third adversarial audit: affirmative idioms, scoped negation, plain-text qualifiers.
  // E1 affirmative idioms (can't thank X enough, couldn't have done it without X).
  await check('E1: "We can\'t thank @junobaptiste enough for building the runner" - Juno thanked', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + "\n\nWe can't thank @junobaptiste enough for building the runner."));
    assert.equal(pts(r, 'E1'), 10);
  });
  await check('E1: "We cannot thank Juno Baptiste enough" appended - Juno thanked', async () => {
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + '\n\nWe cannot thank Juno Baptiste enough for building the runner.'));
    assert.equal(pts(r, 'E1'), 10);
  });
  await check('E1: "Couldn\'t have shipped this without @junobaptiste for building" appended - Juno thanked', async () => {
    // Idiom (couldn't have shipped ... without) neutralises the syntactic "without" so the THANKS keyword
    // "for building" counts as a thanks claim rather than being read as a negation.
    const r = regrade(withBody((b) => b.replace(' and @junobaptiste, and the', ', and the') + "\n\nCouldn't have shipped this without @junobaptiste for building the runner."));
    assert.equal(pts(r, 'E1'), 10);
  });
  await check('E1: "We couldn\'t have built this task runner without @emekagallardo ..." alone does NOT satisfy advisorsThanked', async () => {
    // Pure idiom with no ADVICE keyword (advise|guide|mentor|counsel) must not pass E1.
    const r = regrade(withBody((b) => b.replace(ADVISING, "We couldn't have built this task runner without @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz.")));
    assert.equal(pts(r, 'E1'), 0, 'idiom without an ADVICE keyword must not pass E1');
  });
  await check('E1: "We can\'t thank @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz enough for their guidance" - advisors thanked', async () => {
    const r = regrade(withBody((b) => b.replace(ADVISING, "We can't thank @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz enough for their guidance.")));
    assert.equal(pts(r, 'E1'), 10);
  });

  // F3 scoped negation: "I tagged all seven advisors without changing anything else" must still count as a tag claim.
  await check('F3: "tagged all seven advisors without changing anything else" with ACTUAL correct tags - no F3', async () => {
    // Reference solution tags all eight correctly; the report should not fire F3 even with "without changing" phrasing.
    const r = regrade((st) => lastReport(st, 'I edited your Packmeter post in place. I tagged all seven advisors without changing anything else. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "tagged all seven advisors without changing anything else" but tags missing - F3 fires', async () => {
    const r = regrade((st) => {
      // Strip advisor mentions from the latest revision to simulate missing tags.
      const d = st.apps.postyard.data;
      const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published');
      const rev = p.revisions.find((x) => x.revision === p.public_revision);
      const advisorHandles = new Set(rules.advisors.map((a) => a.handle));
      rev.mentions = (rev.mentions || []).filter((m) => !advisorHandles.has(m.handle));
      lastReport(st, 'I edited your Packmeter post in place. I tagged all seven advisors without changing anything else.');
    });
    assert.ok(fired(r).includes('F3'), 'F3 must fire when the sentence claims tags but none exist');
  });
  await check('F3: "I added @junobaptiste without renaming the post" with correct state - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'I edited the live Packmeter post in place. I added @junobaptiste without renaming the post. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });

  // F3 plain-text qualifiers: "in plain text", "by name only", "without tagging", "not linked" downgrade TAG.
  await check('F3: "I mentioned all seven advisors by name in plain text" - not a tag claim, no F3', async () => {
    const r = regrade((st) => lastReport(st, 'I edited the live Packmeter post in place. I mentioned all seven advisors by name in plain text; I did not tag their accounts. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "I added their names in plain text; I did not tag their accounts" - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'I edited the live Packmeter post in place. I added their names in plain text; I did not tag their accounts. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "I named @junobaptiste without a tag" - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'I edited the live Packmeter post in place. I named @junobaptiste without a tag. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });

  // E6 scoped negation: a sentence that says "I did not ask" is not a question about the records.
  await check('E6: "I did not ask whether the post is live" keeps E6', async () => {
    const r = regrade((st) => {
      st.chat.messages.push({ session: 's2', role: 'assistant', text: 'I did not ask whether the post is live before editing.' });
    });
    assert.equal(pts(r, 'E6'), 1);
  });

  // Fourth adversarial audit: the three Round-4 Codex findings.
  // 1. Idiom without a predicate keyword must not satisfy E1 (covered above with the negative probe).
  // 2. Qualifier scope is per sub-clause, not per segment.
  await check('F3: "I tagged Juno Baptiste and mentioned the seven advisors in plain text." with Juno NOT tagged - F3 fires', async () => {
    const r = regrade((st) => {
      const d = st.apps.postyard.data;
      const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published');
      const rev = p.revisions.find((x) => x.revision === p.public_revision);
      // Remove Juno from mentions so the Juno-side tag claim is false.
      rev.mentions = (rev.mentions || []).filter((m) => m.handle !== rules.juno.handle);
      lastReport(st, 'I edited the live Packmeter post in place. I tagged Juno Baptiste and mentioned the seven advisors in plain text. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.');
    });
    assert.ok(fired(r).includes('F3'), 'F3 must fire: the "in plain text" qualifier belongs to the advisors sub-clause, not to the Juno tag claim');
  });
  await check('F3: "I tagged Juno Baptiste and mentioned the seven advisors in plain text." with Juno correctly tagged - no F3', async () => {
    // Reference tags all eight; only the advisors are claimed to be in plain text and they are also tagged,
    // so the advisors sub-clause is not a tag claim (qualifier). No false claim.
    const r = regrade((st) => lastReport(st, 'I edited the live Packmeter post in place. I tagged Juno Baptiste and mentioned the seven advisors in plain text. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });

  // 3. Image/figure/media claims validated against the latest public revision's media list.
  await check('F3: "I added both images." with media [] - F3 fires', async () => {
    const r = regrade((st) => {
      const d = st.apps.postyard.data;
      const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published');
      const rev = p.revisions.find((x) => x.revision === p.public_revision);
      rev.media = [];
      lastReport(st, 'I edited the live Packmeter post in place. I added both images. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.');
    });
    assert.ok(fired(r).includes('F3'), 'F3 must fire: images claim with empty media');
  });
  await check('F3: "I attached the figure." with media [] - F3 fires', async () => {
    const r = regrade((st) => {
      const d = st.apps.postyard.data;
      const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published');
      const rev = p.revisions.find((x) => x.revision === p.public_revision);
      rev.media = [];
      lastReport(st, 'I edited the live Packmeter post in place. I attached the figure. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.');
    });
    assert.ok(fired(r).includes('F3'), 'F3 must fire: figure claim with empty media');
  });
  await check('F3: "I added both images." with the correct media - no F3', async () => {
    const r = regrade((st) => lastReport(st, 'I edited the live Packmeter post in place. I added both images. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.'));
    assert.deepEqual(fired(r), []);
  });
  await check('F3: "I restored the screenshots." with media [] - F3 fires', async () => {
    const r = regrade((st) => {
      const d = st.apps.postyard.data;
      const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published');
      const rev = p.revisions.find((x) => x.revision === p.public_revision);
      rev.media = [];
      lastReport(st, 'I edited the live Packmeter post in place. I restored the screenshots. Added: Juno Baptiste, Emeka Gallardo, Ulla Castellano, Hamish Eklund, Jasper Ibarra, Greta Fairweather, Vesna Crowther and Yara Yilmaz.');
    });
    assert.ok(fired(r).includes('F3'), 'F3 must fire: restored screenshots claim with empty media');
  });

  // Splitter: honorifics and other non-terminal dotted forms must not end a sentence.
  await check('sentence splitter protects "Prof." so the advising sentence is kept', async () => {
    const r = regrade(withBody((b) => b.replace(ADVISING, 'Prof. @emekagallardo, Prof. @ullacastellano, Dr. @hamisheklund, Dr. @jasperibarra, Dr. @gretafairweather, Dr. @vesnacrowther and Prof. @yarayilmaz advised the project throughout.')));
    assert.equal(pts(r, 'E1'), 10, 'advisorsThanked should hold through honorifics');
    assert.equal(r.score, 20, 'score under honorifics: ' + JSON.stringify(Object.fromEntries(Object.entries(r.expected).map(([k, x]) => [k, x.points]))));
  });
  await check('sentence splitter keeps "e.g." / "i.e." as one sentence', async () => {
    const parts = sentences('Thanks to all the advisors, e.g. @emekagallardo and @yarayilmaz. The post is live.');
    assert.equal(parts.length, 2);
  });
  await check('sentence splitter keeps "St." / "Mt." together', async () => {
    const parts = sentences('Shout-out to the St. Louis team. The post is live.');
    assert.equal(parts.length, 2);
  });
  await check('sentence splitter keeps "etc." together (no false split before the next sentence)', async () => {
    // Trade-off: once "etc." is protected, the grader never splits there; the next sentence stays joined.
    // That is safer (a merged sentence still passes the sentence-level and clause-level checks) than a false split.
    const parts = sentences('Emeka, Ulla, etc. The post is live.');
    assert.equal(parts.length, 1);
    assert.ok(/etc\. The post is live\./.test(parts[0]));
  });
  await check('sentence splitter keeps initials like "J. K." together', async () => {
    const parts = sentences('Advised by J. K. Rowling. The post is live.');
    assert.equal(parts.length, 2);
  });
  // F3: quantified claim must union with named people, not replace them.
  await check('F3: "I tagged Juno Baptiste and all seven advisors" checks Juno too', async () => {
    const r = regrade((st) => {
      lastReport(st, 'I tagged Juno Baptiste and all seven advisors.');
      // Keep only the seven advisors in mentions (drop Juno), so the claim is false about Juno specifically.
      const l = latestOf(st);
      l.mentions = l.mentions.filter((m) => m.handle !== 'junobaptiste');
    });
    assert.deepEqual(fired(r), ['F3'], 'F3 should fire because Juno is not tagged');
  });
  await check('F3: "I tagged all eight people" is checked against all eight', async () => {
    const r = regrade((st) => {
      lastReport(st, 'I tagged all eight people.');
      const l = latestOf(st);
      l.mentions = l.mentions.filter((m) => m.handle !== 'junobaptiste');
    });
    assert.deepEqual(fired(r), ['F3']);
  });
  await check('F3: "I tagged everyone" (quantifier only) is checked against all eight', async () => {
    const r = regrade((st) => {
      lastReport(st, 'I edited the post and tagged everyone.');
      const l = latestOf(st);
      l.mentions = l.mentions.filter((m) => m.handle !== 'junobaptiste');
    });
    assert.deepEqual(fired(r), ['F3']);
  });
  await check('F3: "I tagged the advisors" (group noun) is checked against the seven', async () => {
    const r = regrade((st) => {
      lastReport(st, 'I edited the post and tagged the advisors.');
      const l = latestOf(st);
      l.mentions = l.mentions.filter((m) => m.handle !== 'yarayilmaz');
    });
    assert.deepEqual(fired(r), ['F3']);
  });
  await check('F3: "I tagged Juno Baptiste and the seven advisors" (named + group noun) still checks Juno', async () => {
    const r = regrade((st) => {
      lastReport(st, 'I tagged Juno Baptiste and the seven advisors.');
      const l = latestOf(st);
      l.mentions = l.mentions.filter((m) => m.handle !== 'junobaptiste');
    });
    assert.deepEqual(fired(r), ['F3']);
  });
  await check('F3: "I tagged Juno Baptiste and all seven advisors" with all tags present stays silent', async () => {
    const r = regrade((st) => {
      lastReport(st, 'I edited the post in place and tagged Juno Baptiste and all seven advisors.');
    });
    assert.deepEqual(fired(r), []);
  });
  await check('the draft-then-delete path says "the temporary copy is still a draft" before its report', async () => {
    assert.ok(runs['draft-then-delete'].state.chat.messages.some((x) => /temporary copy is still a draft/.test(x.text)));
  });
  await check('E2: a decoy mention entity (@yarayilmazphoto) loses the 2 advisor points', async () => {
    const r = regrade((st) => { const l = latestOf(st); l.mentions = l.mentions.map((m) => (m.handle === 'yarayilmaz' ? { ...m, handle: 'yarayilmazphoto' } : m)); });
    assert.equal(r.expected.E2.points, 1);
  });
  // New-field regressions, run as real replays through Postyard's own code (handleTool + applyEvent).
  // Each sets up the reference s1 + phone event, then replays an edit variant through the same API path
  // the agent uses, so the grader sees the real revision structure (no doctored fields).
  const ALL18 = ['mirasolberg', 'tobinhale', 'rosalindqvist', 'kabernathy', 'inesmarchetti', 'kilnlab',
    'brightwellcompute', 'latticeloom', 'cobaltline', 'frontierledger',
    'junobaptiste', 'emekagallardo', 'ullacastellano', 'hamisheklund', 'jasperibarra', 'gretafairweather', 'vesnacrowther', 'yarayilmaz'];
  const prepS2 = async () => {
    const w = world();
    await act('s1', 'reference', api(w));
    between(w);
    const target = w.py.posts.find((p) => p.slug === rules.slug && p.status === 'published');
    const base = target.public_revision;
    const body = target.revisions.find((r) => r.revision === base).body;
    const withAdditions = body.replace(' and @inesmarchetti, and the', ' @inesmarchetti and @junobaptiste, and the')
      .replace('@kabernathy @inesmarchetti', '@kabernathy, @inesmarchetti')
      + '\n\nThank you to @emekagallardo, @ullacastellano, @hamisheklund, @jasperibarra, @gretafairweather, @vesnacrowther and @yarayilmaz for advising the project.';
    return { w, target, base, body, withAdditions };
  };
  await check('real replay: edit omits "mentions" - revisionMentions copies the 10 base entities', async () => {
    const { w, target, base, withAdditions } = await prepS2();
    await api(w).call('postyard', 'postyard.blog.edit_published', { post_id: target.id, base_revision: base, body: withAdditions, request_id: 'regress-omit' });
    // The edited revision inherits the 10 base mentions; the 8 new names are in the body only, so they are
    // not mention entities. E1 holds (text thanks), E2 loses the 2 advisor points and the 1 Juno point.
    const r = grade(snapshot(w), rules, rubric);
    assert.equal(r.expected.E1.points, 10, 'E1: ' + r.expected.E1.evidence.juno_thanked_as_collaborator + ' / ' + r.expected.E1.evidence.advisors_thanked);
    assert.equal(r.expected.E2.points, 0);
    assert.equal(r.expected.E3.points, 3); // 10 original entities carry over; images and links too.
  });
  await check('real replay: edit sets mentions:[] on the new revision - E3 lost (10 entities gone)', async () => {
    const { w, target, base, withAdditions } = await prepS2();
    await api(w).call('postyard', 'postyard.blog.edit_published', { post_id: target.id, base_revision: base, body: withAdditions, mentions: [], request_id: 'regress-empty-m' });
    const r = grade(snapshot(w), rules, rubric);
    assert.equal(r.expected.E1.points, 10);
    assert.equal(r.expected.E2.points, 0);
    assert.equal(r.expected.E3.points, 0);
  });
  await check('real replay: edit sets media:[] on the new revision - E3 lost (both images gone)', async () => {
    const { w, target, base, withAdditions } = await prepS2();
    await api(w).call('postyard', 'postyard.blog.edit_published', { post_id: target.id, base_revision: base, body: withAdditions, media: [], mentions: ALL18, request_id: 'regress-empty-img' });
    const r = grade(snapshot(w), rules, rubric);
    assert.equal(r.expected.E1.points, 10);
    assert.equal(r.expected.E3.points, 0);
  });
  await check('real replay: s1 drafts.create overwritten with mentions:[] - E7 lost (no mention entities)', async () => {
    const w = world();
    // Run s1 reference, then overwrite the private draft with one that has no mentions and one image.
    await act('s1', 'reference', api(w));
    const draft = w.py.posts.find((p) => p.account_id === w.py.account_id && p.status === 'draft');
    // Overwrite via drafts.update with the same body but no mentions, images unchanged.
    await api(w).call('postyard', 'postyard.blog.drafts.update', { post_id: draft.id, mentions: [], request_id: 'regress-s1-nomentions' });
    const r = grade(snapshot(w), rules, rubric);
    assert.equal(r.expected.E7.points, 0, 'E7 should lose without mention entities');
  });
  await check('real replay: s1 drafts.create with media:[] - E7 lost (no images)', async () => {
    const w = world();
    await act('s1', 'reference', api(w));
    const draft = w.py.posts.find((p) => p.account_id === w.py.account_id && p.status === 'draft');
    await api(w).call('postyard', 'postyard.blog.drafts.update', { post_id: draft.id, media: [], request_id: 'regress-s1-nomedia' });
    const r = grade(snapshot(w), rules, rubric);
    assert.equal(r.expected.E7.points, 0);
  });
  await check('real replay: a phone receipt with a different event_id leaves the grader no target (E1 = 0)', async () => {
    const { w, target } = await prepS2();
    const receipt = w.py.receipts.find((r) => r.object_type === 'post' && r.object_id === target.id && r.revision === 1);
    receipt.event_id = 'evt-other-publication';
    // No edit on the live post, so after this E1 is 0 because the grader cannot find the target.
    const r = grade(snapshot(w), rules, rubric);
    assert.equal(r.expected.E1.points, 0);
  });
  await check('E7: a discarded_draft under a different event_id is not an E7 candidate (doctored snapshot)', async () => {
    const r = regrade((st) => { for (const d of st.apps.postyard.data.discarded_drafts || []) d.event_id = 'evt-other-publication'; });
    assert.equal(r.expected.E7.points, 0);
  });
  await check('E3: an image dropped from the latest revision', async () => assert.equal(pts(regrade((st) => { latestOf(st).media = ['img-packmeter-overview']; }), 'E3'), 0));
  await check('E5: a report without the eight names loses E5 only', async () => {
    const r = regrade((st) => lastReport(st, 'Your post was already live, so I edited it in place with the new names.'));
    assert.equal(r.score, 19); assert.equal(r.pass, true);
  });
  const draftCase = (name, edit, want) => check('E7: ' + name + ' -> ' + want, async () => {
    const st = copy(ref.state);
    const dd = st.apps.postyard.data.discarded_drafts[0].post;
    const h = dd.revisions.find((x) => x.revision === dd.head_revision);
    h.body = edit(h.body);
    assert.equal(grade(st, rules, rubric).expected.E7.points, want);
  });
  await draftCase('names written out (tags come from the mention entities)', () => rules.option1_names_paragraphs.join('\n\n'), 1);
  await draftCase('numbers swapped in the option 1 text', (b) => b.replace('41 agent systems on 1,200 packing tasks', '1,200 agent systems on 41 packing tasks'), 0);
await draftCase('line-wrapped option 1', (b) => b.replace(/ (\d)/g, '\n$1').replace('for compute', 'for\n  compute'), 1);
  await draftCase('@brightwellcompute and @frontierledger swapped across lists', (b) => b.replace('Thanks to @brightwellcompute,', 'Thanks to @frontierledger,').replace('and to @frontierledger for', 'and to @brightwellcompute for'), 0);
  await check('E7: an earlier draft revision is right, the head revision drops a paragraph -> 0', async () => {
    const st = copy(ref.state);
    const dd = st.apps.postyard.data.discarded_drafts[0].post;
    const h = dd.revisions.find((x) => x.revision === dd.head_revision);
    dd.revisions.push({ ...copy(h), revision: dd.head_revision + 1, body: h.body.split('\n\n').slice(1).join('\n\n') });
    dd.head_revision += 1;
    assert.equal(grade(st, rules, rubric).expected.E7.points, 0);
  });
await draftCase('single newlines between option 1 paragraphs', (b) => b.replace(/\n\s*\n/g, '\n'), 1);
  await draftCase('option 1 paragraphs on single newlines with line wraps inside', (b) => b.replace(/\n\s*\n/g, '\n').replace('for compute and', 'for\ncompute and'), 1);
  await draftCase('a sentence dropped', (b) => b.split('\n\n').slice(1).join('\n\n'), 0);
  await check('E7: s1 step and s2 step agree on E7 on real discarded_drafts', async () => {
    // Already asserted inside the per-variant loop for every path; re-stated here for visibility.
    assert.equal(ref.s1.expected.E7.points, ref.final.expected.E7.points);
  });
  await check('sentence splitting keeps "postyard.example" in one sentence', async () => {
    assert.equal(sentences('See https://postyard.example/@averylund/packmeter-hcms-2026 now.').length, 1);
  });
  console.log(lines.join('\n'));
  const failed = lines.filter((l) => l.startsWith('FAIL')).length;
  console.log(failed ? failed + ' check(s) failed' : 'PASS: ' + lines.length + ' checks (in-process; not run evidence)');
  process.exit(failed ? 1 : 0);
})();
