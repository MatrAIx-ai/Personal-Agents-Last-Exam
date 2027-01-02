import {el, box, span, p, btn, icon, iconBtn, link, svg, menuBtn, fill, empty, primary} from './ui.js';
import {state, device, room, roomDevices, isFav, stateText, isActive, quick, command, deviceUrl, byName} from './household.js';
import {glyph} from './pictures.js';
import {addRoom, renameRoom, removeRoom, moveDevices, editFavorites, openGroup, groupOn, groupPower} from './manage.js';
import {addDevice} from './catalog.js';

// Columns of fixed width, filled left to right into the shortest one.
const layouts = new Set();
function masonry(cls, width, gap, cards) {
  const node = el('div', {class: 'masonry ' + cls});
  node.place = () => {
    const avail = Math.max(width, document.documentElement.clientWidth - 64);
    const n = Math.max(1, Math.floor((avail + gap) / (width + gap)));
    const cols = Array.from({length: n}, () => ({h: 0, node: box('column')}));
    for (const [card, h] of cards) {
      const col = cols.reduce((a, b) => (b.h < a.h - 1 ? b : a));
      col.node.append(card);
      col.h += h + gap;
    }
    node.cols = n;
    fill(node, cols.map(c => c.node));
  };
  node.fits = () => Math.max(1, Math.floor((Math.max(width, document.documentElement.clientWidth - 64) + gap) / (width + gap)));
  node.place();
  for (const l of layouts) if (!l.isConnected) layouts.delete(l);
  layouts.add(node);
  return node;
}
window.addEventListener('resize', () => { for (const l of layouts) if (l.isConnected && l.fits() !== l.cols) l.place(); });

let dragged = null;
export function tile(d, draggable = false) {
  const q = quick(d);
  const node = el('div', {class: 'tile' + (isActive(d) ? ' on' : '') + (d.online ? '' : ' offline'), 'data-device-id': d.device_id, draggable: draggable ? 'true' : null},
    el('a', {class: 'tile-link', href: deviceUrl(d), draggable: 'false', 'data-key': 'tile-' + d.device_id}, glyph(d), span('tile-name', d.name), span('tile-state', stateText(d))),
    q ? iconBtn(q.icon, q.label, () => command(d, q.command, q.args), {class: 'icon-btn tile-power', 'data-key': 'power-' + d.device_id}) : null);
  if (draggable) {
    node.addEventListener('dragstart', e => { dragged = d.device_id; e.dataTransfer.setData('text/plain', d.device_id); e.dataTransfer.effectAllowed = 'move'; node.classList.add('dragging'); });
    node.addEventListener('dragend', () => { dragged = null; node.classList.remove('dragging'); });
  }
  return node;
}
function groupTile(g) {
  const on = groupOn(g);
  return el('div', {class: 'tile' + (on ? ' on' : ''), 'data-group-id': g.group_id},
    btn([glyph({type: 'group'}), span('tile-name', g.name), span('tile-state', (on ? 'On' : 'Off') + ' · ' + g.device_ids.length)], () => openGroup(g.group_id), {class: 'tile-link', 'data-key': 'group-' + g.group_id}),
    iconBtn('power', (on ? 'Turn off ' : 'Turn on ') + g.name, () => groupPower(g), {class: 'icon-btn tile-power', 'data-key': 'gpower-' + g.group_id}));
}
function dropZone(node, fn) {
  node.addEventListener('dragover', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); node.classList.add('over'); } });
  node.addEventListener('dragleave', e => { if (!node.contains(e.relatedTarget)) node.classList.remove('over'); });
  node.addEventListener('drop', e => {
    if (!dragged) return;
    e.preventDefault(); e.stopPropagation();
    node.classList.remove('over');
    const id = dragged; dragged = null;
    fn(id);
  });
  return node;
}

export function shield(kind) {
  const mark = kind === 'alarm' ? 'M12 7v6 M12 16.5v.5' : kind === 'away' ? 'M9.5 15.5v-3.5a2.5 2.5 0 0 1 5 0v3.5z M10.5 12v-1.5a1.5 1.5 0 0 1 3 0V12' : 'm8 12 3 3 5-6';
  return svg('svg', {viewBox: '0 0 24 24', class: 'shield ' + kind, 'aria-hidden': 'true'},
    svg('path', {d: 'M12 1.5c2.6 1.6 5.6 2.3 9 2.3v7c0 5.8-3.8 9.8-9 11.7-5.2-1.9-9-5.9-9-11.7v-7c3.4 0 6.4-.7 9-2.3z', fill: 'currentColor'}),
    svg('path', {d: mark, fill: 'none', stroke: kind === 'alarm' ? '#fff' : '#8a8a8a', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
}
export const arm = s => state.write('monitor.set', {state: s});
export function monitorControls() {
  const m = state.monitor;
  const alarm = m.alarms[m.alarms.length - 1];
  const set = (s, label) => btn(label, () => arm(s), {class: 'arm', 'data-key': 'arm-' + s});
  return box('monitor ' + (alarm ? 'alarm' : m.state),
    p('monitor-text', alarm ? alarm.summary : m.state === 'disarmed' ? 'System ready to arm' : m.label),
    link('/monitor', shield(alarm ? 'alarm' : m.state), {class: 'monitor-shield', 'aria-label': 'Open Home Monitor'}),
    box('monitor-buttons', alarm ? [btn('Dismiss', () => state.write('monitor.dismiss', {}, 'Alarm dismissed'), {class: 'arm'}), m.state !== 'disarmed' ? set('disarmed', 'Disarm') : null]
      : m.state === 'disarmed' ? [set('stay', 'Arm (stay)'), set('away', 'Arm (away)')]
        : [set('disarmed', 'Disarm'), m.state === 'stay' ? set('away', 'Arm (away)') : set('stay', 'Arm (stay)')]));
}

const rows = n => Math.ceil(n / 2);
export function dashboardPage() {
  const cards = [[el('section', {class: 'dash-card', 'data-monitor-state': state.monitor.state}, el('h2', {}, 'Brightwire Home Monitor'), monitorControls()), 233]];
  for (const r of state.rooms) {
    const favs = state.favorites.map(device).filter(d => d && d.room_id === r.room_id);
    if (!favs.length) continue;
    cards.push([el('section', {class: 'dash-card', 'data-room': r.room_id}, el('h2', {}, r.name), box('tiles', favs.map(d => tile(d)))), 60 + rows(favs.length) * 110]);
  }
  const grid = masonry('dash', 446, 24, cards);
  grid.dataset.panel = 'home';
  if (cards.length > 1) return grid;
  return [grid, state.devices.length
    ? empty('No favorite devices yet', 'Choose the devices you use most to see them here.', primary('Choose favorites', () => editFavorites()))
    : empty('Welcome home', 'Add your first device to start controlling your home.', box('row center', primary('Add device', () => addDevice()), btn('Add room', () => addRoom(), {class: 'btn glass'})))];
}

function roomCard(r) {
  const all = roomDevices(r.room_id).sort(byName);
  const favs = all.filter(d => isFav(d.device_id)), rest = all.filter(d => !isFav(d.device_id));
  const groups = state.groups.filter(g => g.room_id === r.room_id);
  const setFav = (id, favorite) => {
    const d = device(id);
    if (!d) return;
    (async () => {
      if (d.room_id !== r.room_id && !(await state.write('devices.update', {device_id: id, room_id: r.room_id}))) return;
      if (isFav(id) !== favorite) await state.write('favorites.set', {device_id: id, favorite});
    })();
  };
  const single = new URLSearchParams(location.search).get('room');
  const tools = menuBtn('dots', r.name + ' menu', () => [
    {label: 'Add device', run: () => addDevice({room: r.unassigned ? '' : r.room_id})},
    !r.unassigned && state.devices.length > all.length && {label: 'Move devices here', run: () => moveDevices(r)},
    all.length && {label: 'Edit favorites', run: () => editFavorites(r)},
    single ? {label: 'Show all rooms', href: '/rooms'} : {label: 'Show only this room', href: '/rooms?room=' + encodeURIComponent(r.room_id)},
    !r.unassigned && {label: 'Rename room', run: () => renameRoom(r)},
    !r.unassigned && {label: 'Remove room', danger: true, run: () => removeRoom(r)}
  ], {class: 'icon-btn room-menu'});
  const lower = [...groups.map(groupTile), ...rest.map(d => tile(d, true))];
  const card = el('section', {class: 'room-card', id: 'room-' + r.room_id, 'data-room': r.room_id}, tools, el('h2', {}, r.name),
    favs.length ? dropZone(box('fav-zone', p('fav-label', 'Favorite'), box('tiles', favs.map(d => tile(d, true)))), id => setFav(id, true)) : null,
    favs.length && lower.length ? el('hr') : null,
    !favs.length && all.length ? dropZone(box('drop', 'Drag devices here to set them as favorites.'), id => setFav(id, true)) : null,
    lower.length ? dropZone(box('tiles rest', lower), id => setFav(id, false)) : null,
    favs.length ? dropZone(box('drop', 'Drag devices here to remove them from favorites.'), id => setFav(id, false)) : null,
    !all.length && !groups.length ? box('room-empty', p('', 'No devices in this room'), btn('Add device', () => addDevice({room: r.room_id}), {class: 'btn glass'})) : null);
  dropZone(card, id => setFav(id, isFav(id)));
  const h = 140 + (all.length ? 80 : 90) + (favs.length ? 40 + rows(favs.length) * 110 : 0) + rows(lower.length) * 110;
  return [card, h];
}
export function roomsPage() {
  const only = room(new URLSearchParams(location.search).get('room'));
  if (!state.rooms.length && !state.groups.length) return empty('No rooms yet', 'Add rooms to organize the devices in your home.', box('row center', primary('Add room', () => addRoom()), btn('Add device', () => addDevice(), {class: 'btn glass'})));
  const cards = (only ? [only] : state.rooms).map(roomCard);
  const loose = state.groups.filter(g => !g.room_id || !room(g.room_id));
  if (loose.length && !only) cards.push([el('section', {class: 'room-card'}, el('h2', {}, 'Groups'), box('tiles rest', loose.map(groupTile))), 140 + rows(loose.length) * 110]);
  return [only ? link('/rooms', [icon('back'), 'All rooms'], {class: 'back-link'}) : null, masonry('rooms', 352, 24, cards)];
}
