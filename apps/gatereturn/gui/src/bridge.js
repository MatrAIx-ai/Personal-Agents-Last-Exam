// Connection to the public Web Host: one authenticated session, the Agent MCP bridge and nothing else.
// The page keeps no business store of its own; every view reads GateReturn through the same tools an Agent uses.

let csrf = '';
let version = null;
let pending = null;
let queue = Promise.resolve();
const listeners = new Set();

// A request that never got an answer (connection dropped, reply cut off) is a host error, like an HTTP failure:
// the write below is then retried with the same request ID, and Core returns the result it already committed.
const UNREACHABLE = 'GateReturn did not answer. Nothing is lost: try again and GateReturn finishes the same request without repeating it.';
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
  if (!response.ok) throw Object.assign(new Error(result.error || 'GateReturn is unavailable.'), {code: 'host_error'});
  return result;
}

const MESSAGES = {
  stale_version: 'Something changed in GateReturn since this page loaded. Nothing was saved. Refresh and try again.',
  stale_preview: 'The terms changed or the review expired. Nothing was saved. Review again.',
  permission_denied: 'This action is not available for your account.',
  not_available: 'This report is not available to your account.'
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

export function read(name, args = {}) {
  const task = queue.then(async () => {
    await connect();
    if (pending) {
      // Recover an unconfirmed write first. Core deduplicates the exact same request.
      try { await call(pending.name, pending.payload); pending = null; } catch (error) { if (error.code === 'host_error') throw error; pending = null; }
    }
    return call('gatereturn.' + name, args);
  });
  queue = task.catch(() => undefined);
  return task;
}

// A write carries the Core version the page last observed. A lost response is retried once with the same
// request ID and arguments, so it cannot commit twice; a business rejection is final. If the retry is lost too,
// the request stays pending: the next attempt of the same write, or the next read, resends it unchanged.
export function write(name, args, observed = version) {
  const task = queue.then(async () => {
    await connect();
    const signature = JSON.stringify({name, args, observed});
    if (pending && pending.signature !== signature) pending = null;
    if (!pending) {
      pending = {name: 'gatereturn.' + name, signature,
        payload: {...args, expected_version: observed, request_id: 'gatereturn-web-' + crypto.randomUUID()}};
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
  queue = task.catch(() => undefined);
  return task;
}

// Reads every page of a list tool (reports.list, notices.list): a call without a limit returns one page only.
export async function readAll(name, args, key) {
  const rows = [];
  let cursor;
  let last;
  do {
    last = await read(name, {...args, limit: 100, ...(cursor ? {cursor} : {})});
    rows.push(...last[key]);
    cursor = last.next_cursor;
  } while (cursor);
  return {...last, [key]: rows, next_cursor: null};
}

export const currentVersion = () => version;
export function onVersion(listener) { listeners.add(listener); return () => listeners.delete(listener); }
