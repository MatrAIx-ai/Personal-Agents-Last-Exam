// The only way the pages reach Venire: the public Web Host's Agent connection.
// Reads and writes go through POST /api/call; the Host forwards only tools the
// current policy lists. Nothing here stores business data between page loads.
let csrf = '';
let version = null;
let queue = Promise.resolve();
let pending = null;
let connecting = null;

const SUCCESS = new Set(['ok', 'committed', 'ready']);
const TIMEOUT_MS = 20000;

// Venire answered and said no.
export class Refusal extends Error {
  constructor(result) {
    super(result.message || result.status);
    this.status = result.status;
    this.result = result;
  }
}
// No answer came. For a read nothing is lost.
export class Unreachable extends Error {}
// No answer came to a write, so it may or may not be stored. settlePending() finds out.
export class Unconfirmed extends Unreachable {}

async function request(url, method = 'GET', value) {
  let response, result;
  try {
    response = await fetch(url, {
      method, signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {},
      ...(value === undefined ? {} : { body: JSON.stringify(value) }),
    });
    result = await response.json();
  } catch { throw new Unreachable('The Juror Portal cannot be reached.'); }
  // The Host never sent these calls on, so nothing is pending and a retry cannot help.
  if (response.status === 401) throw new Refusal({ status: 'session_ended', message: 'This session has ended. Open the access link again.' });
  if (response.status === 403) throw new Refusal({ status: 'permission_denied', message: 'This session does not allow that change.' });
  if (!response.ok) throw new Unreachable('The Juror Portal cannot be reached.');
  return result;
}
const send = (name, args) => request('/api/call', 'POST', { name, arguments: args });

async function call(name, args) {
  const result = await send(name, args);
  if (result.version) version = result.version;
  if (!SUCCESS.has(result.status)) throw new Refusal(result);
  return result;
}

export function connect() {
  if (!connecting) {
    connecting = (async () => {
      const token = new URLSearchParams(location.hash.slice(1)).get('access');
      if (token) {
        history.replaceState(history.state, '', location.pathname + location.search);
        csrf = String((await request('/session', 'POST', { token })).csrf);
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

// Reads run in order behind any write in flight, so a page never shows data older
// than a write it just made.
export const read = (name, args = {}) => enqueue(() => call(name, args));

// Finds out what became of a write whose answer was lost, and never applies it now: the
// juror may have given it up since. While Venire is still at the version the write was for,
// the write did not arrive. Once Venire has moved on, sending the same request again is
// safe: Core returns the stored result if it had arrived, and refuses it as stale if not.
async function settle() {
  const lost = pending;
  const now = (await send('venire.summons.list', {})).version, then = lost.payload.expected_version;
  if (now.epoch === then.epoch && now.revision === then.revision) { pending = null; return { stored: false }; }
  const result = await send(lost.name, lost.payload);
  pending = null;
  if (!SUCCESS.has(result.status)) return { stored: false };
  version = result.version;
  return { stored: true, result, signature: lost.signature };
}
export const hasPending = () => pending !== null;
export const settlePending = () => enqueue(() => (pending ? settle() : null));

export function write(name, args) {
  return enqueue(async () => {
    const signature = JSON.stringify({ name, args });
    if (pending) {
      let earlier;
      try { earlier = await settle(); } catch (error) { throw error instanceof Refusal ? error : new Unconfirmed(error.message); }
      if (earlier.stored && earlier.signature === signature) return earlier.result;
    }
    // The version is the one this page last read. If something else changed Venire
    // since (an agent over MCP, a court event), Core refuses with stale_version and
    // the page reloads what is current instead of overwriting it.
    if (!version) await call('venire.summons.list', {});
    const mine = { name, signature, payload: { ...args, expected_version: version, request_id: 'venire-web-' + crypto.randomUUID() } };
    try { return await call(name, mine.payload); } catch (error) { if (!(error instanceof Unreachable)) throw error; }
    // The answer was lost: send the identical request once more. Core applies it only once.
    try { return await call(name, mine.payload); } catch (error) {
      if (!(error instanceof Unreachable)) throw error;
      pending = mine;
      throw new Unconfirmed(error.message);
    }
  });
}

export const currentVersion = () => version;
