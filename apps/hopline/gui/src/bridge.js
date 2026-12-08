// Connection to the shared Web Host's Agent MCP bridge. Every page reads and writes the App's Core state through
// these calls; nothing is cached in browser storage. Writes carry the version this page last read (so a page that
// is out of date is refused, not overwritten) and a request ID that is reused if the reply is lost.
let csrf = '', version = null, asOf = null, tools = [], pending = null, queue = Promise.resolve();

export class BusinessError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const MESSAGES = {
  stale_version: 'This record changed since this page was loaded. Refresh the page and try again.',
  permission_denied: 'This operation is not allowed for this account.'
};

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(value === undefined ? {} : {body: JSON.stringify(value)})});
  const out = await r.json();
  if (!r.ok) throw new BusinessError('host', out.error || 'The connection to Hopline failed.');
  return out;
}
async function call(name, args) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw new BusinessError(r.status, MESSAGES[r.status] || r.message || String(r.status));
  if (r.version) version = r.version;
  if (r.as_of) asOf = r.as_of;
  return r;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    csrf = (await request('/session', 'POST', {token})).csrf;
  } else csrf = (await request('/session')).csrf;
  tools = (await request('/api/tools')).tools.map(t => t.name);
}
export const has = name => tools.includes(name);
export const now = () => asOf;
export const read = (name, args = {}) => call(name, args);

export function write(name, args) {
  const task = queue.then(async () => {
    const signature = JSON.stringify({name, args});
    if (pending && pending.signature !== signature) pending = null; // a confirmed failure or a different action
    if (!pending) pending = {name, signature, payload: {...args, expected_version: version, request_id: 'hopline-web-' + crypto.randomUUID()}};
    let result;
    try { result = await call(name, pending.payload); }
    catch (error) {
      if (error instanceof BusinessError) { pending = null; throw error; } // refused by the App: nothing was written
      result = await call(name, pending.payload); // a lost reply: the same request once more; Core deduplicates it
    }
    pending = null;
    return result;
  });
  queue = task.catch(() => undefined);
  return task;
}
