import {el, box, btn, icon, badge, empty, section, link, count, dataTable, field, option, modal} from './ui.js';
import {loadPrefs, savePrefs, downloadCsv, copyText} from './prefs.js';
import {state, cap, device, deviceName, deviceUrl, room, roomName, member, readable, dateText, words, parameters, eventSentence} from './household.js';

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
    ['Date', 'Time', 'Activity', 'Actor', 'Room', 'Device', 'Previous value'], []);
  const body = log.querySelector('tbody');
  const more = btn('Show more activity', add, {class: 'more'});
  function add() {
    const start = body.rows.length;
    for (const entry of sorted.slice(start, start + 40)) {
      const d = device(entry.device_id);
      const cells = [
        dateText(entry.at, 'day'), el('time', {datetime: entry.at}, dateText(entry.at, 'time')),
        eventSentence(entry), actorName(entry),
        d ? roomName(room(d.room_id)) : '–', d ? link(deviceUrl(d), deviceName(d)) : '–',
        previousValue(entry)
      ];
      body.append(el('tr', {}, cells.map(value => el('td', {}, value))));
    }
    more.hidden = body.rows.length >= sorted.length;
  }
  add();
  return box('activity-log', log, more);
}
export function activityPage() {
  const s = state;
  const prefs = loadPrefs(s.household_name);
  const locName = (prefs.locationMeta?.name || s.household_name || 'My') + ' home';
  const locId = 'loc-' + (s.household_name || 'home').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const ownerMember = s.members.find(m => m.role === 'owner');
  const unit = prefs.tempUnit || 'F';

  const openAddLocation = () => {
    const nIn = el('input', {type: 'text', required: true, placeholder: 'e.g. Lake house', 'aria-label': 'Location name'});
    const tzIn = el('input', {type: 'text', value: 'America/Chicago', 'aria-label': 'Time Zone ID'});
    const dlg = modal('Add Location', el('form', {
      class: 'form-stack',
      onsubmit: (e) => {
        e.preventDefault();
        if (!nIn.value.trim()) return;
        const p = loadPrefs(s.household_name);
        p.extraLocations.push({ id: 'loc-' + Date.now(), name: nIn.value.trim(), timezone: tzIn.value.trim() || 'America/Chicago', country: 'USA', locale: 'en', radius: '150 m' });
        savePrefs(s.household_name, p);
        dlg.close();
        s.refresh?.();
      }
    }, field('Location Name', nIn), field('Time Zone ID', tzIn), box('actions', el('button', {class: 'adv-btn primary', type: 'submit'}, 'Add Location'))));
  };

  const openEditMeta = (label, key, current) => {
    const inp = el('input', {type: 'text', value: current, 'aria-label': label});
    const dlg = modal('Edit ' + label, box('form-stack',
      field(label, inp),
      box('actions', btn('Save', () => {
        const p = loadPrefs(s.household_name);
        p.locationMeta[key] = inp.value.trim();
        savePrefs(s.household_name, p);
        dlg.close();
        s.refresh?.();
      }, {class: 'adv-btn primary'}))
    ));
  };

  const openAddMode = () => {
    const inp = el('input', {type: 'text', required: true, placeholder: 'e.g. Vacation', 'aria-label': 'Mode name'});
    const dlg = modal('Add Mode', el('form', {
      class: 'form-stack',
      onsubmit: (e) => {
        e.preventDefault();
        if (!inp.value.trim()) return;
        const p = loadPrefs(s.household_name);
        p.customModes.push({ id: 'mode-' + Date.now(), label: inp.value.trim(), name: inp.value.trim() });
        savePrefs(s.household_name, p);
        dlg.close();
        s.refresh?.();
      }
    }, field('Mode name', inp), box('actions', el('button', {class: 'adv-btn primary', type: 'submit'}, 'Add Mode'))));
  };

  const openAddRoom = () => {
    const inp = el('input', {type: 'text', required: true, placeholder: 'e.g. Office', 'aria-label': 'Room name'});
    const dlg = modal('Add Room', el('form', {
      class: 'form-stack',
      onsubmit: (e) => {
        e.preventDefault();
        if (!inp.value.trim()) return;
        const p = loadPrefs(s.household_name);
        p.extraRooms.push({ room_id: 'room-' + Date.now(), name: inp.value.trim(), floor: 'main' });
        savePrefs(s.household_name, p);
        dlg.close();
        s.refresh?.();
      }
    }, field('Room name', inp), box('actions', el('button', {class: 'adv-btn primary', type: 'submit'}, 'Add Room'))));
  };

  const factCard = (label, value, extra = null) =>
    box('loc-fact-card', el('small', {class: 'loc-fact-label'}, label), box('loc-fact-val', value, extra));

  const modeSelect = el('select', {
    class: 'adv-select',
    'aria-label': 'Current Mode',
    onchange: (e) => s.write('modes.set', {mode: e.target.value})
  }, ['home', 'away', 'night'].map(m => option(m, cap(m), s.mode.home_mode)));

  const tempScale = box('temp-scale-radios',
    el('label', {}, el('input', {type: 'radio', name: 'temp-scale', value: 'F', checked: unit === 'F', onchange: () => { const p = loadPrefs(s.household_name); p.tempUnit = 'F'; savePrefs(s.household_name, p); s.refresh?.(); }}), ' F°'),
    el('label', {}, el('input', {type: 'radio', name: 'temp-scale', value: 'C', checked: unit === 'C', onchange: () => { const p = loadPrefs(s.household_name); p.tempUnit = 'C'; savePrefs(s.household_name, p); s.refresh?.(); }}), ' C°')
  );

  const summarySec = el('section', {class: 'loc-section', id: 'loc-summary'},
    box('adv-head-row',
      el('h2', {}, 'Summary'),
      btn([icon('plus'), 'Add Location'], openAddLocation, {class: 'adv-btn primary'})
    ),
    box('loc-facts-grid',
      factCard('Location Name', locName, btn(icon('edit'), () => openEditMeta('Location Name', 'name', prefs.locationMeta?.name || s.household_name), {class: 'row-icon-btn', 'aria-label': 'Edit Location Name'})),
      factCard('Location ID', el('code', {}, locId), btn(icon('copy'), () => copyText(locId), {class: 'row-icon-btn', 'aria-label': 'Copy Location ID'})),
      factCard('Owner', ownerMember?.name || 'Household owner'),
      factCard('Latitude, Longitude', prefs.locationMeta?.latlng || '41.8781, -87.6298'),
      factCard('Region Radius', prefs.locationMeta?.radius || '150 m', btn(icon('edit'), () => openEditMeta('Region Radius', 'radius', prefs.locationMeta?.radius || '150 m'), {class: 'row-icon-btn', 'aria-label': 'Edit Region Radius'})),
      factCard('Country Code', prefs.locationMeta?.country || 'USA'),
      factCard('Locale', prefs.locationMeta?.locale || 'en'),
      factCard('Time Zone ID', 'America/Chicago'),
      factCard('Modified', dateText(s.local_now)),
      factCard('Created', 'Jan 1, 2025'),
      factCard('Devices Count', el('a', {href: '/devices', class: 'adv-link'}, s.devices.length + ' (all assigned to a room)')),
      factCard('Rooms Count', el('a', {href: '/rooms', class: 'adv-link'}, String(s.rooms.length + (prefs.extraRooms || []).length))),
      factCard('Temperature Scale', tempScale),
      factCard('Current Mode', box('form-stack', modeSelect, el('a', {href: '#loc-modes', class: 'adv-btn'}, 'Manage Modes')))
    )
  );

  // Modes table
  const allModes = [
    { id: 'mode-away', label: 'Away', name: 'Away' },
    { id: 'mode-home', label: 'Home', name: 'Home' },
    { id: 'mode-night', label: 'Night', name: 'Night' },
    ...(prefs.customModes || [])
  ];
  const modeSearch = el('input', {type: 'search', class: 'adv-search', placeholder: 'Search Modes', 'aria-label': 'Search Modes'});
  const modeBody = el('tbody', {});
  function drawModes() {
    const q = modeSearch.value.trim().toLowerCase();
    const list = allModes.filter(m => !q || m.label.toLowerCase().includes(q));
    modeBody.replaceChildren(...list.map(m =>
      el('tr', {},
        el('td', {}, el('strong', {}, m.label)),
        el('td', {}, m.name),
        el('td', {}, el('code', {}, m.id), ' ', btn(icon('copy'), () => copyText(m.id), {class: 'row-icon-btn', 'aria-label': 'Copy mode ID'}))
      )
    ));
  }
  modeSearch.oninput = drawModes;
  drawModes();
  const modesSec = el('section', {class: 'loc-section', id: 'loc-modes'},
    box('adv-head-row',
      el('h2', {}, 'Modes'),
      box('actions',
        btn([icon('plus'), 'Add Mode'], openAddMode, {class: 'adv-btn primary'}),
        btn(icon('download'), () => downloadCsv('brightwire-modes.csv', ['Label', 'Name', 'ID'], allModes.map(m => [m.label, m.name, m.id])), {class: 'adv-icon-btn', 'aria-label': 'Download modes'})
      )
    ),
    box('adv-filters', modeSearch),
    box('adv-card', el('table', {class: 'adv-table', 'aria-label': 'Modes'},
      el('thead', {}, el('tr', {}, ['Label', 'Name', 'ID'].map(h => el('th', {scope: 'col'}, h)))),
      modeBody
    ))
  );

  // Rooms table
  const allRooms = [...s.rooms, ...(prefs.extraRooms || [])];
  const roomSearch = el('input', {type: 'search', class: 'adv-search', placeholder: 'Search Rooms', 'aria-label': 'Search Rooms'});
  const roomBody = el('tbody', {});
  function drawRooms() {
    const q = roomSearch.value.trim().toLowerCase();
    const list = allRooms.filter(r => !q || roomName(r).toLowerCase().includes(q));
    roomBody.replaceChildren(...list.map(r => {
      const cnt = s.devices.filter(d => d.room_id === r.room_id).length;
      return el('tr', {},
        el('td', {}, el('a', {href: '/rooms?room=' + encodeURIComponent(r.room_id), class: 'adv-link'}, roomName(r))),
        el('td', {}, el('code', {}, r.room_id), ' ', btn(icon('copy'), () => copyText(r.room_id), {class: 'row-icon-btn', 'aria-label': 'Copy room ID'})),
        el('td', {}, String(cnt)),
        el('td', {}, dateText(s.local_now)),
        el('td', {}, 'Jan 1, 2025')
      );
    }));
  }
  roomSearch.oninput = drawRooms;
  drawRooms();
  const roomsSec = el('section', {class: 'loc-section', id: 'loc-rooms'},
    box('adv-head-row',
      el('h2', {}, 'Rooms'),
      box('actions',
        btn([icon('plus'), 'Add Room'], openAddRoom, {class: 'adv-btn primary'}),
        btn(icon('download'), () => downloadCsv('brightwire-rooms.csv', ['Name', 'Room ID', 'Devices'], allRooms.map(r => [roomName(r), r.room_id, s.devices.filter(d => d.room_id === r.room_id).length])), {class: 'adv-icon-btn', 'aria-label': 'Download rooms'})
      )
    ),
    box('adv-filters', roomSearch),
    box('adv-card', el('table', {class: 'adv-table', 'aria-label': 'Rooms'},
      el('thead', {}, el('tr', {}, ['Name', 'Room ID', 'Devices', 'Modified', 'Created'].map(h => el('th', {scope: 'col'}, h)))),
      roomBody
    ))
  );

  // Events (Activity) table preserving exact 7 columns: Date, Time, Activity, Actor, Room, Device, Previous value
  const sortedEntries = [...(s.entries || [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  let shown = 25;
  const evSearch = el('input', {type: 'search', class: 'adv-search', placeholder: 'Search Events', 'aria-label': 'Search Events'});
  const evHeadings = ['Date', 'Time', 'Activity', 'Actor', 'Room', 'Device', 'Previous value'];
  const evHost = box('adv-card activity-log');
  const evPager = box('adv-pager');

  function formatRow(e) {
    const dev = e.device_id ? device(e.device_id) : null;
    const rm = dev ? room(dev.room_id) : null;
    const actor = e.actor_kind === 'member'
      ? (member(e.actor_id)?.name || 'Household member')
      : ({assistant: 'Assistant', routine: 'Routine', scene: 'Scene', system: 'Household'}[e.actor_kind] || 'Household');
    const prev = e.before ? Object.entries(e.before).map(([k, v]) => cap(k.replaceAll('_', ' ')) + ': ' + v).join(', ') : '—';
    return [
      dateText(e.at, 'day'),
      dateText(e.at, 'time'),
      e.summary || cap((e.command || e.cause || 'Updated').replaceAll('_', ' ')),
      actor,
      rm ? roomName(rm) : 'Household',
      dev ? deviceName(dev) : 'Household',
      prev
    ];
  }

  function drawEvents() {
    const q = evSearch.value.trim().toLowerCase();
    const rows = sortedEntries.map(formatRow).filter(r => !q || r.join(' ').toLowerCase().includes(q));
    const slice = rows.slice(0, shown);
    evHost.replaceChildren(
      slice.length
        ? dataTable('Household activity', evHeadings, slice.map(cols => el('tr', {}, cols.map(c => el('td', {}, c)))))
        : empty('activity', 'No matching events', 'Try a different search term.')
    );
    evPager.replaceChildren(
      el('span', {class: 'muted'}, 'Showing ' + slice.length + ' of ' + rows.length + ' events')
    );
  }
  evSearch.oninput = drawEvents;
  drawEvents();

  const eventsSec = el('section', {class: 'loc-section', id: 'loc-events'},
    box('adv-head-row',
      el('h2', {}, 'Events'),
      box('actions',
        btn('Load More', () => { shown += 25; drawEvents(); }, {class: 'adv-btn primary'}),
        btn('Load All', () => { shown = Math.max(sortedEntries.length, 1000); drawEvents(); }, {class: 'adv-btn primary'}),
        btn(icon('download'), () => downloadCsv('brightwire-events.csv', evHeadings, sortedEntries.map(formatRow)), {class: 'adv-icon-btn', 'aria-label': 'Download events'})
      )
    ),
    box('adv-filters', evSearch),
    evHost,
    evPager
  );

  // Energy fold (preserved from previous implementation)
  const energyDetails = s.energy
    ? el('details', {class: 'adv-card energy-fold'},
        el('summary', {}, 'Energy summary (last 7 days) · ' + (s.energy.total_kwh ?? 0).toFixed(2) + ' kWh'),
        box('energy-body',
          el('p', {class: 'muted'}, 'Closed energy intervals through ' + dateText(s.local_now))
        )
      )
    : null;

  const jumpNav = el('nav', {class: 'jump-nav', 'aria-label': 'Jump To Section'},
    el('h3', {}, 'Jump To Section'),
    el('a', {href: '#main'}, 'Top'),
    el('a', {href: '#loc-summary'}, 'Summary'),
    el('a', {href: '#loc-modes'}, 'Modes'),
    el('a', {href: '#loc-rooms'}, 'Rooms'),
    el('a', {href: '#loc-events'}, 'Events')
  );

  return [
    box('loc-layout',
      box('loc-main',
        el('div', {class: 'loc-crumb'}, el('span', {class: 'muted'}, 'Locations › '), el('strong', {}, locName)),
        el('h1', {class: 'loc-title'}, locName),
        summarySec,
        modesSec,
        roomsSec,
        eventsSec,
        energyDetails
      ),
      jumpNav
    )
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
