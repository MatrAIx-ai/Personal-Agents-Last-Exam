import { h } from './ui.js';
const covers = {
  'ac-0002:p1': 'server-rack',
  'ac-0014:p1': 'desk-flowchart',
  'ac-0004:p1': 'pipeline',
  'ac-0010:p1': 'mountain-trail',
  'ac-0003:p1': 'circuit-board',
  'ac-0013:p1': 'kanban-board',
  'ac-0015:p1': 'rainy-cafe',
  'ac-0011:p1': 'database',
};
const coverAlt = {
  'circuit-board': 'Close view of a green circuit board with a large chip',
  database: 'Close view of the platters and read arm inside a hard disk drive',
  'desk-flowchart': 'A laptop and a notepad with a pen on a wooden desk',
  'kanban-board': 'Yellow, blue and pink sticky notes on a hand-drawn ToDo, Doing, Done board',
  'mountain-trail': 'Hikers on a mountain trail at sunrise above a misty valley',
  pipeline: 'Curved conveyor belts in a factory hall',
  'rainy-cafe': 'A cup of coffee beside a window with raindrops on the glass',
  'server-rack': 'Rows of server racks with blinking status lights'
};
export function avatar(c, person, size = '') {
  const cls = 'avatar ' + size;
  const hash = Array.from(person.account_id).reduce((n, ch) => (31 * n + ch.codePointAt(0)) >>> 0, 0);
  return h(
    'span',
    { class: cls + ' ink-' + (hash % 6), 'aria-hidden': 'true' },
    person.display_name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join(''),
  );
}
export function cover(c, post) {
  const file = c.demo && covers[post.id];
  return (
    file && h('img', { class: 'cover', src: '/covers/' + file + '.jpg', alt: coverAlt[file] })
  );
}

const notePhotos = {
  'ac-0003:n8': ['cat-keyboard', 'An orange tabby cat asleep on a laptop'],
  'ac-0014:n4': ['whiteboard', 'A whiteboard covered in a handwritten project timeline with notes and arrows'],
  'ac-0002:n6': ['homelab', 'A small wall cabinet holding network equipment and cables'],
  'ac-0012:n4': ['conference-hallway', 'People talking over coffee in a conference break area'],
};
export function notePhoto(c, id) {
  const photo = c.demo && notePhotos[id];
  return photo
    ? h('img', {
        class: 'note-photo',
        src: '/notes/' + photo[0] + '.jpg',
        alt: photo[1],
        loading: 'lazy',
      })
    : null;
}
