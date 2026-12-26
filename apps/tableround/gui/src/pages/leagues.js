// "/" Find a league: every edition of the Lantern Table doubles league, laid out like start.gg's tournament search.

import {read} from '../bridge.js';
import {h, icon, photo, badge, empty, pager} from '../ui.js';
import {day, span, roundLabel, plural, left, finalResult, leagueStatus} from '../format.js';
import {VENUE, leaguePhoto} from '../brand.js';

const PER = 8;

// The card's status line, from the same league status as League Home and the Doubles overview (leagueStatus): a league
// whose rounds have not started is upcoming (its registration state is the tag), then in progress, then completed once
// no match can change its official standings.
function status(ed, asOf, standings, result) {
  const first = ed.rounds[0].start, last = ed.rounds[ed.rounds.length - 1].start;
  const st = leagueStatus(ed, asOf, standings || null, result || null);
  if (st.key === 'cancelled') return 'Cancelled • ' + day(first);
  if (st.key === 'completed') return 'Completed • ' + span(first, last);
  if (st.key === 'in_progress') return 'In progress • ' + (st.next ? roundLabel(st.next.round_id) + ' on ' + day(st.next.start) : 'results not final yet');
  if (Date.parse(asOf) < Date.parse(first)) return 'Upcoming • ' + day(first);
  return st.label + ' • ' + day(first);
}

function tag(ed, asOf, result) {
  if (ed.phase === 'cancelled') return badge('Cancelled', 'neutral');
  if (result) return result.first ? badge('1st place: ' + result.first.name, 'gold') : badge('No official results', 'neutral');
  if (ed.phase === 'open') {
    const soon = left(asOf, ed.entry_close);
    if (ed.seats_free === 0 && ed.seats_held === 0) return badge('Waitlist Open', 'blue');
    if (soon && !soon.includes('day')) return badge('Registration Closes Soon', 'red');
    return badge('Registration Open', 'green');
  }
  if (ed.phase === 'closed') return badge('Registration Closed', 'neutral');
  return null;
}

export async function list(ctx) {
  const {query} = ctx.route;
  const past = query.when === 'past';
  const q = (query.q || '').trim();
  const res = await read('editions.list', {scope: past ? 'past' : 'current'});
  let rows = res.editions;
  if (past) rows = [...rows].reverse();
  if (q) rows = rows.filter(ed => ed.title.toLowerCase().includes(q.toLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const page = Math.min(Math.max(1, Number(query.page) || 1), pages);
  const shown = rows.slice((page - 1) * PER, page * PER);
  // The official standings of every locked league on this page (current or past), read once: its status line and its
  // 1st place come from them.
  const tables = {}, results = {};
  await Promise.all(shown.filter(ed => ed.field_status === 'locked').map(async ed => {
    tables[ed.edition_id] = (await read('standings.get', {edition_id: ed.edition_id})).standings;
    results[ed.edition_id] = finalResult(tables[ed.edition_id]);
  }));
  const chip = (label, href, active) => h('a.chip' + (active ? '.active' : ''), {href, 'aria-current': active ? 'true' : null}, label);
  const keep = when => '/?' + new URLSearchParams({...(when ? {when} : {}), ...(q ? {q} : {})}).toString();
  const body = h('div.search-page',
    h('header.search-hero',
      h('div.search-inner',
        h('h1.sr-only', past ? 'Past leagues at Lantern Table' : 'Find a league at Lantern Table'),
        h('nav.search-tabs', {'aria-label': 'Browse'},
          h('a.active', {href: '/', 'aria-current': 'page'}, 'Leagues'),
          h('a', {href: '/notices'}, 'Notifications'),
          h('a', {href: '/history'}, 'History')),
        h('form.search-bar', {method: 'get', action: '/', role: 'search'},
          past ? h('input', {type: 'hidden', name: 'when', value: 'past'}) : null,
          h('label.search-field', icon('search'), h('span.sr-only', 'Search leagues'),
            h('input', {type: 'search', name: 'q', value: q, placeholder: 'Search any league (e.g. November)', autocomplete: 'off'})),
          h('span.search-place', icon('pin'), VENUE.name + ', ' + VENUE.city.replace(/ \d+$/, '')),
          h('button.btn.btn-primary', {type: 'submit'}, 'Search')))),
    h('div.search-body',
      h('div.chips', {role: 'group', 'aria-label': 'When'},
        chip('Upcoming & current', keep(null), !past),
        chip('Past leagues', keep('past'), past),
        q ? h('a.chip.chip-query', {href: past ? '/?when=past' : '/', 'aria-label': 'Clear search ' + q}, '“' + q + '”', h('span', {'aria-hidden': 'true'}, ' ×')) : null),
      shown.length ? h('ol.result-list', shown.map(ed => {
        const href = '/league/' + ed.edition_id;
        return h('li.result-card',
          h('a.result-image', {href, tabindex: '-1', 'aria-hidden': 'true'}, photo(leaguePhoto(ed))),
          h('div.result-main',
            h('h2.result-title', h('a', {href}, ed.title)),
            h('p.result-status', status(ed, res.as_of, tables[ed.edition_id], results[ed.edition_id])),
            h('p.result-game', 'Doubles · round robin, best of three'),
            h('p.result-meta', icon('pin'), VENUE.city.replace(/ \d+$/, '')),
            h('p.result-meta', icon('user'), ed.phase === 'open'
              ? `${ed.seats_taken} of ${ed.capacity} seats taken` + (ed.waitlist_length ? ' · ' + plural(ed.waitlist_length, 'team') + ' waiting' : '')
              : ed.phase === 'cancelled' ? 'Fewer than two teams confirmed' : plural(ed.seats_taken || 0, 'team'))),
          h('div.result-tag', tag(ed, res.as_of, results[ed.edition_id])));
      })) : empty(q ? `No ${past ? 'past ' : ''}leagues match “${q}”.` : past ? 'No past leagues yet.' : 'No upcoming leagues right now.',
        h('p', h('a', {href: past ? '/' : '/?when=past'}, past ? 'See upcoming leagues' : 'See past leagues'))),
      rows.length > PER ? pager(ctx.route, rows.length, page, PER) : null));
  return {title: past ? 'Past leagues' : 'Leagues', body};
}
