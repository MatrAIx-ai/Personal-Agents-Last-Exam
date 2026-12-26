// Transport to the PALE Web Host (the plain-JS equivalent of Lyra's bridge): GET/POST /session for the CSRF token,
// POST /api/call for every tool call. Calls are queued one at a time, because the Host serves one Agent MCP
// connection. Writes carry the Core version observed when their form opened and a request_id that an unchanged
// form reuses on retry, so a retried write after a lost reply is deduplicated by Core instead of applied twice.
const APP = 'morselog.';
let csrf = '';
let observed = null;          // the latest Core version {epoch, revision} returned by any call
let queue = Promise.resolve();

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
    throw new TransportError('The connection to Morselog was interrupted before a reply arrived.');
  }
  try { out = await response.json(); } catch { throw new TransportError('Morselog sent an unreadable reply.'); }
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
}

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

export const version = () => observed && {...observed};

// A read; `status` must be ok, otherwise the App's error code is thrown.
export function read(name, args = {}) {
  return enqueue(async () => {
    const r = await http('/api/call', 'POST', {name: APP + name, arguments: args});
    if (r.version) observed = r.version;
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

// One write form: it keeps the version observed when it opened. The same (name, args) reuse one request_id, so
// a retry after a lost reply returns Core's stored receipt (duplicate) instead of committing twice.
export function writeForm() {
  let base = version(), signature = null, requestId = null;
  return {
    get version() { return base && {...base}; },
    // After the person reloads and reviews a conflict, the form adopts the newly observed version.
    rebase() { base = version(); signature = null; requestId = null; },
    submit(name, args) {
      const sig = JSON.stringify([name, args]);
      if (sig !== signature) { signature = sig; requestId = 'ml-web-' + crypto.randomUUID(); }
      const payload = {...args, request_id: requestId, expected_version: base};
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
