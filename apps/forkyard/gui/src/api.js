let csrf = '';
let available;
async function request(url, value) {
  const options = value === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':csrf},body:JSON.stringify(value)};
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'The connection failed.');
  return result;
}
export async function connect() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  const session = await request('/session', token ? {token} : undefined);
  csrf = session.csrf;
  if (token) history.replaceState(null, '', location.pathname + location.search);
}
export async function discovery() {
  available = new Set((await request('/api/tools')).tools.map(tool => tool.name.slice('forkyard.'.length)));
  return available;
}
export async function call(name, args = {}) {
  if (available && !available.has(name)) throw Error('This operation is unavailable under the current policy.');
  const result = await request('/api/call', {name:'forkyard.' + name, arguments:args});
  if (!['ok','committed'].includes(result.status)) {
    const message = (result.message || result.status).replace(/^[a-z_]+:\s*/, '').replaceAll('_',' ');
    throw Object.assign(Error(message), {code:result.status});
  }
  return result;
}
export async function pages(name, args) {
  const items = [];
  let cursor;
  do {
    const result = await call(name, {...args, limit:100, cursor});
    items.push(...result.items);
    cursor = result.next_cursor;
  } while (cursor);
  return items;
}
