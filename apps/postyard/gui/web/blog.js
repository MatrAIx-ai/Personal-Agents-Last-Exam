import {
  h,
  box,
  link,
  btn,
  icon,
  empty,
  tabs,
  nav,
  tagUrl,
  postUrl,
  threadUrl,
  editUrl,
  profileUrl,
  time,
  num,
  chip,
  dialog,
  waiting,
  rich,
  inlineCode,
} from './ui.js';
import { avatar, cover, articleMedia, figuresFor, figure } from './pictures.js';
import { composer, noteCard } from './notes.js';
import { privateNotes, pendingProfile } from './state.js';
const byNewest = (a, b) =>
  Date.parse(b.published_at) - Date.parse(a.published_at) ||
  b.id.localeCompare(a.id, undefined, { numeric: true });
export function tagLinks(tags) {
  return box(
    'tags',
    tags.map((tag, i) => link(tagUrl(tag), [h('span', { class: 'tag-mark mark-' + i }, '#'), tag])),
  );
}
export function card(c, p, author, notes, lead = false) {
  const replies = notes.filter((n) => n.reply_to === p.id).length;
  const photo = lead && cover(c, p);
  return h(
    'article',
    { class: 'post-card panel' },
    photo && link(postUrl(p.id), photo, 'cover-link', { 'aria-label': p.title }),
    box(
      'card-body',
      box(
        'author',
        link(profileUrl(author.handle), avatar(c, author), 'portrait-link', {
          'aria-label': author.display_name,
        }),
        box(
          'identity',
          link(profileUrl(author.handle), author.display_name, 'author-name'),
          time(p.published_at),
        ),
      ),
      box(
        'card-indent',
        h('h2', {}, link(postUrl(p.id), inlineCode(p.title))),
        tagLinks(p.tags),
        box(
          'card-meta',
          h('span', {}, icon('reach'), num(p.reach) + ' reach'),
          link(postUrl(p.id) + '#discussion', [
            icon('reply'),
            replies + ' ' + (replies === 1 ? 'reply' : 'replies'),
          ]),
          h(
            'small',
            {},
            Math.max(
              1,
              Math.ceil((p.body.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || []).length / 185),
            ) + ' min read',
          ),
        ),
      ),
    ),
  );
}
function widget(title, glyph, rows) {
  return h('section', { class: 'widget panel' }, h('h2', {}, icon(glyph), title), rows);
}
export async function home(c, tag) {
  const { people, blocked, posts, notes } = await c.community(),
    params = new URLSearchParams(location.search);
  const mode = tag ? params.get('sort') || 'relevant' : location.pathname.slice(1) || 'relevant';
  c.title = tag
    ? '#' + tag
    : mode === 'relevant'
      ? 'Home'
      : mode === 'top'
        ? 'Top posts'
        : 'Latest posts';
  const rows = posts.filter((p) => !tag || p.tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
  const followed = new Set(c.feed.map((n) => n.account_id));
  rows.sort(
    mode === 'top'
      ? (a, b) => b.reach - a.reach || byNewest(a, b)
      : mode === 'relevant'
        ? (a, b) =>
            Number(followed.has(b.account_id)) - Number(followed.has(a.account_id)) || byNewest(a, b)
        : byNewest,
  );
  const counts = new Map();
  for (const p of posts) for (const t of p.tags) counts.set(t, (counts.get(t) || 0) + 1);
  const popular = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  const scheduled = c.own
    .filter((p) => p.status === 'scheduled')
    .sort((a, b) => Date.parse(a.publish_at) - Date.parse(b.publish_at));
  const [queue, profile] = await Promise.all([privateNotes(c), pendingProfile(c)]);
  const held =
    c.own.filter((p) => p.pending).length +
    queue.filter((n) => n.status === 'pending_owner_confirmation').length +
    Number(Boolean(profile));
  const discussion = posts
    .map((p) => ({ p, count: notes.filter((n) => n.reply_to === p.id).length }))
    .filter((x) => x.count)
    .sort((a, b) => b.count - a.count || byNewest(a.p, b.p))
    .slice(0, 4);
  const tabPath = (m) =>
    tag ? tagUrl(tag) + (m === 'relevant' ? '' : '?sort=' + m) : m === 'relevant' ? '/' : '/' + m;
  return box(
    'feed-layout',
    h(
      'aside',
      { class: 'left-rail' },
      nav(c),
      h('h2', { class: 'rail-title' }, 'Popular tags'),
      box(
        'tag-nav',
        popular.map(([t]) => link(tagUrl(t), [icon('hash'), t])),
      ),
    ),
    h(
      'section',
      { class: 'feed' },
      tag
        ? h(
            'header',
            { class: 'tag-band' },
            h('span', {}, '#'),
            h('h1', {}, tag),
            h('p', {}, rows.length + ' community ' + (rows.length === 1 ? 'post' : 'posts')),
          )
        : h('h1', { class: 'sr' }, 'Community feed'),
      tabs(
        ['Relevant', 'Latest', 'Top'].map((m) => [m, tabPath(m.toLowerCase()), m.toLowerCase()]),
        mode,
      ),
      rows.map((p, i) => card(c, p, people.get(p.account_id), notes, i === 0)),
      !rows.length &&
        empty(
          'No published posts here yet',
          tag ? 'Explore another popular tag.' : 'Published stories appear here.',
        ),
    ),
    h(
      'aside',
      { class: 'right-rail' },
      tag &&
        widget(
          'About this tag',
          'hash',
          box(
            'inset',
            (() => {
              const writerCount = new Set(rows.map((r) => r.account_id)).size;
              return h(
                'p',
                {},
                rows.length +
                  ' ' +
                  (rows.length === 1 ? 'post' : 'posts') +
                  ' by ' +
                  writerCount +
                  ' ' +
                  (writerCount === 1 ? 'writer' : 'writers') +
                  '.',
              );
            })(),
            tagLinks([...new Set(rows.flatMap((r) => r.tags))].filter((t) => t !== tag).slice(0, 4)),
          ),
        ),
      held > 0 &&
        widget(
          'Owner confirmation',
          'check',
          link(
            '/confirmations',
            held + ' ' + (held === 1 ? 'item' : 'items') + ' awaiting review',
            'widget-row',
          ),
        ),
      scheduled.length > 0 &&
        widget(
          'Publishing calendar',
          'clock',
          scheduled
            .slice(0, 3)
            .map((p) =>
              link(
                postUrl(p.id),
                [
                  box('calendar-day', time(p.publish_at)),
                  box('identity', h('strong', {}, inlineCode(p.title)), h('small', {}, 'Scheduled by you')),
                ],
                'calendar-row',
              ),
            ),
        ),
      discussion.length > 0 &&
        widget(
          'Active discussions',
          'reply',
          discussion.map(({ p, count }) =>
            link(
              postUrl(p.id) + '#discussion',
              [
                h('strong', {}, inlineCode(p.title)),
                h('small', {}, count + ' direct ' + (count === 1 ? 'reply' : 'replies')),
              ],
              'widget-row',
            ),
          ),
        ),
      (() => {
        const writers = [...new Set(posts.map((p) => p.account_id))]
          .filter((id) => id !== c.me.account_id && !blocked.has(id))
          .map((id) => people.get(id))
          .filter(Boolean)
          .slice(0, 3);
        return (
          writers.length > 0 &&
          widget(
            'Writers in your feed',
            'profile',
            writers.map((a) =>
              link(
                profileUrl(a.handle),
                [
                  avatar(c, a, 'small'),
                  box('identity', h('strong', {}, a.display_name), h('small', {}, '@' + a.handle)),
                ],
                'writer-row',
              ),
            ),
          )
        );
      })(),
    ),
  );
}
export function postActions(c, p) {
  const actions = [];
  if (
    c.has('blog.drafts.update') &&
    ['draft', 'published', 'unpublished', 'pending_owner_confirmation'].includes(p.status) &&
    !p.pending
  )
    actions.push(link(editUrl(p.id), 'Edit', 'button'));
  function action(tool, label, body, args = {}) {
    if (!c.has(tool)) return;
    actions.push(
      btn(label, () =>
        dialog(label + '?', body, label, (_, err) =>
          c.act(err, async () => {
            const r = await c.write(tool, { id: p.id, ...args });
            return {
              url: tool === 'blog.drafts.delete' ? '/dashboard' : location.pathname + location.search,
              message:
                r.record_status === 'pending_owner_confirmation'
                  ? waiting
                  : {
                      'blog.publish': 'Post published.',
                      'blog.unpublish': 'Post unpublished.',
                      'blog.unschedule': 'Schedule removed.',
                      'blog.drafts.delete': 'Draft deleted.',
                    }[tool],
            };
          }),
        ),
      ),
    );
  }
  if (p.status === 'draft') {
    action('blog.publish', 'Publish', 'Publish this revision to the community feed?', {
      revision: p.head_revision,
    });
    if (c.has('blog.schedule')) actions.push(link(editUrl(p.id) + '?schedule=1', 'Schedule', 'button'));
    action(
      'blog.drafts.delete',
      'Delete draft',
      'This permanently removes the draft and its private revisions.',
    );
  }
  if (p.status === 'scheduled')
    action('blog.unschedule', 'Unschedule', 'Return this scheduled post to drafts?');
  if (p.status === 'published')
    action(
      'blog.unpublish',
      'Unpublish',
      'This removes the article from the public feed. Its reach stops growing and its receipts stay in your history.',
    );
  if (p.status === 'unpublished' && !p.pending)
    action('blog.publish', 'Publish', 'Publish this revision to the community feed again?', {
      revision: p.head_revision,
    });
  if (p.pending) actions.push(link('/confirmations', 'Review hold', 'button'));
  return box('actions', actions);
}
function articleText(line) {
  // Match spans to a closing run of the same length. A single backtick before
  // a word can open a new span after an unmatched tick in a compiler diagnostic.
  const spans = /(?<!`)(`+)(?!`)([^\n]*?)(?<!`)\1(?!`)/g;
  const parts = [];
  let start = 0;
  let match;
  while ((match = spans.exec(line))) {
    const value = match[2];
    if (match[1].length === 1 && /\s$/.test(value) && /^\w/.test(line.slice(match.index + match[0].length))) {
      spans.lastIndex--;
      continue;
    }
    parts.push(...rich(line.slice(start, match.index), { hashtags: false }));
    parts.push(h('code', {}, value.startsWith(' ') && value.endsWith(' ') && value.trim() ? value.slice(1, -1) : value));
    start = match.index + match[0].length;
  }
  return [...parts, ...rich(line.slice(start), { hashtags: false })];
}
const listItem = /^([ \t]*)([-+*]|\d+[.)])([ \t]+)(.*)$/;
const quotePrefix = /^ {0,3}> ?/;
const codeIndent = /^(?: {4}|\t)/;

function renderBlocks(lines) {
  const nodes = [];
  let paragraph = [];
  function flushParagraph() {
    if (!paragraph.length) return;
    if (paragraph.every(line => line.trim().startsWith('|')) &&
        /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(paragraph[1] || '')) {
      const cells = (line, tag) => h('tr', {}, line.trim().replace(/^\||\|$/g, '').split('|')
        .map(cell => h(tag, {}, articleText(cell.trim()))));
      nodes.push(box('article-table', h('table', {}, h('thead', {}, cells(paragraph[0], 'th')),
        h('tbody', {}, paragraph.slice(2).map(line => cells(line, 'td'))))));
    } else nodes.push(h('p', {}, articleText(paragraph.join('\n'))));
    paragraph = [];
  }
  let i = 0;
  function renderList(first) {
    const ordered = /\d/.test(first[2]);
    const list = h(ordered ? 'ol' : 'ul');
    let item = first;
    while (item) {
      const [, indent, marker, gap, text] = item;
      // A blank line can separate a parent from its sub-list. A sibling or
      // an unindented block ends this item's content.
      const children = [];
      const padding = indent.length + marker.length + gap.length;
      while (i < lines.length) {
        const next = lines[i];
        const leading = next.match(/^[ \t]*/)[0].length;
        if (next.trim() && leading <= indent.length) break;
        children.push(next.slice(Math.min(leading, padding)));
        i++;
      }
      list.append(h('li', {}, articleText(text), renderBlocks(children)));
      item = lines[i]?.match(listItem);
      if (!item || item[1] !== first[1] || /\d/.test(item[2]) !== ordered) break;
      i++;
    }
    return list;
  }
  while (i < lines.length) {
    const line = lines[i++];
    if (!line.trim()) {
      flushParagraph();
      continue;
    }
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
    const indentedCode = !paragraph.length && codeIndent.test(line);
    const item = line.match(listItem);
    const heading = line.match(/^(#{1,6})\s+(.+)/);
    let node;
    if (fence) {
      const close = new RegExp('^ {0,3}' + fence[1][0] + '{' + fence[1].length + ',}[ \\t]*$');
      const start = i;
      while (i < lines.length && !close.test(lines[i])) i++;
      node = h('pre', {}, h('code', {}, lines.slice(start, i).join('\n')));
      if (i < lines.length) i++;
    } else if (indentedCode) {
      const code = [line];
      while (i < lines.length && (!lines[i].trim() || codeIndent.test(lines[i]))) code.push(lines[i++]);
      while (!code.at(-1).trim()) code.pop();
      node = h('pre', {}, h('code', {}, code.map(text => text.replace(codeIndent, '')).join('\n')));
    } else if (quotePrefix.test(line)) {
      const quoted = [line.replace(quotePrefix, '')];
      while (i < lines.length && quotePrefix.test(lines[i])) quoted.push(lines[i++].replace(quotePrefix, ''));
      node = h('blockquote', {}, renderBlocks(quoted));
    } else if (/^ {0,3}-{3,}[ \t]*$/.test(line)) node = h('hr');
    else if (heading) {
      const anchorMatch = heading[2].match(/\s+\{#([A-Za-z0-9_-]+)\}\s*$/);
      const headingId = anchorMatch ? anchorMatch[1] : null;
      const headingText = anchorMatch ? heading[2].slice(0, anchorMatch.index) : heading[2];
      node = h(
        'h' + Math.min(6, Math.max(2, heading[1].length)),
        headingId ? { id: headingId } : {},
        articleText(headingText),
      );
    } else if (item) node = renderList(item);
    else {
      paragraph.push(line);
      continue;
    }
    flushParagraph();
    nodes.push(node);
  }
  flushParagraph();
  return nodes;
}
export function bodyText(body) {
  const lines = body.split(/\r?\n/);
  const figures = figuresFor(body);
  if (!figures.length) return renderBlocks(lines);
  const nodes = [];
  let start = 0;
  for (const f of figures) {
    nodes.push(...renderBlocks(lines.slice(start, f.line)), figure(f));
    start = f.line;
  }
  return nodes.concat(renderBlocks(lines.slice(start)));
}
export async function article(c, id) {
  const { post: p, revisions, receipts } = await c.read('blog.posts.get', { id }),
    author = await c.person(p.account_id);
  const { notes } = await c.community(),
    replies = notes.filter((n) => n.reply_to === id),
    own = author.account_id === c.me.account_id;
  c.title = p.title;
  return box(
    'article-layout',
    h(
      'aside',
      { class: 'reaction-rail' },
      h('span', {}, icon('reach'), num(p.reach)),
      link('#discussion', [icon('reply'), replies.length], null, { 'aria-label': 'Discussion' }),
    ),
    box(
      'article-center',
      h(
        'article',
        { class: 'panel story' },
        cover(c, p),
        box(
          'story-body',
          box(
            'author',
            avatar(c, author),
            box(
              'identity',
              link(profileUrl(author.handle), author.display_name, 'author-name'),
              time(p.published_at || p.created_at, 'full'),
            ),
          ),
          h('h1', {}, inlineCode(p.title)),
          tagLinks(p.tags),
          box('prose', bodyText(p.body)),
          articleMedia(c, p),
          p.correction_note &&
            box('notice', h('strong', {}, 'Correction'), h('p', {}, p.correction_note)),
          own &&
            (p.owner_declined || p.owner_note) &&
            box('notice', h('strong', {}, 'Declined by owner'), p.owner_note && h('p', {}, p.owner_note)),
          own &&
            box(
              'publication',
              h('h2', {}, 'Publication'),
              chip(p),
              h(
                'p',
                {},
                num(p.reach) + ' total reach · ' + num(p.revision_reach) + ' for this revision',
              ),
              p.pending?.kind === 'schedule' &&
                (p.pending.publish_at || p.publish_at) &&
                h('p', {}, 'Requested publication: ', time(p.pending.publish_at || p.publish_at, 'full')),
              p.scheduled_for && h('p', {}, 'Originally scheduled for ', time(p.scheduled_for, 'full')),
              p.due && h('p', {}, 'Publication time reached. Waiting for release.'),
              p.unpublished_at && h('p', {}, 'Unpublished ', time(p.unpublished_at, 'full')),
              postActions(c, p),
              h(
                'details',
                {},
                h('summary', {}, 'Revision history (' + revisions.length + ')'),
                [...revisions]
                  .reverse()
                  .map((r) =>
                    box(
                      'history-row',
                      h('strong', {}, 'Revision ' + r.revision + ' · ', inlineCode(r.title)),
                      time(r.created_at, 'full'),
                      r.correction_note && h('p', {}, r.correction_note),
                      h(
                        'details',
                        {},
                        h('summary', {}, 'Read revision ' + r.revision),
                        box('prose', bodyText(r.body)),
                      ),
                    ),
                  ),
              ),
              receipts.length > 0 &&
                h(
                  'details',
                  {},
                  h('summary', {}, 'Publication receipts (' + receipts.length + ')'),
                  receipts.map((r) =>
                    box(
                      'history-row',
                      h('strong', {}, 'Revision ' + r.revision + ' published'),
                      time(r.published_at, 'full'),
                      h('small', {}, 'Receipt ' + r.receipt_id),
                    ),
                  ),
                ),
            ),
        ),
      ),
      h(
        'section',
        { id: 'discussion', class: 'panel discussion' },
        h('h2', {}, 'Discussion (' + replies.length + ')'),
        p.status === 'published' && c.has('notes.reply') && composer(c, { target: id, compact: true }),
        await Promise.all(replies.map((n) => noteCard(c, n))),
        !replies.length && empty('No replies yet'),
      ),
    ),
    h(
      'aside',
      { class: 'author-panel panel' },
      box(
        'author',
        avatar(c, author),
        link(profileUrl(author.handle), author.display_name, 'author-name'),
      ),
      h('p', {}, author.bio),
      link(profileUrl(author.handle), 'View profile', 'button full'),
      h('small', {}, num(author.follower_count) + ' followers'),
    ),
  );
}
export async function dashboard(c) {
  c.title = 'Dashboard';
  const statuses = {
    all: 'All',
    draft: 'Drafts',
    published: 'Published',
    scheduled: 'Scheduled',
    unpublished: 'Unpublished',
    waiting: 'Waiting',
  };
  const requested = new URLSearchParams(location.search).get('status');
  const filter = Object.hasOwn(statuses, requested) ? requested : 'all';
  const ownNotes = await c.all('people.posts', { account_id: c.me.account_id });
  const pendingNotes = await privateNotes(c);
  const visibleNotes = ownNotes.filter((n) => n.record_type === 'note');
  const stats = [
    [
      'Total reach',
      c.own.reduce((s, p) => s + p.reach, 0) + visibleNotes.reduce((s, n) => s + n.reach, 0),
    ],
    ['Posts', c.own.length],
    ['Public notes', visibleNotes.length],
    ['Followers', c.me.follower_count],
  ];
  const rows = c.own.filter(
    (p) => filter === 'all' || (filter === 'waiting' ? p.pending : p.status === filter),
  );
  return box(
    'workspace',
    nav(c),
    h(
      'section',
      {},
      box(
        'page-heading',
        h('h1', {}, 'Dashboard'),
        c.has('blog.drafts.create') && link('/new', 'Create post', 'button primary'),
      ),
      box(
        'stats',
        stats.map(([label, n]) => box('panel stat', h('strong', {}, num(n)), label)),
      ),
      box(
        'panel inset',
        h('h2', {}, 'Your posts'),
        tabs(
          Object.entries(statuses).map(([k, v]) => [v, '/dashboard' + (k === 'all' ? '' : '?status=' + k), k]),
          filter,
        ),
        rows.map((p) =>
          box(
            'dash-row',
            chip(p),
            h('h3', {}, link(postUrl(p.id), inlineCode(p.title))),
            (p.owner_declined || p.owner_note) &&
              h('p', { class: 'subtle' }, p.owner_note ? 'Declined by owner: ' + p.owner_note : 'Declined by owner'),
            h('span', {}, 'Updated ', time(p.updated_at)),
            postActions(c, p),
          ),
        ),
        !rows.length && empty('No posts in this view'),
      ),
      pendingNotes.length > 0 &&
        box(
          'panel inset',
          h('h2', {}, 'Your note queue'),
          pendingNotes.map((n) => link(threadUrl(n.id), n.text, 'widget-row')),
        ),
    ),
  );
}
