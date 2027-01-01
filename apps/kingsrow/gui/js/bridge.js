// Connection to the shared Web Host: one local session, reads through /api/call and
// versioned writes. An unconfirmed write keeps its request_id so a retry cannot repeat it.
//
// A write carries the version of the page the user is looking at (pageVersion), not the newest
// version any read has seen: a later read, such as the header's notifications, must not let a
// write through on a state the page does not show. When the App refuses a write as stale, the
// page is drawn again from the current state and told why (onStale), so the user sees what
// changed and decides again.
let csrf = '', latest = null, pageVersion = null, pending = null, queue = Promise.resolve(), staleHandler = null;

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(value ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw new Error(out.error || 'Kingsrow is unavailable.');
  return out;
}

export class BusinessError extends Error {
  constructor(result) { super(result.message || result.status); this.code = result.status; this.result = result; }
}

async function call(name, args) {
  const result = await request('/api/call', 'POST', {name, arguments: args});
  if (result.version) latest = result.version;
  if (!['ok', 'committed'].includes(result.status)) throw new BusinessError(result);
  return result;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(null, '', location.pathname + location.search);
    csrf = (await request('/session', 'POST', {token})).csrf;
  } else csrf = (await request('/session')).csrf;
}

// The page now on screen was drawn from the reads made so far.
export function pageShown() { pageVersion = latest; }
export function onStale(handler) { staleHandler = handler; }

export function read(name, args = {}) {
  const task = queue.then(async () => {
    if (pending) { try { await call(pending.name, pending.payload); } catch (e) { if (!(e instanceof BusinessError)) throw e; } pending = null; }
    return call('kingsrow.' + name, args);
  });
  queue = task.catch(() => undefined);
  return task;
}

export function write(name, args = {}) {
  const task = queue.then(async () => {
    const signature = JSON.stringify({name, args});
    if (pending && pending.signature !== signature) throw new Error('The previous action was not confirmed. Reload the page to retry it first.');
    if (!pending) {
      if (!pageVersion) { if (!latest) await call('kingsrow.notifications.list', {limit: 1}); pageVersion = latest; }
      pending = {name: 'kingsrow.' + name, signature, payload: {...args, expected_version: pageVersion, request_id: 'web-' + crypto.randomUUID()}};
    }
    try {
      const result = await call(pending.name, pending.payload);
      pending = null;
      pageVersion = result.version || latest; // the page's own change is known to it
      return result;
    } catch (e) {
      if (e instanceof BusinessError) {
        pending = null; // confirmed refusal: nothing was written
        if (e.code === 'stale_version') {
          e.message = 'Nothing was done: this page was out of date. Something changed since it opened, for example your opponent moved. The page now shows the current state; check it and try again.';
          if (staleHandler) setTimeout(() => staleHandler(e.message), 0);
        }
      }
      throw e;
    }
  });
  queue = task.catch(() => undefined);
  return task;
}
