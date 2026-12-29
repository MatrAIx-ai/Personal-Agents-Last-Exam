import { observe } from './clock.js';
let csrf, available;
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
    throw Object.assign(Error(message), { code: r.status, refused: r.applied === false });
  }
  observe(r, sessionKey);
  return r;
}
// One write intent is one thing the user asked for: a tool and the content they submitted.
// The observed version is not part of it, because the write itself moves that version.
// Core replays a receipt only for the identical envelope, so an intent whose outcome is
// unknown keeps the exact envelope it first sent, and every retry resends that envelope.
const intents = new Map();
let settled = [];

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .filter((k) => value[k] !== undefined)
        .sort()
        .map((k) => [k, canonical(value[k])]),
    );
  return value;
}
const intentKey = (name, args) => JSON.stringify([name, canonical(args)]);
// Writes that compete for the same composer or record. Confirming one retires the others.
function intentSlot(name, args) {
  if (name === 'notes.post' || name === 'notes.schedule') return 'compose';
  if (name === 'notes.reply') return 'reply:' + args.reply_to;
  if (name === 'notes.repost') return 'repost:' + args.object_id;
  if (name === 'blog.drafts.create') return 'new-draft';
  if (name === 'profile.update_self') return 'profile';
  if (name.startsWith('people.')) return 'people:' + args.account_id;
  if (name.startsWith('blog.')) return 'post:' + (args.id ?? args.post_id);
  return name + ':' + args.id;
}
export const pendingIntent = (name, args, intent = args) => intents.get(intentKey(name, intent))?.args;

async function send(intent) {
  let result;
  try {
    try {
      result = await call(intent.name, intent.envelope);
    } catch (error) {
      if (!error.network) throw error;
      result = await call(intent.name, intent.envelope);
    }
  } catch (error) {
    // Core looks up the receipt before it checks the version or runs the write, so a
    // refusal proves this envelope was never applied. Anything else leaves it unknown.
    if (error.refused) intents.delete(intent.key);
    throw error;
  }
  intents.delete(intent.key);
  for (const [key, other] of intents) if (other.slot === intent.slot) intents.delete(key);
  settled.push(intent);
  return result;
}

export async function write(name, args, version, { intent = args } = {}) {
  const key = intentKey(name, intent);
  let entry = intents.get(key);
  if (!entry) {
    const expected_version = typeof version === 'function' ? await version() : version;
    entry = {
      key,
      name,
      args,
      slot: intentSlot(name, args),
      envelope: { ...args, expected_version, request_id: 'web-' + crypto.randomUUID() },
    };
    intents.set(key, entry);
  }
  return send(entry);
}

// The writes confirmed by the current user action.
export const takeSettled = () => {
  const done = settled;
  settled = [];
  return done;
};
// When the page could not refresh after a confirmed write, its old controls are still on
// screen. Pressing them again must replay that write instead of repeating it.
export function holdSettled(done) {
  for (const entry of done) intents.set(entry.key, { ...entry, held: true });
}
export function releaseHeld() {
  for (const [key, entry] of intents) if (entry.held) intents.delete(key);
}
// Leaving a page discards what was composed there.
export const forgetIntents = () => intents.clear();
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
