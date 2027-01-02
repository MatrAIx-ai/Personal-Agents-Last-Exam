let csrf;
let visibleTools;
const saveError = 'This change could not be saved. Reload the page and try again.';
const networkError = 'Could not reach Kinthread. Check your connection and try again.';
const errors = {
  invalid_event: saveError,
  stale_version: 'This changed since you opened it. Reload to see the latest version before editing again.',
  assistant_permission_denied: 'Your assistant does not have permission to make this change.',
  vault_access_denied: 'You need an active reveal or manage grant for this item.',
  grant_expired: 'Your access to this item has expired.',
  owner_only: 'Only the group owner can transfer ownership.',
  not_member: 'This action requires an active group membership.',
  permission_denied: 'Your role does not allow this change.',
  role_required: 'Your group role does not include this permission.',
  grant_requires_manager: 'Your group role cannot manage vault access.'
};

function friendly(message) {
  if (/input\s*schema|output\s*schema/i.test(message)) return 'Check the values you entered and try again.';
  return /schema|invalid_event/i.test(message) ? saveError : message;
}

export function friendlyError(error, fallback = networkError) {
  if (!error) return fallback;
  if (error.network || error instanceof TypeError || error instanceof SyntaxError) return fallback;
  const message = String(error.message || '');
  if (!message || /failed to fetch|networkerror|load failed|invalid time value/i.test(message)) return fallback;
  return friendly(message);
}

async function request(url, payload) {
  let response, result;
  try {
    response = await fetch(
      url,
      payload === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || '' },
            body: JSON.stringify(payload)
          }
    );
    result = await response.json();
  } catch {
    throw Object.assign(Error(networkError), { network: true });
  }
  if (!response.ok) throw Error(friendly(result.error) || 'The connection is unavailable.');
  return result;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  ({ csrf } = await request('/session', token ? { token } : undefined));
  if (token) history.replaceState(null, '', location.pathname + location.search);
  const catalog = await request('/api/tools');
  visibleTools = new Set(catalog.tools.map((t) => t.name));
}
export const has = (name) => visibleTools.has('kinthread.' + name);
export async function call(name, args = {}) {
  if (!has(name)) throw Error('Your connection does not allow this action.');
  const result = await request('/api/call', { name: 'kinthread.' + name, arguments: args });
  if (!['ok', 'committed'].includes(result.status)) {
    throw Object.assign(Error(errors[result.status] || friendly(result.message) || 'This change could not be saved.'), {
      code: result.status
    });
  }
  return result;
}

// Keep the same request ID when a response is lost and the submitted values are unchanged.
export function writer(name, version, recheck) {
  let currentVersion = version;
  let last, id, unanswered = false;
  const run = async (args) => {
    const signature = JSON.stringify(args);
    if (signature !== last) {
      last = signature;
      id = crypto.randomUUID();
      unanswered = false;
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        unanswered = true;
        const result = await call(name, { ...args, expected_version: currentVersion, request_id: id });
        unanswered = false;
        return result;
      } catch (error) {
        if (error.network || error instanceof TypeError || error instanceof SyntaxError) {
          throw Error('The response was interrupted. Try again with the same changes.');
        }
        unanswered = false;
        if (error.code === 'stale_version' && recheck && attempt < 2) {
          let fresh = null;
          try {
            fresh = await recheck(args, currentVersion);
          } catch (recheckError) {
            // Without an answer there is no evidence that the record changed.
            if (recheckError.network) throw recheckError;
            fresh = null;
          }
          if (fresh && fresh.epoch === currentVersion.epoch && fresh.revision !== currentVersion.revision) {
            currentVersion = fresh;
            id = crypto.randomUUID();
            continue;
          }
        }
        throw error;
      }
    }
  };
  run.setVersion = (nextVersion) => {
    if (nextVersion) {
      currentVersion = nextVersion;
      id = crypto.randomUUID();
      unanswered = false;
    }
  };
  // A request whose answer never arrived can travel with its draft, so a later retry is not applied twice.
  run.unanswered = () => (unanswered ? { signature: last, id, version: currentVersion } : null);
  run.resume = (request) => {
    if (!request?.id || !request.version || request.version.epoch !== currentVersion?.epoch) return;
    last = request.signature;
    id = request.id;
    currentVersion = request.version;
    unanswered = true;
  };
  return run;
}
