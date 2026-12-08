// The page's only connection to the App: the shared Web Host's session, tool list
// and business call endpoints. The Host fixes the App, the run and the Agent role.
//
// - connect(): exchanges the access token in the link (#access=...) for a session,
//   or picks up the existing session, and keeps the CSRF token for calls.
// - Calls run one at a time through a queue, so reads and writes never overlap.
// - Every successful result carries the state version; writes send the latest one
//   as expected_version together with a new request_id.
// - A write whose response never arrives is resent once with the same request_id:
//   Core answers a repeat with the stored receipt, so it cannot be applied twice.
//   If that also gets no response, the same action sent again keeps its request_id
//   until a response arrives or another write commits. After that it is a new write:
//   the stored receipt would describe a state the later write may have changed.
// - A request without a complete answer after TIMEOUT_MS counts as lost (code network).
// - Errors are thrown as CallError with the code Core or the App returned.

export const APP = 'corvane-provider';
const TIMEOUT_MS = 20000;

export class CallError extends Error {
  constructor(code, message, { result = null, httpStatus = 0, transport = false } = {}) {
    super(message);
    this.name = 'CallError';
    this.code = code;
    this.result = result;
    this.httpStatus = httpStatus;
    this.transport = transport;
  }
}

let csrf = '';
let version = null;
let queue = Promise.resolve();
let connecting = null;
const unconfirmed = new Map();

export function fullName(name) {
  return name.startsWith(`${APP}.`) ? name : `${APP}.${name}`;
}

export function currentVersion() {
  return version ? { ...version } : null;
}

async function send(url, { method = 'GET', body } = {}) {
  // One timer covers the request and reading the answer, so a hung call cannot block the queue.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  let payload;
  try {
    try {
      response = await fetch(url, {
        method,
        cache: 'no-store',
        credentials: 'same-origin',
        headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new CallError('network', 'The portal did not respond.', { transport: true });
    }
    try {
      payload = await response.json();
    } catch {
      throw new CallError('network', 'The portal sent an unreadable response.', { transport: true, httpStatus: response.status });
    }
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const code = response.status === 401 ? 'session' : response.status === 403 ? 'forbidden' : 'host_error';
    throw new CallError(code, String((payload && payload.error) || 'The portal refused the request.'), { httpStatus: response.status });
  }
  return payload;
}

function enqueue(task) {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

function newer(candidate) {
  return !version || candidate.epoch > version.epoch || (candidate.epoch === version.epoch && candidate.revision >= version.revision);
}

function accept(result) {
  if (result && result.version && newer(result.version)) version = { epoch: result.version.epoch, revision: result.version.revision };
}

function requestId() {
  if (globalThis.crypto && typeof crypto.randomUUID === 'function') return `corvane-web-${crypto.randomUUID()}`;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `corvane-web-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

export function connect() {
  if (!connecting) connecting = establish().catch((error) => { connecting = null; throw error; });
  return connecting;
}

async function establish() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) {
      // Remove the token from the address bar and history before anything else runs.
      history.replaceState(history.state, '', location.pathname + location.search);
      csrf = String((await send('/session', { method: 'POST', body: { token } })).csrf);
    } else {
      csrf = String((await send('/session')).csrf);
    }
  } catch (error) {
    throw new CallError('session', 'Open the access link printed by the Host to start a portal session.', { httpStatus: error.httpStatus, transport: error.transport });
  }
}

// The operations the current access allows: [{name, readOnly}].
export function tools() {
  return enqueue(async () => {
    const payload = await send('/api/tools');
    return (payload.tools || []).map((tool) => ({ name: tool.name, readOnly: !(tool.annotations && tool.annotations.readOnlyHint === false) }));
  });
}

function call(name, args) {
  return send('/api/call', { method: 'POST', body: { name, arguments: args } });
}

export function read(name, args = {}) {
  const operation = fullName(name);
  return enqueue(async () => {
    const result = await call(operation, args);
    if (result.status !== 'ok') throw new CallError(result.status || 'internal_error', String(result.message || ''), { result });
    accept(result);
    return result;
  });
}

export function write(name, args = {}) {
  const operation = fullName(name);
  return enqueue(async () => {
    const signature = JSON.stringify([operation, args]);
    let payload = unconfirmed.get(signature);
    if (!payload) {
      payload = { ...args, expected_version: version, request_id: requestId() };
      unconfirmed.set(signature, payload);
    }
    let result;
    try {
      result = await call(operation, payload);
    } catch (error) {
      if (!error.transport) {
        // The Host refused it outright; anything else may have reached Core.
        if (error.code === 'forbidden' || error.code === 'session') unconfirmed.delete(signature);
        throw error;
      }
      try {
        result = await call(operation, payload);
      } catch (again) {
        if (again.transport) throw new CallError('unconfirmed', 'The portal did not confirm this change.', { transport: true });
        throw again;
      }
    }
    unconfirmed.delete(signature);
    if (result.status !== 'committed') throw new CallError(result.status || 'internal_error', String(result.message || ''), { result });
    unconfirmed.clear();
    accept(result);
    return result;
  });
}
