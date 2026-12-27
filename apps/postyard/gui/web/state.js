import { call, pages, has, write } from './api.js';
import { setKnownHandles } from './ui.js';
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
  const [{ account: me }, notifications, feed, directory] = await Promise.all([
    read('people.get', { account_id: meId }),
    all('notifications.list'),
    all('notes.feed'),
    has('people.search') ? read('people.search', { query: '@' }) : Promise.resolve({ accounts: [] }),
  ]);
  const directoryMap = new Map([[meId, me]]);
  for (const account of directory.accounts || []) directoryMap.set(account.account_id, account);
  const handles = new Set([...directoryMap.values()].map((a) => a.handle.toLowerCase()));
  setKnownHandles(handles);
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
  c.handles = handles;
  let communityPromise;
  c.community = () =>
    (communityPromise ||= (async () => {
      const people = new Map(directoryMap);
      const rows = await all('people.posts', { account_id: '*' });
      const missingIds = [...new Set(rows.map((r) => r.account_id))].filter((id) => !people.has(id));
      if (missingIds.length) {
        const fetched = await Promise.all(missingIds.map((id) => c.person(id)));
        for (const person of fetched) {
          people.set(person.account_id, person);
          handles.add(person.handle.toLowerCase());
        }
      }
      return {
        people,
        posts: rows.filter((x) => x.record_type === 'post'),
        notes: rows.filter((x) => x.record_type === 'note'),
      };
    })());
  return c;
}
export async function privateProfile(c) {
  const { pending_profile, owner_note } = await c.read('people.get', {
    account_id: c.me.account_id,
    include_private: true,
  });
  return { pending_profile, owner_note: owner_note || null };
}
export async function pendingProfile(c) {
  return (await privateProfile(c)).pending_profile;
}
export async function privateNotes(c) {
  const rows = await c.all('people.posts', { account_id: c.me.account_id, include_private: true });
  return rows.filter(
    (n) => n.record_type === 'note' && ['pending_owner_confirmation', 'scheduled'].includes(n.status),
  );
}
export async function declinedNotes(c) {
  const rows = await c.all('people.posts', { account_id: c.me.account_id, include_private: true });
  return rows.filter((n) => n.record_type === 'note' && n.status === 'declined');
}
