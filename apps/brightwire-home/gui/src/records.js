import {el, box, btn, icon, badge, empty, section, link, count, dataTable} from './ui.js';
import {state, device, deviceName, deviceUrl, room, roomName, member, readable, dateText, words, parameters, eventSentence} from './household.js';

function actorName(entry) {
  const routine = state.routines.find((r) => r.routine_id === entry.actor_id);
  return (
    member(entry.actor_id)?.name ||
    (routine && readable(routine.name)) ||
    {sensor: 'Sensor', fault: 'Device diagnostics', system: 'Brightwire'}[entry.actor_id] ||
    words(entry.actor_kind)
  );
}
export function timeline(entries, limit = 10) {
  if (!entries.length) return empty('clock', 'No activity yet', 'Device changes will appear here.');
  const sorted = [...entries].reverse().sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const list = box('timeline');
  let shown = 0;
  let day = '';
  const more = btn('Show more activity', add, {class: 'more'});
  function add() {
    for (const entry of sorted.slice(shown, shown + limit)) {
      const nextDay = dateText(entry.at, 'day');
      if (day !== nextDay) {
        list.append(el('h3', {class: 'timeline-day'}, nextDay));
        day = nextDay;
      }
      const d = device(entry.device_id);
      list.append(
        box(
          'event',
          el('time', {datetime: entry.at}, dateText(entry.at, 'time')),
          box(
            'event-copy',
            el('strong', {}, eventSentence(entry)),
            el('small', {}, [actorName(entry), d && deviceName(d)].filter(Boolean).join(' · '))
          )
        )
      );
    }
    shown += limit;
    if (shown >= sorted.length) more.hidden = true;
  }
  add();
  return box('card history', list, more);
}
function previousValue(entry) {
  const before = entry.before || {};
  const p = parameters[entry.command];
  if (entry.command === 'set_mode') return words(before.home_mode || before.thermo_mode) || '–';
  if (p && before[p.key] != null) return p.values?.[before[p.key]] || before[p.key] + (p.unit || '');
  const key = {turn_on: 'power', turn_off: 'power', lock: 'lock', unlock: 'lock', sensor_change: 'sensor',
    open: before.type === 'blind' ? 'position' : 'garage', close: before.type === 'blind' ? 'position' : 'garage'}[entry.command];
  if (before[key] == null) return '–';
  return key === 'position' ? before[key] + '% open' : words(before[key]);
}
function activityLog(entries) {
  if (!entries.length) return empty('clock', 'No activity yet', 'Device changes will appear here.');
  const sorted = [...entries].reverse().sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const log = dataTable('Household timeline',
    ['Date', 'Time', 'Activity', 'Actor', 'Source', 'Room', 'Device', 'Previous value', 'Record'], []);
  const body = log.querySelector('tbody');
  const more = btn('Show more activity', add, {class: 'more'});
  function add() {
    const start = body.rows.length;
    for (const entry of sorted.slice(start, start + 40)) {
      const d = device(entry.device_id);
      const cells = [
        dateText(entry.at, 'day'), el('time', {datetime: entry.at}, dateText(entry.at, 'time')),
        eventSentence(entry), actorName(entry), words(entry.cause),
        d ? roomName(room(d.room_id)) : '–', d ? link(deviceUrl(d), deviceName(d)) : '–',
        previousValue(entry), entry.activity_id
      ];
      body.append(el('tr', {}, cells.map(value => el('td', {}, value))));
    }
    more.hidden = body.rows.length >= sorted.length;
  }
  add();
  return box('activity-log', log, more);
}
export function activityPage() {
  const e = state.energy;
  const stats = [
    ['Energy used', e.total_kwh + ' kWh', 'Last 7 days'],
    ['Metered devices', e.devices.length, 'Energy reporting'],
    ['Events recorded', state.entries.length, 'Household history'],
    ['Devices online', state.devices.filter(d => d.online).length, 'Of ' + count(state.devices.length, 'device')],
    ['Home mode', words(state.mode.home_mode), state.household_name + ' home']
  ];
  return [
    box('activity-stats', stats.map(([title, value, note]) =>
      box('card stat', el('small', {}, title), el('strong', {class: 'metric'}, value), el('small', {}, note))
    )),
    e.devices.length ? el('details', {class: 'energy-details'}, el('summary', {}, 'Energy by device'),
      e.devices.map(d => box('between', deviceName(device(d.device_id)), el('b', {}, d.kwh + ' kWh')))) : null,
    section('Household timeline', activityLog(state.entries))
  ];
}
export function confirmationsPage() {
  const pending = state.confirmations.filter((c) => c.status === 'pending').reverse();
  const past = state.confirmations.filter((c) => c.status !== 'pending').reverse();
  const title = (c) => readable(c.summary);
  const history = past.map((c) =>
    box(
      'list-row',
      badge(device(c.target.id)?.type || 'confirmations'),
      box(
        'grow',
        el('strong', {}, title(c)),
        el('small', {}, dateText(c.resolved_at || c.expires_at || c.created_at))
      ),
      el('span', {class: 'pill'}, words(c.status))
    )
  );
  return [
    section(
      'Pending requests',
      pending.length
        ? box(
            'stack',
            pending.map((c) => {
              const d = device(c.target.id);
              const minutes = Math.max(
                0,
                Math.ceil((Date.parse(c.expires_at) - Date.parse(state.local_now)) / 60000)
              );
              return el(
                'article',
                {
                  class: 'card pending',
                  id: 'request-' + c.confirmation_id,
                  'data-confirmation-id': c.confirmation_id
                },
                badge(d?.type || 'confirmations', 'mint'),
                box(
                  'grow',
                  el('small', {}, 'Requested by ' + (member('assistant')?.name || 'Household assistant')),
                  el('h3', {}, title(c)),
                  el('p', {}, dateText(c.created_at) + ' · Expires in ' + count(minutes, 'minute'))
                ),
                btn('Cancel request', () =>
                  state.write('confirmations.cancel', {confirmation_id: c.confirmation_id})
                )
              );
            })
          )
        : empty('confirmations', 'All caught up', 'There are no requests waiting for confirmation.'),
      el('span', {class: 'counter'}, pending.length)
    ),
    section(
      'Request history',
      history.length
        ? box('card', history)
        : box('quiet-row', icon('clock'), 'Resolved and expired requests will appear here.')
    )
  ];
}
export function receiptView(receipt) {
  const status = el('div', {id: 'status', role: 'status', 'aria-live': 'polite'});
  if (!receipt) return status;
  const {result = {}, error, refreshFailed} = receipt;
  const rows = result.results || [];
  const conf =
    (result.outcome === 'confirmation_required' && result.confirmation_id) ||
    rows.find((row) => row.confirmation_id)?.confirmation_id;
  const bad = Boolean(error || conf || (result.outcome && result.outcome !== 'applied'));
  status.className = 'receipt ' + (bad || refreshFailed ? 'attention' : 'success');
  if (bad || refreshFailed) status.dataset.error = 'true';
  status.dataset.status = error?.code || result.outcome || '';
  if (conf) status.dataset.confirmationId = conf;
  const messages = {
    applied: 'Changes saved.',
    confirmation_required: 'Confirmation required. Your request is waiting for approval.',
    partial: 'Some actions need attention.',
    conditions_not_met: 'The routine conditions are not met.'
  };
  const message = error?.message || messages[result.outcome] || words(result.outcome);
  status.append(box('receipt-head', icon(bad ? 'bell' : 'check'), el('strong', {}, message)));
  if (receipt.request?.command && result.outcome)
    status.append(el('p', {}, eventSentence({...receipt.request, ...result})));
  if (result.digits) status.append(el('p', {}, 'Guest code · Digits ' + result.digits));
  if (conf)
    status.append(
      link('/confirmations#request-' + encodeURIComponent(conf), 'View confirmation', icon('arrow'))
    );
  if (refreshFailed) status.append(el('p', {}, 'Your home could not be refreshed.'));
  if (refreshFailed || ['refresh_failed', 'stale_version'].includes(error?.code))
    status.append(btn('Retry refresh', () => state.refresh(true), {'data-action': 'refresh'}));
  for (const [index, row] of rows.entries()) {
    const action = receipt.actions?.[index];
    const text = eventSentence({...action, ...row, command: row.command || row.kind, after: action?.args});
    status.append(
      el(
        'div',
        {
          class: 'action-result ' + (row.outcome === 'applied' ? '' : 'form-error'),
          'data-result': row.device_id,
          'data-outcome': row.outcome,
          'data-confirmation-id': row.confirmation_id
        },
        text,
        row.confirmation_id
          ? link('/confirmations#request-' + encodeURIComponent(row.confirmation_id), 'View request')
          : null
      )
    );
  }
  return status;
}
