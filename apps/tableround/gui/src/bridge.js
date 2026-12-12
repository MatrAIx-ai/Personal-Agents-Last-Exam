// Connection to the public Web Host: one authenticated session and the Agent MCP bridge, nothing else.
// The page keeps no business store of its own: every view reads TableRound through the same tools an Agent uses,
// and every write is the same preview -> confirm pair with Core's observed version and a request ID.

let csrf = '';
let version = null;
let pending = null;
let queue = Promise.resolve();
const listeners = new Set();

// A request that never got an answer (connection dropped, reply cut off) is a host error, like an HTTP failure:
// the write below is then resent with the same request ID, and Core returns the result it already committed.
export const UNREACHABLE = 'TableRound did not answer. Nothing is lost: try again and TableRound finishes the same request without repeating it.';

async function request(url, method = 'GET', value) {
  let response;
  let result;
  try {
    response = await fetch(url, {
      method,
      headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(value ? {body: JSON.stringify(value)} : {})
    });
    result = await response.json();
  } catch {
    throw Object.assign(new Error(UNREACHABLE), {code: 'host_error'});
  }
  if (!response.ok) throw Object.assign(new Error(result.error || 'TableRound is unavailable.'), {code: 'host_error', http: response.status});
  return result;
}

export const MESSAGES = {
  stale_version: 'Something changed in the league since you opened this review (another captain or the desk acted). Nothing was saved. Refresh and review again.',
  preview_mismatch: 'The terms changed since you reviewed them. Nothing was saved. Review again.',
  idempotency_conflict: 'This request was already used for a different action. Nothing was saved. Review again.',
  not_authorized: 'This action is not available for your account.',
  permission_denied: 'This action is not available for your account.'
};

async function call(name, args = {}) {
  const result = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(result.status)) {
    throw Object.assign(new Error(MESSAGES[result.status] || result.message || result.status), {code: result.status, result});
  }
  if (result.version) {
    const changed = !version || version.epoch !== result.version.epoch || version.revision !== result.version.revision;
    version = result.version;
    if (changed) for (const listener of listeners) listener(version);
  }
  return result;
}

let connecting = null;
export function connect() {
  if (!connecting) {
    connecting = (async () => {
      const token = new URLSearchParams(location.hash.slice(1)).get('access');
      if (token) {
        history.replaceState(history.state, '', location.pathname + location.search);
        csrf = String((await request('/session', 'POST', {token})).csrf);
      } else {
        csrf = String((await request('/session')).csrf);
      }
    })().catch(error => { connecting = null; throw error; });
  }
  return connecting;
}

function enqueue(work) {
  const task = queue.then(work);
  queue = task.catch(() => undefined);
  return task;
}

async function recoverPending() {
  if (!pending) return;
  // Resend an unconfirmed write first; Core answers the exact same request with the result it already committed.
  try { await call(pending.name, pending.payload); pending = null; } catch (error) { if (error.code === 'host_error') throw error; pending = null; }
}

// Read tool, e.g. read('editions.get', {edition_id}).
export function read(name, args = {}) {
  return enqueue(async () => {
    await connect();
    await recoverPending();
    return call('tableround.' + name, args);
  });
}

// Confirm a reviewed action: same arguments as the preview, its preview_id and the Core version the preview saw.
// A lost reply is resent once with the same request ID and arguments, so it cannot commit twice; a business
// rejection is final. If the resend is lost too, the request stays pending: the next attempt of the same confirm,
// or the next read, resends it unchanged.
export function confirm(family, args, preview) {
  return enqueue(async () => {
    await connect();
    const signature = JSON.stringify({family, args, preview_id: preview.preview.preview_id, observed: preview.version});
    if (pending && pending.signature !== signature) pending = null;
    if (!pending) {
      pending = {name: 'tableround.' + family + '.confirm', signature,
        payload: {...args, preview_id: preview.preview.preview_id, expected_version: preview.version,
          request_id: 'tableround-web-' + crypto.randomUUID()}};
    }
    let result;
    try {
      result = await call(pending.name, pending.payload);
    } catch (error) {
      if (error.code !== 'host_error') { pending = null; throw error; }
      result = await call(pending.name, pending.payload);
    }
    pending = null;
    return result;
  });
}

export const currentVersion = () => version;
export function onVersion(listener) { listeners.add(listener); return () => listeners.delete(listener); }
