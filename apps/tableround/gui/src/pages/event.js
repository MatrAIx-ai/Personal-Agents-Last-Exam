// The doubles event of a league: Overview, Bracket (round robin), Standings and Matches, laid out like start.gg's
// event pages. Results and the table come from official results only (standings.get, read once per render together
// with the league by app.js leagueLoader, so the sidebar's 1st place and these pages show the same table).

import {h, icon, avatar, photo, badge, section, empty, alertBox, pager} from '../ui.js';
import {dayLong, when, time, date, roundLabel, plural, score, MATCH, matchState, uncountedMatches, leagueStatus, CANCELLED, playedRounds, shortDraw} from '../format.js';
import {GAME, leaguePhoto} from '../brand.js';
import {actionBanner, statusLine} from './league.js';

const live = s => s.status === 'confirmed' || s.status === 'pending_reconfirmation';
const stateOf = m => matchState(m.status, m.own_reported);
const TONE = {final: 'green', disputed: 'red', pending: 'amber', open: 'blue', scheduled: 'neutral', unplayed: 'neutral'};

function header(base, active, crumbs) {
  const tab = (key, label, href) => h('a' + (active === key ? '.active' : ''), {href, 'aria-current': active === key ? 'page' : null}, label);
  return h('div.event-head',
    h('h1.event-name', crumbs ? crumbs : 'Doubles'),
    h('nav.tabs.event-tabs', {'aria-label': 'Doubles event'},
      tab('overview', 'Overview', base + '/event'), tab('bracket', 'Bracket', base + '/event/bracket'),
      tab('standings', 'Standings', base + '/event/standings'), tab('matches', 'Matches', base + '/event/matches')));
}

// The round robin's badge, from the same league status as the summary, League Home and Past leagues: complete when the
// league is completed (every match final or not played), in progress once Round 1 has started, not started before.
function bracketState(st) {
  if (st.key === 'cancelled') return ['Cancelled', 'neutral'];
  if (st.key === 'completed') return ['Complete', 'neutral'];
  if (st.key === 'in_progress') return ['In Progress', 'blue'];
  return ['Not Started', 'neutral'];
}

function teamName(ed, id) {
  const p = ed.field && ed.field.positions.find(x => x.team_id === id);
  if (p) return p.team_name;
  const s = ed.seats.find(x => x.team_id === id);
  return s ? s.team_name : id;
}

export async function overview(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team, asOf, names} = L;
  const base = '/league/' + id;
  const first = ed.rounds[0];
  const standing = L.standings;
  const status = leagueStatus(ed, asOf, standing);
  const [state, tone] = bracketState(status);
  const locked = ed.field && ed.field.status === 'locked', cancelled = status.key === 'cancelled';
  const played = cancelled ? [] : playedRounds(ed);
  const canRegister = ed.phase === 'open' && team && ['not_entered', 'withdrawn', 'released', 'waitlist_left', 'waitlist_cancelled', 'waitlist_expired'].includes(team.standing);
  const moved = ed.schedule_history.slice(1);
  const seated = ed.seats.filter(live);
  const body = h('div.event-page',
    header(base, 'overview'),
    h('div.event-body',
      actionBanner(ed, team, asOf),
      moved.length ? alertBox('info', 'Schedule changed', moved.map(s => h('p', roundLabel(s.change.round_id) + ' moved from ' + when(s.change.old_start) + ' to ' + when(s.change.new_start) +
        ' (published ' + when(s.published_at) + '). Seated teams reconfirm by ' + when(s.change.confirm_by) + '.'))) : null,
      section('Summary', null,
        h('div.card.summary-card',
          h('div.summary-main',
            photo(leaguePhoto(ed), '.event-art'),
            h('div', h('h3', 'Doubles'), h('p.muted', 'Teams · ' + GAME), h('p.event-when', icon('dot', 'icon icon-dot'), dayLong(first.start)))),
          h('div.summary-side',
            canRegister ? h('a.btn.btn-outline.btn-wide', {href: base + '/register'}, 'Register Now') :
              team && team.standing !== 'not_entered' ? h('a.btn.btn-outline.btn-wide', {href: base + '/team'}, 'My team') : null,
            h('p.muted.small', status.key === 'open' ? 'Registration closes ' + when(ed.entry_close) : statusLine(ed, status))))),
      section('Brackets', h('a', {href: base + '/event/bracket'}, 'View bracket'),
        h('div.card.bracket-card',
          h('div.bracket-row',
            h('div', h('strong', 'Round robin'), ' ', badge(state, tone)),
            cancelled ? h('p.bracket-meta', h('span', CANCELLED)) : h('p.bracket-meta', h('span', icon('grid', 'icon'), plural(played.length, 'round')), h('span', icon('user', 'icon'), plural(locked ? ed.field.positions.length : seated.length, 'entrant')),
              h('span', icon('trophy', 'icon'), 'Each pair meets once'))),
          shortDraw(ed) ? h('p.muted', shortDraw(ed)) : null,
          h('ul.schedule', ed.rounds.map(r => {
            const change = moved.filter(s => s.change.round_id === r.round_id).pop();
            return h('li', h('strong', roundLabel(r.round_id)), h('span', dayLong(r.start)), h('small', played.includes(r) ? 'Check-in ' + time(r.checkin.opens_at) + '–' + time(r.checkin.closes_at) : cancelled ? 'Not played' : 'No match'),
              change ? badge('Moved from ' + date(change.change.old_start), 'amber') : null);
          })))),
      locked && standing ? section('Standings', h('a', {href: base + '/event/standings'}, 'View all ' + plural(standing.rows.length, 'standing')),
        standingsTable(standing, team, names, 4))
        : section('Teams', h('a', {href: base + '/teams'}, cancelled ? 'View the seats' : 'View all ' + plural(seated.length, 'team')),
          seated.length ? h('table.table',
            h('thead', h('tr', h('th', {scope: 'col'}, 'Team'), h('th', {scope: 'col'}, 'Members'))),
            h('tbody', seated.map(s => h('tr', h('td', h('span.team-cell', avatar(s.team_id, s.team_name), h('strong', s.team_name))),
              h('td', h('span.members', icon('pair', 'icon'), team && s.team_id === team.team_id && team.seat_entry ? names.pair(team.seat_entry.players) : 'Seat ' + s.seat + ' · ' + (s.status === 'confirmed' ? 'confirmed' : 'awaiting reconfirmation')))))))
            : empty(cancelled ? CANCELLED : 'No teams yet.'))));
  return {title: 'Doubles · ' + ed.title, sidebar: L, body};
}

function standingsTable(st, team, names, limit) {
  const rows = limit ? st.rows.slice(0, limit) : st.rows;
  return h('table.table.standings',
    h('thead', h('tr', h('th.num', {scope: 'col'}, 'Rank'), h('th', {scope: 'col'}, 'Team'), h('th.num', {scope: 'col'}, 'Played'), h('th.num', {scope: 'col'}, 'Won'),
      h('th.num', {scope: 'col'}, 'Lost'), h('th.num', {scope: 'col'}, 'Games'), h('th.num', {scope: 'col'}, '+/−'), h('th.num', {scope: 'col'}, 'Points'))),
    h('tbody', rows.map(r => h('tr' + (team && r.team_id === team.team_id ? '.own' : ''),
      h('td.num.rank', String(r.rank)),
      h('td', h('span.team-cell', avatar(r.team_id, r.name), h('span', h('strong', r.name), team && r.team_id === team.team_id && team.seat_entry ? h('small', names.pair(team.seat_entry.players)) : null))),
      h('td.num', String(r.played)), h('td.num', String(r.won)), h('td.num', String(r.lost)), h('td.num', r.games_won + '–' + r.games_lost),
      h('td.num', (r.game_diff > 0 ? '+' : r.game_diff < 0 ? '−' : '') + Math.abs(r.game_diff)), h('td.num.points', String(r.points))))));
}

export async function bracket(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team} = L;
  const base = '/league/' + id;
  const locked = ed.field && ed.field.status === 'locked';
  const crumbs = h('span.crumbs', h('a', {href: base + '/event'}, 'Doubles'), h('span', '/'), h('span', 'Round robin'));
  if (!locked) {
    return {title: 'Bracket · ' + ed.title, sidebar: L, body: h('div.event-page', header(base, 'bracket', crumbs), h('div.event-body',
      ed.field ? empty(CANCELLED) :
        empty('The draw is made when the field locks after entry closes (' + when(ed.entry_close) + '). Each pair of teams then meets once over ' + plural(ed.rounds.length, 'round') + '.')))};
  }
  const st = L.standings;
  const pos = ed.field.positions;
  const cell = (a, b) => {
    if (a === b) return h('td.rr-self', {'aria-label': 'Same team'});
    const m = ed.matches.find(x => (x.home_team === a && x.away_team === b) || (x.home_team === b && x.away_team === a));
    if (!m) return h('td.rr-none', {'aria-label': 'Bye'}, '—');
    if (m.status === 'final') {
      const mine = m.home_team === a ? m.result[0] : m.result[1], theirs = m.home_team === a ? m.result[1] : m.result[0];
      return h('td.rr-cell.' + (mine > theirs ? 'win' : 'loss'), h('a', {href: base + '/event/matches?round=' + m.round_id}, mine + ' - ' + theirs));
    }
    return h('td.rr-cell.' + m.status, h('a', {href: base + '/event/matches?round=' + m.round_id}, MATCH[stateOf(m)]));
  };
  const rec = id2 => {
    const r = st.rows.find(x => x.team_id === id2);
    return r ? h('td.rr-record', h('strong', r.won + ' - ' + r.lost), h('small', r.games_won + ' - ' + r.games_lost)) : h('td');
  };
  const pct = (a, b) => (a + b ? (100 * a / (a + b)).toFixed(2) + '%' : '—');
  const body = h('div.event-page', header(base, 'bracket', crumbs), h('div.event-body',
    h('div.rr-wrap', h('table.rr-grid',
      h('thead', h('tr', h('th'), pos.map(p => h('th', {scope: 'col'}, h('span.rr-seed', String(p.position)), ' ' + p.team_name)), h('th', {scope: 'col'}, 'Record'))),
      h('tbody', pos.map(p => h('tr', h('th', {scope: 'row'}, h('span.rr-seed', String(p.position)), ' ' + p.team_name), pos.map(q => cell(p.team_id, q.team_id)), rec(p.team_id)))))),
    h('p.right', h('a', {href: '/help#glossary'}, 'Table header glossary')),
    h('table.table.rr-table',
      h('thead', h('tr', h('th', {scope: 'col'}), h('th', {scope: 'col'}, 'Team'), h('th', {scope: 'col'}, 'Match count'), h('th', {scope: 'col'}, 'Points'), h('th', {scope: 'col'}, 'Game count'))),
      h('tbody', st.rows.map(r => h('tr' + (team && r.team_id === team.team_id ? '.own' : ''),
        h('td.rank', String(r.rank)),
        h('td', h('span.team-cell', avatar(r.team_id, r.name), h('strong', r.name))),
        h('td', h('strong', r.won + ' - ' + r.lost), h('small.block', pct(r.won, r.lost))),
        h('td', String(r.points)),
        h('td', h('strong', r.games_won + ' - ' + r.games_lost), h('small.block', pct(r.games_won, r.games_lost))))))),
    uncounted(ed)));
  return {title: 'Bracket · ' + ed.title, sidebar: L, body};
}

function uncounted(ed) {
  const text = uncountedMatches(ed.matches);
  return text ? h('p.muted.note', 'Not counted yet: ' + text + '. Only official results count; a disputed match counts for nothing until the desk rules.') : null;
}

export async function standings(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team, names} = L;
  const base = '/league/' + id;
  const st = L.standings;
  const body = h('div.event-page', header(base, 'standings'), h('div.event-body',
    st ? [h('p.count', `Displaying 1 - ${st.rows.length} of ${st.rows.length} teams · ${plural(st.counted_matches, 'official result')} counted`),
      standingsTable(st, team, names), uncounted(ed)]
      : empty(ed.field ? CANCELLED : 'Standings start when the field locks and the first official result is in.')));
  return {title: 'Standings · ' + ed.title, sidebar: L, body};
}

export async function matches(ctx, id) {
  const L = await ctx.league(id);
  const {ed, team} = L;
  const base = '/league/' + id;
  const round = ctx.route.query.round || '';
  const status = ctx.route.query.status || '';
  const locked = ed.field && ed.field.status === 'locked';
  let rows = locked ? ed.matches : [];
  if (round) rows = rows.filter(m => m.round_id === round);
  // "1 of 2 reports in" selects every pending match; the captain's own can also be selected by who has to report.
  if (status) rows = rows.filter(m => m.status === status || stateOf(m) === status);
  const per = 10, pages = Math.max(1, Math.ceil(rows.length / per));
  const page = Math.min(Math.max(1, Number(ctx.route.query.page) || 1), pages);
  const shown = rows.slice((page - 1) * per, page * per);
  const own = team ? team.team_id : null;
  const line = (m, side) => {
    const tid = side === 'home' ? m.home_team : m.away_team;
    const s = m.result ? m.result[side === 'home' ? 0 : 1] : null;
    const won = m.result && s === Math.max(...m.result);
    return h('div.set-line' + (won ? '.won' : ''), h('span.team-cell', avatar(tid, teamName(ed, tid), 'sm'), h('span', teamName(ed, tid)), h('small.muted', side === 'home' ? 'Home' : 'Away')),
      h('span.set-score', s === null ? '–' : String(s)));
  };
  // A round of the schedule that nobody plays (two teams meet only in Round 1) says so instead of blaming the filters.
  const unplayedRound = locked && ed.rounds.some(r => r.round_id === round) && !playedRounds(ed).some(r => r.round_id === round);
  const byes = locked ? ed.field.byes.filter(b => !round || b.round_id === round) : [];
  const body = h('div.event-page', header(base, 'matches'), h('div.event-body',
    h('form.filters', {method: 'get', action: base + '/event/matches'},
      h('label', h('span', 'Round'), h('select', {name: 'round'}, h('option', {value: ''}, 'All rounds'), ed.rounds.map(r => h('option', {value: r.round_id, selected: r.round_id === round}, roundLabel(r.round_id))))),
      h('label', h('span', 'Status'), h('select', {name: 'status'}, h('option', {value: ''}, 'Any status'), Object.entries(MATCH).map(([k, v]) => h('option', {value: k, selected: k === status}, v)))),
      h('button.btn.btn-outline', {type: 'submit'}, 'Apply')),
    !locked ? empty(ed.field ? CANCELLED : 'Matches are published when the field locks (' + when(ed.entry_close) + ').') :
      shown.length ? [h('p.count', `Displaying ${(page - 1) * per + 1} - ${(page - 1) * per + shown.length} of ${plural(rows.length, 'match', 'matches')}`),
        h('ol.set-list', shown.map(m => h('li.set-card' + (own && (m.home_team === own || m.away_team === own) ? '.own' : ''),
          h('div.set-label', h('strong', roundLabel(m.round_id)), h('small', when(m.start))),
          h('div.set-teams', line(m, 'home'), line(m, 'away')),
          h('div.set-status', badge(MATCH[stateOf(m)], TONE[m.status]),
            own && (m.home_team === own || m.away_team === own) ? h('a.btn.btn-outline.btn-small', {href: base + '/match/' + m.round_id}, ['open', 'awaiting_own'].includes(stateOf(m)) ? 'Report score' : 'Match details') : null)))),
        pager(ctx.route, rows.length, page, per)]
        : empty(unplayedRound ? `No match in ${roundLabel(round)}. ${shortDraw(ed)}` : 'No matches with these filters.', h('p', h('a', {href: base + '/event/matches'}, 'Show all matches'))),
    byes.length ? h('p.muted.note', 'Byes: ' + byes.map(b => roundLabel(b.round_id) + ' ' + teamName(ed, b.team_id)).join(' · ')) : null));
  return {title: 'Matches · ' + ed.title, sidebar: L, body};
}
