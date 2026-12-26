// Transport to the PALE Web Host: GET/POST /session for the CSRF token (GET on reload, POST with the access-link
// token on first open), GET /api/tools for the Agent tools this session may call, POST /api/call for every tool
// call. Calls are queued one at a time, because the Host serves one Agent MCP connection. Writes carry the Core
// version observed when their form opened and a request_id that an unchanged form reuses on retry, so a retried
// write after a lost reply is deduplicated by Core (a `duplicate` receipt) instead of applied twice.
const APP = 'visitwise.';
let csrf = '';
let observed = null;          // the latest Core version {epoch, revision} returned by any call
let queue = Promise.resolve();
let permitted = null;         // Set of tool names (without the prefix) the Host lists for this session

export class AppError extends Error {
  constructor(code, message, result) { super(message || code); this.code = code; this.result = result; }
}
export class TransportError extends Error {
  constructor(message) { super(message); this.code = 'transport'; }
}

async function http(url, method = 'GET', body) {
  let response, out;
  try {
    response = await fetch(url, {method, cache: 'no-store', credentials: 'same-origin',
      headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      body: body === undefined ? undefined : JSON.stringify(body)});
  } catch {
    throw new TransportError('The connection to Visitwise was interrupted before a reply arrived.');
  }
  try { out = await response.json(); } catch { throw new TransportError('Visitwise sent an unreadable reply.'); }
  if (!response.ok) throw new AppError(response.status === 401 || response.status === 403 ? 'access_denied' : 'host_error', out.error, out);
  return out;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);   // never keep the token in history
    csrf = String((await http('/session', 'POST', {token})).csrf);
  } else {
    csrf = String((await http('/session')).csrf);
  }
  let x = 0x811c9dc5;
  for (let i = 0; i < csrf.length; i++) { x ^= csrf.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
  scope = x.toString(16);
  const listed = await http('/api/tools');
  permitted = new Set((listed.tools || []).map(t => String(t.name)).filter(n => n.startsWith(APP)).map(n => n.slice(APP.length)));
}

// Whether the session may call a tool (the Host lists only the Agent tools the run's policy allows).
export const allowed = name => !permitted || permitted.has(name);

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

export const version = () => observed && {...observed};

// Each App call costs a few hundred milliseconds through Core, so package catalogue reads (specialties, plans), which
// change only with the Core epoch, are kept in sessionStorage as well and survive a reload or a direct visit in the
// same tab. They are re-read once per Core epoch: a seed load or a reset starts a new epoch and drops them. A stored
// copy is used only after the call already queued (household.get comes first on every page) has reported the same
// epoch. Business records (search, providers, holds, appointments) and the App's clock are never cached.
// Stored entries belong to one Host (one run): their keys carry a hash of its CSRF token, since a new Host can start
// a new run at epoch 1 again.
let scope = '';
const scoped = key => 'visitwise.v1.' + scope + '.' + key;
const load = key => { try { return scope ? JSON.parse(sessionStorage.getItem(scoped(key)) || 'null') : null; } catch { return null; } };
const keep = (key, value) => { try { if (scope) sessionStorage.setItem(scoped(key), JSON.stringify(value)); } catch { /* storage full or off */ } };

const catalog = new Map();
export function readCatalog(name, args = {}) {
  const key = name + ' ' + JSON.stringify(args);
  const hit = catalog.get(key);
  if (hit && observed && hit.epoch === observed.epoch) return hit.promise;
  const saved = load('catalog.' + key);
  const fresh = () => read(name, args).then(r => { if (observed) keep('catalog.' + key, {epoch: observed.epoch, value: r}); return r; });
  const promise = saved && saved.epoch
    ? enqueue(async () => (observed && observed.epoch === saved.epoch ? saved.value : null)).then(v => v || fresh())
    : fresh();
  catalog.set(key, {epoch: null, promise});
  promise.then(() => { const e = catalog.get(key); if (e && e.promise === promise) e.epoch = observed && observed.epoch; },
    () => catalog.delete(key));
  return promise;
}

// A read; `status` must be ok, otherwise the App's error code is thrown.
export function read(name, args = {}) {
  return enqueue(async () => {
    const r = await http('/api/call', 'POST', {name: APP + name, arguments: args});
    if (r.version) {
      if (observed && r.version.epoch !== observed.epoch) catalog.clear();
      observed = r.version;
    }
    if (r.status !== 'ok') throw new AppError(r.status, r.message, r);
    return r;
  });
}

async function send(name, payload) {
  const r = await http('/api/call', 'POST', {name: APP + name, arguments: payload});
  if (r.status === 'committed') observed = r.version;
  if (r.status !== 'committed') {
    if (r.status === 'stale_version' && r.current_version) observed = r.current_version;
    throw new AppError(r.status, r.message, r);
  }
  return r;
}

let counter = 0;
// Random, not time-based: the page never reads the wall clock.
const requestId = () => 'vw-web-' + (crypto.randomUUID ? crypto.randomUUID()
  : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('') + '-' + (++counter));

// One write form: it keeps the version observed when it opened. The same (name, args) reuse one request_id, so
// a retry after a lost reply returns Core's stored receipt (duplicate) instead of committing twice.
export function writeForm() {
  let base = version(), signature = null, id = null;
  return {
    get version() { return base && {...base}; },
    get requestId() { return id; },
    // After the person reloads and reviews a conflict, the form adopts the newly observed version.
    rebase() { base = version(); signature = null; id = null; },
    submit(name, args) {
      const sig = JSON.stringify([name, args]);
      if (sig !== signature) { signature = sig; id = requestId(); }
      const payload = {...args, request_id: id, expected_version: base};
      return enqueue(async () => {
        try { return await send(name, payload); }
        catch (e) {
          if (!(e instanceof TransportError)) throw e;
          return await send(name, payload);   // one exact retry; Core deduplicates by request_id
        }
      });
    }
  };
}
