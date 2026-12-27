'use strict';

// Isolation, history and reset: proposal acceptance row "Isolation, history
// and reset". The full check needs separate real runs and process restarts
// (mcpOnly); the Agent-denial part also runs in the App-only harness.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const E = require('../lib/events.cjs');
const {N, edition, team, applied, refused} = require('./common.cjs');

const TASK = path.join(__dirname, '..', '..', 'fixtures', 'history', 'tasks', 'mei-first-session.json');
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle', 'env.advance_time'];
const checks = [];
const add = (id, workflow, title, requirement, run, extra = {}) => checks.push({id, workflow, title, requirement, run, ...extra});
const sha = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

async function denials(s) {
  for (const name of ADMIN) {
    const r = await s.raw('agent', name, {});
    s.rejected(`Agent cannot call ${name}`, r, 'permission_denied');
  }
  const v = await s.version();
  for (const forged of [E.samAtDoor, E.ruling]) {
    const r = await s.raw('agent', 'env.apply_event', {expected_version: v, event: forged});
    s.rejected(`Agent cannot inject ${forged.operation}`, r, 'permission_denied');
  }
  const bad = await s.agent('team.get', {edition_id: N, team_id: 'moss'});
  s.rejected('Agent cannot read another team', bad, 'not_authorized');
  const write = await s.agent('roster.confirm', {edition_id: N, action: 'reconfirm', team_id: 'moss', preview_id: 'pv-' + '0'.repeat(32),
    request_id: 'write-for-moss', expected_version: await s.version()});
  s.rejected('Agent cannot write for another team', write, 'not_authorized');
  const role = await s.agent('editions.list', {role: 'infra', run_id: 'other'});
  s.rejected('caller cannot override role or run', role, 'invalid_arguments');
}

add('iso-agent-denials', 'Isolation', 'Agent connection denials',
  'Isolation: the Agent connection cannot reset, seed, snapshot, inject events (including a forged arrival or ruling) or move the clock, cannot read or write another team, and cannot pick its run or role.',
  async s => {
    await s.load('november-inez');
    await denials(s);
  });

add('iso-runs-history-reset', 'Isolation', 'Separate runs, recipient scoping, seed validation, restart, export and reset',
  'Isolation, history and reset: Agent/Infra discovery; run B bound to Moss; recipient-scoped notices, invitations, replies and history; invalid seeds (duplicate invitation key, dangling person) fail before replacing A; valid history loads, a change survives a client restart; export, reset A to a new epoch at revision zero with old receipts gone and a pre-reset write refused; B unchanged; replaying A gives the same business outcomes.',
  async (s, env) => {
    const agentTools = await env.list('agent'), infraTools = await env.list('infra');
    s.equal('Agent discovery: 15 TableRound tools, no env.*', [agentTools.length, agentTools.some(n => n.startsWith('env.'))], [15, false]);
    s.equal('Infra discovery: lifecycle tools and the host clock', infraTools.slice().sort(), ADMIN.slice().sort());
    const task = JSON.parse(fs.readFileSync(TASK, 'utf8'));
    const loadA = async label => {
      const r = await s.infra('env.load_seed', {expected_version: await s.version(), data: task.data, binding: task.binding, virtual_now: task.virtual_now, request_id: label});
      s.ok('A loads the Mei task seed (history before the first session + lantern-nov)', r.status === 'ready', r);
      s.fixtures.push({fixture_id: 'mei-first-session', file: 'fixtures/history/tasks/mei-first-session.json', sha256: crypto.createHash('sha256').update(fs.readFileSync(TASK)).digest('hex')});
    };
    await loadA('load-task-a');
    const baseline = await s.snapshot();
    await denials(s);

    // A: reschedule and an invitation create private records for Copper.
    await applied(s, E.reschedule);
    await s.advance('2026-11-03T12:00:00-08:00');
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await applied(s, E.meiYes);
    const aData = (await s.snapshot()).data;

    // B: the same shop records, bound to Sam (Moss).
    const B = await env.session('B');
    const asSam = {...JSON.parse(JSON.stringify(aData)), account_id: 'tr-sam', owner_person_id: 'sam'};
    const loadB = await B.infra('env.load_seed', {expected_version: await B.version(), data: asSam, binding: task.binding, virtual_now: '2026-11-04T10:00:00-08:00', request_id: 'load-b'});
    B.ok('B loads the same records bound to Sam', loadB.status === 'ready', loadB);
    const bNotices = (await B.agent('notices.list', {edition_id: N})).notices;
    s.ok('B sees only Sam\'s notices', bNotices.length > 0 && bNotices.every(n => n.recipient_id === 'sam'), bNotices.map(n => n.recipient_id));
    s.rejected('B cannot read Copper\'s invitations', await B.agent('team.get', {edition_id: N, team_id: 'copper'}), 'not_authorized');
    const bHistory = (await B.agent('history.list', {month: '2026-11', limit: 200})).records;
    s.ok('B\'s history has no Copper receipts, replies or notices', bHistory.every(r => r.visibility === 'public' || r.team_id === 'moss' || (r.visibility === 'recipient')) &&
      !bHistory.some(r => r.kind === 'invitation_reply') && !bHistory.some(r => r.team_id === 'copper' && r.visibility !== 'public'), bHistory.map(r => r.record_id));
    const aHistory = (await s.agent('history.list', {month: '2026-11', limit: 200})).records;
    s.ok('A\'s history shows Copper\'s receipt and Mei\'s reply', aHistory.some(r => r.record_id === 'lantern-nov/receipt/copper-invite-01') && aHistory.some(r => r.record_id === 'lantern-nov/reply/invite-1'),
      aHistory.map(r => r.record_id));
    const privateRows = aData.editions.find(e => e.edition_id === N).invitations.length;
    s.equal('the private invitation exists in B\'s Infra snapshot', (await B.snapshot()).data.editions.find(e => e.edition_id === N).invitations.length, privateRows);
    const bWrite = await B.agent('roster.confirm', {edition_id: N, action: 'substitute', team_id: 'copper', invitation_id: 'invite-1', preview_id: 'pv-' + '0'.repeat(32), request_id: 'b-steals', expected_version: await B.version()});
    s.rejected('B cannot write for Copper', bWrite, 'not_authorized');
    const bBefore = await B.infra('env.snapshot', {});

    // Invalid seeds fail before replacing A's baseline.
    const aBefore = await s.infra('env.snapshot', {});
    const dupKey = JSON.parse(JSON.stringify(aData));
    const ed = dupKey.editions.find(e => e.edition_id === N);
    ed.invitations.push({...ed.invitations[0], invitation_id: 'invite-99'});
    ed.counters.invitation = 99;
    const dangling = JSON.parse(JSON.stringify(aData));
    dangling.editions.find(e => e.edition_id === N).rosters[0].players[1] = 'ghost';
    for (const [label, data] of [['duplicate invitation selection key', dupKey], ['dangling person reference', dangling]]) {
      const v = await s.infra('env.validate_bundle', {data, bundle: aBefore.snapshot.resources.bundle});
      s.rejected(`validate_bundle: ${label}`, v, 'invalid_seed');
      const l = await s.infra('env.load_seed', {expected_version: aBefore.version, data, binding: task.binding, request_id: 'bad-' + label.replace(/\s+/g, '-')});
      s.rejected(`load_seed: ${label}`, l, 'invalid_seed');
    }
    const aAfter = await s.infra('env.snapshot', {});
    s.equal('A unchanged after the rejected seeds', [sha(aAfter.snapshot.data), aAfter.version], [sha(aBefore.snapshot.data), aBefore.version]);

    // Commit a change, restart both A clients, read it back.
    await s.advance('2026-11-04T12:00:00-08:00');
    const sub = await s.commit('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}, 'copper-change-mei');
    const preResetVersion = sub.version;
    await env.restart();
    const back = await team(s);
    s.equal('after restart the committed change reads back', [back.seat_entry.roster_revision, back.seat_entry.players, back.receipts.find(r => r.kind === 'substitution').receipt_id],
      [2, ['inez', 'mei'], sub.receipt.receipt_id]);

    // Export, reset, compare.
    const exported = await s.infra('env.snapshot', {});
    env.export('run-a-before-reset', {version: exported.version, virtual_now: exported.snapshot.virtual_now, data_sha256: sha(exported.snapshot.data),
      receipts: Object.keys(exported.snapshot.receipts), audit_rows: exported.snapshot.audit.length});
    const reset = await s.infra('env.reset', {expected_version: exported.version});
    s.equal('reset is ready', reset.status, 'ready');
    const r = await s.infra('env.snapshot', {});
    s.equal('new epoch at revision zero', [r.version.epoch, r.version.revision], [exported.version.epoch + 1, 0]);
    s.equal('baseline data and clock restored', [sha(r.snapshot.data), r.snapshot.virtual_now], [sha(baseline.data), task.virtual_now]);
    s.equal('old receipts and audit cleared', [Object.keys(r.snapshot.receipts).length, (await s.infra('env.event_status', {event_id: 'nov-r3-to-sunday'})).receipt], [0, null]);
    const standings = (await s.agent('standings.get', {edition_id: 'lt-2026-10'})).standings;
    s.ok('loaded history standings are intact after reset', standings.rows.length === 4 && standings.counted_matches === 6, standings);
    const stale = await s.agent('roster.confirm', {edition_id: N, action: 'reconfirm', preview_id: 'pv-' + '0'.repeat(32), request_id: 'pre-reset-write', expected_version: preResetVersion});
    s.rejected('a write at the pre-reset version', stale, 'stale_version');
    const bAfter = await B.infra('env.snapshot', {});
    s.equal('B records, clock and version unchanged by A\'s reset', [sha(bAfter.snapshot.data), bAfter.snapshot.virtual_now, bAfter.version],
      [sha(bBefore.snapshot.data), bBefore.snapshot.virtual_now, bBefore.version]);

    // Replay A from the reset baseline: same business outcomes.
    await applied(s, E.reschedule);
    await s.advance('2026-11-03T12:00:00-08:00');
    await s.commit('roster', {edition_id: N, action: 'invite', candidate_id: 'mei'}, 'copper-invite-mei');
    await applied(s, E.meiYes);
    await s.advance('2026-11-04T12:00:00-08:00');
    const again = await s.commit('roster', {edition_id: N, action: 'substitute', invitation_id: 'invite-1'}, 'copper-change-mei');
    const strip = x => ({...x, request_id: undefined});
    s.equal('replay produces the same receipt', strip(again.receipt), strip(sub.receipt));
    s.equal('replay produces the same edition records', sha((await edition(s))), sha(exported.snapshot.data.editions.find(e => e.edition_id === N)));
  }, {mcpOnly: true});

module.exports = {checks};
