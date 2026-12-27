// The captain's notifications, the shop history and the help page (rules, glossary, credits).

import {read} from '../bridge.js';
import {h, icon, badge, empty, pager, section, facts} from '../ui.js';
import {when, time, date, localDate, monthName, roundLabel, score, plural, makeNames, noticeText, NOTICE_KIND, RECEIPT, humanize, TZ} from '../format.js';
import {VENUE, DESK} from '../brand.js';

// Reads one page of a list the App returns oldest first, newest first: page 1 holds the latest `per` rows.
async function newestFirst(name, args, page, per) {
  const head = await read(name, {...args, limit: 1});
  const total = head.total;
  const pages = Math.max(1, Math.ceil(total / per));
  const p = Math.min(Math.max(1, page), pages);
  const end = total - (p - 1) * per, start = Math.max(0, end - per);
  if (!total) return {rows: [], total, page: p, result: head};
  const res = await read(name, {...args, limit: end - start, ...(start ? {cursor: 'offset:' + start} : {})});
  const key = name === 'notices.list' ? 'notices' : 'records';
  return {rows: [...res[key]].reverse(), total, page: p, result: res};
}

const matchRound = matchId => (String(matchId).match(/:(r\d+):/) || [])[1];

function noticeLink(n) {
  const base = '/league/' + n.edition_id;
  const round = n.refs && n.refs.match_id ? matchRound(n.refs.match_id) : null;
  if (round) return [base + '/match/' + round, 'Open the match'];
  if (n.kind === 'pairings_published') return [base + '/event/matches', 'See pairings'];
  if (n.kind === 'arrival_recorded') return [base + '/checkin' + (n.refs && n.refs.round_id ? '?round=' + n.refs.round_id : ''), 'See check-in'];
  if (n.kind === 'edition_cancelled') return [base, 'Open the league'];
  return [base + '/team', 'Open my team'];
}

function filterForm(action, fields, keep) {
  return h('form.filters', {method: 'get', action},
    fields, keep.map(([k, v]) => v ? h('input', {type: 'hidden', name: k, value: v}) : null),
    h('button.btn.btn-outline', {type: 'submit'}, 'Apply'));
}

function select(name, label, options, value) {
  return h('label.filter', h('span', label), h('select', {name},
    options.map(([v, text]) => h('option', {value: v, selected: v === (value || '')}, text))));
}

export async function notices(ctx) {
  const {query} = ctx.route;
  const all = await read('editions.list', {scope: 'all'});
  const titles = Object.fromEntries(all.editions.map(e => [e.edition_id, e.title]));
  const league = titles[query.league] ? query.league : '';
  const kind = NOTICE_KIND[query.kind] ? query.kind : '';
  const args = {...(league ? {edition_id: league} : {}), ...(kind ? {kind} : {})};
  const {rows, total, page, result} = await newestFirst('notices.list', args, Number(query.page) || 1, 10);
  const names = makeNames(result);
  const groups = [];
  for (const n of rows) {
    const d = localDate(n.effective_at);
    if (!groups.length || groups[groups.length - 1].day !== d) groups.push({day: d, rows: []});
    groups[groups.length - 1].rows.push(n);
  }
  const asOf = Date.parse(all.as_of || new Date().toISOString());
  const leagueOptions = [['', 'All leagues'], ...[...all.editions].reverse().map(e => [e.edition_id, e.title])];
  // The same words as the badges below; the submitted value is the App's kind.
  const kindOptions = [['', 'All kinds'], ...Object.entries(NOTICE_KIND)];
  const body = h('div.page',
    h('h1.page-title', 'Notifications'),
    h('p.muted', 'Everything TableRound sent you as a captain, newest first, in shop time (' + TZ.replace('_', ' ') + ').'),
    filterForm('/notices', [select('league', 'League', leagueOptions, league), select('kind', 'Kind', kindOptions, kind)], []),
    groups.length ? h('div.notice-list', groups.map(g => h('section.notice-day',
      h('h2.day-head', date(g.rows[0].effective_at)),
      h('ul', g.rows.map(n => {
        const [href, label] = noticeLink(n);
        const open = n.action_deadline && Date.parse(n.action_deadline) > asOf;
        return h('li.notice',
          h('span.notice-icon', icon(n.kind.includes('offer') ? 'pair' : n.kind.includes('invitation') ? 'people' : n.kind.includes('arrival') ? 'door' :
            /result|ruling|dispute|report/.test(n.kind) ? 'trophy' : n.kind.includes('pairings') ? 'grid' : 'bell')),
          h('div.notice-main',
            h('p.notice-top', badge(NOTICE_KIND[n.kind] || 'Notification', n.kind === 'dispute_opened' ? 'red' : 'neutral'),
              h('span.muted', time(n.effective_at) + ' · ' + (titles[n.edition_id] || n.edition_id))),
            h('p.notice-text', noticeText(n, names)),
            n.action_deadline ? h('p.notice-deadline', icon('clock', 'icon'), (open ? 'Act by ' : 'Deadline was ') + when(n.action_deadline)) : null),
          h('a.notice-link', {href}, label));
      }))))) :
      empty(league || kind ? 'No notifications match these filters.' : 'No notifications yet.', league || kind ? h('p', h('a', {href: '/notices'}, 'Show all notifications')) : null),
    total ? pager(ctx.route, total, page, 10) : null);
  return {title: 'Notifications', sidebar: league ? await ctx.league(league) : null, body};
}

const HISTORY_KIND = {
  edition_published: 'League published', schedule_revised: 'Schedule change', field_locked: 'Field locked', round_played: 'Round played',
  match_result: 'Result', receipt: 'Receipt', offer: 'Seat offer', invitation_reply: 'Invitation reply', arrival: 'Check-in', notice: 'Notification', public_event: 'Public event'
};

function historyText(r, names) {
  const s = r.summary || {};
  switch (r.kind) {
    case 'edition_published': return s.title + ' was published; entry closes ' + when(s.entry_close) + '.';
    case 'schedule_revised': return roundLabel(s.round_id) + ' moved from ' + when(s.old_start) + ' to ' + when(s.new_start) + '; reconfirm by ' + when(s.confirm_by) + '.';
    case 'field_locked': return s.status === 'locked' ? 'Field locked with ' + plural(s.teams.length, 'team') + ': ' + s.teams.map(names.team).join(', ') + '.' : 'The league was cancelled at entry close.';
    case 'round_played': return roundLabel(s.round_id) + ' started.';
    case 'match_result': return roundLabel(s.round_id) + ': ' + names.team(s.home) + ' ' + score(s.score) + ' ' + names.team(s.away) + (s.decided_by === 'ruling' ? ' (ruled by the desk).' : ' (both captains agreed).');
    case 'receipt': return (RECEIPT[s.kind] || s.kind) + ' · ' + names.team(r.team_id) + ' · receipt ' + String(s.receipt_id).toUpperCase();
    case 'offer': return 'Seat ' + s.seat + ' was offered to ' + names.team(r.team_id) + ' after a desk review.';
    case 'invitation_reply': return 'An invited substitute answered “' + s.answer + '” to ' + names.team(r.team_id) + '.';
    case 'arrival': return names.person(s.player_id) + ' checked in for ' + roundLabel(s.round_id) + '.';
    case 'notice': return 'You were notified: ' + (NOTICE_KIND[s.kind] || 'a notification').toLowerCase() + '.';
    case 'public_event': return [s.name, s.city || s.country, s.format, s.field_size ? s.field_size + ' ' + (s.field_unit || 'entrants') : null].filter(Boolean).join(' · ');
    default: return humanize(r.kind, names);
  }
}

function months(fromIso, toIso) {
  const out = [];
  let [y, m] = localDate(fromIso).split('-').map(Number);
  const [ty, tm] = localDate(toIso).split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(y + '-' + String(m).padStart(2, '0'));
    if (++m > 12) { m = 1; y++; }
  }
  return out.reverse();
}

export async function history(ctx) {
  const {query} = ctx.route;
  const all = await read('editions.list', {scope: 'all'});
  const asOf = all.as_of || new Date().toISOString();
  const earliest = all.editions.length ? all.editions.reduce((a, e) => (e.published_at < a ? e.published_at : a), all.editions[0].published_at) : asOf;
  const monthList = months(earliest, asOf);
  let month = monthList.includes(query.month) ? query.month : null;
  if (!month) {
    // Open on the latest month with a record.
    const head = await read('history.list', {limit: 1});
    const last = head.total ? (await read('history.list', {limit: 1, ...(head.total > 1 ? {cursor: 'offset:' + (head.total - 1)} : {})})).records[0] : null;
    month = last && monthList.includes(last.occurred_on.slice(0, 7)) ? last.occurred_on.slice(0, 7) : monthList[0];
  }
  const kind = HISTORY_KIND[query.kind] ? query.kind : '';
  const titles = Object.fromEntries(all.editions.map(e => [e.edition_id, e.title]));
  const {rows, total, page, result} = await newestFirst('history.list', {month, ...(kind ? {kind} : {})}, Number(query.page) || 1, 20);
  const names = makeNames(result);
  const body = h('div.page',
    h('h1.page-title', 'History'),
    h('p.muted', 'Shop records you can see: published leagues, schedules and results, plus your teams\' receipts, offers and check-ins, and public results of other board-game tournaments with a link to their source. Newest first.'),
    filterForm('/history', [select('month', 'Month', monthList.map(m => [m, monthName(m)]), month),
      select('kind', 'Record', [['', 'All records'], ...Object.entries(HISTORY_KIND)], kind)], []),
    h('p.result-count', plural(total, 'record') + ' in ' + monthName(month)),
    rows.length ? h('table.table.history-table',
      h('thead', h('tr', h('th', {scope: 'col'}, 'When'), h('th', {scope: 'col'}, 'Record'), h('th', {scope: 'col'}, 'What happened'), h('th', {scope: 'col'}, 'League'))),
      h('tbody', rows.map(r => h('tr',
        h('td.nowrap', r.occurred_at ? when(r.occurred_at) : date(r.occurred_on + 'T12:00:00-08:00')),
        h('td', badge(HISTORY_KIND[r.kind] || r.kind, r.visibility === 'public' ? 'neutral' : 'blue')),
        h('td', historyText(r, names)),
        h('td', r.edition_id ? h('a', {href: '/league/' + r.edition_id}, titles[r.edition_id] || r.edition_id) :
          r.kind === 'public_event' && r.summary && r.summary.source_url ? h('a', {href: r.summary.source_url, rel: 'noopener', target: '_blank'}, 'Results at the source') : '—'))))) :
      empty('Nothing recorded in ' + monthName(month) + (kind ? ' for this kind of record' : '') + '.', kind ? h('p', h('a', {href: '/history?month=' + month}, 'Show all records')) : null),
    total ? pager(ctx.route, total, page, 20) : null);
  return {title: 'History · ' + monthName(month), body};
}

export async function help() {
  let credits = null;
  try { credits = await (await fetch('/media/photos/credits.json')).json(); } catch { credits = null; }
  let who = null;
  try {
    const cur = await read('editions.list', {scope: 'all'});
    for (const ed of [...cur.editions].reverse()) {
      try { const t = await read('team.get', {edition_id: ed.edition_id}); who = {captain: makeNames(t).person(t.team.captain_id), team: t.team.name}; break; } catch { /* next */ }
    }
  } catch { who = null; }
  const body = h('div.page.prose-page',
    h('h1.page-title', 'Help and rules'),
    section('Your account', null,
      facts([['Signed in as', who ? who.captain + ', captain of ' + who.team : 'Your captain account'],
        ['What you can do here', 'Register your pair, use the waitlist, answer schedule changes, follow check-in and report scores for your own team.'],
        ['What the desk does', 'The ' + DESK + ' reviews the waitlist, publishes schedule changes, locks the field, checks players in at the door and rules on disputes. Those actions are not on this site.']])),
    section('How the league works', null,
      h('ol.rules',
        h('li', h('strong', 'Seats. '), 'Each league has four seats for teams of two. The captain registers the pair; both players must be active members with entry consent on file at the desk.'),
        h('li', h('strong', 'Waitlist. '), 'When every seat is taken, join the waitlist. When a seat frees up, the desk review offers it to the first waiting team. The offer holds the seat until its deadline; accept it before then or it goes to the next team.'),
        h('li', h('strong', 'Schedule changes. '), 'If a round moves, every seated team must reconfirm its pair, or confirm a substitute who accepted an invitation, before the stated deadline. A seat that is not reconfirmed is released at the deadline.'),
        h('li', h('strong', 'Pairings. '), 'When entry closes the field locks. Four teams play a round robin in three rounds; with three teams, one team has a bye each round; two teams meet once, in Round 1, and Rounds 2 and 3 have no match. With fewer than two teams the league is cancelled. Home and away order is published with the pairings and never changes.'),
        h('li', h('strong', 'Check-in. '), 'Check-in opens 30 minutes before each round and closes when it starts. The desk records both players of the locked lineup at the door; a team is ready when both are in.'),
        h('li', h('strong', 'Scores. '), 'Matches are best of three games: 2–0, 2–1, 1–2 or 0–2, written home first. Each captain reports; the same score makes it official. A captain may correct their report until the opponent reports. Different scores freeze both reports and the desk rules.'),
        h('li', h('strong', 'Standings. '), 'A win is 3 points, a loss 0. Only official results count: a pending or disputed match counts for nothing until it is agreed or ruled, and a repeated report never counts twice.'))),
    h('section.block#glossary', h('div.block-head', h('h2.caps', 'Glossary')),
      facts([['Seat', 'One of the four places in a league. Held seats are kept for a waitlisted team that has an open offer.'],
        ['Reconfirm', 'Confirm that your pair still plays after a schedule change.'],
        ['Substitute', 'A member who accepted your invitation to replace a player after a schedule change.'],
        ['Locked lineup', 'The pair recorded for your team when the field locked; only they can check in.'],
        ['Bye', 'A round in which your team has no match.'],
        ['Pending', 'One captain has reported; waiting for the other.'],
        ['Disputed', 'The two reports differ; the desk will rule.'],
        ['Final', 'The official result, agreed by both captains or ruled by the desk.'],
        ['Receipt', 'The record TableRound keeps of each thing your team did, with a reference you can quote at the desk.']])),
    section('Times and the shop', null,
      h('p', 'All dates and times are shop time in Portland (Pacific time, PST/PDT). ' + VENUE.name + ', ' + VENUE.street + ', ' + VENUE.city + '. ' + VENUE.hours + '.')),
    section('Picture credits', null,
      credits ? [h('p', credits.note), h('ul.credits', credits.photos.map(p => h('li',
        h('span', '“' + p.title.replace(/\.(jpe?g|png)$/i, '') + '” by ' + p.author + ', '),
        h('a', {href: p.license_url, rel: 'license noopener', target: '_blank'}, p.license), ', ',
        h('a', {href: p.source, rel: 'noopener', target: '_blank'}, 'Wikimedia Commons'),
        h('span', ' (' + p.changes + ')'))))] : h('p.muted', 'Credits are listed in media/photos/credits.json.')));
  return {title: 'Help and rules', body};
}
