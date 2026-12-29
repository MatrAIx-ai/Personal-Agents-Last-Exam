import { call, pages, has, write, pendingIntent } from './api.js';
import { setKnownHandles } from './ui.js';
let cache = new Map(),
  key;
const NEW_RECORD_WRITES = new Set([
  'notes.post',
  'notes.schedule',
  'notes.reply',
  'notes.repost',
  'blog.drafts.create',
]);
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
  const handles = new Set([me.handle.toLowerCase()]);
  for (const p of own) if (p.handle) handles.add(p.handle.toLowerCase());
  for (const n of feed) if (n.handle) handles.add(n.handle.toLowerCase());
  setKnownHandles(handles);

  async function freshVersionIfUnchanged(name, args) {
    if (NEW_RECORD_WRITES.has(name)) {
      const latest = await call('blog.posts.list', { limit: 1 });
      return latest.version;
    }
    if (name === 'notes.delete' && args.id) {
      const latest = await call('notes.get', { id: args.id });
      if (['posted', 'scheduled', 'pending_owner_confirmation'].includes(latest.note.status)) {
        return latest.version;
      }
      return null;
    }
    if (name === 'notifications.mark_read' && args.id) {
      const latest = await call('notifications.list', { limit: 100 });
      const item = latest.items.find((n) => n.id === args.id);
      if (item && !item.read) return latest.version;
      return null;
    }
    if (['people.follow', 'people.unfollow', 'people.block', 'people.unblock'].includes(name) && args.account_id) {
      const latest = await call('people.get', { account_id: args.account_id });
      const rel = latest.relationship || {};
      const ok =
        (name === 'people.follow' && !rel.following) ||
        (name === 'people.unfollow' && rel.following) ||
        (name === 'people.block' && !rel.blocked) ||
        (name === 'people.unblock' && rel.blocked);
      return ok ? latest.version : null;
    }
    if (name.startsWith('blog.') && args.id) {
      const prev = own.find((p) => p.id === args.id);
      if (!prev) return null;
      const latest = await call('blog.posts.get', { id: args.id });
      const p = latest.post;
      const same =
        p.head_revision === prev.head_revision &&
        p.public_revision === prev.public_revision &&
        p.status === prev.status &&
        p.updated_at === prev.updated_at &&
        JSON.stringify(p.pending || null) === JSON.stringify(prev.pending || null);
      return same ? latest.version : null;
    }
    if (name === 'profile.update_self') {
      const latest = await call('people.get', { account_id: meId, include_private: true });
      const a = latest.account;
      const samePublic =
        a.display_name === me.display_name &&
        a.bio === me.bio &&
        JSON.stringify(a.links) === JSON.stringify(me.links);
      if (!samePublic) return null;
      if (c._initialPendingProfile !== undefined) {
        if (JSON.stringify(latest.pending_profile || null) !== JSON.stringify(c._initialPendingProfile || null)) {
          return null;
        }
      }
      return latest.version;
    }
    return null;
  }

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
    person: async (id) => {
      const res = await read('people.get', { account_id: id });
      if (res.account?.handle) handles.add(res.account.handle.toLowerCase());
      return res.account;
    },
    pending: (name, intent) => pendingIntent(name, intent),
    // `intent` names what the user entered when `args` also holds a value the page derived.
    async write(name, args, { intent = args } = {}) {
      // A fresh version is read only for a new intent. Retrying an unresolved one resends it as is.
      const version = NEW_RECORD_WRITES.has(name)
        ? async () => (c.version = (await call('blog.posts.list', { limit: 1 })).version)
        : c.version;
      try {
        const result = await write(name, args, version, { intent });
        c.version = result.version;
        return result;
      } catch (error) {
        if (error.code === 'stale_version') {
          const freshVersion = await freshVersionIfUnchanged(name, args).catch(() => null);
          if (freshVersion) {
            c.version = freshVersion;
            const retry = await write(name, args, c.version, { intent });
            c.version = retry.version;
            return retry;
          }
        }
        throw error;
      }
    },
  };
  c.handles = handles;
  let communityPromise;
  c.community = () =>
    (communityPromise ||= (async () => {
      const people = new Map([[meId, me]]);
      const blocked = new Set();
      const rows = await all('people.posts', { account_id: '*' });
      for (const r of rows) if (r.handle) handles.add(r.handle.toLowerCase());
      setKnownHandles(handles);
      const posts = rows.filter((x) => x.record_type === 'post');
      const notes = rows.filter((x) => x.record_type === 'note');
      const postAuthorIds = [...new Set(posts.map((p) => p.account_id))].filter((id) => !people.has(id));
      if (postAuthorIds.length) {
        const fetched = await Promise.all(postAuthorIds.map((id) => read('people.get', { account_id: id })));
        for (const res of fetched) {
          people.set(res.account.account_id, res.account);
          if (res.relationship?.blocked) blocked.add(res.account.account_id);
          handles.add(res.account.handle.toLowerCase());
        }
      }
      return { people, blocked, posts, notes };
    })());
  return c;
}
export async function privateProfile(c) {
  const { pending_profile, owner_note, profile_declined } = await c.read('people.get', {
    account_id: c.me.account_id,
    include_private: true,
  });
  c._initialPendingProfile = pending_profile || null;
  return {
    pending_profile,
    owner_note: owner_note || null,
    profile_declined: Boolean(profile_declined || owner_note),
  };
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
