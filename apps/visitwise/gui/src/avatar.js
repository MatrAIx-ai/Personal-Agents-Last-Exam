// Provider pictures. A provider with a published photo shows it (provider.photo.src, a small square WebP under
// /photos/, written by tools/build-photos.cjs from the saved listing pages); a provider whose listing shows no photo
// gets the neutral no-photo picture, a plain head-and-shoulders outline in a grey circle, as listings show one. Nothing
// is drawn to look like a person. A care site (an urgent care clinic, an imaging center) is not a person: it gets a
// building in the same grey circle. A photo that fails to load falls back to the same picture. The picture is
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

// A care site, not a person: the record has no first and last name, or, in a list that does not send them, its specialty is
// one of the ten that are kinds of place.
const SITES = new Set(['ct-scan-facilities', 'immediate-care-clinics', 'mammography-facilities', 'mri-facilities', 'orthopedic-immediate-care-clinics', 'pediatric-immediate-care-clinics', 'retail-clinics', 'ultrasound-facilities', 'urgent-care', 'x-ray-facilities']);
export const isSite = p => (p.first_name !== undefined ? !p.first_name && !p.last_name : !p.credential && !!p.primary_specialty && SITES.has(p.primary_specialty.id));
function building(size) {
  return s('svg', {viewBox: '0 0 120 120', width: size, height: size, class: 'portrait-img portrait-none', 'aria-hidden': 'true', focusable: 'false'},
    s('circle', {cx: 60, cy: 60, r: 60, class: 'portrait-none-bg'}),
    s('path', {d: 'M34 90V42a4 4 0 0 1 4-4h44a4 4 0 0 1 4 4v48H68V74a3 3 0 0 0-3-3H55a3 3 0 0 0-3 3v16z', class: 'portrait-none-fg'}),
    s('path', {d: 'M56 46h8v6h6v8h-6v6h-8v-6h-6v-8h6z', class: 'portrait-none-bg'}));
}
const blank = (p, size) => (p && isSite(p) ? building(size) : outline(size));

const hasPhoto = p => !!(p && p.photo && typeof p.photo.src === 'string' && /^\/photos\/[A-Za-z0-9_.-]+\.(webp|jpg|png)$/.test(p.photo.src));

// portrait(provider, {size, video}): provider is any provider summary the App returns (search, profile, visits).
export function portrait(p, {size = 96, video = false, cls = ''} = {}) {
  const box = h('span', {class: 'avatar portrait portrait-' + size + (cls ? ' ' + cls : ''),
    dataset: {photo: hasPhoto(p) ? 'yes' : 'none', ...(p && isSite(p) ? {site: 'yes'} : {})}});
  if (hasPhoto(p)) {
    // width and height are the photo's own (the seed's photo.width/height); the size class sets how large it shows.
    const dim = v => (Number.isInteger(v) && v > 0 ? v : size);
    const img = h('img', {class: 'portrait-img', src: p.photo.src, width: dim(p.photo.width), height: dim(p.photo.height), alt: '', loading: 'lazy', decoding: 'async', draggable: 'false'});
    img.addEventListener('error', () => { box.dataset.photo = 'none'; img.replaceWith(blank(p, size)); }, {once: true});
    box.append(img);
  } else box.append(blank(p, size));
  if (video) box.append(h('span', {class: 'portrait-badge', title: 'Offers video visits'}, icon('video', 'icon-sm')));
  return box;
}
export const offersVideo = p => !!(p && (p.telehealth || (p.visit_types || []).includes('video')));
