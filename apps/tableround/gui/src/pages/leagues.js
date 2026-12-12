// "/" Find a league: every edition of the Lantern Table doubles league, laid out like start.gg's tournament search.

import {read} from '../bridge.js';
import {h, icon, tile, badge, empty, pager} from '../ui.js';
import {day, span, roundLabel, plural, left} from '../format.js';
import {VENUE, leagueMark} from '../brand.js';

const PER = 8;

function status(ed, asOf) {
  const first = ed.rounds[0].start, last = ed.rounds[ed.rounds.length - 1].start;
  if (ed.phase === 'cancelled') return 'Cancelled • ' + day(first);
  if (Date.parse(asOf) < Date.parse(first)) return 'Upcoming • ' + day(first);
  const next = ed.rounds.find(r => Date.parse(r.start) > Date.parse(asOf));
  if (next) return 'In progress • ' + roundLabel(next.round_id) + ' on ' + day(next.start);
  return 'Completed • ' + span(first, last);
}

function tag(ed, asOf, winner) {
  if (ed.phase === 'cancelled') return badge('Cancelled', 'neutral');
  if (winner) return badge('1st place: ' + winner, 'gold');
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
  const winners = {};
  if (past) {
    await Promise.all(shown.filter(ed => ed.field_status === 'locked').map(async ed => {
      const st = (await read('standings.get', {edition_id: ed.edition_id})).standings;
      if (st.rows.length && st.counted_matches) winners[ed.edition_id] = st.rows[0].name;
    }));
  }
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
        const first = ed.rounds[0].start;
        const href = '/league/' + ed.edition_id;
        return h('li.result-card',
          h('a.result-image', {href, tabindex: '-1', 'aria-hidden': 'true'}, tile(leagueMark(first))),
          h('div.result-main',
            h('h2.result-title', h('a', {href}, ed.title)),
            h('p.result-status', status(ed, res.as_of)),
            h('p.result-game', 'Doubles · round robin, best of three'),
            h('p.result-meta', icon('pin'), VENUE.city.replace(/ \d+$/, '')),
            h('p.result-meta', icon('user'), ed.phase === 'open'
              ? `${ed.seats_taken} of ${ed.capacity} seats taken` + (ed.waitlist_length ? ' · ' + plural(ed.waitlist_length, 'team') + ' waiting' : '')
              : plural(ed.seats_taken || 0, 'team'))),
          h('div.result-tag', tag(ed, res.as_of, winners[ed.edition_id])));
      })) : empty(q ? `No ${past ? 'past ' : ''}leagues match “${q}”.` : past ? 'No past leagues yet.' : 'No upcoming leagues right now.',
        h('p', h('a', {href: past ? '/' : '/?when=past'}, past ? 'See upcoming leagues' : 'See past leagues'))),
      rows.length > PER ? pager(ctx.route, rows.length, page, PER) : null));
  return {title: past ? 'Past leagues' : 'Leagues', body};
}
