import { observedTime } from './clock.js';
import { icon } from './icons.js';
export { icon };
export const enc = value => encodeURIComponent(value).replaceAll('.', '%2E');
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter((x) => x != null && x !== false));
  return node;
}
export const box = (cls, ...children) => h('div', { class: cls }, children);
export const link = (url, label, cls, attrs = {}) => h('a', { href: url, class: cls, ...attrs }, label);
export const btn = (label, click, cls = 'button', attrs = {}) =>
  h('button', { type: 'button', class: cls, onclick: click, ...attrs }, label);
export function field(label, input) {
  input.setAttribute('aria-label', label);
  return h('label', { class: 'field' }, h('span', {}, label), input);
}
export const input = (name, type = 'text', value = '') => h('input', { name, type, value });
export const area = (name, value = '', rows = 4) => h('textarea', { name, rows }, value);
export const empty = (title, detail) => box('empty', h('h3', {}, title), detail && h('p', {}, detail));
export const profileUrl = (handle) => '/@' + enc(handle);
export const postUrl = (id) => '/posts/' + enc(id);
export const threadUrl = (id) => '/notes/' + enc(id);
export const editUrl = (id) => '/dashboard/posts/' + enc(id) + '/edit';
export const tagUrl = (tag) => '/t/' + enc(tag);
export const num = (n) => Number(n).toLocaleString('en-US');
export const zone = 'America/Los_Angeles';
const calendarYear = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric' });
const otherYear = value => calendarYear.format(new Date(value)) !== calendarYear.format(observedTime());
const shortDate = { timeZone: zone, month: 'short', day: 'numeric' };
const monthDay = new Intl.DateTimeFormat('en-US', shortDate);
const withYear = new Intl.DateTimeFormat('en-US', { ...shortDate, year: 'numeric' });
const withTime = new Intl.DateTimeFormat('en-US', {
  ...shortDate, year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});
export function date(value, full = false) {
  const format = full ? withTime : otherYear(value) ? withYear : monthDay;
  return format.format(new Date(value));
}
export function time(value, mode = 'short') {
  let label = date(value, mode === 'full');
  if (mode === 'relative' && !otherYear(value)) {
    const seconds = Math.max(0, (observedTime() - Date.parse(value)) / 1000);
    if (seconds < 60) label = 'now';
    else if (seconds < 3600) label = Math.floor(seconds / 60) + 'm';
    else if (seconds < 86400) label = Math.floor(seconds / 3600) + 'h';
    else if (seconds < 604800) label = Math.floor(seconds / 86400) + 'd';
  }
  return h('time', { datetime: value, title: date(value, true) }, label);
}
export function scheduleTime(local) {
  if (!local) throw Error('Choose a date and time in Pacific time.');
  const match = /^(\d+)-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(local).trim());
  if (!match) throw Error('Enter a valid date and time in Pacific time.');
  const [, yStr, mStr, dStr, hStr, minStr] = match;
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);
  if (
    yStr.length !== 4 ||
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59
  ) {
    throw Error('Enter a valid date and time between 2000 and 2100 in Pacific time.');
  }
  const probe = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    Number.isNaN(probe.getTime()) ||
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw Error('Enter a valid calendar date in Pacific time.');
  }
  const target = probe.getTime();
  const normalized = yStr + '-' + mStr + '-' + dStr + 'T' + hStr + ':' + minStr;
  for (const offset of [7, 8]) {
    const instant = new Date(target + offset * 3600000);
    const fmt = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    if (fmt.format(instant).replace(' ', 'T') === normalized) return instant.toISOString();
  }
  throw Error('Choose an hour that exists in Pacific time.');
}
export function tabs(items, active) {
  return h(
    'nav',
    { class: 'tabs', 'aria-label': 'View' },
    items.map(([name, url, key]) =>
      link(url, name, key === active ? 'active' : '', {
        'aria-current': key === active ? 'page' : null,
      }),
    ),
  );
}
export function safeLink(url) {
  try {
    const u = new URL(url);
    if (u.origin === 'https://postyard.example') {
      const match = u.pathname.match(/^\/@([A-Za-z0-9_]+)(?:\/(?:notes\/([^/]+)|([^/]+)))?\/?$/);
      if (match)
        return link(
          match[2]
            ? threadUrl(decodeURIComponent(match[2]))
            : profileUrl(match[1]) + (match[3] ? '/' + enc(decodeURIComponent(match[3])) : ''),
          url,
          'external',
        );
    }
    if (['https:', 'http:'].includes(u.protocol))
      return link(u.href, url, 'external', { rel: 'noreferrer', target: '_blank' });
  } catch {}
  return document.createTextNode(url);
}
let knownHandles = null;
export function setKnownHandles(handles) {
  knownHandles = handles instanceof Set ? handles : null;
}
export function inlineCode(text) {
  const spans = /(?<!`)((`+))(?!`)([^\n]*?)(?<!`)\1(?!`)/g;
  const parts = [];
  let start = 0;
  let match;
  while ((match = spans.exec(text))) {
    const value = match[3];
    if (match[1].length === 1 && /\s$/.test(value) && /^\w/.test(text.slice(match.index + match[0].length))) {
      spans.lastIndex--;
      continue;
    }
    if (match.index > start) parts.push(text.slice(start, match.index));
    parts.push(h('code', {}, value.startsWith(' ') && value.endsWith(' ') && value.trim() ? value.slice(1, -1) : value));
    start = match.index + match[0].length;
  }
  if (start < text.length) parts.push(text.slice(start));
  return parts;
}
const richToken = /(https?:\/\/[^\s<>]+|(?<![\p{L}\p{N}_/])#[\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*|(?<![A-Za-z0-9._%+-])@[A-Za-z0-9_]+(?!\.[A-Za-z]))/gu;
export function rich(text, opts = {}) {
  const handles = opts instanceof Set ? opts : (opts.handles ?? knownHandles);
  const hashtags = opts instanceof Set ? true : (opts.hashtags ?? true);
  return text.split(richToken).flatMap((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith('#')) {
      if (!hashtags) return part;
      return link('/search?q=' + enc(part), part);
    }
    if (part.startsWith('@')) {
      const handle = part.slice(1);
      if (handles && !handles.has(handle.toLowerCase())) return part;
      return link(profileUrl(handle), part);
    }
    // Keep sentence punctuation and unmatched closing delimiters outside the link.
    let url = part.replace(/[.,;:!?]+$/, '');
    for (const [open, close] of [['(', ')'], ['[', ']']]) {
      while (url.endsWith(close) && url.split(close).length > url.split(open).length) url = url.slice(0, -1);
    }
    return [safeLink(url), part.slice(url.length)];
  });
}
export const waiting = 'Waiting for owner confirmation';
export function status(post) {
  return post.pending || post.status === 'pending_owner_confirmation'
    ? waiting
    : post.status === 'scheduled'
      ? 'Scheduled for ' + date(post.publish_at, true)
      : post.status[0].toUpperCase() + post.status.slice(1);
}
export const chip = (p) => h('span', { class: 'chip ' + (p.pending ? 'pending' : p.status) }, status(p));
export function toast(message, error = false) {
  const node = document.querySelector('#toast');
  node.setAttribute('role', error ? 'alert' : 'status');
  node.classList.toggle('error', error);
  node.textContent = message;
}
export function dialog(title, description, label, action, extra) {
  const d = h('dialog', { 'aria-label': title }),
    err = box('form-error'),
    cancel = btn('Cancel', () => d.close());
  const commit = btn(
    label,
    (e) => {
      if (e && e.detail >= 2) return;
      action(d, err);
    },
    'button primary',
  );
  // Guard newly opened confirmation dialogs against accidental phone double-taps.
  commit.disabled = true;
  const unlock = setTimeout(() => {
    if (d.isConnected) commit.disabled = false;
  }, 400);
  d.append(
    h('h2', {}, title),
    h('p', {}, description),
    ...(extra ? [extra] : []),
    err,
    box('actions', cancel, commit),
  );
  d.addEventListener(
    'close',
    () => {
      clearTimeout(unlock);
      d.remove();
    },
    { once: true },
  );
  document.body.append(d);
  d.showModal();
  cancel.focus();
  return d;
}
export function nav(c) {
  const items = [
    ['home', 'Home', '/'],
    ['notes', 'Notes', '/notes'],
    ['dashboard', 'Dashboard', '/dashboard'],
    ['bell', 'Notifications', '/notifications'],
    ['profile', 'Profile', profileUrl(c.me.handle)],
    ['check', 'Confirmations', '/confirmations'],
  ];
  return h(
    'nav',
    { class: 'side-nav', 'aria-label': 'Community' },
    items.map(([glyph, name, url]) => {
      const active =
        url === '/' ? ['/', '/latest', '/top'].includes(location.pathname) : location.pathname === url;
      return link(url, [icon(glyph), name], active ? 'selected' : '', {
        'aria-current': active ? 'page' : null,
      });
    }),
  );
}
