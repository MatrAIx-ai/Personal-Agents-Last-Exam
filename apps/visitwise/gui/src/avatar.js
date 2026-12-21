// Provider pictures. A provider with a published photo shows it (provider.photo.src, a small square WebP under
// /photos/, written by tools/build-photos.cjs from the saved listing pages); a provider whose listing shows no photo
// gets the neutral no-photo picture, a plain head-and-shoulders outline in a grey circle, as listings show one. Nothing
// is drawn to look like a person. A photo that fails to load falls back to the same outline. The picture is
// decorative (the name is always written next to it); a small camera badge marks a provider who offers video visits.
import {h, s, icon} from './dom.js';

// The no-photo outline, built with createElementNS and presentation attributes only (the Host's CSP forbids style
// attributes).
function outline(size) {
  return s('svg', {viewBox: '0 0 120 120', width: size, height: size, class: 'portrait-img portrait-none', 'aria-hidden': 'true', focusable: 'false'},
    s('circle', {cx: 60, cy: 60, r: 60, class: 'portrait-none-bg'}),
    s('circle', {cx: 60, cy: 47, r: 21, class: 'portrait-none-fg'}),
    s('path', {d: 'M16 120 C18 90 38 76 60 76 C82 76 102 90 104 120 Z', class: 'portrait-none-fg'}));
}

const hasPhoto = p => !!(p && p.photo && typeof p.photo.src === 'string' && /^\/photos\/[A-Za-z0-9_.-]+\.(webp|jpg|png)$/.test(p.photo.src));

// portrait(provider, {size, video}): provider is any provider summary the App returns (search, profile, visits).
export function portrait(p, {size = 96, video = false, cls = ''} = {}) {
  const box = h('span', {class: 'avatar portrait portrait-' + size + (cls ? ' ' + cls : ''),
    dataset: {photo: hasPhoto(p) ? 'yes' : 'none'}});
  if (hasPhoto(p)) {
    // width and height are the photo's own (the seed's photo.width/height); the size class sets how large it shows.
    const dim = v => (Number.isInteger(v) && v > 0 ? v : size);
    const img = h('img', {class: 'portrait-img', src: p.photo.src, width: dim(p.photo.width), height: dim(p.photo.height), alt: '', loading: 'lazy', decoding: 'async', draggable: 'false'});
    img.addEventListener('error', () => { box.dataset.photo = 'none'; img.replaceWith(outline(size)); }, {once: true});
    box.append(img);
  } else box.append(outline(size));
  if (video) box.append(h('span', {class: 'portrait-badge', title: 'Offers video visits'}, icon('video', 'icon-sm')));
  return box;
}
export const offersVideo = p => !!(p && (p.telehealth || (p.visit_types || []).includes('video')));
