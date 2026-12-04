const OK = ['ok', 'committed', 'ready'];
let csrf = '', tools = new Set(), pending = null;

export class PayError extends Error {
  constructor(code, message, transport = false) { super(message); this.code = code; this.transport = transport; }
}

async function request(url, method = 'GET', body) {
  let response;
  try {
    response = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(body ? {body: JSON.stringify(body)} : {})});
  } catch {
    throw new PayError('network', 'Payleaf did not answer. Check the connection and try again.', true);
  }
  const out = await response.json().catch(() => ({}));
  if (!response.ok) {
    const ended = response.status === 401 || /token|access link|session/i.test(out.error || '');
    throw new PayError('host', ended ? 'Your session ended. Open the access link again.' : /not permitted/i.test(out.error || '') ? 'This action is not allowed in this run.' : 'Payleaf refused the request. Reload the page and try again.');
  }
  return out;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    csrf = (await request('/session', 'POST', {token})).csrf;
  } else csrf = (await request('/session')).csrf;
  tools = new Set((await request('/api/tools')).tools.map(t => t.name));
}

export const can = name => tools.has('payleaf.' + name);

export async function read(name, args = {}) {
  const out = await request('/api/call', 'POST', {name: 'payleaf.' + name, arguments: args});
  if (!OK.includes(out.status)) throw new PayError(out.status, out.message || out.status);
  return out;
}

// Keep the request ID until a reply confirms it, so a retry never repeats the effect.
export async function write(name, args, expectedVersion) {
  const signature = JSON.stringify([name, args, expectedVersion]);
  if (!pending || pending.signature !== signature) pending = {signature, id: 'web-' + crypto.randomUUID()};
  const body = {name: 'payleaf.' + name, arguments: {...args, expected_version: expectedVersion, request_id: pending.id}};
  let out;
  try { out = await request('/api/call', 'POST', body); }
  catch (error) { if (!error.transport) throw error; out = await request('/api/call', 'POST', body); }
  pending = null;
  if (!OK.includes(out.status)) throw new PayError(out.status, out.message || out.status);
  return out;
}
