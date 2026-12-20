// Connection to the PALE Web Host. The Host signs the page in with the access link and forwards
// only the Agent's permitted MCP tools; every read and write below is one of those tools.
let csrf = '', version = null, tools = [];

async function request(url, method = 'GET', value) {
  const response = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {},
    ...(value ? {body:JSON.stringify(value)} : {})});
  const result = await response.json();
  if (!response.ok) throw Object.assign(Error(result.error || 'Waypoint Rewards could not be reached.'), {code:response.status === 401 ? 'no_session' : 'request_failed'});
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
// When something else changed the account first (a bonus ended, points arrived), the page reads
// the new version and sends the same request once more, so the answer shown is the business one.
//
// A write whose answer never arrives (the connection dropped) may still have been applied, and a
// transfer cannot be taken back. It is kept exactly as it was sent, with its version and request
// ID, until an answer comes: asking for the same change again sends that request again, and Core
// answers a request it has already applied with its first result instead of applying it twice.
const KEPT = 'waypoint-unanswered';
const kept = () => { try { return JSON.parse(sessionStorage.getItem(KEPT)) || {}; } catch { return {}; } };
function keep(key, sent) {
  const all = kept();
  if (sent) all[key] = sent; else delete all[key];
  try { sessionStorage.setItem(KEPT, JSON.stringify(all)); } catch { /* storage is closed: the request is still sent */ }
}

export async function write(name, args, reread) {
  const key = JSON.stringify([name, args]);
  let sent = kept()[key] || {...args, expected_version:version, request_id:'waypoint-web-' + crypto.randomUUID()};
  for (let first = true; ; first = false) {
    keep(key, sent);
    try { const r = await call(name, sent); keep(key, null); return r; }
    catch (e) {
      if (!e.answered && e.code !== 'no_session') throw Object.assign(Error('Waypoint Rewards did not answer, so this may or may not have gone through. Confirm again to finish it: it will not be sent twice.'), {code:'no_answer'});
      keep(key, null); // Core answered, or the Host had no session for the page: the request was not applied
      if (e.code !== 'stale_version' || !first) throw e;
      await reread();
      sent = {...sent, expected_version:version};
    }
  }
}
