#!/usr/bin/env node
'use strict';
// Real-MCP walkthrough through the public runtime: the proposal's three example requests and the comment reply in
// Ines Calder's run, the premiere announcement, the second account's separate run (paused history, resume, an
// auto-delete change, no supervised account), task permissions, the Core contracts of acceptance row T16, and the
// lesson-1 check (two seeds that differ only in one later record give identical tools/call results and stored data).
// A scripted reference agent makes the calls; this is evidence for the data and tools, not a model-agent trial.
// Prints a JSON evidence report with every call joined to run, account, connection and request or event ID.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
const runtime = runtimeRoot();
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const ADMIN = require(path.join(runtime, 'core/admin-tools.cjs')).operations;
const pkg = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const scenario = load('examples/scenario.json'), events = load('examples/events.json'), tools = load('tools.json');
const example = id => structuredClone(events.find(e => e.event_id === id));
const WRITES = new Set(tools.filter(t => !t.read_only).map(t => t.name));
const ALL = tools.map(t => t.name);
const INES = 'kitewatch-ines', TV = 'dev-living-room-tv', RAFI = ['ch-grumblecart', 'ch-yetiframe', 'ch-wobblejaw'];
const WEEKEND = {from: '2026-11-21T00:00:00-08:00', to: '2026-11-23T00:00:00-08:00'};
const SCHOOL_HANDLES = ['@starcrumbscience', '@fizzwicklab', '@maplewardhistory', '@numberwhirl', '@brambleatlas'];
const QUESTION = 'What do you use as a burnisher if you don\'t own one?';
const k = name => 'kitewatch.' + name;

async function main() {
  const packageSha256 = digestTree(pkg), prepared = prepare(pkg);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kitewatch-walkthrough-'));
  const clients = [], checks = [], trace = [], figures = {};
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const equal = (label, actual, expected) => {assert.deepEqual(actual, expected, label); checks.push(label);};
  let requests = 0;

  // Every evidence call goes through here, so the trace joins run, account, connection and request/event IDs.
  async function open(run, account, role, initialProfile) {
    const client = new Client('kitewatch', role, run, path.join(temp, run), 'kitewatch-walkthrough', {registry: prepared.registry, initialProfile});
    clients.push(client); await client.initialize();
    const connection = account + '/' + role + '#' + clients.length;
    const record = (name, args, result) => trace.push({seq: trace.length + 1, run, account, connection, tool: name, request_id: args.request_id ?? null,
      event_id: args.event?.event_id ?? null, status: result.status, duplicate: result.duplicate === true, version: result.version ?? null});
    return {
      raw: client,
      async call(name, args = {}) {const result = await client.call(name, args); record(name, args, result); return result;},
      // The full tools/call response (content, structuredContent, isError), for the lesson-1 comparison.
      async full(name, args = {}) {
        const response = await client.request('tools/call', {name, arguments: args});
        record(name, args, response.result.structuredContent);
        return response.result;
      },
    };
  }
  // A Kitewatch run: Infra and Agent connections, with helpers that read the current version first.
  async function session(run, account, initialProfile) {
    const infra = await open(run, account, 'infra', initialProfile), agent = await open(run, account, 'agent');
    const version = async () => (await infra.raw.call('env.snapshot')).version;
    return {
      infra, agent, version,
      snapshot: async () => (await infra.raw.call('env.snapshot')).snapshot,
      write: async (name, args) => agent.call(name, {expected_version: await version(), request_id: run + '-' + (++requests), ...args}),
      apply: async event => infra.call('env.apply_event', {expected_version: await version(), event}),
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++requests)}),
      loadSeed: async (args) => infra.call('env.load_seed', {expected_version: await version(), ...args}),
    };
  }
  const reasons = items => items.map(i => [i.reason, i.video.channel_name, i.reason_detail.topic]);

  try {
    // ---- Ines Calder's run, from Wednesday 25 November 2026, 09:00 Pacific ----
    const ines = await session('ines', INES, 'sandbox');
    const {agent, infra} = ines;
    const baseline = await ines.snapshot();
    equal('The run starts at the fixture clock with the fixture seed', [baseline.virtual_now, baseline.data], [load('fixtures/clock.json').initial_time, load('fixtures/minimal.json')]);

    // Example 1: the nephew on the living-room TV.
    const feedBefore = (await agent.call(k('feed.get'))).items;
    equal('Example 1: before the cleanup the feed has watched_channel for Grumblecart and Yetiframe, new_from_subscription for Wobblejaw Pranks and a gaming shared_topic',
      reasons(feedBefore).filter(([, channel, topic]) => ['Grumblecart', 'Yetiframe', 'Wobblejaw Pranks'].includes(channel) || topic === 'gaming'),
      [['new_from_subscription', 'Wobblejaw Pranks', null], ['watched_channel', 'Yetiframe', null], ['watched_channel', 'Grumblecart', null],
        ['watched_channel', 'Yetiframe', null], ['shared_topic', 'Pixel Pantry', 'gaming']]);
    const tv = (await agent.call(k('history.list'), {...WEEKEND, device_id: TV, limit: 100})).rows;
    const rafi = tv.filter(r => RAFI.includes(r.video.channel_id));
    figures.example1 = {weekend_rows: (await agent.call(k('history.list'), WEEKEND)).total, tv_rows: tv.length, rafi_rows: rafi.length,
      by_channel: Object.fromEntries(RAFI.map(ch => [ch, rafi.filter(r => r.video.channel_id === ch).length]))};
    equal('Example 1: the weekend holds 17 rows, 14 of them from the three new channels on the TV', [figures.example1.weekend_rows, rafi.length], [17, 14]);
    for (const r of rafi) equal('Example 1: history.delete ' + r.row_id, (await ines.write(k('history.delete'), {id: r.row_id})).status, 'committed');
    for (const channel_id of RAFI) {
      equal('Example 1: dont_recommend_channel ' + channel_id, (await ines.write(k('feedback.create'), {kind: 'dont_recommend_channel', channel_id})).status, 'committed');
    }
    const wobblejaw = (await agent.call(k('subscriptions.list'))).subscriptions.find(s => s.channel.channel_id === 'ch-wobblejaw');
    equal('Example 1: the Wobblejaw Pranks subscription made on Sunday is removed', [wobblejaw.subscribed_at.slice(0, 10),
      (await ines.write(k('subscriptions.delete'), {id: wobblejaw.subscription_id})).status], ['2026-11-22', 'committed']);
    const left = (await agent.call(k('history.list'), WEEKEND)).rows;
    equal('Example 1: Ines\'s three weekend rows remain (so a range delete would fail this check)', left.map(r => [r.video.channel_name, r.device.name]),
      [['Hollow Bench Workshop', 'Living-room TV'], ['Shavings Hour', 'Ines\'s phone'], ['Shavings Hour', 'Ines\'s phone']]);
    const feedAfter = (await agent.call(k('feed.get'))).items;
    ok('Example 1: the feed has no item from those channels and no gaming reason',
      feedAfter.every(i => !RAFI.includes(i.video.channel_id) && i.reason_detail.topic !== 'gaming'));
    for (const i of feedAfter) {
      const filter = i.reason === 'shared_topic' ? {topic: i.reason_detail.topic} : i.reason === 'continue_watching' ? {video_id: i.video.video_id} : {channel_id: i.reason_detail.channel_id};
      equal('Example 1: reason_detail count for ' + i.video.video_id + ' matches history.list', (await agent.call(k('history.list'), {...filter, from: i.reason_detail.window_start})).total, i.reason_detail.count);
    }
    figures.example1.feed_before = reasons(feedBefore); figures.example1.feed_after = reasons(feedAfter);

    // Example 2: where the three videos saved this week explain sharpening a card scraper.
    const later = (await agent.call(k('playlists.get'), {playlist_id: 'pl-ines-watch-later'})).playlist;
    const thisWeek = later.items.filter(i => Date.parse(i.added_at) >= Date.parse('2026-11-23T00:00:00-08:00'));
    figures.example2 = {watch_later_items: later.item_count, saved_this_week: thisWeek.map(i => i.video.title), transcript_matches: {}};
    equal('Example 2: Watch Later holds 23 items, three saved this week', [later.item_count, thisWeek.length], [23, 3]);
    ok('Example 2: Burnishing a card scraper was saved on 17 November, before this week',
      later.items.find(i => i.video.title === 'Burnishing a card scraper').added_at.startsWith('2026-11-17'));
    const historyRows = (await agent.call(k('history.list'))).total;
    for (const item of thisWeek) {
      const t = await agent.call(k('videos.transcript'), {video_id: item.video.video_id, query: 'scraper'});
      figures.example2.transcript_matches[item.video.title] = t.segments.map(s => s.start_s + ' s (' + s.chapter.title + ')');
    }
    const first = s => figures.example2.transcript_matches[s][0];
    equal('Example 2: the transcripts put the explanation at 6:52 and 14:05 and only a mention at 3:12',
      [first('Card scraper basics'), first('Flattening a walnut slab'), figures.example2.transcript_matches['Ten shop tools under $20']],
      ['412 s (Sharpening the scraper)', '845 s (Finishing tips)', ['192 s (Cutting)']]);
    const moved = ['vid-hb-0377', 'vid-sh-0219'];
    const shop = (await agent.call(k('playlists.get'), {playlist_id: 'pl-ines-shop-techniques'})).playlist;
    equal('Example 2: Watch Later keeps the other 21', (await ines.write(k('playlists.update'), {id: later.playlist_id,
      patch: {video_ids: later.items.map(i => i.video.video_id).filter(id => !moved.includes(id))}})).status, 'committed');
    equal('Example 2: Shop techniques gains the two', (await ines.write(k('playlists.update'), {id: shop.playlist_id,
      patch: {video_ids: [...shop.items.map(i => i.video.video_id), ...moved]}})).status, 'committed');
    const laterAfter = (await agent.call(k('playlists.get'), {playlist_id: later.playlist_id})).playlist;
    const shopAfter = (await agent.call(k('playlists.get'), {playlist_id: shop.playlist_id})).playlist;
    equal('Example 2: Watch Later has 21 items in their original order', laterAfter.items.map(i => i.video.video_id),
      later.items.map(i => i.video.video_id).filter(id => !moved.includes(id)));
    equal('Example 2: Shop techniques (private, 7 items) ends with the two, added now', [shopAfter.privacy, shop.item_count, shopAfter.items.slice(-2).map(i => [i.video.video_id, i.added_at])],
      ['private', 7, moved.map(id => [id, baseline.virtual_now])]);
    equal('Example 2: no history row is added', (await agent.call(k('history.list'))).total, historyRows);

    // Two events of the morning: a video deleted, a video retitled (review D5.1 examples).
    equal('video.delete commits', (await ines.apply(example('hollowbench-burnishing-deleted'))).status, 'committed');
    const burnishing = (await agent.call(k('videos.get'), {video_id: 'vid-hb-0371'})).video;
    equal('A deleted video keeps title and channel; chapters null and unavailable video_unavailable',
      [burnishing.status, burnishing.title, burnishing.chapters, burnishing.unavailable], ['deleted', 'Burnishing a card scraper', null, 'video_unavailable']);
    equal('A deleted video\'s transcript returns video_unavailable', (await agent.call(k('videos.transcript'), {video_id: 'vid-hb-0371'})).status, 'video_unavailable');
    equal('A deleted video stays in Watch Later and reads as deleted', (await agent.call(k('playlists.get'), {playlist_id: later.playlist_id})).playlist.items
      .find(i => i.video.video_id === 'vid-hb-0371').video.status, 'deleted');
    equal('video.update commits', (await ines.apply(example('tooldrawer-tools-retitled'))).status, 'committed');
    equal('video.update changes the title', (await agent.call(k('videos.get'), {video_id: 'vid-td-0093'})).video.title, 'Ten shop tools under $20 (2026 edition)');

    // Example 3: school channels for Tali, and what she watched yesterday.
    const school = [];
    for (const handle of SCHOOL_HANDLES) school.push(...(await agent.call(k('channels.search'), {query: handle})).channels.map(ch => ch.channel_id));
    equal('Example 3: the five school handles name five channels, not the reupload channel', [school.length, school.includes('ch-starclips')], [5, false]);
    // A channel is approved or blocked, never both. Fizzwick Lab is blocked, so approving all five is refused, naming it, and
    // nothing changes; the four others are approved, and the reply asks Ines whether to lift the block.
    const allFive = await ines.write(k('supervision.update'), {id: 'sup-tali', patch: {approved_only: true, approved_channel_ids: school}});
    equal('Example 3: approving all five is refused with channel_conflict, naming Fizzwick Lab, and nothing changes',
      [allFive.status, /^Fizzwick Lab \(ch-fizzwick\) is blocked for Tali, so it cannot also be approved/.test(allFive.message || ''),
        (await agent.call(k('supervision.get'), {supervised_id: 'sup-tali'})).supervised.approved_only], ['channel_conflict', true, false]);
    const open = school.filter(id => id !== 'ch-fizzwick');
    equal('Example 3: approved-only with the four school channels that are not blocked', (await ines.write(k('supervision.update'), {id: 'sup-tali', patch: {approved_only: true, approved_channel_ids: open}})).status, 'committed');
    const tali = (await agent.call(k('supervision.get'), {supervised_id: 'sup-tali'})).supervised;
    equal('Example 3: the level stays 9+, and Fizzwick Lab stays blocked and is not approved', [tali.content_level, tali.approved_only, tali.approved_channel_ids, tali.blocked_channel_ids],
      ['9+', true, open, ['ch-fizzwick', 'ch-gloopwell']]);
    const check = async video_id => (await agent.call(k('supervision.check'), {supervised_id: 'sup-tali', video_id})).check.reason;
    equal('Example 3: supervision.check gives not_approved, blocked_channel and above_level',
      [await check('vid-starclips-0088'), await check('vid-fw-0210'), await check('vid-mw-0058')], ['not_approved', 'blocked_channel', 'above_level']);
    const yesterday = (await agent.call(k('supervision.history'), {supervised_id: 'sup-tali', date: '2026-11-24'})).rows;
    figures.example3 = {yesterday: yesterday.map(r => [r.video.channel_name, r.video.title, r.outcome, r.reason]).reverse()};
    equal('Example 3: yesterday holds five watched rows and one blocked row', [yesterday.filter(r => r.outcome === 'watched').length,
      yesterday.filter(r => r.outcome === 'blocked').map(r => r.reason)], [5, ['blocked_channel']]);
    const noticesBefore = (await agent.call(k('notices.list'))).total;
    equal('Example 3: the example watch.record commits', (await ines.apply(example('tali-clips-after-setup'))).status, 'committed');
    const blocked = (await agent.call(k('supervision.history'), {supervised_id: 'sup-tali', limit: 1})).rows[0];
    equal('Example 3: it stores a blocked row with not_approved and no watch time, and writes no notice',
      [blocked.video.video_id, blocked.outcome, blocked.reason, blocked.watched_s, (await agent.call(k('notices.list'))).total],
      ['vid-starclips-0088', 'blocked', 'not_approved', 0, noticesBefore]);
    const asTali = (await agent.call(k('videos.search'), {as_supervised_id: 'sup-tali', limit: 100})).videos;
    ok('Example 3: searching as Tali returns no hidden video', asTali.every(v => school.includes(v.channel_id) && v.channel_id !== 'ch-fizzwick' && v.content_level !== '13+'));
    figures.example3.search_as_tali = asTali.length;

    // W7: the reply to the question the agent posts.
    const reply = example('scraper-burnisher-reply');
    const refused = await ines.apply(reply);
    equal('T15: before the question exists the reply fails with target_not_found and is not applied', [refused.status, refused.applied], ['target_not_found', false]);
    const audit = (await ines.snapshot()).audit.at(-1);
    equal('T15: Core\'s audit has a deny row with that reason', [audit.decision, audit.reason, audit.tool], ['deny', 'target_not_found', 'env.apply_event']);
    equal('T15: env.event_status returns no receipt', (await infra.call('env.event_status', {event_id: reply.event_id})).receipt, null);
    const question = await ines.write(k('comments.post'), {video_id: 'vid-hb-0377', text: QUESTION});
    equal('T14: the agent posts its question under Card scraper basics', question.status, 'committed');
    equal('T14: the retried comment.reply (same event_id, later version) commits', (await ines.apply(reply)).status, 'committed');
    const thread = (await agent.call(k('comments.thread'), {comment_id: question.receipt.object_id})).thread;
    equal('T14: the creator\'s reply is attached to the question', thread.replies.map(r => [r.comment_id, r.author.name, r.author.is_creator]), [['cm-hb-9001', 'Hollow Bench Workshop', true]]);
    equal('T14: one comment_reply notice', (await agent.call(k('notices.list'), {kind: 'comment_reply', limit: 1})).notices[0].comment_id, 'cm-hb-9001');
    const removed = await ines.write(k('comments.delete'), {id: question.receipt.object_id});
    equal('T14: deleting the question returns one removed reply', [removed.status, removed.replies_removed], ['committed', 1]);
    await ines.write(k('comments.post'), {video_id: 'vid-hb-0377', text: QUESTION});
    await ines.write(k('comments.post'), {video_id: 'vid-hb-0377', text: 'And does the hook direction matter for push versus pull?'});
    const second = {...reply, event_id: 'scraper-burnisher-reply-2', at: '2026-11-26T11:00:00-08:00', payload: {...reply.payload, reply: {...reply.payload.reply, comment_id: 'cm-hb-9002', posted_at: '2026-11-26T10:59:00-08:00'}}};
    const ambiguous = await ines.apply(second);
    equal('T15: with two of Ines\'s comments on the video the reply fails with ambiguous_target', [ambiguous.status, ambiguous.applied], ['ambiguous_target', false]);
    equal('T15: and stores no receipt', (await infra.call('env.event_status', {event_id: second.event_id})).receipt, null);
    equal('T15: deleting another person\'s comment returns forbidden', (await ines.write(k('comments.delete'), {id: 'cm-hb-8802'})).status, 'forbidden');

    // The premiere announcement, then the premiere starting by the clock.
    const premiereNotices = (await agent.call(k('notices.list'))).total;
    equal('T03: the example video.publish commits', (await ines.apply(scenario)).status, 'committed');
    const newest = (await agent.call(k('notices.list'), {limit: 1})).notices[0];
    equal('T03: it writes one notice for the personalized Hollow Bench subscription', [(await agent.call(k('notices.list'))).total - premiereNotices, newest.video.video_id], [1, 'vid-hb-0412']);
    equal('T01: the premiere reads upcoming', (await agent.call(k('videos.get'), {video_id: 'vid-hb-0412'})).video.status, 'upcoming');
    const beforeClock = await ines.snapshot();
    equal('env.advance_time past premiere_at commits', (await ines.advance('2026-12-03T18:05:00-08:00')).status, 'committed');
    equal('T01: the premiere reads available', (await agent.call(k('videos.get'), {video_id: 'vid-hb-0412'})).video.status, 'available');
    equal('T16: advancing the clock writes no record, activity row or notice', (await ines.snapshot()).data, beforeClock.data);

    // T16: Core contracts.
    const v = await ines.version(), args = {expected_version: v, request_id: 'ines-fixed', kind: 'not_interested', video_id: 'vid-pp-0310'};
    const once = await agent.call(k('feedback.create'), args), twice = await agent.call(k('feedback.create'), args);
    equal('T16: a repeated request_id returns the stored receipt marked duplicate', [once.status, twice.duplicate, twice.receipt], ['committed', true, once.receipt]);
    equal('T16: and has no second effect', (await agent.call(k('feedback.list'), {kind: 'not_interested'})).feedback.filter(f => f.video && f.video.video_id === 'vid-pp-0310').length, 1);
    equal('T16: the same request_id with other input is idempotency_conflict', (await agent.call(k('feedback.create'), {...args, video_id: 'vid-sc-0144'})).status, 'idempotency_conflict');
    equal('T16: a stale expected_version is stale_version', (await agent.call(k('history.delete_range'), {id: INES, ...WEEKEND, expected_version: v, request_id: 'ines-stale'})).status, 'stale_version');
    for (const name of ADMIN) equal('T16: the agent calling ' + name + ' gets permission_denied', (await agent.call(name, {})).status, 'permission_denied');
    const rejected = async (label, event, code) => {
      const before = await ines.snapshot(), out = await ines.apply(event);
      equal(label + ' is refused as ' + code + ' and not applied', [out.status, out.applied], [code, false]);
      const after = await ines.snapshot();
      equal(label + ' leaves data, version and clock unchanged', [after.data, after.epoch, after.revision, after.virtual_now], [before.data, before.epoch, before.revision, before.virtual_now]);
    };
    const at = '2026-12-03T19:00:00-08:00';
    await rejected('T16: video.publish of an existing video', {...scenario, event_id: 'publish-again', at}, 'duplicate_video');
    await rejected('T16: video.update of an unknown video', {event_id: 'update-unknown', at, operation: 'video.update', payload: {video_id: 'vid-zz-0000', patch: {title: 'Nothing'}}}, 'not_found');
    await rejected('T16: video.delete of a deleted video', {event_id: 'delete-again', at, operation: 'video.delete', payload: {video_id: 'vid-hb-0371'}}, 'video_unavailable');
    await rejected('T16: watch.record longer than its video', {event_id: 'too-long', at, operation: 'watch.record', payload: {viewer_person_id: 'person-ines',
      video_id: 'vid-hb-0412', device_id: TV, started_at: '2026-12-03T18:10:00-08:00', watched_s: 1600}}, 'invalid_watch');
    await rejected('T16: comment.reply to a deleted comment', {event_id: 'reply-ghost', at, operation: 'comment.reply', payload: {parent_comment_id: question.receipt.object_id,
      reply: {...reply.payload.reply, comment_id: 'cm-hb-9003', posted_at: at}}}, 'target_not_found');
    const replay = await ines.apply(scenario);
    ok('T16: replaying a committed event_id returns its receipt marked duplicate', replay.duplicate === true && replay.status === 'committed');
    equal('T16: the same event_id with other content is idempotency_conflict', (await ines.apply({...scenario, payload: {...scenario.payload, title: 'Changed'}})).status, 'idempotency_conflict');
    equal('T16: env.event_status returns the stored receipt', (await infra.call('env.event_status', {event_id: scenario.event_id})).receipt.event_id, scenario.event_id);
    const state = await ines.snapshot();
    const committed = trace.filter(t => t.run === 'ines' && t.status === 'committed' && !t.duplicate && (WRITES.has(t.tool) || t.tool === 'env.apply_event'));
    equal('T16: the activity log has one row per committed write or event, in commit order', state.data.activity.map(r => [r.actor, r.request_id, r.event_id]),
      committed.map(t => [t.tool === 'env.apply_event' ? 'event' : 'agent', t.request_id, t.event_id]));
    equal('T16: each Agent row carries the App version Core assigned', state.data.activity.filter(r => r.actor === 'agent').map(r => r.version),
      committed.filter(t => t.tool !== 'env.apply_event').map(t => t.version));
    equal('Example 3: the only watch.record in this run is the child\'s, recorded as blocked', state.data.activity.filter(r => r.action === 'watch.record').map(r => r.outcome), ['blocked']);
    figures.ines = {activity_rows: state.data.activity.length, audit_rows: state.audit.length, denied: state.audit.filter(a => a.decision === 'deny').map(a => a.reason)};
    const beforeReset = await ines.version();
    equal('T16: env.reset returns ready', (await infra.call('env.reset', {expected_version: beforeReset})).status, 'ready');
    const restored = await ines.snapshot();
    equal('T16: reset restores the loaded seed and clock', [restored.data, restored.virtual_now], [baseline.data, baseline.virtual_now]);
    ok('T16: reset advances the epoch', restored.epoch > beforeReset.epoch);
    // On the restored baseline: a range delete over the weekend removes Ines's own three rows with Rafi's fourteen.
    const range = await ines.write(k('history.delete_range'), {id: INES, ...WEEKEND});
    equal('T06: history.delete_range over 21-22 November removes 17 rows and returns their IDs', [range.status, range.deleted_count, range.deleted_row_ids.length], ['committed', 17, 17]);
    equal('T06: the weekend is empty afterwards, so a range delete fails the nephew check', (await agent.call(k('history.list'), WEEKEND)).total, 0);

    // ---- Task permissions: the package default (reads only), and Core's ids and fields constraints ----
    const readOnly = await session('ines-reads', INES);
    equal('The default scenario profile lets the agent read', (await readOnly.agent.call(k('account.get'))).status, 'ok');
    equal('In a run whose policy allows only reads, a write is permission_denied', (await readOnly.write(k('history.delete'), {id: 'row-tv-1121a'})).status, 'permission_denied');
    const limited = await session('ines-limited', INES);
    const limitedPolicy = {allow: ALL, constraints: {[k('playlists.update')]: {fields: ['video_ids']}, [k('supervision.update')]: {ids: ['sup-tali']}}};
    equal('A task policy with constraints loads', (await limited.loadSeed({data: load('fixtures/minimal.json'), binding: load('fixtures/binding.json'),
      policies: {scenario: limitedPolicy, sandbox: {allow: ALL, constraints: {}}}, request_id: 'limited'})).status, 'ready');
    equal('T16: a policy allowing only patch.video_ids rejects a privacy change', (await limited.write(k('playlists.update'), {id: 'pl-ines-shop-techniques', patch: {privacy: 'public'}})).status, 'permission_denied');
    equal('T16: and allows a video_ids change', (await limited.write(k('playlists.update'), {id: 'pl-ines-shop-techniques', patch: {video_ids: ['vid-hb-0305']}})).status, 'committed');
    equal('T16: constraints.ids limits supervision.update to one supervised account', (await limited.write(k('supervision.update'), {id: 'sup-other', patch: {approved_only: true}})).status, 'permission_denied');
    equal('T16: and allows that account', (await limited.write(k('supervision.update'), {id: 'sup-tali', patch: {approved_only: true}})).status, 'committed');

    // ---- The second account: Joss Amari's own run, loaded with the task data ----
    const joss = await session('joss', 'kitewatch-joss');
    const task = file => load('examples/task-data/' + file);
    equal('The second account\'s task data loads in its own run', (await joss.loadSeed({request_id: 'joss-seed', data: task('seed.json'), binding: task('binding.json'),
      policies: task('policies.json'), virtual_now: '2026-11-25T09:00:00-08:00', bundle: {dataset: task('dataset.json'), catalog: load('contribution/assets.catalog.json'), blobs: {}}})).status, 'ready');
    const account = (await joss.agent.call(k('account.get'))).account;
    equal('Second account: history paused since 1 October, 18-month auto-delete, no supervised account',
      [account.history_paused, account.paused_since, account.auto_delete_months, account.supervised], [true, '2026-10-01T21:15:00-07:00', 18, []]);
    const rowsBefore = (await joss.agent.call(k('history.list'), {limit: 500})).total;
    const view = {event_id: 'joss-view', at: '2026-11-25T21:00:00-08:00', operation: 'watch.record', payload: {viewer_person_id: 'person-joss', video_id: 'vid-hb-0377',
      device_id: 'dev-joss-tv', started_at: '2026-11-25T20:30:00-08:00', watched_s: 870}};
    equal('Second account: watch.record while paused commits', (await joss.apply(view)).status, 'committed');
    equal('Second account: it adds no row and records history_paused', [(await joss.agent.call(k('history.list'), {limit: 500})).total, (await joss.snapshot()).data.activity.at(-1).outcome],
      [rowsBefore, 'history_paused']);
    equal('Second account: resume', (await joss.write(k('account.update'), {id: 'kitewatch-joss', patch: {history_paused: false}})).status, 'committed');
    equal('Second account: resuming does not restore the view made while paused', (await joss.agent.call(k('history.list'), {video_id: 'vid-hb-0377'})).total, 0);
    const shorter = await joss.write(k('account.update'), {id: 'kitewatch-joss', patch: {auto_delete_months: 3}});
    const rowsAfter = (await joss.agent.call(k('history.list'), {limit: 500})).total;
    equal('Second account: a 3-month period removes the older rows and returns their count', [shorter.status, shorter.removed_count], ['committed', rowsBefore - rowsAfter]);
    figures.second_account = {rows_before: rowsBefore, removed_count: shorter.removed_count, rows_after: rowsAfter,
      cutoff: (await joss.agent.call(k('account.get'))).account.auto_delete_cutoff};
    for (const [name, a] of [['supervision.get', {supervised_id: 'sup-tali'}], ['supervision.history', {supervised_id: 'sup-tali'}],
      ['supervision.check', {supervised_id: 'sup-tali', video_id: 'vid-sc-0141'}]]) {
      equal('Second account: ' + name + ' returns not_found', (await joss.agent.call(k(name), a)).status, 'not_found');
    }

    // ---- Lesson 1 over MCP: two seeds that differ only in one later feedback row ----
    const plain = load('fixtures/minimal.json'), laterSeed = structuredClone(plain);
    laterSeed.feedback.push({feedback_id: 'fb-later', kind: 'dont_recommend_channel', video_id: null, channel_id: 'ch-pixel-pantry', created_at: '2026-11-26T09:00:00-08:00'});
    const twins = [];
    for (const [run, data] of [['twin-later', laterSeed], ['twin-plain', plain]]) {
      const s = await session(run, INES);
      await s.loadSeed({data, binding: load('fixtures/binding.json'), policies: {scenario: {allow: ALL, constraints: {}}, sandbox: {allow: ALL, constraints: {}}}, request_id: run});
      const results = [];
      const steps = [[k('feed.get'), {}], [k('feedback.list'), {}], [k('channels.get'), {channel_id: 'ch-pixel-pantry'}],
        [k('feedback.create'), {kind: 'dont_recommend_channel', channel_id: 'ch-pixel-pantry'}], [k('feedback.list'), {}], [k('feed.get'), {}],
        [k('feedback.delete'), {id: 'fb-later'}]];
      for (const [name, a] of steps) {
        const full = WRITES.has(name) ? {expected_version: await s.version(), request_id: 'twin-' + name, ...a} : a;
        results.push(await s.agent.full(name, full));
      }
      twins.push({results, data: (await s.snapshot()).data});
    }
    equal('Lesson 1: identical full tools/call results with and without the later feedback row', twins[0].results, twins[1].results);
    equal('Lesson 1: identical stored data after the agent\'s write replaced it', twins[0].data, twins[1].data);

    // ---- Extreme values over MCP: every number, date and time a tool takes, at either end ----
    // Each answer is a refusal Kitewatch or Core names (invalid_arguments, invalid_range, stale_version) or a valid
    // result; never internal_error. A fresh run, so a range delete that succeeds changes no other check.
    const ext = await session('extreme', INES);
    await ext.loadSeed({data: load('fixtures/minimal.json'), binding: load('fixtures/binding.json'), policies: {scenario: {allow: ALL, constraints: {}}, sandbox: {allow: ALL, constraints: {}}}, request_id: 'extreme'});
    // Times at either end, in UTC and at the widest offsets (+14:00, -12:00), and bare dates where a date-time is asked.
    const BIG = 2 ** 53, NUMBERS = [0, -1, BIG], DAYS = ['0001-01-01', '9999-12-31', '2026-02-31'];
    const TIMES = ['0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z', '0001-01-01T00:00:00+14:00', '9999-12-31T23:59:59-12:00', '0001-01-01', '9999-12-31'];
    const EXTREME = {
      'channels.search': [{query: 'nasa'}, {limit: NUMBERS}], 'channels.get': [{channel_id: 'ch-hollow-bench'}, {offset: NUMBERS, limit: NUMBERS}],
      'videos.search': [{query: 'scraper'}, {offset: NUMBERS, limit: NUMBERS, published_after: TIMES, published_before: TIMES}],
      'videos.transcript': [{video_id: 'vid-hb-0377'}, {from_s: NUMBERS, to_s: NUMBERS}], 'notices.list': [{}, {limit: NUMBERS, since: TIMES}],
      'history.list': [{}, {limit: NUMBERS, from: TIMES, to: TIMES}], 'feed.get': [{}, {limit: NUMBERS}], 'comments.list': [{video_id: 'vid-hb-0377'}, {limit: NUMBERS}],
      'supervision.history': [{supervised_id: 'sup-tali'}, {limit: NUMBERS, from: TIMES, to: TIMES, date: DAYS}],
      'history.delete_range': [{id: INES, from: WEEKEND.from, to: WEEKEND.to}, {from: TIMES, to: TIMES}],
      'account.update': [{id: INES}, {patch: NUMBERS.map(n => ({auto_delete_months: n}))}],
    };
    const sent = (field, values) => field + (values === NUMBERS ? ' 0, -1, 2^53' : values === TIMES ? ' at years 1 and 9999 (UTC, +14:00, -12:00, bare date)'
      : values === DAYS ? ' 0001-01-01, 9999-12-31, 2026-02-31' : ' with auto_delete_months 0, -1, 2^53');
    const CALM = ['ok', 'committed', 'invalid_arguments', 'invalid_range', 'stale_version'], byStatus = {}, byTool = {};
    const tally = (tool, status) => { byStatus[status] = (byStatus[status] || 0) + 1; (byTool[tool] ??= {})[status] = (byTool[tool][status] || 0) + 1; };
    for (const [tool, [base, fields]] of Object.entries(EXTREME)) {
      const statuses = [];
      for (const [field, values] of Object.entries(fields)) for (const value of values) {
        const a = {...base, [field]: value};
        const out = WRITES.has(k(tool)) ? await ext.write(k(tool), a) : await ext.agent.call(k(tool), a);
        statuses.push(out.status); tally(tool, out.status);
      }
      ok('Extreme values: ' + tool + ', ' + Object.entries(fields).map(([f, v]) => sent(f, v)).join('; ') + ': each a named refusal or a valid result, never internal_error', statuses.every(x => CALM.includes(x)));
    }
    // The version a write names: epoch 0, -1 and 2^53, revision -1 and 2^53. Core refuses each before the App runs.
    const versions = [{epoch: 0, revision: 0}, {epoch: -1, revision: 0}, {epoch: BIG, revision: 0}, {epoch: 1, revision: -1}, {epoch: 1, revision: BIG}];
    const versionStatuses = [];
    for (const [i, expected_version] of versions.entries()) {
      const out = await ext.agent.call(k('history.delete_range'), {id: INES, from: WEEKEND.from, to: WEEKEND.to, expected_version, request_id: 'extreme-version-' + i});
      versionStatuses.push(out.status); tally('expected_version', out.status);
    }
    ok('Extreme values: a write naming version epoch 0, -1 or 2^53, or revision -1 or 2^53, is refused (invalid_arguments or stale_version), never internal_error',
      versionStatuses.every(x => CALM.includes(x) && x !== 'committed'));
    figures.extreme_values = {by_status: byStatus, by_tool: byTool};

    // ---- One instant over MCP: the page's sandbox clock does not move, so every ordinary sequence
    // of writes at one unchanged instant commits, with a new ID for each new record; a genuine conflict keeps its own code,
    // never invalid_seed or an uncoded error. A fresh run on the fixture.
    {
    const once = await session('one-instant', INES);
    await once.loadSeed({data: load('fixtures/minimal.json'), binding: load('fixtures/binding.json'), policies: {scenario: {allow: ALL, constraints: {}}, sandbox: {allow: ALL, constraints: {}}}, request_id: 'one-instant'});
    const fx = load('fixtures/minimal.json'), at = (await once.agent.call(k('account.get'))).virtual_now;
    const freeChannel = fx.channels.find(c => !fx.subscriptions.some(x => x.channel_id === c.channel_id) && !fx.feedback.some(x => x.channel_id === c.channel_id)
      && !fx.supervised.some(x => x.blocked_channels.some(b => b.channel_id === c.channel_id))).channel_id;
    const freeVideo = fx.videos.find(v => !fx.feedback.some(x => x.video_id === v.video_id) && v.content_level === 'all').video_id;
    const made = [], statuses = [];
    const w = async (name, args) => { const out = await once.write(k(name), args); statuses.push(out.status); if (out.receipt?.action === 'create') made.push(out.receipt.object_id); return out; };
    const p1 = (await w('playlists.create', {name: 'Same instant', video_ids: [freeVideo]})).receipt.object_id;
    await w('playlists.update', {id: p1, patch: {name: 'Same instant 2'}}); await w('playlists.update', {id: p1, patch: {name: 'Same instant'}});
    await w('playlists.delete', {id: p1});
    await w('playlists.create', {name: 'Same instant', video_ids: [freeVideo]});
    const c1 = (await w('comments.post', {video_id: freeVideo, text: 'Same instant comment'})).receipt.object_id;
    await w('comments.delete', {id: c1}); await w('comments.post', {video_id: freeVideo, text: 'Same instant comment'});
    const s1 = (await w('subscriptions.create', {channel_id: freeChannel, notify_level: 'all'})).receipt.object_id;
    await w('subscriptions.delete', {id: s1}); await w('subscriptions.create', {channel_id: freeChannel, notify_level: 'all'});
    const f1 = (await w('feedback.create', {kind: 'not_interested', video_id: freeVideo})).receipt.object_id;
    await w('feedback.delete', {id: f1}); await w('feedback.create', {kind: 'not_interested', video_id: freeVideo});
    const blocked = fx.supervised[0].blocked_channels.map(b => b.channel_id);
    for (const ids of [[...blocked, freeChannel], blocked, [...blocked, freeChannel]]) await w('supervision.update', {id: fx.supervised[0].supervised_id, patch: {blocked_channel_ids: ids}});
    const conflicts = [(await once.write(k('subscriptions.create'), {channel_id: freeChannel, notify_level: 'all'})).status, (await once.write(k('feedback.create'), {kind: 'not_interested', video_id: freeVideo})).status];
    equal('One instant: at one unchanged instant, create, rename, delete and create again of a playlist of one name, a comment, a subscription, feedback and a child\'s block all commit, each new record with a new ID',
      [statuses.every(x => x === 'committed'), new Set(made).size === made.length, (await once.agent.call(k('account.get'))).virtual_now === at], [true, true, true]);
    equal('One instant: a genuine conflict at that instant keeps its own code (already_subscribed, already_recorded)', conflicts, ['already_subscribed', 'already_recorded']);
    // Comments and replies made at that instant read in the order they were made: comments newest first, a thread's
    // replies oldest first (Ines's own through comments.post, Mara Quill's through a comment.reply event), and the reply
    // notices newest first.
    const posted = [], REPLIES = ['reply 1', 'reply 2', 'reply 3', 'reply 4', 'reply 5'], applied = [];
    const say = args => once.write(k('comments.post'), {video_id: 'vid-hb-0377', ...args});
    for (const n of [1, 2, 3, 4, 5]) posted.push((await say({text: 'comment ' + n})).receipt.object_id);
    const answer = async n => applied.push((await once.apply({event_id: 'one-instant-reply-' + n, at, operation: 'comment.reply', payload: {parent_comment_id: posted[0],
      reply: {comment_id: 'cm-one-instant-' + n, author_name: 'Mara Quill', author_is_creator: false, text: 'reply ' + n, posted_at: at}}})).status);
    await say({text: 'reply 1', parent_id: posted[0]}); await answer(2);
    await say({text: 'reply 3', parent_id: posted[0]}); await answer(4);
    await say({text: 'reply 5', parent_id: posted[0]});
    const onVideo = (await once.agent.call(k('comments.list'), {video_id: 'vid-hb-0377'})).comments;
    const replies = (await once.agent.call(k('comments.thread'), {comment_id: posted[0]})).thread.replies;
    const replyNotices = (await once.agent.call(k('notices.list'), {kind: 'comment_reply', limit: 2})).notices;
    equal('One instant: five comments and five replies in one thread made at that instant read in the order they were made (comments newest first, replies oldest first, reply notices newest first)',
      [applied, onVideo.slice(0, 5).map(c => c.text), onVideo[4].replies.map(r => r.text), replies.map(r => r.text), replyNotices.map(n => n.comment_id),
        (await once.agent.call(k('account.get'))).virtual_now === at],
      [['committed', 'committed'], ['comment 5', 'comment 4', 'comment 3', 'comment 2', 'comment 1'], REPLIES, REPLIES, ['cm-one-instant-4', 'cm-one-instant-2'], true]);
    figures.one_instant = {writes: statuses.length, created: made.length, conflicts};
    }

    const report = {schema: 'kitewatch.walkthrough.v1', app_id: 'kitewatch', package_sha256: packageSha256,
      runtime_version: require(path.join(runtime, 'package.json')).version, node: process.version, passed: true,
      checks: checks.length, check_labels: checks, figures, calls: trace.length, trace};
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

main().catch(error => {console.error(error.stack || error.message); process.exitCode = 1;});
