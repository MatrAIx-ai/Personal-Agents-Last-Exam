import { observe } from './clock.js';
let csrf, available;
const retries = new Map();
export let sessionKey;
export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) history.replaceState(null, '', location.pathname + location.search);
  const session = await request('/session', token ? { token } : undefined);
  csrf = session.csrf;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(csrf));
  sessionKey = Array.from(new Uint8Array(digest, 0, 12), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const discovery = await request('/api/tools');
  available = new Set(discovery.tools.map((tool) => tool.name.replace(/^postyard\./, '')));
}
async function request(url, payload) {
  let res;
  try {
    res = await fetch(
      url,
      payload
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || '' },
            body: JSON.stringify(payload),
          }
        : {},
    );
  } catch (error) {
    throw Object.assign(Error('Could not reach Postyard. Check your connection and try again.'), {
      code: 'network_error',
      network: true,
      cause: error,
    });
  }
  let result;
  try {
    result = await res.json();
  } catch (error) {
    throw Object.assign(Error('Could not reach Postyard. Check your connection and try again.'), {
      code: 'network_error',
      network: true,
      cause: error,
    });
  }
  if (!res.ok) throw Error(result.error || 'Could not reach Postyard.');
  return result;
}
export const has = (name) => available.has(name);
export async function call(name, args = {}) {
  if (!has(name)) throw Error('This action is unavailable in this session.');
  const r = await request('/api/call', { name: 'postyard.' + name, arguments: args });
  if (!['ok', 'committed'].includes(r.status)) {
    const message =
      {
        stale_version: 'This changed elsewhere',
        revision_mismatch: 'This changed elsewhere',
        schedule_in_past: 'Choose a time after the current publishing clock.',
        not_found: 'This item is unavailable.',
        not_published: 'This item is no longer public.',
      }[r.status] ||
      r.message?.replaceAll('_', ' ') ||
      'Unable to complete this action.';
    throw Object.assign(Error(message), { code: r.status });
  }
  observe(r, sessionKey);
  return r;
}
export async function write(name, args, version) {
  const payload = { ...args, expected_version: version },
    key = JSON.stringify([name, payload]);
  if (!retries.has(key)) retries.set(key, 'web-' + crypto.randomUUID());
  payload.request_id = retries.get(key);
  let result;
  try {
    result = await call(name, payload);
  } catch (error) {
    if (error.network || error instanceof TypeError) result = await call(name, payload);
    else throw error;
  }
  retries.delete(key);
  return result;
}
export async function pages(read, name, args = {}) {
  const items = [];
  let cursor;
  do {
    const result = await read(name, { ...args, limit: 100, ...(cursor ? { cursor } : {}) });
    items.push(...result.items);
    cursor = result.next_cursor;
  } while (cursor);
  return items;
}
