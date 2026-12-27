import {el, box, btn, icon, badge, link, option, field, count, switcher, section, empty, modal} from './ui.js';
import {
  state,
  room,
  roomName,
  roomIcon,
  roomDevices,
  roomSummary,
  roomUrl,
  deviceUrl,
  deviceName,
  types,
  stateText,
  command,
  commands,
  parameters,
  cap,
  dateText,
  eventSentence
} from './household.js';
import {floorPlan} from './plan.js';
import {loadPrefs, savePrefs, formatTemp, downloadCsv, copyText} from './prefs.js';
import {openAddDeviceModal, openCreateGroupModal} from './advanced.js';

export function roomImage(r) {
  const key = roomIcon(r);
  return box('room-icon', icon(({primary: 'bedroom', entry: 'hallway'})[key] || key || 'rooms'));
}

function displayName(d) {
  const prefs = loadPrefs(state.household_name);
  return prefs.deviceAliases?.[d.device_id]?.name || deviceName(d);
}

function displayRoomName(r) {
  if (!r) return 'Unassigned room';
  const prefs = loadPrefs(state.household_name);
  return prefs.roomAliases?.[r.room_id] || roomName(r);
}

function allDevices() {
  const prefs = loadPrefs(state.household_name);
  return [...state.devices, ...(prefs.extraDevices || [])];
}

function online(d) {
  return el(
    'span',
    {class: 'connection ' + (d.online ? '' : 'offline')},
    el('i', {}),
    d.online ? 'Online' : 'Offline',
    d.battery != null ? ' · ' + d.battery + '% battery' : ''
  );
}

function power(d) {
  const on = d.observed?.power === 'on';
  return switcher(displayName(d) + ' power', on, () => command(d, on ? 'turn_off' : 'turn_on'));
}

function tileStateText(d) {
  const prefs = loadPrefs(state.household_name);
  if (d.type === 'thermostat') {
    const s = d.observed;
    if (s.thermo_mode === 'off') return 'Off';
    return formatTemp(s.setpoint, prefs.tempUnit);
  }
  return stateText(d);
}

function snapshotUrl(d) {
  if (d.snapshot_asset_id && d.snapshot_asset_id.startsWith('snap-')) {
    return '/snapshots/' + d.snapshot_asset_id.slice(5) + '.jpg';
  }
  const key = roomIcon(room(d.room_id));
  const valid = ['nursery', 'living', 'hallway', 'kitchen', 'garage', 'entry'];
  return '/snapshots/' + (valid.includes(key) ? key : 'living') + '.jpg';
}

function toggleFavorite(roomId, deviceId) {
  const prefs = loadPrefs(state.household_name);
  const list = new Set(prefs.favorites[roomId] || []);
  if (list.has(deviceId)) list.delete(deviceId);
  else list.add(deviceId);
  prefs.favorites[roomId] = [...list];
  savePrefs(state.household_name, prefs);
}

function setFavorite(roomId, deviceId) {
  const prefs = loadPrefs(state.household_name);
  const list = new Set(prefs.favorites[roomId] || []);
  list.add(deviceId);
  prefs.favorites[roomId] = [...list];
  savePrefs(state.household_name, prefs);
}

export function roomDeviceTile(d, opts = {}) {
  const isFav = opts.isFav || false;
  const a = el(
    'a',
    {href: deviceUrl(d), 'data-device-id': d.device_id, class: 'st-tile-link'},
    el('span', {class: 'st-tile-icon'}, icon(d.type)),
    el('strong', {class: 'st-tile-name'}, displayName(d)),
    el('small', {class: 'st-tile-state'}, tileStateText(d))
  );
  const rightCtrl = ['light', 'switch'].includes(d.type)
    ? power(d)
    : btn(icon('star'), (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(d.room_id, d.device_id);
        state.refresh?.();
      }, {class: 'st-fav-btn' + (isFav ? ' active' : ''), 'aria-label': (isFav ? 'Remove from' : 'Add to') + ' favorites', title: isFav ? 'Remove favorite' : 'Set as favorite'});

  const card = el('div', {
    class: 'st-device-tile' + (d.observed?.power === 'on' ? ' is-on' : ''),
    draggable: 'true',
    'data-tile-device': d.device_id,
    ondragstart: (e) => {
      e.dataTransfer?.setData('text/plain', d.device_id);
      card.classList.add('dragging');
    },
    ondragend: () => card.classList.remove('dragging')
  }, a, rightCtrl);
  return card;
}

function openFloorPlanModal(initialFloor = 'main') {
  let floor = ['main', 'upper', 'all'].includes(initialFloor) ? initialFloor : 'main';
  const body = box('plan-modal-body');
  function draw() {
    const onFloor = state.rooms.filter(r => floor === 'all' || r.floor === floor);
    body.replaceChildren(
      box('segments', ['main', 'upper', 'all'].map(f =>
        btn(cap(f), () => { floor = f; draw(); }, {'aria-pressed': String(floor === f)})
      )),
      box('plan-image', floorPlan(floor, 'room-plan')),
      el('ul', {class: 'plan-legend'}, onFloor.map(r =>
        el('li', {}, el('a', {href: roomUrl(r)}, roomImage(r), el('span', {}, displayRoomName(r)), el('small', {}, count(roomDevices(r).length, 'device'))))
      ))
    );
  }
  draw();
  modal('Floor plan', body);
}

function openRoomMenu(r) {
  const input = el('input', {type: 'text', value: displayRoomName(r), 'aria-label': 'Room name'});
  const dlg = modal(displayRoomName(r) + ' · Room options', box('form-stack',
    field('Rename room', input),
    box('actions',
      btn('Save name', () => {
        const prefs = loadPrefs(state.household_name);
        if (input.value.trim()) prefs.roomAliases[r.room_id] = input.value.trim();
        savePrefs(state.household_name, prefs);
        dlg.close();
        state.refresh?.();
      }, {class: 'adv-btn primary'}),
      btn('Open floor plan', () => { dlg.close(); openFloorPlanModal(r.floor); }, {class: 'adv-btn'}),
      el('a', {href: '/devices?room=' + encodeURIComponent(r.room_id), class: 'adv-btn', onclick: () => dlg.close()}, 'View in Devices')
    )
  ));
}

export function roomsPage() {
  const url = new URL(location.href);
  const selected = room(url.searchParams.get('room'));
  const prefs = loadPrefs(state.household_name);
  const extras = prefs.extraDevices || [];

  const roomsToShow = selected ? [selected] : state.rooms;
  const cards = roomsToShow.map(r => {
    const devs = [...roomDevices(r), ...extras.filter(d => d.room_id === r.room_id)];
    const favIds = new Set(prefs.favorites[r.room_id] || []);
    const favDevs = devs.filter(d => favIds.has(d.device_id));

    const dropZone = el('div', {
      class: 'st-fav-dropzone' + (favDevs.length ? ' has-favs' : ''),
      'data-fav-drop': r.room_id,
      ondragover: (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); },
      ondragleave: () => dropZone.classList.remove('drag-over'),
      ondrop: (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        const devId = e.dataTransfer?.getData('text/plain');
        if (devId && devs.some(d => d.device_id === devId)) {
          setFavorite(r.room_id, devId);
          state.refresh?.();
        }
      }
    },
      favDevs.length ? el('span', {class: 'st-fav-label'}, 'Favorite') : null,
      favDevs.length
        ? box('st-room-tiles st-fav-tiles', favDevs.map(d => roomDeviceTile(d, {isFav: true})))
        : el('span', {}, 'Drag devices here to set them as favorites.'),
      favDevs.length ? el('span', {class: 'st-fav-hint'}, 'Drag devices here to remove them from favorites.') : null
    );

    const head = box('st-room-head',
      el('h2', {class: 'st-room-title'}, displayRoomName(r)),
      btn(icon('dots'), () => openRoomMenu(r), {class: 'st-room-menu-btn', 'aria-label': displayRoomName(r) + ' menu'})
    );

    const card = el('section', {class: 'st-room-card', id: 'room-' + encodeURIComponent(r.room_id), 'data-room-id': r.room_id},
      head,
      dropZone,
      devs.length
        ? (devs.some(d => !favIds.has(d.device_id))
            ? box('st-room-tiles', devs.filter(d => !favIds.has(d.device_id)).map(d => roomDeviceTile(d, {isFav: false})))
            : null)
        : el('p', {class: 'st-room-empty'}, 'No devices in this room.')
    );
    return card;
  });

  const floorBanner = selected
    ? box('st-subbar', link('/rooms', '← All rooms'), btn('Floor plan', () => openFloorPlanModal(selected.floor), {class: 'st-pill-btn'}))
    : null;

  return [floorBanner, box('st-rooms-masonry', cards)];
}

export function devicesPage() {
  const params = new URLSearchParams(location.search);
  const prefs = loadPrefs(state.household_name);
  const homeLocName = (prefs.locationMeta?.name || state.household_name || 'My') + ' home';
  const locations = [homeLocName, ...(prefs.extraLocations || []).map(l => l.name)];

  let sortKey = 'label';
  let sortDir = 1; // 1 asc, -1 desc
  let pageSize = 25;
  let currentPage = 1;

  const search = el('input', {
    type: 'search',
    class: 'adv-search',
    placeholder: 'Search Devices',
    'aria-label': 'Search devices',
    value: params.get('q') || ''
  });
  const locSelect = el('select', {'aria-label': 'All Locations', class: 'adv-select'},
    option('', 'All Locations'),
    locations.map(l => option(l, l, params.get('location')))
  );
  const roomSelect = el('select', {'aria-label': 'All Rooms', class: 'adv-select'},
    option('', 'All Rooms'),
    state.rooms.map(r => option(r.room_id, displayRoomName(r), params.get('room')))
  );
  const kinds = Object.keys(types).filter(t => allDevices().some(d => d.type === t));
  const typeSelect = el('select', {'aria-label': 'Device type', class: 'adv-select'},
    option('', 'All types'),
    kinds.map(t => option(t, types[t] + ' (' + allDevices().filter(d => d.type === t).length + ')', params.get('type')))
  );
  const pageSizeSel = el('select', {'aria-label': 'Rows per page', class: 'adv-page-select'},
    [10, 25, 50, 100].map(n => option(String(n), n + ' rows', String(pageSize)))
  );

  const tableHost = box('adv-card adv-table-wrap');
  const pagerHost = box('adv-pager');

  const cols = [
    ['label', 'Device Label'],
    ['id', 'Device ID'],
    ['location', 'Location'],
    ['hub', 'Hub'],
    ['room', 'Room'],
    ['type', 'Type'],
    ['model', 'Model'],
    ['exec', 'Exec'],
    ['battery', 'Battery'],
    ['status', 'Status'],
    ['updated', 'Last Updated']
  ];

  function rowData(d) {
    return {
      d,
      label: displayName(d),
      id: d.device_id,
      location: homeLocName,
      hub: d.catalog_device_id ? 'Home Hub' : '',
      room: displayRoomName(room(d.room_id)),
      type: types[d.type] || cap(d.type),
      model: d.brand && d.model ? d.brand + ' ' + d.model : (types[d.type] || cap(d.type)),
      exec: 'Local',
      battery: d.battery != null ? d.battery + '%' : '',
      status: d.online ? 'ONLINE' : 'OFFLINE',
      updated: dateText(state.local_now)
    };
  }

  function openEditDevice(d) {
    const nameIn = el('input', {type: 'text', value: displayName(d), 'aria-label': 'Device label'});
    const dlg = modal('Edit ' + displayName(d), box('form-stack',
      field('Device label', nameIn),
      box('actions',
        btn('Save', () => {
          const p = loadPrefs(state.household_name);
          if (nameIn.value.trim()) p.deviceAliases[d.device_id] = { ...(p.deviceAliases[d.device_id] || {}), name: nameIn.value.trim() };
          savePrefs(state.household_name, p);
          dlg.close();
          draw();
        }, {class: 'adv-btn primary'}),
        btn('Cancel', () => dlg.close(), {class: 'adv-btn'})
      )
    ));
  }

  function getFiltered() {
    const term = search.value.trim().toLowerCase();
    return allDevices()
      .map(rowData)
      .filter(r =>
        (!locSelect.value || r.location === locSelect.value) &&
        (!roomSelect.value || r.d.room_id === roomSelect.value) &&
        (!typeSelect.value || r.d.type === typeSelect.value) &&
        (!term || (r.label + ' ' + r.room + ' ' + r.model + ' ' + r.type + ' ' + r.id).toLowerCase().includes(term))
      )
      .sort((a, b) => String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''), undefined, {numeric: true}) * sortDir);
  }

  function draw() {
    const query = new URLSearchParams();
    if (search.value) query.set('q', search.value);
    if (roomSelect.value) query.set('room', roomSelect.value);
    if (typeSelect.value) query.set('type', typeSelect.value);
    history.replaceState(null, '', '/devices' + (query.size ? '?' + query : ''));

    const rows = getFiltered();
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * pageSize;
    const pageRows = rows.slice(startIdx, startIdx + pageSize);

    const thead = el('thead', {}, el('tr', {},
      cols.map(([key, label]) =>
        el('th', {scope: 'col'},
          btn([label, ' ', el('span', {class: 'sort-arrow'}, sortKey === key ? (sortDir === 1 ? '▲' : '▼') : '⇅')], () => {
            if (sortKey === key) sortDir *= -1;
            else { sortKey = key; sortDir = 1; }
            draw();
          }, {class: 'adv-sort-btn', 'data-sort': key})
        )
      )
    ));

    const tbody = el('tbody', {}, pageRows.map(r => {
      const isExtra = String(r.d.device_id).startsWith('added-');
      return el('tr', {'data-device-row': r.d.device_id},
        el('td', {class: 'adv-label-cell'},
          el('a', {href: deviceUrl(r.d), class: 'adv-link'}, r.label),
          box('row-icons',
            btn(icon('edit'), () => openEditDevice(r.d), {class: 'row-icon-btn', title: 'Edit device', 'aria-label': 'Edit ' + r.label}),
            btn(icon('trash'), () => {
              if (isExtra) {
                const p = loadPrefs(state.household_name);
                p.extraDevices = (p.extraDevices || []).filter(x => x.device_id !== r.d.device_id);
                savePrefs(state.household_name, p);
                draw();
              } else {
                modal('Delete ' + r.label, box('form-stack',
                  el('p', {}, 'Seeded household devices are managed by the household scenario and cannot be removed permanently.'),
                  box('actions', btn('Close', () => document.querySelector('dialog[open]')?.close(), {class: 'adv-btn'}))
                ));
              }
            }, {class: 'row-icon-btn danger', title: 'Delete device', 'aria-label': 'Delete ' + r.label})
          )
        ),
        el('td', {class: 'adv-id-cell'},
          el('code', {}, r.id),
          btn(icon('copy'), () => copyText(r.id), {class: 'row-icon-btn', title: 'Copy Device ID', 'aria-label': 'Copy ID for ' + r.label})
        ),
        el('td', {}, el('a', {href: '/activity', class: 'adv-link'}, r.location)),
        el('td', {}, r.hub),
        el('td', {}, r.room),
        el('td', {}, r.type),
        el('td', {}, el('small', {}, r.model)),
        el('td', {}, r.exec),
        el('td', {}, r.battery),
        el('td', {}, el('span', {class: r.d.online ? 'status-online' : 'status-offline'}, r.status)),
        el('td', {}, r.updated)
      );
    }));

    tableHost.replaceChildren(
      pageRows.length
        ? el('div', {class: 'table-scroll'}, el('table', {class: 'adv-table', 'aria-label': 'Devices'}, thead, tbody))
        : empty('devices', 'No matching devices', 'Try clearing your search or filters.')
    );

    pagerHost.replaceChildren(
      box('adv-pager-left', el('span', {}, 'Show'), pageSizeSel, el('span', {class: 'muted'}, pageRows.length + ' of ' + rows.length)),
      box('adv-pager-right',
        btn('‹', () => { if (currentPage > 1) { currentPage--; draw(); } }, {class: 'adv-page-btn', disabled: currentPage <= 1, 'aria-label': 'Previous page'}),
        el('span', {class: 'adv-page-num'}, String(currentPage)),
        btn('›', () => { if (currentPage < totalPages) { currentPage++; draw(); } }, {class: 'adv-page-btn', disabled: currentPage >= totalPages, 'aria-label': 'Next page'})
      )
    );
  }

  search.oninput = () => { currentPage = 1; draw(); };
  locSelect.onchange = () => { currentPage = 1; draw(); };
  roomSelect.onchange = () => { currentPage = 1; draw(); };
  typeSelect.onchange = () => { currentPage = 1; draw(); };
  pageSizeSel.onchange = () => { pageSize = Number(pageSizeSel.value) || 25; currentPage = 1; draw(); };

  const dlBtn = btn(icon('download'), () => {
    const rows = getFiltered();
    downloadCsv('brightwire-devices.csv', cols.map(c => c[1]), rows.map(r => cols.map(c => r[c[0]])));
  }, {class: 'adv-icon-btn', title: 'Download devices CSV', 'aria-label': 'Download devices'});

  draw();
  if (params.get('add') === '1') setTimeout(() => openAddDeviceModal(() => draw()), 50);

  return [
    box('adv-head-row',
      el('h1', {}, 'Devices'),
      box('actions',
        btn([icon('plus'), 'Add Device'], () => openAddDeviceModal(() => draw()), {class: 'adv-btn primary', 'data-action': 'add-device'}),
        btn([icon('plus'), 'Create Device Group'], () => openCreateGroupModal(() => state.refresh?.()), {class: 'adv-btn primary', 'data-action': 'create-group'})
      )
    ),
    box('adv-filters', search, box('adv-filters-right', locSelect, roomSelect, typeSelect, dlBtn)),
    tableHost,
    pagerHost
  ];
}

function row(label, control) {
  return box('st-cap-card', el('span', {class: 'st-cap-label'}, label), control);
}

function slider(d, cmd) {
  const p = parameters[cmd];
  const value = d.observed[p.key];
  const out = el('output', {class: 'st-slider-val'}, value + p.unit);
  const input = el('input', {
    type: 'range',
    min: p.min,
    max: p.max,
    value,
    'aria-label': p.label,
    oninput: () => (out.textContent = input.value + p.unit),
    onchange: () => command(d, cmd, {[p.key]: Number(input.value)})
  });
  return box('st-cap-card st-slider-card',
    box('st-cap-top', el('span', {class: 'st-cap-label'}, p.label), out),
    input,
    box('st-slider-bounds', el('small', {}, p.min + p.unit), el('small', {}, p.max + p.unit))
  );
}

function controls(d) {
  const s = d.observed;
  const prefs = loadPrefs(state.household_name);
  const buttons = (...list) =>
    box(
      'st-cap-card',
      el('span', {class: 'st-cap-label'}, 'Actions'),
      box('actions', list.map((cmd) => btn(cap(cmd), () => command(d, cmd), {'data-action': cmd, class: 'st-action-btn'})))
    );

  if (d.type === 'light') {
    return [
      box('st-cap-card',
        box('st-cap-top', el('span', {class: 'st-cap-label'}, 'Switch'), power(d)),
        el('div', {class: 'st-cap-big'}, s.power === 'on' ? 'On' : 'Off')
      ),
      slider(d, 'set_brightness'),
      slider(d, 'set_color_temperature')
    ];
  }
  if (d.type === 'switch') {
    return [
      box('st-cap-card',
        box('st-cap-top', el('span', {class: 'st-cap-label'}, 'Switch'), power(d)),
        el('div', {class: 'st-cap-big'}, s.power === 'on' ? 'On' : 'Off')
      )
    ];
  }
  if (d.type === 'blind') return [buttons('open', 'close'), slider(d, 'set_position')];
  if (d.type === 'lock') return [buttons('lock', 'unlock')];
  if (d.type === 'garage') return [buttons('open', 'close')];
  if (d.type === 'thermostat') {
    const unit = prefs.tempUnit || 'F';
    const mode = el(
      'select',
      {'aria-label': 'Thermostat mode', onchange: (e) => command(d, 'set_mode', {mode: e.target.value})},
      Object.entries(parameters.set_mode.values).map(([v, name]) => option(v, name, s.thermo_mode))
    );
    const step = (n) =>
      btn(icon(n < 0 ? 'minus' : 'plus'), () => command(d, 'set_setpoint', {setpoint: s.setpoint + n}), {
        'aria-label': n < 0 ? 'Lower temperature' : 'Raise temperature',
        class: 'st-step-btn'
      });
    const unitSwitch = box('st-unit-toggle',
      btn('°F', () => { const p = loadPrefs(state.household_name); p.tempUnit = 'F'; savePrefs(state.household_name, p); state.refresh?.(); }, {class: unit === 'F' ? 'active' : '', 'aria-pressed': String(unit === 'F')}),
      btn('°C', () => { const p = loadPrefs(state.household_name); p.tempUnit = 'C'; savePrefs(state.household_name, p); state.refresh?.(); }, {class: unit === 'C' ? 'active' : '', 'aria-pressed': String(unit === 'C')})
    );
    return [
      box('st-cap-card',
        box('st-cap-top', el('span', {class: 'st-cap-label'}, 'Target temperature'), unitSwitch),
        box('stepper', step(-1), el('b', {}, formatTemp(s.setpoint, unit)), step(1))
      ),
      row('Thermostat mode', mode),
      box('st-cap-card muted',
        'Room temperature ' + formatTemp(d.current_temperature, unit) + ' · Owner range ' + formatTemp(d.owner_min, unit) + ' to ' + formatTemp(d.owner_max, unit)
      )
    ];
  }
  if (d.type === 'camera') {
    const privacy = s.privacy === 'privacy_on';
    const email = el('input', {
      type: 'email',
      required: true,
      placeholder: 'name@example.com',
      'data-field': 'recipient'
    });
    const duration = el('input', {type: 'number', min: 1, max: 1440, required: true, value: 15});
    const share = el(
      'form',
      {
        class: 'st-cap-card form-stack',
        onsubmit: (e) => {
          e.preventDefault();
          state.write('camera.share.start', {
            device_id: d.device_id,
            recipient: email.value,
            duration_minutes: Number(duration.value)
          });
        }
      },
      field('Share with', email),
      field('Duration in minutes', duration),
      el('button', {class: 'adv-btn primary', 'data-action': 'share-camera'}, 'Share camera')
    );
    return [
      row(
        'Privacy mode',
        switcher('Privacy mode', privacy, () =>
          command(d, 'set_privacy', {privacy: privacy ? 'privacy_off' : 'privacy_on'})
        )
      ),
      share,
      ...(d.sessions || [])
        .filter((x) => x.status === 'active')
        .map((x) =>
          row(
            'Sharing since ' + dateText(x.started_at, 'time'),
            btn('Stop sharing', () => state.write('camera.share.stop', {session_id: x.session_id}), {
              'data-action': 'stop-share',
              'data-session-id': x.session_id,
              class: 'st-action-btn'
            })
          )
        )
    ];
  }
  if (d.type === 'speaker') {
    const input = el('textarea', {
      required: true,
      maxlength: 240,
      rows: 2,
      placeholder: 'Write a message to play on this speaker'
    });
    return [
      slider(d, 'set_volume'),
      el(
        'form',
        {
          class: 'st-cap-card form-stack',
          onsubmit: (e) => {
            e.preventDefault();
            command(d, 'announce', {text: input.value});
          }
        },
        field('Announcement', input),
        el('button', {class: 'adv-btn primary'}, icon('speaker'), 'Announce')
      ),
      ...(d.announcements || [])
        .slice(-3)
        .reverse()
        .map((a) => row(dateText(a.at), a.text))
    ];
  }
  return [row('Sensor reading', stateText(d)), row('Connection', online(d))];
}

function groupedHistory(entries) {
  let limit = 6;
  const host = box('st-history-list timeline');
  const today = (state.local_now || '').slice(0, 10);
  function draw() {
    const sorted = [...(entries || [])].reverse().sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const list = sorted.slice(0, limit);
    if (!list.length) {
      host.replaceChildren(el('p', {class: 'muted'}, 'No activity history yet.'));
      return;
    }
    const groups = new Map();
    for (const e of list) {
      const day = (e.at || '').slice(0, 10);
      const label = day === today ? 'TODAY' : dateText(e.at, 'day');
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(e);
    }
    const nodes = [];
    for (const [label, rows] of groups) {
      nodes.push(el('div', {class: 'st-hist-date'}, label));
      for (const e of rows) {
        nodes.push(box('st-hist-item',
          el('span', {class: 'st-hist-dot'}, '◆'),
          el('span', {class: 'st-hist-text'}, eventSentence(e)),
          el('time', {class: 'st-hist-time'}, dateText(e.at, 'time'))
        ));
      }
    }
    if ((entries || []).length > limit) {
      nodes.push(btn('More', () => { limit += 10; draw(); }, {class: 'st-hist-more'}));
    }
    host.replaceChildren(...nodes);
  }
  draw();
  return host;
}

export function deviceBreadcrumb(d) {
  if (!d) return link('/devices', 'Devices');
  const r = room(d.room_id);
  return box('breadcrumb', link('/rooms', 'Rooms'), icon('chevron'), link(roomUrl(r), displayRoomName(r)),
    icon('chevron'), displayName(d));
}

export function detailPage(closeFn) {
  const d = state.detail;
  const r = room(d.room_id);
  const prefs = loadPrefs(state.household_name);
  const settingsHost = box('st-gear-panel');
  settingsHost.hidden = true;

  function toggleGear() {
    settingsHost.hidden = !settingsHost.hidden;
    if (!settingsHost.hidden) {
      const nameIn = el('input', {type: 'text', value: displayName(d), 'aria-label': 'Device label'});
      const unit = loadPrefs(state.household_name).tempUnit || 'F';
      settingsHost.replaceChildren(
        box('form-stack',
          field('Device label', nameIn),
          d.brand ? el('p', {class: 'muted'}, 'Model: ' + d.brand + ' ' + d.model) : null,
          box('actions',
            btn('Save', () => {
              const p = loadPrefs(state.household_name);
              if (nameIn.value.trim()) p.deviceAliases[d.device_id] = { ...(p.deviceAliases[d.device_id] || {}), name: nameIn.value.trim() };
              savePrefs(state.household_name, p);
              settingsHost.hidden = true;
              state.refresh?.();
            }, {class: 'adv-btn primary'}),
            btn('Switch to °' + (unit === 'F' ? 'C' : 'F'), () => {
              const p = loadPrefs(state.household_name);
              p.tempUnit = unit === 'F' ? 'C' : 'F';
              savePrefs(state.household_name, p);
              state.refresh?.();
            }, {class: 'adv-btn'})
          )
        )
      );
    }
  }

  const snapSrc = snapshotUrl(d);
  const camera =
    d.type === 'camera'
      ? el(
          'figure',
          {class: 'snapshot'},
          d.snapshot_status === 'ready'
            ? el('img', {
                src: snapSrc,
                alt: displayRoomName(r) + ' camera photograph'
              })
            : el('p', {}, 'No snapshot available.'),
          d.snapshot_status === 'ready' ? el('figcaption', {}, displayRoomName(r) + ' · Live room snapshot') : null
        )
      : null;

  const refreshCard = box('st-cap-card st-refresh-card',
    el('span', {class: 'st-cap-label'}, 'Refresh'),
    btn(icon('refresh'), () => state.refresh?.(true), {class: 'st-refresh-circle', 'aria-label': 'Refresh device', 'data-action': 'refresh'})
  );

  const favIds = new Set(prefs.favorites[d.room_id] || []);
  const isFav = favIds.has(d.device_id);

  return [
    box(
      'detail-title st-dlg-head',
      box('grow',
        el('h1', {}, displayName(d)),
        el('p', {class: 'st-dlg-sub'}, displayRoomName(r) + (d.brand ? ' · ' + d.brand + ' ' + d.model : ''))
      ),
      box('actions',
        btn(icon('star'), () => { toggleFavorite(d.room_id, d.device_id); state.refresh?.(); }, {class: 'st-dlg-icon' + (isFav ? ' active' : ''), 'aria-label': isFav ? 'Remove favorite' : 'Set as favorite', title: 'Favorite'}),
        btn(icon('gear'), toggleGear, {class: 'st-dlg-icon', 'aria-label': 'Device settings', title: 'Settings'}),
        online(d)
      )
    ),
    settingsHost,
    box(
      'detail-grid st-dlg-cols',
      box(
        'st-dlg-left',
        box('st-cap-card st-state-card',
          el('small', {}, 'Current state'),
          el('h2', {'data-device-state': d.device_id}, tileStateText(d))
        ),
        camera,
        ...controls(d),
        refreshCard
      ),
      box('detail-history st-dlg-right',
        el('h2', {}, 'Activity history'),
        groupedHistory(state.history)
      )
    ),
    closeFn ? box('st-dlg-footer', btn('Done', closeFn, {class: 'st-done-btn'})) : null
  ];
}
