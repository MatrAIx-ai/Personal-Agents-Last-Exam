let csrf;
let catalog = new Map();

async function request(path, body) {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf || '' },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'The connection is unavailable.'), { code: 'host_error' });
  return result;
}

export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    ({ csrf } = await request('/session', { token }));
    history.replaceState(null, '', location.pathname + location.search);
  } else {
    ({ csrf } = await request('/session'));
  }
}

export async function discover() {
  const { tools } = await request('/api/tools');
  catalog = new Map(tools.map(tool => [tool.name.slice('keelcard.'.length), tool]));
}

export const has = name => catalog.has(name);
export const choices = (name, field) => {
  const schema = catalog.get(name)?.inputSchema.properties[field];
  return schema?.enum || schema?.items?.enum || [];
};

export async function call(name, args = {}) {
  const result = await request('/api/call', { name: 'keelcard.' + name, arguments: args });
  if (result.status !== 'ok' && result.status !== 'committed') {
    const messages = {
      stale_version: 'This changed elsewhere. Review the latest state and try again.',
      owner_approval_required: 'Only the account owner can approve this request.'
    };
    throw Object.assign(new Error(messages[result.status] || result.message || 'The operation could not be completed.'), { code: result.status });
  }
  return result;
}

// A form can retry the exact request if the Host committed before the reply arrived.
export function formWriter() {
  let pending;
  return async (name, args, version) => {
    const signature = JSON.stringify([name, args, version]);
    if (pending?.signature !== signature) {
      pending = { signature, payload: { ...args, expected_version: version, request_id: 'web-' + crypto.randomUUID() } };
    }
    try {
      const result = await call(name, pending.payload);
      pending = undefined;
      return result;
    } catch (error) {
      if (error.code) {
        pending = undefined;
        throw error;
      }
      throw new Error('The response was interrupted. Retry with the same values to check the result.');
    }
  };
}
