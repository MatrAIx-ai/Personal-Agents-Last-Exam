// Connection to the PALE Web Host. The Host signs the page in with the access link and forwards
// only the Agent's permitted MCP tools; every read and write below is one of those tools.
let csrf = '', version = null, tools = [];

async function request(url, method = 'GET', value) {
  const response = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {},
    ...(value ? {body:JSON.stringify(value)} : {})});
  const result = await response.json();
  if (!response.ok) throw Object.assign(Error(result.error || 'Skyline Miles could not be reached.'), {code:response.status === 401 ? 'no_session' : 'request_failed'});
  return result;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    csrf = (await request('/session', 'POST', {token})).csrf;
  } else csrf = (await request('/session')).csrf;
  tools = (await request('/api/tools')).tools.map(t => t.name);
}

export const can = name => tools.includes(name);

export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments:args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code:r.status, answered:true});
  if (r.version) version = r.version;
  return r;
}

export const currentVersion = () => version;

// A write carries the version the page last read and a request ID, so a retry cannot apply twice.
// When something else changed the account first (seats sold to someone else, a schedule change), the page reads
// the new version and sends the same request once more, so the answer shown is the business one.
export async function write(name, args, reread) {
  const request_id = 'skyline-web-' + crypto.randomUUID();
  try { return await send(name, {...args, expected_version:version, request_id}); }
  catch (e) {
    if (e.code !== 'stale_version') throw e;
    await reread();
    return send(name, {...args, expected_version:version, request_id});
  }
}
async function send(name, sent) {
  try { return await call(name, sent); }
  catch (e) {
    if (!e.answered && e.code !== 'no_session') throw Object.assign(Error('Skyline Miles did not answer, so this may or may not have gone through. Check the booking before you try again.'), {code:'no_answer'});
    throw e;
  }
}

// A booking whose answer never arrives (the connection dropped) may still have been made, and a second one would take
// points again. The search gives the same flights a new option ID once the account has changed, so a new request could not be recognized
// as the same booking. The request is therefore kept exactly as it was sent, with its version, option and request ID, and
// with what it was for (`about`), until an answer comes; the page offers no other booking until then. Sending it again is
// safe: Core answers a request it has already applied with its first result instead of booking twice.
const KEPT = 'skyline-unanswered';
let open = null; // the same record, for a page whose storage is closed
function keep(record) {
  open = record;
  try { if (record) sessionStorage.setItem(KEPT, JSON.stringify(record)); else sessionStorage.removeItem(KEPT); } catch { /* storage is closed: `open` holds it */ }
}
export const unanswered = () => { if (!open) try { open = JSON.parse(sessionStorage.getItem(KEPT)); } catch { /* nothing readable is kept */ } return open; };
export const forget = () => keep(null);

export async function book(args, about, reread) {
  let sent = {...args, expected_version:version, request_id:'skyline-web-' + crypto.randomUUID()};
  for (let first = true; ; first = false) {
    keep({sent, about});
    try { return await finish(); }
    catch (e) {
      if (e.code !== 'stale_version' || !first) throw e;
      await reread();
      sent = {...sent, expected_version:version};
    }
  }
}
// Sends the kept booking as it was sent before. Any answer settles it: an error means it was never applied.
export async function finish() {
  try { const r = await send('skyline.book', unanswered().sent); forget(); return r; }
  catch (e) { if (e.code !== 'no_answer') forget(); throw e; }
}
