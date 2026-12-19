// Schedule. Three views of one program:
//   /program            the whole edition, one column per day (time headings, then the sessions that start then)
//   /program?day=       one day: a time grid, the event filters, then one card per session with its papers
//   /program?q=         search across the edition
// Every view offers the days, the clock, earlier revisions and what the latest revision changed.
import {el, add, plural} from '../dom.js';
import * as T from '../time.js';
import {KIND, KIND_SHORT, TYPE, FORMAT, WITHDRAWN_STAR, tag, starButton, zoneSwitch, zoneNote, paperHref, slotLine, emptyNote} from '../parts.js';
import {posterThumb} from '../thumb.js';
import {ApiError} from '../api.js';

const PAGE = 50, PREVIEW = 3, SLOT = 30;
const list = value => (value ? value.split('~').filter(Boolean) : []);
const minutes = iso => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
const count = s => plural(s.presentations, s.kind === 'poster' ? 'poster' : 'presentation');
const thumbOf = row => posterThumb({id: row.paper_id, number: row.number, title: row.title, track: row.track, type: row.type}, {label: false});

async function presentations(ctx, base, day) {
  const rows = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    const out = await ctx.read('program.search', {...base, ...(day ? {day} : {}), limit: 100, offset});
    rows.push(...out.presentations);
    if (rows.length >= out.total || !out.presentations.length) break;
  }
  return rows;
}

// The event-type and room filters of a view. Both are kept in the address.
function filters(ctx, sessions) {
  const {params} = ctx;
  const kinds = [...new Set(sessions.map(s => s.kind))], rooms = [...new Set(sessions.map(s => s.room))].sort();
  const hiddenKinds = new Set(list(params.get('hide')).filter(k => kinds.includes(k)));
  const hiddenRooms = new Set(list(params.get('hideroom')).filter(r => rooms.includes(r)));
  const flip = (set, value) => { const next = new Set(set); if (next.has(value)) next.delete(value); else next.add(value); return [...next].join('~') || null; };
  const chip = (label, on, href, cls) => el('button', {type: 'button', class: 'chip ' + cls, 'aria-pressed': String(on), onclick: () => ctx.go(href)}, label);
  const any = hiddenKinds.size || hiddenRooms.size;
  const box = (cls, heading) => el('section', {class: cls, 'aria-label': 'Filters'},
    el('div', {class: 'filter-row', role: 'group', 'aria-label': 'Filter events'}, el(heading, {class: 'label'}, 'Filter events'),
      kinds.map(k => chip(KIND_SHORT[k] || k, !hiddenKinds.has(k), ctx.here({hide: flip(hiddenKinds, k)}), 'kind-' + k))),
    el('div', {class: 'filter-row', role: 'group', 'aria-label': 'Filter rooms'}, el(heading, {class: 'label'}, 'Filter rooms'),
      rooms.map(r => chip(r, !hiddenRooms.has(r), ctx.here({hideroom: flip(hiddenRooms, r)}), 'room'))),
    el('div', {class: 'filter-actions'},
      el('button', {type: 'button', class: 'button small', disabled: !any, onclick: () => ctx.go(ctx.here({hide: null, hideroom: null}))}, 'Select all'),
      el('button', {type: 'button', class: 'button small', disabled: hiddenKinds.size === kinds.length, onclick: () => ctx.go(ctx.here({hide: kinds.join('~')}))}, 'Clear all')));
  return {box, visible: sessions.filter(s => !hiddenKinds.has(s.kind) && !hiddenRooms.has(s.room))};
}

function paperRow(ctx, row, {presenter, thumb}) {
  const talk = row.format === 'talk';
  return el('li', {class: 'pres', 'data-paper-id': row.paper_id},
    thumb ? el('a', {class: 'pres-thumb', href: paperHref(ctx, row.paper_id), tabindex: '-1', 'aria-hidden': 'true'}, thumbOf(row)) : null,
    el('div', {class: 'pres-main'},
      el('a', {class: 'pres-title', href: paperHref(ctx, row.paper_id)}, row.title),
      el('span', {class: 'pres-meta'}, [`Paper ${row.number}`, row.track, presenter ? `Presented by ${presenter}` : null].filter(Boolean).join(' · '))),
    el('span', {class: 'pres-slot'}, talk ? T.slotTimes(row.slot, ctx.zone) : row.slot.board ? `Board ${row.slot.board}` : FORMAT[row.format]),
    starButton(ctx, {type: 'paper', id: row.paper_id, starred: row.starred, name: `paper ${row.number}`}));
}

// One session of a day: what it is, when, and its papers (the first few until it is opened).
function sessionCard(ctx, session, {open, rows, presenters}) {
  const {zone} = ctx;
  const status = session.status === 'live' ? tag('Happening now', 'live') : session.status === 'past' ? tag('Ended', 'past') : null;
  const mine = rows.filter(r => r.slot && r.slot.session_id === session.id);
  const shown = open ? mine : mine.slice(0, PREVIEW);
  const card = el('section', {class: `card session kind-${session.kind}${open ? ' is-open' : ''}`, 'data-session-id': session.id, 'aria-label': session.title},
    el('div', {class: 'session-top'},
      el('div', {class: 'session-what'}, el('p', {class: 'session-tags'}, tag(KIND[session.kind] || session.kind, session.kind), status),
        el('h2', {class: 'session-title'}, el('a', {href: ctx.here({open: open ? null : session.id}), 'aria-expanded': String(open)}, session.title))),
      el('p', {class: 'session-where'}, el('span', {class: 'time-pill'}, T.slotTimes(session, zone)), ' ', el('span', {class: 'room-pill'}, session.room)),
      starButton(ctx, {type: 'session', id: session.id, starred: session.starred, name: session.title})),
    el('p', {class: 'session-count'}, mine.length ? `${count(session)} in this session` : 'No presentation is scheduled in this session.'));
  if (!mine.length) return card;
  add(card, el('ol', {class: 'pres-list' + (open ? ' full' : '')}, shown.map(row => paperRow(ctx, row, {presenter: presenters?.get(row.presentation_id), thumb: open}))));
  if (mine.length > PREVIEW) {
    add(card, el('p', {class: 'session-more'}, el('a', {class: 'button wide', href: ctx.here({open: open ? null : session.id})},
      open ? `Show the first ${PREVIEW} only` : `Show ${mine.length - PREVIEW} more ${session.kind === 'poster' ? 'posters' : 'presentations'}`)));
  }
  return card;
}

// A day's sessions by the clock: half-hour rows, sessions that overlap side by side.
function timeGrid(ctx, sessions) {
  const {zone} = ctx;
  const spans = sessions.map(s => ({s, from: minutes(T.pick(s, 'start', zone)), to: Math.max(minutes(T.pick(s, 'end', zone)), minutes(T.pick(s, 'start', zone)) + SLOT)}))
    .map(x => (T.dayKey(T.pick(x.s, 'end', zone)) > T.dayKey(T.pick(x.s, 'start', zone)) ? {...x, to: 24 * 60} : x)).sort((a, b) => a.from - b.from);
  const first = Math.max(0, Math.floor(Math.min(...spans.map(x => x.from)) / 60) - 1), last = Math.min(24, Math.ceil(Math.max(...spans.map(x => x.to)) / 60) + 1);
  const lanes = [];
  for (const x of spans) {
    let lane = lanes.findIndex(end => end <= x.from);
    if (lane < 0) { lane = lanes.length; lanes.push(0); }
    lanes[lane] = x.to; x.lane = lane;
  }
  const line = m => Math.floor((m - first * 60) / SLOT) + 1;
  const grid = el('nav', {class: 'time-grid', 'aria-label': 'Sessions by time'});
  grid.style.gridTemplateRows = `repeat(${(last - first) * 60 / SLOT}, 20px)`;
  grid.style.gridTemplateColumns = `76px repeat(${lanes.length}, minmax(0, 1fr))`;
  for (let h = first; h < last; h += 1) {
    const label = el('span', {class: 'hour', 'aria-hidden': 'true'}, T.clock(`2000-01-01T${String(h).padStart(2, '0')}:00:00`));
    label.style.gridRow = `${line(h * 60)} / span 2`;
    add(grid, label);
  }
  for (const {s, from, to, lane} of spans) {
    const block = el('a', {class: `grid-event kind-${s.kind}`, href: ctx.here({open: s.id}), 'data-session-id': s.id},
      el('strong', {}, T.slotTimes(s, zone)), el('span', {}, `${s.title} — ${s.room}`));
    block.style.gridRow = `${line(from)} / ${Math.max(line(to), line(from) + 1)}`;
    block.style.gridColumn = String(lane + 2);
    add(grid, block);
  }
  return grid;
}

// The whole edition: a column for each day that has a session.
function week(ctx, byDay, rows) {
  const {zone} = ctx;
  return el('div', {class: 'week'}, [...byDay].filter(([, sessions]) => sessions.length).map(([day, sessions]) => {
    const column = el('section', {class: 'day-col', 'data-day': day, 'aria-label': T.dayLong(day)},
      el('h2', {class: 'col-heading'}, el('a', {href: ctx.here({day, open: null})}, T.dayShort(day).toUpperCase())));
    const starts = new Map();
    for (const s of sessions) { const key = T.pick(s, 'start', zone); if (!starts.has(key)) starts.set(key, []); starts.get(key).push(s); }
    for (const [start, group] of starts) {
      add(column, el('p', {class: 'time-head'}, T.clock(start)));
      for (const s of group) {
        const mine = rows ? rows.filter(r => r.slot && r.slot.session_id === s.id) : [];
        add(column, el('article', {class: `event kind-${s.kind}`, 'data-session-id': s.id},
          el('div', {class: 'event-top'}, el('span', {class: 'event-kind'}, `${KIND[s.kind] || s.kind}:`),
            starButton(ctx, {type: 'session', id: s.id, starred: s.starred, name: s.title})),
          el('a', {class: 'event-title', href: ctx.here({day, open: s.id})}, s.title),
          el('span', {class: 'event-room'}, `${s.room} · ${count(s)}`),
          el('span', {class: 'event-ends'}, `(ends ${T.clock(T.pick(s, 'end', zone))})`),
          rows ? el('ul', {class: 'event-items'}, mine.map(r => el('li', {'data-paper-id': r.paper_id},
            el('a', {href: paperHref(ctx, r.paper_id)}, r.title), el('span', {class: 'pres-meta'}, `Paper ${r.number}${r.slot.board ? ` · board ${r.slot.board}` : ''}`)))) : null));
      }
    }
    return column;
  }));
}

function resultRow(ctx, row) {
  return el('li', {class: 'pres result', 'data-paper-id': row.paper_id},
    el('a', {class: 'pres-thumb', href: paperHref(ctx, row.paper_id), tabindex: '-1', 'aria-hidden': 'true'}, thumbOf(row)),
    el('div', {class: 'pres-main'},
      el('a', {class: 'pres-title', href: paperHref(ctx, row.paper_id)}, row.title),
      el('span', {class: 'pres-meta'}, `Paper ${row.number} · ${row.track} · ${TYPE[row.type] || row.type}${row.format === 'talk' ? ', talk' : ''}`),
      row.status === 'withdrawn' ? el('span', {class: 'pres-meta'}, tag('Withdrawn', 'withdrawn')) : el('span', {class: 'pres-meta'}, slotLine(ctx, row.slot))),
    starButton(ctx, {type: 'paper', id: row.paper_id, starred: row.starred, name: `paper ${row.number}`, blocked: row.status === 'withdrawn' ? WITHDRAWN_STAR : null}));
}

// The published revisions, and what the latest one changed.
async function revisions(ctx, revision) {
  const {edition, zone, params} = ctx;
  const line = el('p', {class: 'revision-line'}, el('strong', {}, `Program revision ${edition.revision}`), ` · published ${T.instant(edition.revision_published_at, zone)}`);
  const box = el('div', {class: 'revision-box'}, line);
  if (edition.revision <= 1) return box;
  const showChanges = params.get('changes') === '1';
  add(line, ' · ', el('a', {href: ctx.here({changes: showChanges ? null : 1}), 'aria-expanded': String(showChanges)}, showChanges ? 'Hide what changed' : `What revision ${edition.revision} changed`),
    el('span', {class: 'revision-links'}, ' · Read the program as of: ',
      Array.from({length: edition.revision}, (_, i) => edition.revision - i).map((n, i) => [i ? ', ' : null,
        el('a', {href: ctx.here({rev: n === edition.revision ? null : n}), 'aria-current': (revision || edition.revision) === n ? 'true' : null}, n === edition.revision ? `revision ${n} (current)` : `revision ${n}`)])));
  if (showChanges) {
    const diff = await ctx.read('program.changes', {edition_id: edition.id, from_revision: edition.revision - 1});
    const items = [
      ...diff.revisions.filter(r => r.note).map(r => el('li', {class: 'change note'}, `Revision ${r.number}: ${r.note}`)),
      ...diff.moves.map(m => el('li', {class: 'change moved'}, el('a', {href: paperHref(ctx, m.paper_id)}, `Paper ${m.number}`), ' moved from ',
        m.from ? `${m.from.session_title}${m.from.board ? ', board ' + m.from.board : ''}` : 'no slot', ' to ', m.to ? `${m.to.session_title}${m.to.board ? ', board ' + m.to.board : ''}` : 'no slot', '.')),
      ...(diff.withdrawals || []).map(w => el('li', {class: 'change withdrawn'}, el('a', {href: paperHref(ctx, w.paper_id)}, `Paper ${w.number}`), ' was withdrawn.')),
    ];
    add(box, items.length ? el('ul', {class: 'changes'}, items) : el('p', {class: 'muted'}, 'This revision moved nothing and withdrew nothing.'));
  }
  return box;
}

export async function render(ctx, view) {
  const {edition, zone, params} = ctx;
  const asked = Number(params.get('rev'));
  const revision = Number.isInteger(asked) && asked >= 1 && asked !== edition.revision ? asked : null;
  const base = revision ? {edition_id: edition.id, revision} : {edition_id: edition.id};
  const q = (params.get('q') || '').trim().slice(0, 200);
  const title = `${edition.name} schedule`;

  let all;
  const announcements = ctx.read('announcements.list', {edition_id: edition.id});
  announcements.catch(() => {});   // read again below; this only keeps an early failure from going unhandled
  try {
    all = await ctx.read('program.search', {...base, limit: 1});
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'unknown_revision') throw e;
    add(view, el('h1', {}, title), el('div', {class: 'notice warn', role: 'alert', 'data-code': e.code}, el('p', {}, e.message),
      el('p', {}, el('a', {href: ctx.here({rev: null})}, `Show the current program (revision ${edition.revision})`))));
    return title;
  }

  // Days of the edition, with every day that has a session.
  const byDay = new Map(T.days(edition.starts_on, edition.ends_on).map(d => [d, []]));
  for (const s of all.sessions) { const d = T.dayKey(s.start_local); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(s); }
  const dayKeys = [...byDay.keys()].sort();
  const day = !q && byDay.has(params.get('day')) ? params.get('day') : null;

  const pills = el('nav', {class: 'day-strip', 'aria-label': 'Days'},
    el('a', {href: ctx.here({day: null, open: null, q: null, offset: null}), class: 'day-tab all', 'aria-current': !q && !day ? 'page' : null}, 'Full schedule'),
    dayKeys.map(d => el('a', {href: ctx.here({day: d, open: null, q: null, offset: null}), class: 'day-tab', 'data-day': d, 'aria-current': d === day ? 'page' : null,
      title: byDay.get(d).length ? plural(byDay.get(d).length, 'session') : 'No sessions'}, T.dayShort(d))));
  const detail = !day && !q && params.get('detail') === '1';
  const detailButton = day || q ? el('span', {}) : el('button', {type: 'button', class: 'button small', id: 'detail', 'aria-pressed': String(detail),
    onclick: () => ctx.go(ctx.here({detail: detail ? null : 1}))}, detail ? 'Hide detail' : 'Show detail');
  const old = revision ? el('div', {class: 'notice warn', 'data-revision': revision},
    el('p', {}, `You are reading revision ${revision} of the program. The current revision is ${edition.revision}. `, el('a', {href: ctx.here({rev: null})}, 'Back to the current program'))) : null;
  const top = heading => add(view, heading, el('div', {class: 'controls'}, detailButton, pills, zoneSwitch(ctx)), old);

  if (q) {
    top(el('h1', {}, title));
    const offset = Math.max(0, Math.floor(Number(params.get('offset')) || 0));
    const found = await ctx.read('program.search', {...base, text: q, limit: PAGE, offset});
    const section = el('section', {class: 'results', 'aria-label': 'Search results', 'data-total': found.total},
      el('h2', {}, `${plural(found.total, 'presentation')} match “${q}”`),
      el('p', {}, el('a', {href: ctx.here({q: null, offset: null})}, 'Clear the search and show the schedule')));
    if (found.sessions.length) {
      add(section, el('h3', {}, plural(found.sessions.length, 'session') + ' with a matching title'),
        el('ul', {class: 'session-hits'}, found.sessions.map(s => el('li', {'data-session-id': s.id}, tag(KIND[s.kind] || s.kind, s.kind), ' ',
          el('a', {href: ctx.here({q: null, offset: null, day: T.dayKey(s.start_local), open: s.id})}, s.title), ` · ${T.slotWhen(s, zone)} · ${s.room}`))));
    }
    if (found.presentations.length) {
      add(section, el('ol', {class: 'pres-list full'}, found.presentations.map(row => resultRow(ctx, row))));
      const last = offset + found.presentations.length;
      add(section, el('nav', {class: 'pager', 'aria-label': 'Result pages'},
        offset > 0 ? el('a', {href: ctx.here({offset: Math.max(0, offset - PAGE) || null}), rel: 'prev'}, 'Previous') : el('span', {class: 'muted'}, 'Previous'),
        el('span', {}, `${offset + 1}–${last} of ${found.total}`),
        last < found.total ? el('a', {href: ctx.here({offset: last}), rel: 'next'}, 'Next') : el('span', {class: 'muted'}, 'Next')));
    } else if (!found.sessions.length) {
      add(section, emptyNote('Nothing matches', 'The search looks at paper numbers, paper titles, author names and session titles of this edition.'));
    }
    add(view, section);
    return title;
  }

  if (day) {
    const sessions = byDay.get(day);
    const {box, visible} = filters(ctx, sessions);
    top(el('p', {class: 'crumbs'}, el('a', {href: ctx.here({day: null, open: null})}, title), ' › ', T.dayShort(day)));
    const stack = el('div', {class: 'day-stack', 'data-day': day});
    add(stack, el('section', {class: 'card day-grid', 'aria-label': 'The day by the clock'},
      el('h1', {class: 'date-banner'}, T.dayLong(day)),
      el('p', {class: 'muted zone-note'}, sessions.length ? `Times are in ${zoneNote(ctx, sessions[0].start_local)}.` : `${edition.name}, ${edition.city}`),
      visible.length ? timeGrid(ctx, visible) : null));
    if (sessions.length) add(stack, box('card filter-box', 'h2'));
    if (!sessions.length) add(stack, emptyNote('Nothing is scheduled on this day', 'Pick another day above.'));
    else if (!visible.length) add(stack, emptyNote('Every session of this day is filtered out', 'Turn an event type or a room back on above.'));
    if (visible.length) {
      const openId = visible.some(s => s.id === params.get('open')) ? params.get('open') : null;
      const [rows, ...details] = await Promise.all([presentations(ctx, base, day),
        ...visible.map(s => ctx.read('sessions.get', revision ? {id: s.id, revision} : {id: s.id}))]);
      const presenters = new Map(details.flatMap(d => d.session.presentations.map(p => [p.presentation_id, p.presenter])));
      add(stack, visible.map(s => sessionCard(ctx, s, {open: s.id === openId, rows, presenters})));
    }
    add(view, stack, await revisions(ctx, revision));
    return `${edition.name} · ${T.dayShort(day)}`;
  }

  // The whole edition.
  const {box, visible} = filters(ctx, all.sessions);
  top(el('h1', {}, title));
  add(view, el('p', {class: 'lede'}, `${T.dateRange(edition.starts_on, edition.ends_on)} · ${edition.venue}, ${edition.city} · times in ${zoneNote(ctx, all.sessions[0]?.start_local)}`));
  if (all.sessions.length) add(view, box('filter-bar', 'span'));
  if (!all.sessions.length) add(view, emptyNote('No program has been published', 'The schedule appears here once the conference publishes it.'));
  else if (!visible.length) add(view, emptyNote('Every session is filtered out', 'Turn an event type or a room back on above.'));
  else {
    const shown = new Map([...byDay].map(([d, sessions]) => [d, sessions.filter(s => visible.includes(s))]));
    add(view, week(ctx, shown, detail ? await presentations(ctx, base, null) : null));
  }
  add(view, await revisions(ctx, revision));
  const news = (await announcements).announcements;
  add(view, el('section', {class: 'announcements', 'aria-label': 'Announcements'}, el('h2', {}, 'Announcements'),
    news.length ? el('ul', {class: 'news'}, news.map(a => el('li', {'data-announcement-id': a.id},
      el('h3', {}, a.title), el('p', {class: 'news-date'}, T.instant(a.published_at, zone), a.kind && a.kind !== 'general' ? [' · ', tag(a.kind === 'policy' ? 'Rule change' : a.kind === 'deadline' ? 'Deadline' : a.kind.replace(/_/g, ' '))] : null),
      el('p', {}, a.body))))
      : el('p', {class: 'muted'}, 'No announcement has been published for this edition.')));
  return title;
}
