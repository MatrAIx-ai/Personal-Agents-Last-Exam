// Connection to the App through the Web Host's Agent MCP bridge. The page has
// no business store of its own: every view reads the App, and every action is
// a business tool call with the version the view was rendered from.
let csrf = '';
let version = null;
const pending = new Map();

async function request(url, method = 'GET', body) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(body ? {body: JSON.stringify(body)} : {})});
  const out = await r.json();
  if (!r.ok) throw Object.assign(new Error(out.error || 'Request failed'), {code: 'host_error'});
  return out;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    ({csrf} = await request('/session', 'POST', {token}));
  } else ({csrf} = await request('/session'));
}

const MESSAGES = {
  stale_version: 'Something changed since this page loaded. We refreshed it; please check and try again.',
  permission_denied: 'This action is not allowed for this account.',
  invalid_arguments: 'Please check the details and try again.'
};
export class ActionError extends Error {
  constructor(result) {
    super(MESSAGES[result.status] && result.status !== 'invalid_arguments' ? MESSAGES[result.status] : (result.message || MESSAGES[result.status] || 'Something went wrong.'));
    this.code = result.status;
  }
}

// Read: keeps the latest observed version for the next write.
export async function read(name, args = {}) {
  const r = await request('/api/call', 'POST', {name: 'ladlebox.' + name, arguments: args});
  if (r.status !== 'ok') throw new ActionError(r);
  version = r.version;
  return r;
}

// Write: retries of the same action reuse its request ID, so a lost response
// never repeats a committed change.
export async function write(name, args = {}, key = name + JSON.stringify(args)) {
  if (!version) await read('account.get');
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  const r = await request('/api/call', 'POST', {name: 'ladlebox.' + name, arguments: {...args, expected_version: version, request_id: pending.get(key)}});
  if (r.status !== 'committed') {
    // A business answer is final for this attempt; the next attempt gets a new request ID.
    pending.delete(key);
    if (r.status === 'stale_version') version = null;
    throw new ActionError(r);
  }
  pending.delete(key);
  version = r.version;
  return r;
}
