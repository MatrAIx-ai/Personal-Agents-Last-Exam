import { home, article, dashboard } from './blog.js';
import { editor } from './editor.js';
import { timeline, thread } from './notes.js';
import { profile, settings, search, notificationsPage, confirmations } from './people.js';
import { box, h, link } from './ui.js';
export async function route(c) {
  const path = location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const [root, id] = path;
  if (!root || (path.length === 1 && ['latest', 'top'].includes(root))) return home(c);
  if (path.length === 2) {
    if (root.startsWith('@')) {
      const handle = root.slice(1);
      const rows = handle === c.me.handle ? c.own : await c.all('people.posts', { handle });
      const post = rows.find((p) => p.slug === id);
      if (post) return article(c, post.id);
    }
    if (root === 't') return home(c, id);
    if (root === 'posts') return article(c, id);
    if (root === 'notes') return thread(c, id);
    if (root === 'settings' && id === 'profile' && c.has('profile.update_self')) return settings(c);
  }
  if (
    root === 'dashboard' &&
    id === 'posts' &&
    path.length === 4 &&
    path[3] === 'edit' &&
    (c.has('blog.drafts.update') || c.has('blog.edit_published'))
  )
    return editor(c, path[2]);
  if (path.length === 1) {
    if (root === 'dashboard') return dashboard(c);
    if (root === 'new' && c.has('blog.drafts.create')) return editor(c);
    if (root === 'notes') return timeline(c);
    if (root.startsWith('@')) return profile(c, root.slice(1));
    if (root === 'search') return search(c);
    if (root === 'notifications') return notificationsPage(c);
    if (root === 'confirmations') return confirmations(c);
  }
  c.title = 'Page unavailable';
  return box('panel inset', h('h1', {}, c.title), link('/', 'Return home'));
}
