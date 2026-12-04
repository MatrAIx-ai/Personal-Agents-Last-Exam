import { h } from './ui.js';
const portraits = {
  'ac-0001': '09',
  'ac-0002': '08',
  'ac-0003': '01',
  'ac-0004': '04',
  'ac-0005': '05',
  'ac-0006': '06',
  'ac-0007': '07',
  'ac-0008': '15',
  'ac-0009': '02',
  'ac-0010': '10',
  'ac-0011': '11',
  'ac-0012': '12',
  'ac-0013': '13',
  'ac-0014': '14',
  'ac-0015': '03',
  'ac-0016': '16',
};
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
export function avatar(c, person, size = '') {
  const photo = c.demo && portraits[person.account_id],
    cls = 'avatar ' + size;
  if (photo) return h('img', { class: cls, src: '/avatars/a' + photo + '.jpg', alt: '' });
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
    file && h('img', { class: 'cover', src: '/covers/' + file + '.jpg', alt: file.replaceAll('-', ' ') })
  );
}

const notePhotos = {
  'ac-0003:n8': ['cat-keyboard', 'A tabby asleep across a laptop keyboard'],
  'ac-0014:n4': ['whiteboard', 'Boxes and arrows on a whiteboard after a design session'],
  'ac-0002:n6': ['homelab', 'Three mini PCs and a network switch on a shelf'],
  'ac-0012:n4': ['conference-hallway', 'People chatting at the conference coffee station'],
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
