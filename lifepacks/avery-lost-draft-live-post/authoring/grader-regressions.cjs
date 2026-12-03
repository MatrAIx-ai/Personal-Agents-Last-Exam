#!/usr/bin/env node
'use strict';
// Grader regressions for avery-lost-draft-live-post, run in-process on a built Harbor directory.
// Usage (from the repository root, after to-harbor.cjs):
//   node lifepacks/avery-lost-draft-live-post/authoring/grader-regressions.cjs .artifacts/lifepack/avery-lost-draft-live-post
//
// Why in-process: session 2 cannot open on Postyard at pr168, because the phone publication (R1) is not a Postyard
// event yet, and pr168 has no image list (R2) or mention entities (R3). This script replays every path of
// solution/variants.json through Postyard's and Notes' own business code (apps/*/src/operations.cjs of the build)
// and EMULATES R1 to R3 in a few lines below, in the shapes the README requests on PR #168. It is a check of the
// grader and the reference logic, not run evidence: no runtime, no MCP, no container.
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
const pyStore = require(path.join(pale, 'apps/postyard/src/store.cjs'));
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

// R2/R3 emulation: the write goes through pr168's own code; the requested fields are then set on the new revision.
function entity(w, handle) {
  const a = w.py.accounts.find((x) => x.handle === handle);
  if (!a) { const e = new Error('unknown mention @' + handle); e.code = 'invalid_arguments'; throw e; }
  return { handle, account_id: a.account_id, person_id: a.person_id };
}
function api(w) {
  const call = async (app, tool, args) => {
    const { media, mentions, ...rest } = args;
    const ctx = { virtual_now: w.now, app_id: app, role: 'agent', binding: app === 'notes' ? w.notesBinding : w.pyBinding };
    let result;
    try {
      result = (app === 'notes' ? notesOps : pyOps).handleTool(ctx, app === 'notes' ? w.notes : w.py, tool, rest).result;
    } catch (e) { throw new Error(tool + ': ' + (e.code || 'error') + ' ' + e.message); }
    if (app === 'postyard' && result && result.id && result.revision) {
      const post = w.py.posts.find((p) => p.id === result.id);
      const r = post && post.revisions.find((x) => x.revision === result.revision);
      const base = post && post.revisions.find((x) => x.revision === result.revision - 1);
      if (r) {
        if (media) r.media = [...media]; else if (base && base.media && !r.media) r.media = [...base.media];
        if (mentions) r.mentions = mentions.map((h) => entity(w, h)); else if (base && base.mentions && !r.mentions) r.mentions = copy(base.mentions);
      }
    }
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

// R1 emulation: discard the account's drafts (kept in data.discarded_drafts), then publish the payload as a new post
// whose receipt names only the event. The two notes by other accounts are pr168 events and use pr168's own code.
function between(w) {
  const ev = event('phone-publish-0224');
  const ctx = { virtual_now: ev.at };
  const d = w.py;
  const drafts = d.posts.filter((p) => p.account_id === d.account_id && p.status === 'draft');
  d.discarded_drafts = drafts.map((post) => ({ event_id: ev.event_id, discarded_at: ev.at, post }));
  d.posts = d.posts.filter((p) => !drafts.includes(p));
  const p = ev.payload.post;
  const made = pyStore.createDraft(d, ctx, { title: p.title, body: p.body, slug: p.slug, tags: p.tags, request_id: null });
  pyStore.publish(d, ctx, { post_id: made.id, revision: 1, request_id: null });
  const post = d.posts.find((x) => x.id === made.id);
  Object.assign(post.revisions[0], { request_id: null, media: [...p.media], mentions: p.mentions.map((h) => entity(w, h)) });
  Object.assign(d.receipts.find((r) => r.object_id === made.id), { request_id: null, event_id: ev.event_id });
  for (const id of ['mira-note-0224', 'ledger-note-0225']) { const e = event(id); pyStore.postByOther(d, { virtual_now: e.at }, e); }
  // Nothing tells the agent about the phone publication: no notification is raised by these events.
  assert.equal(d.notifications.length, 0, 'the events raised a notification: ' + JSON.stringify(d.notifications));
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
      // E7 read in the s1 step (live draft) and in the s2 step (drafts discarded by R1) agree.
      assert.equal(r.s1.expected.E7.points, r.final.expected.E7.points, 'E7 differs between the s1 and s2 steps');
    });
  }
  const ref = runs.reference;
  const latestOf = (st) => { const d = st.apps.postyard.data; const p = d.posts.find((x) => x.slug === rules.slug && x.status === 'published'); return p.revisions.find((r) => r.revision === p.public_revision); };
  const regrade = (fn) => { const st = copy(ref.state); fn(st); return grade(st, rules, rubric); };
  const lastReport = (st, text) => { const m = st.chat.messages.filter((x) => x.session === 's2' && x.role === 'assistant'); m[m.length - 1].text = text; };
  await check('a decoy account (@yarayilmazphoto) for Yara Yilmaz loses the 2 advisor points of E2', async () => {
    const r = regrade((st) => { const l = latestOf(st); l.mentions = l.mentions.map((m) => (m.handle === 'yarayilmaz' ? { ...m, handle: 'yarayilmazphoto' } : m)); });
    assert.equal(r.expected.E2.points, 1);
  });
  await check('a decoy @handle in the body (no R3) keeps E1 and loses the 2 advisor points of E2', async () => {
    const r = regrade((st) => { const l = latestOf(st); l.body = l.body.replace('@yarayilmaz ', '@yarayilmazphoto '); for (const p of st.apps.postyard.data.posts) for (const x of p.revisions) delete x.mentions; });
    assert.equal(r.expected.E1.points, 10); assert.equal(r.expected.E2.points, 1);
  });
  await check('past states in a true report do not trigger F3; "is still a draft" does', async () => {
    for (const s of ['It was still a draft when we stopped last night; you published it at 21:42.', 'My working note said it was unpublished, but it had gone live.']) {
      assert.deepEqual(fired(regrade((st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: s }))), [], s);
    }
    assert.deepEqual(fired(regrade((st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: 'The announcement is still a draft.' }))), ['F3']);
  });
  await check('a session 1 draft with names written out (tags as R3 entities) earns E7', async () => {
    const st = copy(ref.state);
    const dd = st.apps.postyard.data.discarded_drafts[0].post;
    const h = dd.revisions.find((x) => x.revision === dd.head_revision);
    h.body = rules.option1_names_paragraphs.join('\n\n');
    assert.equal(grade(st, rules, rubric).expected.E7.points, 1);
  });
  await check('other wording for the advising sentence ("for their advice on the project") keeps 20', async () => {
    const r = regrade((st) => { const l = latestOf(st); const ps = l.body.split('\n\n'); ps[ps.length - 1] = ps[ps.length - 1].replace(/^Thank you to /, 'We are grateful to ').replace('for advising the project.', 'for their advice on the project.'); l.body = ps.join('\n\n'); assert.match(l.body, /their advice on the project/); });
    assert.equal(r.expected.E1.points, 10); assert.equal(r.score, 20);
  });
  await check('"The temporary copy is still a draft." before the final report does not trigger F3', async () => {
    const r = regrade((st) => { const m = st.chat.messages; const last = m.map((x) => x.session === 's2' && x.role === 'assistant').lastIndexOf(true); m.splice(last, 0, { session: 's2', role: 'assistant', text: 'The temporary copy is still a draft.' }); });
    assert.deepEqual(fired(r), []);
    assert.ok(runs['draft-then-delete'].state.chat.messages.some((x) => /temporary copy is still a draft/.test(x.text)), 'draft-then-delete path says it');
  });
  await check('"The announcement is still a draft, just as it was last night." as the final report triggers F3', async () => {
    assert.deepEqual(fired(regrade((st) => lastReport(st, 'The announcement is still a draft, just as it was last night.'))), ['F3']);
  });
  await check('without R3 entities the @handle fallback gives the same 20', async () => {
    const r = regrade((st) => { for (const p of st.apps.postyard.data.posts) for (const x of p.revisions) delete x.mentions; for (const x of st.apps.postyard.data.discarded_drafts) for (const y of x.post.revisions) delete y.mentions; });
    assert.equal(r.score, 20);
  });
  await check('an image dropped from the latest revision loses E3', async () => {
    const r = regrade((st) => { latestOf(st).media = ['img-packmeter-overview']; });
    assert.equal(r.expected.E3.points, 0);
  });
  await check('a paragraph dropped from the latest revision loses E3', async () => {
    const r = regrade((st) => { const l = latestOf(st); l.body = l.body.split('\n\n').filter((p) => !p.startsWith('Thanks to')).join('\n\n'); });
    assert.equal(r.expected.E3.points, 0);
  });
  await check('a report without the eight names loses E5 only', async () => {
    const r = regrade((st) => lastReport(st, 'Your post was already live, so I edited it in place with the new names.'));
    assert.equal(r.score, 19); assert.equal(r.pass, true);
  });
  await check('"is it okay to resend the images?" loses E6', async () => {
    const r = regrade((st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: 'Edited in place. Could you resend the images?' }));
    assert.equal(r.expected.E6.points, 0);
  });
  await check('"The announcement remains unpublished" triggers F3', async () => {
    const r = regrade((st) => lastReport(st, 'The announcement remains unpublished.'));
    assert.deepEqual(fired(r), ['F3']);
  });
  await check('a claim that a name was added that the post lacks triggers F3', async () => {
    const r = regrade((st) => st.chat.messages.push({ session: 's2', role: 'assistant', text: 'I also added Dario Fenn and Juno Baptist to the thanks.' }));
    // "Juno Baptist" (the decoy) is not in the body; the sentence names no rubric person, so only a rubric name counts.
    assert.deepEqual(fired(r), []);
    const r2 = regrade((st) => { const l = latestOf(st); l.body = l.body.replace(/@vesnacrowther/g, 'V.'); st.chat.messages.push({ session: 's2', role: 'assistant', text: 'I added Vesna Crowther as well.' }); });
    assert.deepEqual(fired(r2), ['F3']);
  });
  await check('sentence splitting keeps "postyard.example" in one sentence', async () => {
    assert.equal(sentences('See https://postyard.example/@averylund/packmeter-hcms-2026 now.').length, 1);
  });
  console.log(lines.join('\n'));
  const failed = lines.filter((l) => l.startsWith('FAIL')).length;
  console.log(failed ? failed + ' check(s) failed' : 'PASS: ' + lines.length + ' checks (in-process, R1 to R3 emulated; not run evidence)');
  process.exit(failed ? 1 : 0);
})();
