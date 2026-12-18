import { call, pages, has, write, sessionKey } from './api.js';
let cache = new Map(),
  key;
export async function state() {
  const first = await call('blog.posts.list', { limit: 100 });
  const stamp = JSON.stringify(first.version);
  if (stamp !== key) {
    cache = new Map();
    key = stamp;
  }
  const reads = cache;
  const read = (name, args = {}) => {
    const id = JSON.stringify([name, args]);
    if (!reads.has(id))
      reads.set(
        id,
        call(name, args).catch((e) => {
          reads.delete(id);
          throw e;
        }),
      );
    return reads.get(id);
  };
  const all = (name, args) => pages(read, name, args);
  const own = first.next_cursor ? await all('blog.posts.list') : first.items;
  const meId = own[0]?.account_id || 'ac-0001';
  const [{ account: me }, notifications, feed] = await Promise.all([
    read('people.get', { account_id: meId }),
    all('notifications.list'),
    all('notes.feed'),
  ]);
  const c = {
    read,
    all,
    has,
    own,
    me,
    notifications,
    feed,
    version: first.version,
    demo: own.some((p) => p.id === 'ac-0001:p1' && p.slug === 'the-clock-that-skipped-a-release'),
    person: async (id) => (await read('people.get', { account_id: id })).account,
    async write(name, args) {
      const result = await write(name, args, c.version);
      c.version = result.version;
      return result;
    },
  };
  c.community = async () => {
    // Imported publication feeds have articles and may have no notes in the home timeline.
    const publishers = has('people.search') ? (await read('people.search', { query: 'blog' })).accounts : [];
    const people = new Map([[meId, me]]);
    for (const account of publishers) {
      if (account.kind === 'bot') people.set(account.account_id, account);
    }
    const ids = new Set([
      ...people.keys(),
      ...feed.map((n) => n.account_id),
      ...notifications.map((n) => n.actor_account_id),
    ]);
    const collections = await Promise.all(
      [...ids].map(async (account_id) => {
        const [person, items] = await Promise.all([
          people.get(account_id) || c.person(account_id),
          all('people.posts', { account_id }),
        ]);
        people.set(account_id, person);
        return items;
      }),
    );
    const rows = collections.flat();
    return {
      people,
      posts: rows.filter((x) => x.record_type === 'post'),
      notes: rows.filter((x) => x.record_type === 'note'),
    };
  };
  return c;
}
export function references(c, name, value) {
  const key = 'postyard:' + sessionKey + ':' + c.version.epoch + ':' + c.me.account_id + ':' + name;
  if (value !== undefined) sessionStorage.setItem(key, JSON.stringify(value));
  return JSON.parse(sessionStorage.getItem(key) || 'null');
}
export async function privateNotes(c) {
  const rows = await c.all('people.posts', { account_id: c.me.account_id, include_private: true });
  return rows.filter(
    (n) => n.record_type === 'note' && ['pending_owner_confirmation', 'scheduled'].includes(n.status),
  );
}
