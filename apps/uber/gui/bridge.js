// Business calls only. The shared Web Host owns session security and its fixed Agent connection.
let csrf = '', allowed = new Set(), pending = null;
let queue = Promise.resolve();
function serial(task) { const result = queue.then(task); queue = result.catch(() => {}); return result; }
async function request(url, value) {
  const response = await fetch(url, value === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify(value)});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Unable to connect. Open the access link from the launcher.');
  return result;
}
async function call(name, args) {
  if (!allowed.has(name)) throw Object.assign(new Error('This run does not allow this action.'), {code: 'permission_denied'});
  const result = await request('/api/call', {name, arguments: args});
  if (!['ok', 'committed'].includes(result.status)) {
    throw Object.assign(new Error(result.message || result.status), {code: result.status, confirmed: true});
  }
  return result;
}
export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) { history.replaceState(null, '', location.pathname + location.search); csrf = (await request('/session', {token})).csrf; }
  else csrf = (await request('/session')).csrf;
  allowed = new Set((await request('/api/tools')).tools.map(t => t.name));
}
export const can = name => allowed.has(name);
export const hasPending = () => pending !== null;
export const read = (name, args = {}) => serial(() => call(name, args));
async function sendPending() {
  try { const result = await call(pending.name, pending.payload); pending = null; return result; }
  catch (error) { if (error.confirmed || error.code === 'permission_denied') pending = null; throw error; }
}
export function write(name, args, version) {
  return serial(async () => {
    const signature = JSON.stringify({name, args});
    if (pending && pending.signature !== signature) throw new Error('Your last action has not been confirmed. Retry it first.');
    if (!pending) pending = {name, signature, payload: {...args, expected_version: version, request_id: 'uber-web-' + crypto.randomUUID()}};
    try { return await sendPending(); }
    catch (error) { if (!pending) throw error; return sendPending(); } // One identical transport retry; never reprice a rejected write.
  });
}
export const recover = () => serial(async () => pending ? sendPending() : null);
