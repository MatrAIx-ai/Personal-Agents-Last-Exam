/*
 * The bridge to Keyhollow's Agent tools through the Web Host. The page keeps no
 * copy of the App's data and nothing in browser storage: every page reads the
 * tools when it opens, and every action is one write.
 *
 *   connect()            opens the Host session from the access link, once.
 *   read(name, args)     calls a read tool and returns its result.
 *   write(name, args, {fresh})  calls a write tool with the latest observed version and
 *                        a fresh request ID. Writes run one at a time, in order. fresh
 *                        re-reads the version first, for actions that do not depend on
 *                        what the page shows (lock, copy, show, generate), so a change made
 *                        elsewhere does not refuse them.
 *   ToolError            thrown for any refusal; .code is the tool's status and
 *                        .message is already in words for the page to show.
 *   onStale(fn)          fn runs after a write met a newer state (stale_version),
 *                        so the shell can re-read the page.
 *   onActivity(fn)       fn(count) runs when the number of calls in flight changes.
 */
export class ToolError extends Error {
  constructor(code, message, result = null) { super(message); this.code = code; this.result = result; }
}

// Words for the statuses that come from the Host or from Core rather than from the App,
// whose own messages are already the web vault's wording.
const WORDS = {
  stale_version:'Keyhollow changed elsewhere after this page loaded, so nothing was saved. The page now shows the latest state; please try again.',
  permission_denied:'This action is not allowed in this run of Keyhollow.',
  idempotency_conflict:'This request was already sent with different values. Reload the page and try again.',
  invalid_arguments:'Some values are not in the form Keyhollow expects.',
  unknown_tool:'This action is not available in this version of Keyhollow.',
  internal_error:'An unexpected error has occurred.'
};
const HOST_WORDS = {
  401:'Open the access link that the Keyhollow Host printed when it started.',
  403:'The Keyhollow Host refused this request. Reload the page from the access link and try again.'
};

let csrf = '', version = null, queue = Promise.resolve(), inflight = 0;
const staleListeners = new Set(), activityListeners = new Set();
export const onStale = fn => { staleListeners.add(fn); return () => staleListeners.delete(fn); };
export const onActivity = fn => { activityListeners.add(fn); return () => activityListeners.delete(fn); };
const activity = delta => { inflight += delta; for (const fn of activityListeners) fn(inflight); };

async function request(url, {method = 'GET', body} = {}) {
  let response;
  try {
    response = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {},
      body:body === undefined ? undefined : JSON.stringify(body)});
  } catch {
    throw new ToolError('host', 'Keyhollow cannot reach its Host. Check that the Host is still running, then reload the page.');
  }
  const out = await response.json().catch(() => ({}));
  if (!response.ok) throw new ToolError('host', HOST_WORDS[response.status] || out.error || 'The Keyhollow Host could not complete the request.', out);
  return out;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    // The access token leaves the address bar and the history as soon as it is used.
    history.replaceState(null, '', location.pathname + '#/');
    ({csrf} = await request('/session', {method:'POST', body:{token}}));
  } else ({csrf} = await request('/session'));
}

async function call(name, args) {
  activity(1);
  try {
    const out = await request('/api/call', {method:'POST', body:{name, arguments:args}});
    if (out.current_version) version = out.current_version;
    else if (out.version) version = out.version;
    if (out.status !== 'ok' && out.status !== 'committed') {
      const error = new ToolError(out.status, WORDS[out.status] || out.message || WORDS.internal_error, out);
      if (out.status === 'stale_version') for (const fn of staleListeners) fn(error);
      throw error;
    }
    return out;
  } finally { activity(-1); }
}

export const read = (name, args = {}) => call(name, args);

export function write(name, args = {}, {fresh = false} = {}) {
  const run = async () => {
    if (!version || fresh) await call('keyhollow.session.get', {});
    return call(name, {...args, expected_version:version, request_id:'web-' + crypto.randomUUID()});
  };
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}
