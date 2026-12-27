// Check-in (W3, read-only for captains: the desk records arrivals at the door) and the match page (W4: report the
// score in the published home/away order, correct it while the opponent has not reported, follow a dispute).

import {read} from '../bridge.js';
import {h, icon, avatar, badge, section, empty, alertBox, facts} from '../ui.js';
import {when, time, date, dayLong, roundLabel, plural, reasonText, errorText, makeNames, matchLabel, score, CANCELLED, playedRounds, noMatchText} from '../format.js';
import {reviewDialog} from '../review.js';
import {markDirty} from '../app.js';

const WINDOW = {not_open: ['Not open yet', 'neutral'], open: ['Open now', 'green'], closed: ['Closed', 'neutral']};

export async function checkin(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team} = L;
  const base = '/league/' + id;
  const round = ed.rounds.some(r => r.round_id === ctx.route.query.round) ? ctx.route.query.round : defaultRound(ed, L.asOf);
  const r = await read('checkin.get', {edition_id: id, round_id: round});
  const c = r.checkin;
  const names = makeNames(r, {names: {people: L.names.people, teams: L.names.teams}});
  let match = null;
  if (c.match_id) match = (await read('match.get', {edition_id: id, match_id: c.match_id})).match;
  // A round nobody plays (a cancelled league, or Rounds 2 and 3 with two teams) has no check-in window to show.
  const played = c.field_status !== 'cancelled' && playedRounds(ed).some(x => x.round_id === round);
  const [label, tone] = played ? WINDOW[c.window.state] : [c.field_status === 'cancelled' ? 'Cancelled' : 'No match', 'neutral'];
  const arrived = new Map(c.arrivals.map(a => [a.player_id, a]));
  const tabs = h('nav.tabs', {'aria-label': 'Rounds'}, ed.rounds.map(x => h('a' + (x.round_id === round ? '.active' : ''),
    {href: base + '/checkin?round=' + x.round_id, 'aria-current': x.round_id === round ? 'page' : null}, roundLabel(x.round_id) + ' · ' + date(x.start).replace(/, \d{4}$/, ''))));
  let content;
  if (c.field_status !== 'locked') {
    content = empty(c.field_status === 'cancelled' ? CANCELLED + ' There is no check-in.' :
      'Check-in lists are made when the field locks after entry closes (' + when(ed.entry_close) + '). Your locked lineup will appear here.');
  } else if (c.no_match_reason) {
    content = noMatchBox(c.no_match_reason, ed, team, round, 'checkin');
  } else {
    const opp = match[c.side === 'home' ? 'away' : 'home'];
    const s = readiness(c, match, team, names);
    const closed = c.window.state === 'closed';
    content = [
      h('div.card.ready-card' + (s.tone === 'ok' ? '.is-ready' : s.tone === 'missed' ? '.is-missed' : ''),
        h('div.ready-state', icon(s.icon, 'icon ready-icon'), h('div', h('strong', s.title), h('p', s.text))),
        h('p.muted', roundLabel(round) + ' match: ' + match.home.name + ' (home) v ' + match.away.name + ' (away), ' + when(match.start) +
          ' · ' + opp.name + ': ' + opp.arrivals + ' of ' + opp.players.length + ' checked in' + (opp.ready ? ', ready' : '')),
        closed ? h('p', h('a', {href: base + '/match/' + round}, 'Go to the ' + roundLabel(round) + ' match')) : null),
      h('h2.section-title', 'Locked lineup'),
      h('table.table',
        h('thead', h('tr', h('th', {scope: 'col'}, 'Player'), h('th', {scope: 'col'}, 'Lineup'), h('th', {scope: 'col'}, 'Checked in'))),
        h('tbody', c.lineup.players.map(p => {
          const a = arrived.get(p);
          return h('tr', h('td', h('span.team-cell', h('span.avatar.letter.avatar-sm', {'aria-hidden': 'true'}, names.person(p).slice(0, 1)), h('strong', names.person(p)))),
            h('td', 'Lineup ' + c.lineup.roster_revision),
            h('td', a ? h('span.ok-text', icon('check', 'icon'), time(a.arrived_at)) : h('span.muted', closed ? 'Did not check in' : 'Not yet')));
        })))
    ];
  }
  const body = h('div.page',
    h('h1.page-title', 'Check-in'),
    h('p.muted', 'The Lantern Table desk checks players in at the door. Captains see their team\'s check-in here; it cannot be done from this page.'),
    tabs,
    h('div.card.window-card',
      h('div', h('strong', roundLabel(round) + ' · ' + dayLong(c.round_start)), h('p.muted', played ? 'Check-in window: ' + time(c.window.opens_at) + ' – ' + time(c.window.closes_at) + ' (closes when the round starts)' : 'This round is not played.')),
      badge(label, tone)),
    content);
  return {title: 'Check-in · ' + ed.title, sidebar: L, body};
}

// The team has no match in this round: why, and where to go instead (`view` is the page's name in the address). The
// check-in and match pages show the same box.
function noMatchBox(reason, ed, team, roundId, view) {
  const base = '/league/' + ed.edition_id;
  const why = noMatchText(reason, ed, team, roundId);
  const to = why.played && roundLabel(why.played);
  return alertBox('info', why.title, h('p', why.text),
    to ? h('p', view === 'checkin' ? h('a', {href: base + '/checkin?round=' + why.played}, 'Go to ' + to + ' check-in') : h('a', {href: base + '/match/' + why.played}, 'Go to the ' + to + ' match'))
      : reason === 'not_in_field' ? h('p', h('a', {href: base + '/teams?view=draw'}, 'See the teams in the field')) : null);
}

// The team's check-in in words, from the App's state only: the window (checkin.get: not open, open or closed), the
// locked lineup's arrivals, and once the window has closed (at the round start) the match status from match.get: the
// match went ahead (open, pending, disputed, final) or was not played (unplayed: a lineup was not checked in in full).
function readiness(c, m, team, names) {
  const closes = time(c.window.closes_at);
  if (c.window.state === 'not_open') {
    return {tone: 'wait', icon: 'clock', title: 'Check-in opens ' + when(c.window.opens_at),
      text: names.pair(c.lineup.players) + ' check in at the desk between ' + time(c.window.opens_at) + ' and ' + closes + ', when ' + roundLabel(c.round_id) + ' starts.'};
  }
  if (c.window.state === 'open') {
    return c.ready ? {tone: 'ok', icon: 'check', title: team.name + ' is ready', text: 'Both players on the locked lineup checked in.'}
      : {tone: 'wait', icon: 'clock', title: team.name + ' is not ready yet',
        text: plural(c.missing.length, 'player') + ' still to check in: ' + names.pair(c.missing) + '. Check-in closes at ' + closes + ', when the round starts.'};
  }
  // The same title and sentence as the match page.
  if (m.status === 'unplayed') return {tone: 'missed', icon: 'alert', title: 'Not played', text: notPlayedText(m)};
  return m.home.ready && m.away.ready
    ? {tone: 'ok', icon: 'check', title: team.name + ' checked in', text: 'Both teams checked in before check-in closed at ' + closes + ', so the match went ahead.'}
    : {tone: 'ok', icon: 'check', title: 'Check-in is closed', text: 'The match went ahead: its result is on the match page.'};
}

// Who kept an unplayed match from being played, for the check-in and match pages alike: each side whose locked lineup
// was not checked in in full when check-in closed at the round start, with how many of its players arrived.
function missedText(m) {
  const sides = ['home', 'away'].filter(s => !m[s].ready).map(s => m[s]);
  if (sides.length === 2) {
    return sides.every(t => !t.arrivals) ? 'Neither ' + sides[0].name + ' nor ' + sides[1].name + ' checked in'
      : 'Neither team had both players checked in (' + sides.map(t => t.name + ' ' + t.arrivals + ' of ' + t.players.length).join(', ') + ')';
  }
  const t = sides[0];
  return t.arrivals ? 'Only ' + t.arrivals + ' of ' + t.name + '\'s ' + t.players.length + ' players checked in' : t.name + ' did not check in';
}

function notPlayedText(m) {
  return missedText(m) + ' before check-in closed at ' + time(m.start) + ', so the match was not played. It cannot be reported and counts for nothing in the standings.';
}

// The round the check-in page opens on: the current or next one that is played.
function defaultRound(ed, asOf) {
  const now = Date.parse(asOf), rounds = playedRounds(ed);
  const next = rounds.find(r => Date.parse(r.start) > now - 3 * 3600000);
  return (next || rounds[rounds.length - 1]).round_id;
}

const drafts = new Map();

export async function match(ctx, id, roundId) {
  const L = await ctx.league(id);
  const {ed, team} = L;
  const base = '/league/' + id;
  // A round this league does not have is not found, before and after the lock, like an unknown league.
  if (!ed.rounds.some(r => r.round_id === roundId)) throw Object.assign(new Error('Not found'), {code: 'unknown_round'});
  if (!ed.field || ed.field.status !== 'locked') {
    return {title: 'Match', sidebar: L, body: h('div.page', h('h1.page-title', roundLabel(roundId)),
      empty(ed.phase === 'cancelled' ? CANCELLED + ' No match is played.' : 'Matches are published when the field locks (' + when(ed.entry_close) + ').'))};
  }
  let res;
  try { res = await read('match.get', {edition_id: id, round_id: roundId}); } catch (error) {
    if (error.code !== 'no_match') throw error;
    const reason = (await read('checkin.get', {edition_id: id, round_id: roundId})).checkin.no_match_reason;
    return {title: 'Match', sidebar: L, body: h('div.page', h('h1.page-title', roundLabel(roundId)), noMatchBox(reason, ed, team, roundId, 'match'))};
  }
  const m = res.match;
  const names = makeNames(res);
  const own = m.own_side, other = own === 'home' ? 'away' : 'home';
  const key = id + '/' + m.match_id;
  const draft = drafts.get(key) || {home: '', away: ''};
  drafts.set(key, draft);
  const status = h('div.action-status', {'aria-live': 'polite'});
  const side = s => h('div.score-side' + (m.result && m.result.score[s === 'home' ? 0 : 1] === 2 ? '.won' : ''),
    avatar(m[s].team_id, m[s].name, 'lg'),
    h('div', h('p.caps', s === 'home' ? 'Home' : 'Away'), h('h2', m[s].name), h('p.muted', names.pair(m[s].players)),
      m[s].ready ? badge('Ready', 'green') : badge(m[s].arrivals + ' of 2 checked in', 'neutral')),
    h('p.score-big', m.result ? String(m.result.score[s === 'home' ? 0 : 1]) : '–'));
  const latestOwn = m[own].reports[m[own].reports.length - 1];
  const latestOpp = m[other].reports[m[other].reports.length - 1];
  const reportForm = () => {
    const select = (name, label) => h('label.score-input', h('span', label), h('select#score-' + name, {name, on: {change: e => { draft[name] = e.target.value; markDirty(); }}},
      h('option', {value: ''}, '–'), [0, 1, 2].map(n => h('option', {value: String(n), selected: draft[name] === String(n)}, String(n)))));
    return h('form.card.report-form', {on: {submit: e => { e.preventDefault(); reviewScore(ctx, ed, m, team, draft, status, latestOwn); }}},
      h('h2', latestOwn ? 'Correct your report' : 'Report the score'),
      h('p.muted', 'Games won, best of three, in the published order: ' + m.home.name + ' at home, ' + m.away.name + ' away.' + (latestOwn ? ' You can correct your report until ' + m[other].name + ' reports.' : '')),
      h('div.score-row', select('home', m.home.name + ' (home)'), h('span.score-dash', '–'), select('away', m.away.name + ' (away)')),
      h('div.actions', h('button.btn.btn-primary', {type: 'submit'}, latestOwn ? 'Review correction' : 'Review report')),
      status);
  };
  const reportsTable = h('table.table',
    h('thead', h('tr', h('th', {scope: 'col'}, 'Team'), h('th', {scope: 'col'}, 'Report'), h('th', {scope: 'col'}, 'Score (home–away)'), h('th', {scope: 'col'}, 'Sent'))),
    h('tbody', ['home', 'away'].flatMap(s => m[s].reports.map(r => h('tr', h('td', m[s].name), h('td', r.revision > 1 ? 'Correction ' + (r.revision - 1) : 'First report'), h('td', score(r.score)), h('td', when(r.submitted_at)))))));
  let state;
  if (m.status === 'scheduled') state = alertBox('info', 'Scheduled', h('p', 'Reporting opens when the round starts at ' + when(m.start) + ', once both teams have checked in.'));
  else if (m.status === 'unplayed') state = alertBox('warn', 'Not played', h('p', notPlayedText(m)));
  else if (m.status === 'pending') state = alertBox('info', latestOwn && !latestOpp ? 'Waiting for ' + m[other].name : 'Waiting for your report',
    h('p', latestOwn && !latestOpp ? 'Your report says ' + m.home.name + ' ' + score(latestOwn.score) + ' ' + m.away.name + '. The result becomes official when ' + m[other].name + ' reports the same score. Until then it counts for nothing.'
      : m[other].name + ' reported ' + m.home.name + ' ' + score(latestOpp.score) + ' ' + m.away.name + '. Report the score too: the same score makes it official.'));
  else if (m.status === 'disputed') state = alertBox('error', 'Disputed: the desk will rule',
    h('p', m.home.name + ' says ' + score(m.home.reports[m.home.reports.length - 1].score) + ', ' + m.away.name + ' says ' + score(m.away.reports[m.away.reports.length - 1].score) + ' (home–away). Both reports are frozen. The match counts for nothing in the standings until the desk rules.'));
  else if (m.status === 'final') state = alertBox('ok', 'Official result: ' + m.home.name + ' ' + score(m.result.score) + ' ' + m.away.name,
    h('p', m.result.decided_by === 'ruling' ? 'Ruled by the desk on ' + when(m.result.finalized_at) + '. Reason: ' + m.result.reason.replace(/\.?$/, '.') : 'Both captains reported the same score; official since ' + when(m.result.finalized_at) + '.'),
    h('p', h('a', {href: base + '/event/standings'}, 'See the standings')));
  else state = alertBox('info', 'Reporting is open', h('p', 'Both teams checked in and the round has started.'));
  // What the change bar names when the match changes under a chosen but unsent score (app.js noteChange).
  const line = s => m.home.name + ' ' + score(s) + ' ' + m.away.name;
  const watch = {match: {
    scheduled: `Reporting opens at ${when(m.start)}, once both teams have checked in.`,
    open: 'Reporting is open: both teams checked in and the round has started.',
    unplayed: m.status === 'unplayed' ? `Not played: ${missedText(m)} before check-in closed at ${time(m.start)}.` : null,
    pending: latestOwn && !latestOpp ? `Waiting for ${m[other].name}: your report says ${latestOwn && line(latestOwn.score)}.` : latestOpp ? `${m[other].name} reported ${line(latestOpp.score)}: report the score too.` : null,
    disputed: m.status === 'disputed' ? `Disputed: ${m.home.name} says ${score(m.home.reports[m.home.reports.length - 1].score)}, ${m.away.name} says ${score(m.away.reports[m.away.reports.length - 1].score)} (home–away). The desk will rule.` : null,
    final: m.result ? `Official result: ${line(m.result.score)}${m.result.decided_by === 'ruling' ? ', ruled by the desk' : ''}.` : null
  }[m.status] || null};
  const body = h('div.page',
    h('p.crumbs', h('a', {href: base + '/event/matches'}, 'Matches'), h('span', '/'), h('span', roundLabel(m.round_id))),
    h('h1.page-title', roundLabel(m.round_id) + ': ' + m.home.name + ' v ' + m.away.name),
    h('p.muted', dayLong(m.start) + ' · ' + matchLabel(m.status, !!latestOwn)),
    h('div.card.scoreboard', side('home'), h('span.vs', 'v'), side('away')),
    state,
    m.reporting_open ? reportForm() : null,
    m.home.reports.length || m.away.reports.length ? section('Reports', null, reportsTable) : null);
  return {title: roundLabel(m.round_id) + ' · ' + m.home.name + ' v ' + m.away.name, sidebar: L, body, watch};
}

async function reviewScore(ctx, ed, m, team, draft, status, latestOwn) {
  if (draft.home === '' || draft.away === '') { status.replaceChildren(alertBox('error', null, h('p', 'Choose the games won by both teams.'))); return; }
  const sc = [Number(draft.home), Number(draft.away)];
  const args = {edition_id: ed.edition_id, match_id: m.match_id, score: sc};
  status.replaceChildren(h('p.muted', 'Checking…'));
  let p;
  try { p = await read('score.preview', args); } catch (error) { status.replaceChildren(alertBox('error', null, h('p', errorText(error)))); return; }
  const names = makeNames(p);
  if (!p.preview.allowed) { status.replaceChildren(alertBox('error', 'Not sent', h('p', reasonText(p.preview.reason, p.preview.message, names)))); return; }
  status.replaceChildren();
  const t = p.preview.terms;
  const outcome = {pending: 'Pending until ' + m[t.side === 'home' ? 'away' : 'home'].name + ' reports the same score; it counts for nothing until then.',
    final: 'Matches ' + m[t.side === 'home' ? 'away' : 'home'].name + '\'s report: the result becomes official and counts in the standings.',
    disputed: 'Differs from ' + m[t.side === 'home' ? 'away' : 'home'].name + '\'s report: both reports are frozen and the desk will rule. It counts for nothing until then.'}[t.outcome];
  reviewDialog(ctx, {family: 'score', args, preview: p, names,
    title: (latestOwn ? 'Send correction: ' : 'Report ') + m.home.name + ' ' + score(t.score) + ' ' + m.away.name + '?', confirmLabel: latestOwn ? 'Send correction' : 'Send report',
    body: [facts([['Match', roundLabel(m.round_id) + ', ' + m.home.name + ' (home) v ' + m.away.name + ' (away)'], ['Score', score(t.score) + ' in home–away order'],
      ['Report', t.replaces_revision ? 'Correction of your report ' + t.replaces_revision : 'First report'], ['Outcome', outcome]])],
    clear: () => drafts.delete(ed.edition_id + '/' + m.match_id),
    done: async r => {
      ctx.flash({tone: 'ok', title: 'Report sent: ' + m.home.name + ' ' + score(r.receipt.score) + ' ' + m.away.name + ' (' + matchLabel(r.receipt.match_status, true) + ').',
        body: [h('p', 'Receipt ' + r.receipt.receipt_id.toUpperCase() + ' · ' + when(r.receipt.recorded_at) + (r.duplicate ? ' · already recorded, not repeated' : ''))]});
      await ctx.navigate(location.pathname, {replace: true});
    }});
}
