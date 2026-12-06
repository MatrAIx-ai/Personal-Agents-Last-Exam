import {el, box, btn, icon, badge, link, option, field, count, switcher, section, empty, dataTable} from './ui.js';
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
  dateText
} from './household.js';
import {timeline} from './records.js';

export function roomImage(r) {
  const key = roomIcon(r);
  return box('room-icon', key ? el('img', {src: '/icons/' + key + '.png', alt: ''}) : icon('rooms'));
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
  const on = d.observed.power === 'on';
  return switcher(deviceName(d) + ' power', on, () => command(d, on ? 'turn_off' : 'turn_on'));
}
function tile(d) {
  const a = el(
    'a',
    {href: deviceUrl(d), 'data-device-id': d.device_id, class: 'tile-link'},
    badge(d.type, 'device-symbol'),
    el('strong', {}, deviceName(d)),
    el('small', {}, stateText(d))
  );
  return box(
    'device-tile card',
    a,
    ['light', 'switch'].includes(d.type) ? power(d) : el('span', {class: 'corner'}, icon('chevron'))
  );
}
export function roomsPage() {
  const url = new URL(location.href);
  const selected = room(url.searchParams.get('room'));
  let floor = url.searchParams.get('floor') || selected?.floor || 'main';
  if (!['main', 'upper', 'all'].includes(floor)) floor = 'all';
  const filters = box(
    'chips',
    el('a', {href: '/rooms', class: !selected ? 'chosen' : '', 'aria-current': !selected ? 'true' : null}, icon('rooms'), 'All rooms'),
    state.rooms.map((r) =>
      el('a', {
        href: roomUrl(r),
        class: r === selected ? 'chosen' : '',
        'aria-current': r === selected ? 'true' : null
      }, roomImage(r), roomName(r))
    )
  );
  const onFloor = state.rooms.filter((r) => floor === 'all' || r.floor === floor);
  const floorMap = box('plan-body',
    box('plan-image', el('img', {src: '/plans/' + floor + '.png', alt: floor === 'all' ? 'Whole house floor plan' : cap(floor) + ' floor plan'})),
    el('ul', {class: 'plan-legend', 'aria-label': 'Rooms on this floor'}, onFloor.map((r) =>
      el('li', {}, el('a', {href: roomUrl(r) + '#room-' + encodeURIComponent(r.room_id)},
        roomImage(r), el('span', {}, roomName(r)), el('small', {}, count(roomDevices(r).length, 'device')), icon('chevron')))
    ))
  );
  floorMap.id = 'floor-map';
  floorMap.hidden = !(selected || url.searchParams.has('floor'));
  const toggle = btn('', () => {
    floorMap.hidden = !floorMap.hidden;
    labelMap();
  }, {'aria-controls': floorMap.id});
  function labelMap() {
    toggle.textContent = floorMap.hidden ? 'Show floor plan' : 'Hide floor plan';
    toggle.setAttribute('aria-expanded', String(!floorMap.hidden));
  }
  labelMap();
  const plan = box(
    'plan card',
    box(
      'plan-header',
      box('', el('h2', {}, 'Floor plan'),
        el('p', {}, count(onFloor.length, 'room') + ' · ' + count(onFloor.flatMap(roomDevices).length, 'device'))),
      box('actions', toggle, box('segments', ['main', 'upper', 'all'].map((f) =>
        el('a', {href: '/rooms?floor=' + f, 'aria-pressed': String(floor === f), role: 'button'}, cap(f))
      )))
    ),
    floorMap
  );
  const sections = (selected ? [selected] : state.rooms).map((r) => {
    const devices = roomDevices(r);
    const title = [roomImage(r), roomName(r)];
    const group = section(
      title,
      box('device-grid', devices.map(tile)),
      el('small', {}, count(devices.length, 'device') + ' · ' + roomSummary(r))
    );
    group.id = 'room-' + encodeURIComponent(r.room_id);
    return group;
  });
  return [filters, plan, box('room-grid', sections)];
}
export function devicesPage() {
  const params = new URLSearchParams(location.search);
  const kinds = Object.keys(types).filter((t) => state.devices.some((d) => d.type === t));
  const select = el(
    'select',
    {'aria-label': 'Device type'},
    option('', 'All types'),
    kinds.map((t) => option(t, types[t] + ' (' + state.devices.filter(d => d.type === t).length + ')', params.get('type')))
  );
  const search = el('input', {
    type: 'search',
    placeholder: 'Search devices',
    'aria-label': 'Search devices',
    value: params.get('q') || ''
  });
  const list = box('device-lists');
  function filter() {
    const query = new URLSearchParams();
    if (search.value) query.set('q', search.value);
    if (select.value) query.set('type', select.value);
    history.replaceState(null, '', '/devices' + (query.size ? '?' + query : ''));
    const term = search.value.trim().toLowerCase();
    const devices = state.devices.filter(d =>
      (!select.value || d.type === select.value) &&
      (deviceName(d) + ' ' + roomName(room(d.room_id))).toLowerCase().includes(term)
    );
    const rows = devices.map(d => {
      const r = room(d.room_id);
      const name = el('a', {class: 'device-name', href: deviceUrl(d), 'data-device-id': d.device_id},
        icon(d.type), deviceName(d));
      return el('tr', {class: 'device-row'}, [
        name, roomName(r), cap(r?.floor), types[d.type], stateText(d), online(d),
        commands[d.type] ? count(commands[d.type].length, 'action') : 'Read only',
        d.fault ? cap(d.fault) : 'None', d.device_id,
        el('a', {href: deviceUrl(d), 'aria-label': 'Open ' + deviceName(d)}, 'Open', icon('chevron'))
      ].map(value => el('td', {}, value)));
    });
    list.replaceChildren(rows.length
      ? dataTable('Household devices', ['Device', 'Room', 'Floor', 'Type', 'State', 'Connection', 'Controls', 'Fault', 'Device ID', 'Details'], rows)
      : empty('search', 'No matching devices', 'Try another name, room or device type.'));
  }
  select.onchange = filter;
  search.oninput = filter;
  filter();
  return [box('filters', box('search', icon('search'), search), select), list];
}
function slider(d, name) {
  const {key, label, min, max, unit} = parameters[name];
  const value = d.observed[key];
  const output = el('output', {}, value + unit);
  const input = el('input', {
    type: 'range',
    min,
    max,
    value,
    'aria-label': label,
    'data-field': key,
    'aria-valuetext': value + unit
  });
  input.oninput = () => {
    output.textContent = input.value + unit;
    input.setAttribute('aria-valuetext', output.textContent);
  };
  input.onchange = () => command(d, name, {[key]: Number(input.value)});
  return box(
    'control',
    box('between', el('strong', {}, label), output),
    input,
    box('range-scale', min + unit, el('span', {}, max + unit))
  );
}
function controls(d) {
  const s = d.observed;
  const row = (name, item) => box('control between', el('strong', {}, name), item);
  const buttons = (a, b) =>
    box(
      'control actions',
      ...[a, b].map((name) => btn(cap(name), () => command(d, name), {'data-action': name}))
    );
  if (d.type === 'light' || d.type === 'switch')
    return [
      row('Power', power(d)),
      ...(d.type === 'light' ? [slider(d, 'set_brightness'), slider(d, 'set_color_temperature')] : [])
    ];
  if (d.type === 'blind') return [slider(d, 'set_position'), buttons('open', 'close')];
  if (d.type === 'lock') return [buttons('lock', 'unlock')];
  if (d.type === 'garage') return [buttons('open', 'close')];
  if (d.type === 'thermostat') {
    const mode = el(
      'select',
      {'aria-label': 'Thermostat mode', onchange: (e) => command(d, 'set_mode', {mode: e.target.value})},
      Object.entries(parameters.set_mode.values).map(([v, name]) => option(v, name, s.thermo_mode))
    );
    const step = (n) =>
      btn(icon(n < 0 ? 'minus' : 'plus'), () => command(d, 'set_setpoint', {setpoint: s.setpoint + n}), {
        'aria-label': n < 0 ? 'Lower temperature' : 'Raise temperature'
      });
    return [
      row('Target temperature', box('stepper', step(-1), el('b', {}, s.setpoint + ' °F'), step(1))),
      row('Thermostat mode', mode),
      box(
        'control muted',
        'Room temperature ' +
          d.current_temperature +
          ' °F · Owner range ' +
          d.owner_min +
          ' to ' +
          d.owner_max +
          ' °F'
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
        class: 'control form-stack',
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
      el('button', {class: 'primary', 'data-action': 'share-camera'}, 'Share camera')
    );
    return [
      row(
        'Privacy mode',
        switcher('Privacy mode', privacy, () =>
          command(d, 'set_privacy', {privacy: privacy ? 'privacy_off' : 'privacy_on'})
        )
      ),
      share,
      ...d.sessions
        .filter((x) => x.status === 'active')
        .map((x) =>
          row(
            'Sharing since ' + dateText(x.started_at, 'time'),
            btn('Stop sharing', () => state.write('camera.share.stop', {session_id: x.session_id}), {
              'data-action': 'stop-share',
              'data-session-id': x.session_id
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
          class: 'control form-stack',
          onsubmit: (e) => {
            e.preventDefault();
            command(d, 'announce', {text: input.value});
          }
        },
        field('Announcement', input),
        el('button', {class: 'primary'}, icon('speaker'), 'Announce')
      ),
      ...d.announcements
        .slice(-3)
        .reverse()
        .map((a) => row(dateText(a.at), a.text))
    ];
  }
  return [row('Sensor reading', stateText(d)), row('Connection', online(d))];
}
export function deviceBreadcrumb(d) {
  if (!d) return link('/devices', 'Devices');
  const r = room(d.room_id);
  return box('breadcrumb', link('/rooms', 'Rooms'), icon('chevron'), link(roomUrl(r), roomName(r)),
    icon('chevron'), deviceName(d));
}
export function detailPage() {
  const d = state.detail;
  const r = room(d.room_id);
  const camera =
    d.type === 'camera'
      ? el(
          'figure',
          {class: 'snapshot'},
          d.snapshot_status === 'ready'
            ? el('img', {
                src: '/snapshots/' + encodeURIComponent(d.snapshot_asset_id.replace(/^snap-/, '')) + '.jpg',
                alt: deviceName(d) + ' snapshot'
              })
            : el('p', {}, 'No snapshot available.'),
          d.snapshot_status === 'ready' ? el('figcaption', {}, 'Saved snapshot') : null
        )
      : null;
  return [
    box(
      'detail-title',
      badge(d.type, 'mint large'),
      box('grow', el('h1', {}, deviceName(d)), el('p', {}, roomName(r))),
      online(d)
    ),
    box(
      'detail-grid',
      box(
        'card controls',
        box(
          'state-readout',
          el('small', {}, 'Current state'),
          el('h2', {'data-device-state': d.device_id}, stateText(d))
        ),
        camera,
        el('h3', {class: 'control-title'}, commands[d.type] ? 'Device controls' : 'Readings'),
        controls(d)
      ),
      box('detail-history', el('h2', {}, 'Device history'), timeline(state.history, 6))
    )
  ];
}
