import { h } from './ui.js';
import { articleFigures } from './figures.js';

const publicationAvatars = {
  'ac-2001': ['kubernetesblog.svg', 'Kubernetes Blog logo'],
  'ac-2002': ['goblog.svg', 'The Go Blog gopher mascot'],
  'ac-2003': ['rustblog.svg', 'Rust Blog logo'],
  kubernetesblog: ['kubernetesblog.svg', 'Kubernetes Blog logo'],
  goblog: ['goblog.svg', 'The Go Blog gopher mascot'],
  rustblog: ['rustblog.svg', 'Rust Blog logo'],
};

const personAvatarPool = [
  ['compass.jpg', 'Antique brass and wood compass'],
  ['lighthouse.jpg', 'Illuminated lighthouse on a coast at dusk'],
  ['keyboard.jpg', 'Close view of mechanical keyboard keycaps'],
  ['typewriter.jpg', 'Vintage Adler typewriter keys'],
  ['camera-lens.jpg', 'Macro camera lens on a white surface'],
  ['succulent.jpg', 'Potted succulents in terracotta pots'],
  ['ferry.jpg', 'Ferry boat docked along a harbor'],
  ['coffee-cup.jpg', 'Glass coffee cup beneath an espresso spout'],
  ['origami.jpg', 'Strings of colorful origami paper cranes'],
  ['teapot.jpg', 'Green ceramic cube teapot on wood'],
  ['telescope.jpg', 'Dobsonian astronomy telescope outdoors'],
  ['film-roll.jpg', 'Macro view of a 35mm film strip'],
  ['cactus.jpg', 'Round cactus in a terracotta pot'],
  ['clockwork.jpg', 'Brass clock gears and pendulum'],
  ['radio.jpg', 'Vintage 1962 transistor radio outdoors'],
  ['lantern.jpg', 'Red paper lantern'],
  ['moss.jpg', 'Forest moss and bilberry shoots'],
];

const fixedPersonAvatars = {
  'ac-0001': 0,  // Tomás Reyes -> compass
  'ac-0002': 1,  // Ingrid Halvorsen -> lighthouse
  'ac-0007': 6,  // Ship -> ferry
  'ac-0021': 2,  // Lee Kern -> keyboard
  'ac-0022': 3,  // Noor Bell -> typewriter
  'ac-0023': 13, // Alix Dunn -> clockwork
  'ac-0024': 16, // Robin Moss -> moss
  'ac-0003': 2,
  'ac-0004': 3,
  'ac-0005': 4,
  'ac-0006': 5,
  'ac-0008': 7,
  'ac-0009': 8,
  'ac-0010': 9,
  'ac-0011': 10,
  'ac-0012': 11,
  'ac-0013': 12,
  'ac-0014': 13,
  'ac-0015': 14,
  'ac-0016': 15,
};

function stableHash(text) {
  return Array.from(String(text || '')).reduce((n, ch) => (31 * n + ch.codePointAt(0)) >>> 0, 0);
}

export function avatar(c, person, size = '') {
  const pub = publicationAvatars[person.account_id] || publicationAvatars[person.handle];
  if (pub) {
    return h('img', {
      class: 'avatar ' + size + ' avatar-logo',
      src: '/avatars/' + pub[0],
      alt: '',
    });
  }
  const idx = Object.hasOwn(fixedPersonAvatars, person.account_id)
    ? fixedPersonAvatars[person.account_id]
    : stableHash(person.account_id || person.handle || person.display_name) % personAvatarPool.length;
  const [file] = personAvatarPool[idx];
  return h('img', {
    class: 'avatar ' + size,
    src: '/avatars/' + file,
    alt: '',
  });
}

const articleHeaderCovers = {
  'ac-2002:p39': 'go-17years',
  'ac-2001:p12': 'k8s-1-33',
  'ac-2001:p70': 'k8s-1-35',
  'ac-2001:p102': 'k8s-1-36',
  'ac-2001:p136': 'k8s-1-37',
};

const articleHeaderByTitle = {
  'Go Turns 17': 'go-17years',
  'Kubernetes v1.33: Octarine': 'k8s-1-33',
  'Kubernetes v1.35: Timbernetes (The World Tree Release)': 'k8s-1-35',
  'Kubernetes v1.36: ハル (Haru)': 'k8s-1-36',
  'Kubernetes v1.37: Garhwal': 'k8s-1-37',
};

const containCovers = new Set(['go-17years', 'k8s-1-33', 'k8s-1-35', 'k8s-1-36', 'k8s-1-37']);

const fixedCoversById = {
  'ac-0002:p1': 'server-rack',
  'ac-0014:p1': 'desk-flowchart',
  'ac-0004:p1': 'pipeline',
  'ac-0010:p1': 'mountain-trail',
  'ac-0003:p1': 'circuit-board',
  'ac-0013:p1': 'kanban-board',
  'ac-0015:p1': 'rainy-cafe',
  'ac-0011:p1': 'database',
  'ac-0024:p4': 'server-rack',
  'ac-0023:p4': 'desk-flowchart',
  'ac-0022:p3': 'pipeline',
  'ac-0021:p3': 'mountain-trail',
  'ac-0022:p4': 'circuit-board',
  'ac-0021:p4': 'kanban-board',
  'ac-0022:p5': 'rainy-cafe',
  'ac-0001:p13': 'database',
};

const fixedCoversByTitle = {
  'What the server rack taught me about graceful shutdown': 'server-rack',
  'A desk check before the incident review': 'desk-flowchart',
  'The invisible queue in our delivery pipeline': 'pipeline',
  'Packing a map for a day offline': 'mountain-trail',
  'An afternoon with the slowest key on my keyboard': 'circuit-board',
  'Why our board has a column for waiting': 'kanban-board',
  'A notebook for the on-call handover': 'rainy-cafe',
  'Reading a Postgres plan from the leaves': 'database',
};

const topicCovers = [
  ['database', /\b(postgres|database|sql|storage|disk|table|migration|backup|checksum)\b/i],
  ['server-rack', /\b(server|rack|kubernetes|k8s|cluster|node|kube|karpenter|kueue|pod|cgroup|network|ingress|gateway|container)\b/i],
  ['pipeline', /\b(pipeline|release|build|deploy|train|queue|delivery|ci|announcing|rollout|schedule)\b/i],
  ['circuit-board', /\b(circuit|hardware|simd|cpu|compiler|memory|parser|keyboard|kernel|runtime|gc|garbage|profiler|gopls)\b/i],
  ['kanban-board', /\b(board|roadmap|goals|planning|project|review|management|survey|spotlight|director|steering|maintainer)\b/i],
  ['desk-flowchart', /\b(desk|incident|docs|design|checklist|guide|diagram|diff|css|settings|correction|envelope)\b/i],
  ['mountain-trail', /\b(trail|map|offline|journey|all hands|community|summit|conference)\b/i],
  ['rainy-cafe', /\b(notebook|on-call|handover|notes|coffee|morning|boring|quiet)\b/i],
];

const coverPool = [
  'server-rack',
  'desk-flowchart',
  'pipeline',
  'circuit-board',
  'kanban-board',
  'database',
  'mountain-trail',
  'rainy-cafe',
];

const coverAlt = {
  'circuit-board': 'Close view of a green circuit board with a large chip',
  database: 'Close view of the platters and read arm inside a hard disk drive',
  'desk-flowchart': 'A laptop and a notepad with a pen on a wooden desk',
  'go-17years': 'The Go gopher popping out of a 17th birthday cake',
  'k8s-1-33': 'Kubernetes v1.33 Octarine release badge with a castle tower and dragon at night',
  'k8s-1-35': 'Kubernetes v1.35 Timbernetes release badge with a world tree and three squirrels',
  'k8s-1-36': 'Kubernetes v1.36 Haru release badge with two cats before Mount Fuji',
  'k8s-1-37': 'Kubernetes v1.37 Garhwal release badge with Himalayan peaks and terraced hills',
  'kanban-board': 'Yellow, blue and pink sticky notes on a hand-drawn ToDo, Doing, Done board',
  'mountain-trail': 'Hikers on a mountain trail at sunrise above a misty valley',
  pipeline: 'Curved conveyor belts in a factory hall',
  'rainy-cafe': 'A cup of coffee beside a window with raindrops on the glass',
  'server-rack': 'Rows of server racks with blinking status lights',
};

function chooseCover(c, post) {
  if (!post) return null;
  if (articleHeaderCovers[post.id]) return articleHeaderCovers[post.id];
  if (post.title && articleHeaderByTitle[post.title]) return articleHeaderByTitle[post.title];
  if (c.demo && fixedCoversById[post.id]) return fixedCoversById[post.id];
  if (!c.demo && post.id !== 'ac-0002:p1' && fixedCoversById[post.id]) return fixedCoversById[post.id];
  if (post.title && fixedCoversByTitle[post.title]) return fixedCoversByTitle[post.title];
  const text = [post.title || '', ...(post.tags || [])].join(' ');
  for (const [name, pattern] of topicCovers) {
    if (pattern.test(text)) return name;
  }
  return coverPool[stableHash(post.id || post.title) % coverPool.length];
}

const knownCoverAssets = {
  'cover-checksum': 'database',
};

function knownCoverFile(image) {
  if (!image) return null;
  const mapped = knownCoverAssets[image.asset_id] || (image.source_asset_id && knownCoverAssets[image.source_asset_id]);
  if (mapped) return mapped;
  if (Object.hasOwn(coverAlt, image.asset_id)) return image.asset_id;
  if (image.source_asset_id && Object.hasOwn(coverAlt, image.source_asset_id)) return image.source_asset_id;
  return null;
}

export function cover(c, post) {
  if (!post) return null;
  if (post.cover) {
    const known = knownCoverFile(post.cover);
    // A credited local cover is a static file of the page. It still shows when the
    // Host cannot read the stored bytes, for example before the image registration is added.
    if (post.cover.status !== 'ready') {
      if (!known) return null;
      const cls = containCovers.has(known) ? 'cover cover-contain' : 'cover';
      return h('img', { class: cls, src: '/covers/' + known + '.jpg', alt: coverAlt[known] });
    }
    if (known) {
      const cls = containCovers.has(known) ? 'cover cover-contain' : 'cover';
      return h('img', { class: cls, src: '/covers/' + known + '.jpg', alt: coverAlt[known] });
    }
    if (post.cover.bytes_base64) {
      return h('img', {
        class: 'cover',
        src: blobUrl(post.cover.asset_id, post.cover.bytes_base64, post.cover.mime),
        alt: 'Cover image for ' + (post.title || 'article'),
      });
    }
    return null;
  }
  if (post.seeded === false) return null;
  const file = chooseCover(c, post);
  if (!file) return null;
  const cls = containCovers.has(file) ? 'cover cover-contain' : 'cover';
  return h('img', { class: cls, src: '/covers/' + file + '.jpg', alt: coverAlt[file] });
}

export function articleMedia(c, post) {
  const items = (post && post.media_items) || [];
  const imgs = [];
  for (const item of items) {
    if (!item || item.status !== 'ready') continue;
    const knownCover = knownCoverFile(item);
    if (knownCover) {
      imgs.push(photoImg('/covers/' + knownCover + '.jpg', coverAlt[knownCover]));
      continue;
    }
    const photo = localPhoto(item);
    if (photo) {
      imgs.push(photoImg('/notes/' + photo[0] + '.jpg', photo[1]));
      continue;
    }
    if (item.bytes_base64) {
      imgs.push(photoImg(blobUrl(item.asset_id, item.bytes_base64, item.mime), 'Image attached to this article'));
    }
  }
  return imgs.length ? h('div', { class: 'article-media' }, imgs) : null;
}

// Each photo belongs to the stored image of the note that carries it (its image asset id), never to a note id.
const notePhotos = {
  'note-photo-cat-keyboard': ['cat-keyboard', 'An orange tabby cat asleep on a laptop'],
  'note-photo-whiteboard': ['whiteboard', 'A whiteboard covered in a handwritten project timeline with notes and arrows'],
  'note-photo-jig-drawing': ['whiteboard', 'A whiteboard covered in a handwritten project timeline with notes and arrows'],
  'note-photo-homelab': ['homelab', 'A small wall cabinet holding network equipment and cables'],
  'note-photo-archive-shelf': ['homelab', 'A small wall cabinet holding network equipment and cables'],
  'note-photo-conference-hallway': ['conference-hallway', 'People talking over coffee in a conference break area'],
};

// blob: URLs for ready note images that are not copies of a credited local photo, one per asset id.
const noteImageUrls = new Map();

function blobUrl(assetId, base64, mime) {
  if (!noteImageUrls.has(assetId)) {
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    noteImageUrls.set(assetId, URL.createObjectURL(new Blob([bytes], { type: mime || 'image/jpeg' })));
  }
  return noteImageUrls.get(assetId);
}

function photoImg(src, alt) {
  return h('img', { class: 'note-photo', src, alt, loading: 'lazy' });
}

function localPhoto(image) {
  return notePhotos[image.asset_id] || (image.source_asset_id && notePhotos[image.source_asset_id]) || null;
}

// A note shows a photo only when it carries a ready stored image. A seeded photo, or a copy of one made
// when a note is posted with it, shows the credited local file. Any other ready image is shown from its
// own bytes through a blob: URL, read with notes.get when the list view did not include them.
export async function notePhoto(c, note) {
  const image = note && note.image;
  if (!image) return null;
  const photo = localPhoto(image);
  // A credited local photo is a static file of the page. It still shows when the
  // Host cannot read the stored bytes, for example before the image registration is added.
  if (image.status !== 'ready') return photo ? photoImg('/notes/' + photo[0] + '.jpg', photo[1]) : null;
  if (photo) return photoImg('/notes/' + photo[0] + '.jpg', photo[1]);
  let bytes = image.bytes_base64;
  let mime = image.mime;
  if (!bytes && note.id) {
    try {
      const got = (await c.read('notes.get', { id: note.id })).note;
      const stored = got && got.image;
      if (!stored || stored.status !== 'ready' || stored.asset_id !== image.asset_id) return null;
      const known = localPhoto(stored);
      if (known) return photoImg('/notes/' + known[0] + '.jpg', known[1]);
      bytes = stored.bytes_base64;
      mime = stored.mime;
    } catch (error) {
      if (!['not_found', 'not_published', 'permission_denied'].includes(error.code)) throw error;
      return null;
    }
  }
  if (!bytes) return null;
  return photoImg(blobUrl(image.asset_id, bytes, mime), 'Photo attached to this note');
}

// FNV-1a over UTF-16 code units, as written by scripts/article_figures.py.
function fingerprint(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

// Pictures that belong inside an imported article. They are found through the source address in
// the article's closing credit and placed only in the exact text they were collected for.
export function figuresFor(body) {
  const credit = body.slice(body.lastIndexOf('\n\n') + 2);
  if (!credit.startsWith('Originally published on ')) return [];
  for (const [address] of credit.matchAll(/https:\/\/[^\s]+?(?=\. Copyright )/g)) {
    const entry = Object.hasOwn(articleFigures, address) ? articleFigures[address] : null;
    if (entry && entry.body === fingerprint(body)) return entry.figures;
  }
  return [];
}

export function figure(f) {
  const width = Math.min(f.display, 1200);
  return h(
    'figure',
    { class: 'article-figure' },
    h('img', { src: f.src, alt: f.alt, width, height: Math.round((width * f.height) / f.width), decoding: 'async' }),
    f.caption && h('figcaption', {}, f.caption),
  );
}
