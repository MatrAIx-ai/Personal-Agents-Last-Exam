// The Timeline, as the reference portal's home page: on the left the month with the days that have services and the
// services of the chosen day; on the right the Activity Timeline, newest first, with each service's time, staff and
// type and, once completed, its care log (checked in and out, the tasks done, the caregiver's note and photos), and
// the documents the agency shared. Needs the view_timeline access; notes and attachments need their own access.
import {el, cardHead, avatar, chip, VISIT_STATUS, CATEGORY, staffName, relativeDay, timeRange, dayLong, dateMonthDay, monthTitle, monthName, monthBounds, shiftMonth,
  addDays, localDate, clock, stamp, plural, repeatsText, repeatsCancelled, moreMenu, showFiles, openDocument} from '../lib.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export default async function timelinePage(ctx) {
  const today = ctx.account.today, access = ctx.account.account.access;
  const day = DATE.test(ctx.query.get('day') || '') ? ctx.query.get('day') : today;
  const ym = /^\d{4}-\d{2}$/.test(ctx.query.get('month') || '') ? ctx.query.get('month') : day.slice(0, 7);
  // The activity window: the 14 days on each side of today, then four weeks at a time further back.
  const page = Math.max(0, Math.min(40, Number(ctx.query.get('earlier')) || 0));
  const to = page === 0 ? addDays(today, 14) : addDays(today, -15 - 28 * (page - 1)), from = page === 0 ? addDays(today, -14) : addDays(to, -27);
  // The weeks that hold a day of the month, as on the Schedule; the days of the months beside it are marked too.
  const mTo = monthBounds(ym).to, first = ym + '-01', cells = [];
  for (let d = addDays(first, -((new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7)); d <= mTo || cells.length % 7; d = addDays(d, 1)) cells.push(d);
  const [feed, month] = await ctx.read([['porchlight.timeline.list', {from, to}], ['porchlight.visits.list', {from: cells[0], to: cells.at(-1)}]]);
  const link = params => '/timeline?' + new URLSearchParams({...(ym !== day.slice(0, 7) ? {month: ym} : {}), day, ...(page ? {earlier: String(page)} : {}), ...params});

  // Left: the month, every day with a service marked (a cancelled one too, as the reference portal does), and the
  // services of the chosen day.
  const busy = new Set(month.items.map(v => v.local_date));
  const dayVisits = month.items.filter(v => v.local_date === day);
  const canRequest = access.allow_shift_requests && ctx.can('porchlight.change.create');
  const calendar = el('section', {class: 'card month-card', 'aria-label': 'Schedule'},
    cardHead('calendar', 'Schedule'),
    el('div', {class: 'month-box'}, el('div', {class: 'mini-toolbar'},
      el('a', {class: 'btn btn-ghost btn-small', href: '/timeline', 'data-link': true, 'data-testid': 'this-month'}, 'Today'),
      el('strong', {class: 'mini-title', 'data-testid': 'month-title'}, monthTitle(ym)),
      el('span', {class: 'pager', role: 'group', 'aria-label': 'Month'},
        el('a', {class: 'btn btn-quiet', href: link({month: shiftMonth(ym, -1)}), 'data-link': true, 'data-testid': 'prev-month', 'aria-label': 'Previous month: ' + monthName(shiftMonth(ym, -1))}, '‹'),
        el('a', {class: 'btn btn-quiet', href: link({month: shiftMonth(ym, 1)}), 'data-link': true, 'data-testid': 'next-month', 'aria-label': 'Next month: ' + monthName(shiftMonth(ym, 1))}, '›'))),
    el('div', {class: 'mini-cal', role: 'grid', 'aria-label': monthTitle(ym)},
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => el('span', {class: 'mini-dow', 'aria-hidden': 'true'}, d)),
      cells.map(d => el('a', {href: link({day: d, month: d.slice(0, 7)}), 'data-link': true, 'data-date': d, 'aria-label': dayLong(d + 'T12:00:00Z'),
        class: 'mini-day' + (d.slice(0, 7) !== ym ? ' other-month' : '') + (d === today ? ' today' : '') + (d === day ? ' selected' : '') + (busy.has(d) ? ' has-record' : '')}, String(Number(d.slice(8)))))),
    el('div', {class: 'day-head'}, el('strong', {'data-testid': 'chosen-day'}, dateMonthDay(day) + ', ' + day.slice(0, 4)),
      canRequest ? el('a', {href: '/schedule/new?date=' + day, 'data-link': true, class: 'btn btn-primary btn-small', 'data-testid': 'request-new'}, 'Request New Service') : null),
    dayVisits.length ? el('ul', {class: 'day-list', 'data-testid': 'day-services'}, dayVisits.map(v => el('li', {class: 'day-item'},
      el('div', {class: 'tag-line'}, el('span', {class: 'service-tag'}, v.service), v.status !== 'scheduled' ? chip(VISIT_STATUS, v.status) : null),
      el('span', {}, el('strong', {}, dayLong(v.start).replace(/,\s\d{4}$/, '')), ' ', el('span', {class: 'nowrap'}, timeRange(v.start, v.end))),
      v.repeats ? el('em', {class: 'repeats'}, repeatsText(v.repeats) + repeatsCancelled(v.repeats)) : null,
      el('div', {class: 'staff-line'}, el('span', {class: 'day-staff'}, el('strong', {}, 'Staff: '), v.caregiver ? staffName(v.caregiver) : 'No Staff'),
        el('a', {href: '/visits/' + encodeURIComponent(v.id), 'data-link': true, class: 'btn btn-ghost btn-small'}, 'View')))))
      : el('p', {class: 'empty-line'}, 'No services on this day.')));

  // Right: the activity, grouped by date, newest first.
  const groups = [];
  for (const entry of feed.entries) {
    const date = localDate(entry.at), last = groups.at(-1);
    if (last && last.date === date) last.entries.push(entry); else groups.push({date, entries: [entry]});
  }
  const activity = el('section', {class: 'card feed-card', 'aria-label': 'Activity Timeline'},
    cardHead('timeline', 'Activity Timeline', el('span', {class: 'muted'}, dateMonthDay(feed.from) + ' – ' + dateMonthDay(feed.to))),
    groups.length ? el('div', {class: 'feed', 'data-testid': 'activity'}, groups.map(g => el('div', {class: 'entry', 'data-date': g.date},
      el('div', {class: 'entry-date'}, el('strong', {}, dateMonthDay(g.date))),
      el('div', {class: 'entry-items'}, g.entries.map(e => e.kind === 'visit' ? visitEntry(e.visit, today, access) : documentEntry(e.document))))))
      : el('div', {class: 'empty', 'data-testid': 'activity-empty'}, el('h2', {}, 'No activity in these weeks'), el('p', {}, 'Completed services, notes and shared documents appear here.')),
    el('div', {class: 'feed-more'},
      page ? el('a', {href: link({earlier: String(page - 1)}), 'data-link': true, class: 'btn btn-ghost btn-small', 'data-testid': 'later-activity'}, 'Later activity') : null,
      el('a', {href: link({earlier: String(page + 1)}), 'data-link': true, class: 'btn btn-ghost btn-small', 'data-testid': 'earlier-activity'}, 'Earlier activity')));

  return {title: 'Timeline', node: el('section', {class: 'page'}, el('div', {class: 'timeline-grid'}, calendar, activity))};
}

const small = name => el('img', {src: '/img/icons/' + name + '.png', alt: '', width: 14, height: 14, class: 'small-icon'});
function visitEntry(v, today, access) {
  const log = v.care_log, done = log ? log.tasks_done.filter(t => t.done).length : 0;
  const when = v.status === 'scheduled' || v.status === 'awaiting_substitute' ? relativeDay(v.local_date, today) : null;
  return el('article', {class: 'activity activity-visit status-' + v.status, 'data-visit': v.id},
    el('div', {class: 'entry-line'}, small('clock'), el('span', {}, timeRange(v.start, v.end)), when ? el('span', {class: 'soon'}, when) : chip(VISIT_STATUS, v.status)),
    el('div', {class: 'entry-line'}, el('span', {class: 'person'}, avatar(v.caregiver, 'sm'), el('span', {class: 'person-text'}, el('strong', {}, v.caregiver ? staffName(v.caregiver) : 'No Staff'), el('span', {class: 'entry-address'}, small('pin'), v.address))),
      moreMenu('More about this service', [['View Service Details', '/visits/' + encodeURIComponent(v.id)]], 'entry-menu')),
    el('a', {href: '/visits/' + encodeURIComponent(v.id), 'data-link': true, class: 'service-link'}, v.service),
    v.status === 'cancelled' && v.cancel_reason ? el('p', {class: 'muted'}, 'Cancelled by ' + (v.cancelled_by === 'family' ? 'your family' : 'the agency') + ': ' + v.cancel_reason) : null,
    log ? el('div', {class: 'care-log', 'data-testid': 'care-log-' + v.id},
      el('p', {}, el('strong', {}, 'Checked in ' + clock(log.check_in) + ' · out ' + clock(log.check_out)), el('span', {class: 'muted'}, ' · ' + done + ' of ' + log.tasks_done.length + ' tasks done')),
      el('ul', {class: 'task-checks'}, log.tasks_done.map(t => el('li', {class: t.done ? 'is-done' : 'not-done'}, el('span', {'aria-hidden': 'true'}, t.done ? '✓' : '–'), t.name + (t.done ? '' : ' (not done)')))),
      log.note ? noteBlock(log.note) : null) : null);
}
export function noteBlock(note, {photos = true} = {}) {
  return el('div', {class: 'care-note'},
    el('p', {class: 'quote'}, '“' + note.text + '”', el('small', {class: 'muted block'}, staffName(note.caregiver) + ', ' + stamp(note.created_at))),
    photos ? files(note) : null,
    note.attachments_hidden ? el('p', {class: 'muted'}, plural(note.attachments_hidden, 'photo') + ' not shown: the agency has not given you access to attachments.') : null);
}
// The note's photos (and any other file), drawn at once and filled in when the App returns their bytes.
function files(note) {
  if (!note.attachments.length) return null;
  const box = el('div', {class: 'photos', 'data-note': note.id}, note.attachments.map(a => a.mime_type.startsWith('image/')
    ? el('button', {type: 'button', class: 'photo', 'data-asset': a.asset_id, 'data-title': a.title, disabled: true, 'aria-label': 'View photo: ' + a.title},
      el('img', {alt: a.title, width: 240, height: 160}), el('span', {}, a.title))
    : el('button', {type: 'button', class: 'doc-link', 'data-asset': a.asset_id, disabled: true}, el('span', {class: 'doc-icon', 'aria-hidden': 'true'}, 'PDF'), a.title)));
  showFiles('porchlight.note.get', note.id, box);
  return box;
}
function documentEntry(d) {
  return el('article', {class: 'activity activity-document', 'data-document': d.id},
    el('div', {class: 'entry-line'}, small('clock'), el('span', {}, 'Document shared · ' + clock(d.created_at)), el('span', {class: 'chip chip-grey'}, CATEGORY[d.category] || d.category)),
    el('button', {type: 'button', class: 'doc-link', 'data-testid': 'doc-' + d.id, onclick: event => openDocument(d.id, event.currentTarget)},
      el('span', {class: 'doc-icon', 'aria-hidden': 'true'}, 'PDF'), d.title, el('small', {class: 'muted'}, ' · ' + Math.max(1, Math.round(d.size_bytes / 1024)) + ' KB')));
}
