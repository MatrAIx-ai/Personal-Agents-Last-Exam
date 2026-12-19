// My agenda: the account's own presentations and what it starred, day by day; what a program
// revision moved or withdrew until it is acknowledged; the calendar export; the hub's notices.
import {el, add, plural, download, formDialog} from '../dom.js';
import * as T from '../time.js';
import {tag, starButton, zoneSwitch, zoneNote, paperHref, sessionHref, slotLine, emptyNote} from '../parts.js';

function changeItem(ctx, change) {
  const paper = el('a', {href: paperHref(ctx, change.paper_id)}, `Paper ${change.number}`);
  return el('li', {class: `change ${change.kind}`, 'data-paper-id': change.paper_id},
    change.own ? [tag('Your presentation', 'own'), ' '] : null, paper, ', ', change.title, ': ',
    change.kind === 'withdrawn'
      ? ['withdrawn in revision ', change.changed_in_revision, change.from ? ['. It was in ', slotLine(ctx, change.from), '.'] : '.']
      : ['moved in revision ', change.changed_in_revision, ' from ', change.from ? slotLine(ctx, change.from) : 'no slot', ' to ', change.to ? slotLine(ctx, change.to) : 'no slot', '.']);
}

function entryCard(ctx, entry, starredSessions) {
  const own = entry.kind === 'own_presentation';
  const item = entry.items[0];
  const heading = own
    ? el('a', {href: paperHref(ctx, item.paper_id)}, entry.title)
    : el('a', {href: sessionHref(ctx, entry.slot)}, entry.title);
  const card = el('article', {class: `entry ${own ? 'own' : 'starred'}${entry.status === 'moved' ? ' is-moved' : ''}`, 'data-entry-key': entry.key},
    el('div', {class: 'entry-time'}, el('span', {class: 'time-start'}, T.clock(T.pick(entry.slot, 'start', ctx.zone))), el('span', {class: 'time-end'}, `to ${T.clock(T.pick(entry.slot, 'end', ctx.zone))}`)),
    el('div', {class: 'entry-body'},
      el('div', {class: 'entry-top'}, own ? tag('You present', 'own') : tag('Starred', 'starred'),
        entry.status === 'moved' ? tag(`Changed in revision ${entry.changed_in_revision}`, 'moved') : null,
        own ? null : starButton(ctx, {type: 'session', id: entry.slot.session_id, starred: starredSessions.has(entry.slot.session_id), name: `the session ${entry.title}`})),
      el('h3', {class: 'entry-title'}, heading),
      el('p', {class: 'entry-where'}, own ? [el('a', {href: sessionHref(ctx, entry.slot)}, entry.slot.session_title), ' · '] : null, entry.slot.room,
        entry.slot.board ? [' · ', el('span', {class: 'board'}, 'board ', entry.slot.board)] : null,
        own && item ? [' · ', `Paper ${item.number}`] : null),
      entry.previous ? el('p', {class: 'entry-was'}, 'Before: ', slotLine(ctx, entry.previous)) : null));
  if (!own) {
    const body = card.querySelector('.entry-body');
    if (entry.items.length) {
      add(body, el('ul', {class: 'entry-items'}, entry.items.map(it => el('li', {'data-paper-id': it.paper_id, class: it.status === 'moved' ? 'is-moved' : null},
        el('span', {class: 'board'}, it.board ? `Board ${it.board}` : 'Talk'),
        el('span', {class: 'item-main'}, el('a', {href: paperHref(ctx, it.paper_id)}, it.title), el('span', {class: 'pres-meta'}, `Paper ${it.number}`),
          it.status === 'moved' ? el('span', {class: 'pres-meta'}, tag(`Moved in revision ${it.changed_in_revision}`, 'moved'), it.previous ? [' from ', slotLine(ctx, it.previous)] : null) : null),
        starButton(ctx, {type: 'paper', id: it.paper_id, starred: true, name: `paper ${it.number}`})))));
    } else {
      add(body, el('p', {class: 'muted'}, 'You starred the whole session, and no single paper in it.'));
    }
  }
  return card;
}

export async function render(ctx, view) {
  const {edition, zone, params, account} = ctx;
  const title = `My agenda, ${edition.name}`;
  const grouping = ['session', 'paper'].includes(params.get('export')) ? params.get('export') : null;
  const since = Number(params.get('since'));
  const sinceRevision = Number.isInteger(since) && since >= 1 && since < edition.revision ? since : null;
  const [agenda, program, notices, exported] = await Promise.all([
    ctx.read('agenda.get', {edition_id: edition.id}),
    ctx.read('program.search', {edition_id: edition.id, limit: 1}),
    ctx.read('notices.list'),
    grouping ? ctx.read('agenda.export_ics', {edition_id: edition.id, grouping, ...(sinceRevision ? {since_revision: sinceRevision} : {})}) : null,
  ]);
  const starredSessions = new Set(program.sessions.filter(s => s.starred).map(s => s.id));

  add(view, el('h1', {}, 'My agenda'),
    el('p', {class: 'lede'}, `${edition.name} · ${account.attendee.name} · ${plural(agenda.entries.length, 'entry', 'entries')}`));
  const primary = el('div', {class: 'primary'}), side = el('aside', {class: 'side', 'aria-label': 'Export and notices'});
  add(view, el('div', {class: 'columns'}, primary, side));
  add(primary, el('div', {class: 'controls'}, zoneSwitch(ctx)));

  if (agenda.changes.length) {
    const allowed = ctx.can('agenda.acknowledge');
    const version = ctx.version;
    add(primary, el('section', {class: 'notice changes-box', 'data-unacknowledged': agenda.changes.length},
      el('h2', {}, `${plural(agenda.changes.length, 'change')} since revision ${agenda.acknowledged_revision}`),
      el('p', {}, `The program is at revision ${agenda.revision}. These changes touch your agenda and stay flagged until you acknowledge them.`),
      el('ul', {class: 'changes'}, agenda.changes.map(c => changeItem(ctx, c))),
      el('p', {}, el('button', {type: 'button', class: 'button primary', 'data-action': 'acknowledge', disabled: !allowed,
        title: allowed ? null : 'The current policy does not allow acknowledging changes.',
        onclick: () => formDialog({
          title: 'Acknowledge these changes?', submitLabel: 'Acknowledge',
          build: fields => { add(fields, el('p', {}, `Every change up to revision ${agenda.revision} stops being flagged on your agenda. This cannot be undone.`)); },
          submit: async () => { await ctx.submit('agenda.acknowledge', {edition_id: edition.id}, version); await ctx.after(`Acknowledged the changes up to revision ${agenda.revision}.`); },
        })}, 'Acknowledge these changes'))));
  }
  if (agenda.withdrawn_stars.length) {
    add(primary, el('section', {class: 'notice withdrawn-box'}, el('h2', {}, 'Starred papers that were withdrawn'),
      el('ul', {class: 'changes'}, agenda.withdrawn_stars.map(w => el('li', {'data-paper-id': w.paper_id},
        el('a', {href: paperHref(ctx, w.paper_id)}, `Paper ${w.number}`), ', ', w.title, `: withdrawn in revision ${w.withdrawn_in_revision}. `,
        starButton(ctx, {type: 'paper', id: w.paper_id, starred: true, name: `paper ${w.number}`}))))));
  }

  if (!agenda.entries.length) {
    add(primary, emptyNote('Your agenda is empty', 'Star a session or a paper in the schedule and it appears here. Papers you present are added by the hub.'),
      el('p', {}, el('a', {class: 'button primary', href: ctx.href('/program')}, 'Open the schedule')));
  }
  const byDay = new Map();
  for (const entry of [...agenda.entries].sort((a, b) => a.slot.start.localeCompare(b.slot.start))) {
    const d = T.dayKey(entry.slot.start_local);
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(entry);
  }
  for (const [d, entries] of byDay) {
    add(primary, el('section', {class: 'day', 'aria-label': T.dayLong(d), 'data-day': d},
      el('h2', {class: 'day-heading'}, T.dayShort(d).toUpperCase()),
      entries.map(entry => entryCard(ctx, entry, starredSessions))));
  }
  if (agenda.entries.length) add(primary, el('p', {class: 'muted zone-note'}, `Times are in ${zoneNote(ctx, agenda.entries[0].slot.start_local)}. Days follow the conference calendar.`));

  // Calendar export. The choice is in the address, so the same link gives the same files.
  const pickSession = el('input', {type: 'radio', name: 'grouping', value: 'session', id: 'by-session', checked: grouping !== 'paper'});
  const pickPaper = el('input', {type: 'radio', name: 'grouping', value: 'paper', id: 'by-paper', checked: grouping === 'paper'});
  const sinceSelect = el('select', {id: 'since', name: 'since'}, el('option', {value: ''}, 'Every entry'),
    Array.from({length: Math.max(0, edition.revision - 1)}, (_, i) => i + 1).map(n => el('option', {value: n, selected: sinceRevision === n}, `Only what changed after revision ${n}`)));
  const exportBox = el('section', {class: 'side-box export-box'}, el('h2', {}, 'Export to a calendar'),
    el('p', {}, 'Each entry becomes one calendar file in UTC. Importing a file again updates the same event instead of adding a second one.'),
    el('form', {class: 'export-form', onsubmit: event => { event.preventDefault(); ctx.go(ctx.here({export: pickPaper.checked ? 'paper' : 'session', since: sinceSelect.value || null})); }},
      el('fieldset', {}, el('legend', {}, 'One event for'),
        el('label', {class: 'check', for: 'by-session'}, pickSession, ' each agenda entry'),
        el('label', {class: 'check', for: 'by-paper'}, pickPaper, ' each paper')),
      el('label', {class: 'field', for: 'since'}, el('span', {}, 'Include'), sinceSelect),
      el('button', {type: 'submit', class: 'button primary'}, 'Prepare the files')));
  if (exported) {
    const files = exported.calendars;
    add(exportBox, el('div', {class: 'export-result', 'data-grouping': exported.grouping, 'data-count': files.length},
      el('h3', {}, `${plural(files.length, 'file')} at revision ${exported.revision}`),
      files.length ? el('ul', {class: 'export-list'}, files.map(c => el('li', {'data-key': c.key},
        el('span', {class: 'export-summary'}, c.summary),
        el('span', {class: 'pres-meta'}, `${T.instant(c.start, {mode: 'utc'})} UTC · ${c.location}`, c.status === 'cancelled' ? [' · ', tag('Cancelled', 'withdrawn')] : null, sinceRevision && c.changed ? [' · ', tag(`Changed after revision ${sinceRevision}`, 'moved')] : null),
        el('button', {type: 'button', class: 'button', onclick: () => download(`${edition.id}-${c.key.replace(/[^A-Za-z0-9]+/g, '-')}.ics`, 'text/calendar', c.text)}, 'Download .ics'))))
        : el('p', {class: 'muted'}, sinceRevision ? `Nothing on your agenda changed after revision ${sinceRevision}.` : 'There is nothing to export yet.'),
      el('p', {}, el('a', {href: ctx.here({export: null, since: null})}, 'Close the export'))));
  }
  add(side, exportBox);

  const recent = [...notices.notices].reverse().slice(0, 12);
  add(side, el('section', {class: 'side-box notices'}, el('h2', {}, 'Notices from the hub'),
    recent.length ? el('ul', {class: 'news'}, recent.map(n => el('li', {'data-notice-id': n.id},
      el('p', {class: 'news-date'}, T.instant(n.at, zone)),
      el('p', {}, n.text, n.ref_type === 'paper' ? [' ', el('a', {href: paperHref(ctx, n.ref_id)}, 'Open the paper')] : null))))
      : el('p', {class: 'muted'}, 'The hub has sent this account no notice.')));
  return title;
}
