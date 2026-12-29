// Connection to the public Web Host's Agent MCP bridge. The page keeps no business
// store: every view reads the App, and writes carry the observed version and a
// request ID that stays the same when an unconfirmed write is retried.
let csrf = '', version = null, connecting = null, queue = Promise.resolve(), pending = null;
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(value ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw new Error(out.error || 'Unable to reach Creelpass.');
  return out;
}
export class BusinessError extends Error {
  constructor(result) { super(result.message || result.status); this.code = result.status; this.result = result; }
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw new BusinessError(r);
  if (r.version) version = r.version;
  return r;
}
export function connect() {
  if (!connecting) connecting = (async () => {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      history.replaceState(history.state, '', location.pathname + location.search);
      csrf = (await request('/session', 'POST', {token})).csrf;
    } else csrf = (await request('/session')).csrf;
  })().catch(e => { connecting = null; throw e; });
  return connecting;
}
export async function read(name, args = {}) {
  await connect();
  const task = queue.then(async () => {
    if (pending) {
      // Finish an unconfirmed write before showing fresh state; Core deduplicates it.
      try { await call(pending.name, pending.args); } catch (e) { if (!(e instanceof BusinessError)) throw e; }
      pending = null;
    }
    return call(name, args);
  });
  queue = task.catch(() => undefined);
  return task;
}
// `fresh` is for writes that carry their own business token (a quote or a report
// preview): the App decides whether the token is stale, so the write uses the
// current version instead of the one this page observed. Other forms keep the
// observed version and show a conflict instead of overwriting.
export async function write(name, args = {}, {fresh = false} = {}) {
  await connect();
  const task = queue.then(async () => {
    const signature = JSON.stringify([name, args]);
    if (pending && pending.signature !== signature) throw new Error('The previous change was not confirmed. Reload the page to see whether it was saved.');
    if (!version || (fresh && !pending)) await call('creelpass.household.list', {});
    if (!pending) pending = {name, signature, args: {...args, expected_version: version, request_id: 'web-' + crypto.randomUUID()}};
    let result;
    try { result = await call(pending.name, pending.args); }
    catch (e) {
      if (e instanceof BusinessError) { pending = null; throw e; }
      result = await call(pending.name, pending.args); // one exact retry after a lost reply
    }
    pending = null;
    return result;
  });
  queue = task.catch(() => undefined);
  return task;
}
export const currentVersion = () => version;
