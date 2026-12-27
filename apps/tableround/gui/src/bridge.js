// Connection to the public Web Host: one authenticated session and the Agent MCP bridge, nothing else.
// The page keeps no business store of its own: every view reads TableRound through the same tools an Agent uses,
// and every write is the same preview -> confirm pair with Core's observed version and a request ID. A write leaves the
// page only while its review is open and the captain presses the confirm button (reviewedWrite); a read never sends one.

import {FAILURE, reasonText} from './format.js';

let csrf = '';
let version = null;
let asOf = null;
let queue = Promise.resolve();
let inflight = 0;
const listeners = new Set();

// A request that never got an answer (connection dropped, reply cut off) is a host error, like an HTTP failure. For a
// read that is all there is to say; for a write it means that TableRound may or may not have recorded it (review.js).
export const UNREACHABLE = 'TableRound did not answer. Check your connection and try again.';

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
  // The Host's own error text (for example its JSON error for a bad request) is not shown: the page words it (errorText).
  if (!response.ok) throw Object.assign(new Error('TableRound is not available right now. Try again in a moment.'), {code: 'host_error', http: response.status, host: result && result.error});
  return result;
}

async function call(name, args = {}) {
  const result = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(result.status)) {
    // Core statuses and App refusals in the captain's words; the raw result stays on the error for the page.
    throw Object.assign(new Error(FAILURE[result.status] || reasonText(result.status, result.message)), {code: result.status, result});
  }
  if (result.version) {
    const changed = !sameVersion(version, result.version);
    version = result.version;
    if (result.as_of) asOf = result.as_of;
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
  inflight++;
  const task = queue.then(work).finally(() => { inflight--; });
  queue = task.catch(() => undefined);
  return task;
}

// Read tool, e.g. read('editions.get', {edition_id}). It sends that one call and nothing else.
export function read(name, args = {}) {
  return enqueue(async () => {
    await connect();
    return call('tableround.' + name, args);
  });
}

// The write of one open review (review.js): the arguments of the preview, its preview_id, the Core version the preview
// saw and one request ID, all fixed for as long as the review is open. It belongs to that review and is kept nowhere
// else, so closing the review is the end of it.
// send(): the confirm button. A lost reply is asked for once more at once. When that is lost too the write is unanswered,
// and pressing the button again sends the same request: Core answers a request ID it has already committed with the same
// receipt, before it looks at anything else, so a review commits at most once. A refusal is an answer, and final.
// stop(): the review was closed. Nothing is sent after it, not even the second try of a send() still on its way.
export function reviewedWrite(family, args, preview) {
  const name = 'tableround.' + family + '.confirm';
  const payload = {...args, preview_id: preview.preview.preview_id, expected_version: preview.version, request_id: 'tableround-web-' + crypto.randomUUID()};
  let unanswered = false, stopped = false;
  const attempt = async () => {
    if (stopped) throw Object.assign(new Error(UNREACHABLE), {code: 'host_error'});
    unanswered = true;
    try {
      const result = await call(name, payload);
      unanswered = false;
      return result;
    } catch (error) {
      if (error.code !== 'host_error') unanswered = false;
      throw error;
    }
  };
  return {
    request_id: payload.request_id, edition_id: args.edition_id, version: preview.version,
    unanswered: () => unanswered,
    send: () => enqueue(async () => {
      await connect();
      try { return await attempt(); } catch (error) { if (error.code !== 'host_error') throw error; }
      return attempt();
    }),
    stop() { stopped = true; }
  };
}

export const currentVersion = () => version;
export const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
// The shop time (`as_of`) of the latest editions.* answer, which carries the same Core version.
export const currentAsOf = () => asOf;
// True while a call is queued or on its way (a page action such as a member check, a preview or a confirm).
export const busy = () => inflight > 0;
export function onVersion(listener) { listeners.add(listener); return () => listeners.delete(listener); }
