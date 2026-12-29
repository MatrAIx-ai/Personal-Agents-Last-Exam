// Connection to the PALE Web Host. The Host signs the page in with the access link and forwards
// only the Agent's permitted MCP tools; every read and write below is one of those tools.
let csrf = '', version = null, tools = [];

// No answer came: the connection broke, the Host stopped or it took too long. A change that was sent may have been made.
const lost = () => Object.assign(Error('The appointment system cannot be reached right now. Check your connection and try again.'), {code:'no_answer'});

async function request(url, method = 'GET', value) {
  let response, result;
  try {
    response = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {},
      signal:AbortSignal.timeout(10000), ...(value ? {body:JSON.stringify(value)} : {})});
    result = await response.json();
  } catch { throw lost(); }
  if (response.status === 401) throw Object.assign(Error('This session has ended. Open the page again with its access link.'), {code:'no_session'});
  if (response.status === 403) throw Object.assign(Error('This is not available in this view.'), {code:'request_failed'});
  if (!response.ok) throw lost();
  return result;
}

// A file of this site, such as the list of photo credits.
export const file = url => request(url);

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    csrf = (await request('/session', 'POST', {token})).csrf;
  } else csrf = (await request('/session')).csrf;
  tools = (await request('/api/tools')).tools.map(t => t.name);
}

export const can = name => tools.includes(name);

// Refusals by the platform's own checks speak of bundles and schemas, which mean nothing to an applicant.
const INTERNAL = ['invalid_bundle', 'invalid_seed', 'invalid_plugin_result'];

const words = r => INTERNAL.includes(r.status) ? 'This could not be saved. Nothing was changed.' :
  /inputSchema/.test(r.message) ? 'Something in the form cannot be read. Check what you entered.' : r.message || r.status;

export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments:args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(words(r)), {code:r.status});
  if (r.version) {
    // A reset starts a new epoch and may change the run's profile, and with it the tools this page may use.
    const reset = version && r.version.epoch !== version.epoch; version = r.version;
    if (reset) tools = (await request('/api/tools')).tools.map(t => t.name);
  }
  return r;
}

export const currentVersion = () => version;

// A write carries the version the page last read and a request ID, so a retry cannot apply twice.
// When something else changed the appointment system first (another applicant took a slot), the page reads
// the new version and sends the same request once more, so the answer shown is the business one.
// `epoch` is the epoch of the reading the page was drawn from. A reset starts a new epoch and replaces every record,
// and an ID or a record version can repeat in the new records. What the applicant confirmed is then no longer
// there, so nothing is sent, neither at first nor after the new version is read.
// When no answer comes, the same request is sent again under the same ID: the App applies it once and gives the same
// answer again, so a change whose answer was lost is still reported as made.
export const replaced = () => Object.assign(Error('Your appointments have changed since this page was opened. The page now shows them as they are.'), {code:'replaced'});
const pause = ms => new Promise(resolve => { setTimeout(resolve, ms); });
export async function write(name, args, reread, epoch) {
  const request_id = 'visaslot-web-' + crypto.randomUUID();
  const current = () => { if (version && version.epoch !== epoch) throw replaced(); };
  const send = async () => {
    current();
    const sent = {...args, expected_version:version, request_id};
    for (const wait of [400, 1200, 0]) {
      try { return await call(name, sent); }
      catch (e) { if (e.code !== 'no_answer' || !wait) throw e; }
      await pause(wait);
    }
  };
  try { return await send(); }
  catch (e) {
    if (e.code !== 'stale_version') throw e;
    await reread();
    return send();
  }
}
