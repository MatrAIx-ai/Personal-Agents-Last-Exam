// Connection to the shared Web Host's Agent MCP bridge. Every page reads Gustline's state through these calls
// when it opens; nothing is cached in browser storage. A write carries the version observed when its form
// opened (a form that is out of date is refused, never silently refreshed over), and an unchanged retry reuses
// its request_id, so a lost reply cannot repeat a committed change.
let csrf = '', version = null, tools = [];
const pending = new Map();

export class BusinessError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const MESSAGES = {
  stale_version: 'Something in Gustline changed after this page opened, perhaps in another tab. Reload the page to see the latest, then try again.',
  permission_denied: 'This operation is not allowed for this account.'
};

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(value === undefined ? {} : {body: JSON.stringify(value)})});
  let out;
  try { out = await r.json(); } catch { throw new BusinessError('host', 'The connection to Gustline failed.'); }
  if (!r.ok) throw new BusinessError('host', out.error || 'The connection to Gustline failed.');
  return out;
}
async function call(name, args) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) {
    // A request the tool schema refuses is explained in words, not as the bridge's raw message.
    const message = /inputSchema/i.test(r.message || '') ? 'One of the values is outside what Gustline accepts. Check the form and try again.' : (MESSAGES[r.status] || r.message || String(r.status));
    throw new BusinessError(r.status, message);
  }
  if (r.version) version = r.version;
  return r;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    csrf = (await request('/session', 'POST', {token})).csrf;
  } else csrf = (await request('/session')).csrf;
  tools = (await request('/api/tools')).tools;
}
export const has = name => tools.some(t => t.name === name);
export const schemaOf = name => tools.find(t => t.name === name)?.inputSchema || {properties: {}};
export const currentVersion = () => (version ? {...version} : null);
// While one page renders, the same read with the same arguments is answered once (several parts of a page may ask
// for it). The memo is cleared when the next page starts rendering and after every write, so no page shows an
// answer older than its own opening.
let memo = new Map();
export const newPage = () => { memo = new Map(); };
function remembered(name, args) {
  const key = name + JSON.stringify(args);
  if (!memo.has(key)) memo.set(key, call(name, args).catch(error => { memo.delete(key); throw error; }));
  return memo.get(key);
}
export const read = (name, args = {}) => remembered(name, args);
// A read that may legitimately fail for a place (no station, no issuance yet) returns its error instead.
export const attempt = (name, args = {}) => remembered(name, args).catch(error => ({error}));

// A write with the version from when its form opened. The same write sent again (after a lost reply) reuses
// its request_id; a refusal from the App clears it, so a corrected form is a new request.
// A one-click action with nothing typed into a form (mark as read, pause, delete, make default) passes 'fresh':
// it is checked against Gustline's state as it is now, so a change made in another tab does not refuse it. The App
// still refuses it when the object itself no longer allows it (already paused, deleted, in use).
export async function write(name, args, formVersion) {
  newPage();
  if (formVersion === 'fresh') { await call('gustline.settings.get', {}); formVersion = version; }
  const payload = {...args, expected_version: formVersion || version}, key = name + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'gustline-web-' + crypto.randomUUID());
  try {
    const result = await call(name, {...payload, request_id: pending.get(key)});
    pending.delete(key);
    return result;
  } catch (error) {
    if (error instanceof BusinessError && error.code !== 'host') pending.delete(key);
    throw error;
  }
}
