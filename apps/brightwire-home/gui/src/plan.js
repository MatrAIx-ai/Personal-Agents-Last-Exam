import {roomIcon, roomName, state, cap} from './household.js';

function svg(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

function planRoom(r, x, y, w, h) {
  const furnishing = roomIcon(r) || 'rooms';
  return svg('g', {transform: 'translate(' + x + ' ' + y + ')'},
    svg('rect', {width: w, height: h, class: 'plan-walls'}),
    svg('path', {d: 'M8 0h22', class: 'plan-window'}),
    svg('path', {d: 'M8 -2v4m22 -4v4', class: 'plan-jamb'}),
    svg('path', {d: 'M' + (w - 23) + ' ' + h + 'h15', class: 'plan-opening'}),
    svg('path', {d: 'M' + (w - 23) + ' ' + h + 'v-15a15 15 0 0 1 15 15', class: 'plan-door'}),
    svg('use', {class: 'plan-furniture', href: '/illustrations/furniture.svg#' + furnishing, x: 6, y: 6, width: 48, height: 27}),
    svg('text', {x: w / 2, y: h * .72, class: 'plan-label'}, roomName(r))
  );
}
export function floorPlan(selected = 'all', className = 'hero-plan') {
  const visibleRooms = state.rooms.filter(r => selected === 'all' || r.floor === selected);
  const floors = [...new Set(visibleRooms.map(r => r.floor))];
  if (!floors.length) return svg('svg', {viewBox: '0 0 280 120', role: 'img', 'aria-label': 'No rooms on this floor'},
    svg('text', {x: 140, y: 60, class: 'plan-label'}, 'No rooms on this floor'));

  const margin = 10;
  let left = margin;
  const groups = [];
  for (const floor of floors) {
    const rooms = state.rooms.filter(r => r.floor === floor);
    const cols = Math.ceil(rooms.length / 2);
    const width = cols * 104;
    // The packaged plan supplies the floor colours underneath the architectural linework.
    const backdrop = svg('svg', {width, height: 144, viewBox: '20 20 428 110', preserveAspectRatio: 'none'},
      svg('image', {href: '/plans/' + (floor === 'upper' ? 'upper' : 'main') + '.png', width: 480, height: 280}));
    groups.push(svg('g', {transform: 'translate(' + left + ' 24)'},
      svg('text', {x: 0, y: -9, class: 'plan-floor'}, cap(floor) + ' floor'),
      backdrop,
      ...rooms.map((r, i) => planRoom(r, i % cols * 104, Math.floor(i / cols) * 72, 104, 72))
    ));
    left += width + margin;
  }
  return svg('svg', {class: className, role: 'img', 'aria-label': (selected === 'all' ? 'Household' : cap(selected) + ' floor') + ' plan with ' + visibleRooms.map(roomName).join(', '),
    viewBox: '0 0 ' + left + ' 178'}, ...groups);
}
