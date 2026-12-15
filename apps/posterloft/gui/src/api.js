// The page's only connection to the hub: the Web Host's session and its two business routes.
// Every call is an Agent MCP tool call made by the Host; the browser keeps no business records.

export class ApiError extends Error {
  constructor(code, message, detail) {
    super(message);
    this.code = code;
    this.detail = detail;
  }
}

const MESSAGES = {
  stale_version: 'Something changed on the hub after this page was loaded. Reload the page, check it, and try again.',
  permission_denied: 'This account is not allowed to do that under the current policy.',
};

let csrf = '';
let permitted = new Set();

async function http(url, method = 'GET', body) {
  let response;
  try {
    response = await fetch(url, method === 'POST'
      ? {method, headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify(body)}
      : {method});
  } catch {
    throw new ApiError('network', 'The hub did not answer. Check that the Host is still running, then try again.');
  }
  let out;
  try { out = await response.json(); } catch { throw new ApiError('network', 'The hub sent an answer this page could not read.'); }
  if (!response.ok) throw new ApiError(response.status === 401 ? 'no_session' : 'host_refused', out.error || 'The Host refused the request.');
  return out;
}

// Opens the Host session from the access link, or resumes the one the cookie already holds.
export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(history.state, '', location.pathname + location.search);
    ({csrf} = await http('/session', 'POST', {token}));
  } else {
    ({csrf} = await http('/session'));
  }
  await discover();
}

// The tools the current policy lets this account call. A control whose tool is missing is shown
// disabled with that reason instead of failing on click.
export async function discover() {
  const out = await http('/api/tools');
  permitted = new Set(out.tools.map(t => t.name.replace(/^posterloft\./, '')));
  return out;
}
export const can = tool => permitted.has(tool);

export async function call(tool, args = {}) {
  const out = await http('/api/call', 'POST', {name: 'posterloft.' + tool, arguments: args});
  if (out.status === 'ok' || out.status === 'committed') return out;
  throw new ApiError(out.status, MESSAGES[out.status] || out.message || out.status, out);
}

// A write carries the version the reader was looking at and a request ID. If the answer is lost,
// sending the same arguments again reuses the ID, so the hub does not apply the change twice.
const pending = new Map();
export async function write(tool, args, version) {
  const payload = {...args, expected_version: version};
  const key = tool + '\n' + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  payload.request_id = pending.get(key);
  try {
    const out = await call(tool, payload);
    pending.delete(key);
    return out;
  } catch (e) {
    if (e.code !== 'network') pending.delete(key);
    throw e;
  }
}

const EXTENSIONS = {pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', txt: 'text/plain'};
// A browser File as the file object the hub accepts: name, type, bytes in base64 and their SHA-256.
export async function fileObject(file) {
  const mime = file.type || EXTENSIONS[file.name.split('.').pop().toLowerCase()] || 'application/octet-stream';
  const buffer = await file.arrayBuffer(), view = new Uint8Array(buffer);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  let binary = '';
  for (let i = 0; i < view.length; i += 8192) binary += String.fromCharCode(...view.subarray(i, i + 8192));
  return {filename: file.name, mime_type: mime, base64: btoa(binary), sha256: Array.from(digest, b => b.toString(16).padStart(2, '0')).join('')};
}
