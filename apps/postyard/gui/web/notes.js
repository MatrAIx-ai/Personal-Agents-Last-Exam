import {
  h,
  box,
  btn,
  link,
  area,
  field,
  input,
  time,
  icon,
  nav,
  empty,
  profileUrl,
  threadUrl,
  postUrl,
  enc,
  rich,
  dialog,
  scheduleTime,
  num,
  status,
  waiting,
  inlineCode,
} from './ui.js';
import { avatar, notePhoto } from './pictures.js';
import { privateNotes } from './state.js';
export function composer(c, { target = null, repost = false, compact = false } = {}) {
  const mode = repost ? 'Repost' : target ? 'Reply' : 'Post a note',
    name = repost ? 'notes.repost' : target ? 'notes.reply' : 'notes.post';
  const text = area('text', '', compact ? 3 : 4),
    counter = h('small', { class: 'counter' }, '0 / 500'),
    err = box('form-error');
  const clock = input('time', 'datetime-local'),
    schedule = field('Publish at (Pacific time)', clock);
  schedule.hidden = true;
  const form = h('form', { 'data-form': 'compose-' + (target || 'feed'), class: 'compose panel' });
  text.setAttribute('required', '');
  text.addEventListener('input', () => {
    const n = [...text.value].length;
    counter.textContent = n + ' / 500';
    counter.classList.toggle('over', n > 500);
  });
  const submit = h('button', { class: 'button primary', type: 'submit' }, mode);
  const toggle = btn(
    [icon('clock'), 'Schedule'],
    () => {
      schedule.hidden = !schedule.hidden;
      submit.textContent = schedule.hidden ? mode : 'Schedule note';
      toggle.setAttribute('aria-expanded', String(!schedule.hidden));
      if (!schedule.hidden) clock.focus();
    },
    'button quiet',
  );
  clock.addEventListener('input', () => {
    if (clock.value) {
      schedule.hidden = false;
      submit.textContent = 'Schedule note';
      toggle.setAttribute('aria-expanded', 'true');
    }
  });
  form.append(
    box(
      'compose-head',
      avatar(c, c.me, 'small'),
      h('strong', {}, target ? (repost ? 'Repost with a note' : 'Join the discussion') : 'Write a note'),
    ),
    field(repost ? 'Repost text' : target ? 'Your reply' : 'Your note', text),
    counter,
    schedule,
    err,
    box('actions', !target && c.has('notes.schedule') && toggle, submit),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    c.act(err, async () => {
      if ([...text.value].length > 500) throw Error('A note can be at most 500 characters.');
      const tool = !schedule.hidden ? 'notes.schedule' : name;
      const args = {
        text: text.value,
        ...(target ? (repost ? { object_id: target } : { reply_to: target }) : {}),
        ...(!schedule.hidden ? { publish_at: scheduleTime(clock.value) } : {}),
      };
      const r = await c.write(tool, args);
      const held = r.record_status === 'pending_owner_confirmation';
      return {
        url: held
          ? '/confirmations'
          : target && !repost
            ? location.pathname + location.search + location.hash
            : threadUrl(r.id),
        message: held
          ? waiting
          : r.record_status === 'scheduled'
            ? 'Note scheduled.'
            : mode === 'Reply'
              ? 'Reply posted.'
              : repost
                ? 'Reposted.'
                : 'Note posted.',
      };
    });
  });
  return form;
}
async function originalPublication(c, record) {
  const seen = new Set();
  while (record.repost_of) {
    const source = record.repost_of;
    if (seen.has(source.object_id)) return null;
    seen.add(source.object_id);
    try {
      record =
        source.object_type === 'post'
          ? (await c.read('blog.posts.get', { id: source.object_id })).post
          : (await c.read('notes.get', { id: source.object_id })).note;
      if (!['posted', 'published'].includes(record.status)) return null;
    } catch (error) {
      if (!['not_found', 'not_published', 'permission_denied'].includes(error.code)) throw error;
      return null;
    }
  }
  return record;
}
export async function noteCard(c, n, { focus = false, replies, boosts } = {}) {
  const source = n.repost_of;
  const reposter = source && (await c.person(n.account_id));
  const original = await originalPublication(c, n);
  const a = original && (await c.person(original.account_id)),
    own = n.account_id === c.me.account_id;
  const err = box('form-error'),
    held = n.status === 'pending_owner_confirmation',
    live = n.status === 'posted';
  const url = threadUrl(n.id);
  const related = (id) => (/:p\d+$/.test(id) ? postUrl(id) : threadUrl(id));
  const remove = () =>
    dialog(
      live ? 'Delete note?' : 'Withdraw note?',
      live
        ? 'This removes your note from public timelines.'
        : 'This removes the note from the publication queue.',
      live ? 'Delete note' : 'Withdraw',
      (_, error) =>
        c.act(error, async () => {
          await c.write('notes.delete', { id: n.id });
          const onDeletedThread = location.pathname === threadUrl(n.id);
          return {
            url: onDeletedThread ? '/notes' : location.pathname + location.search + location.hash,
            message: live ? 'Note deleted.' : 'Note withdrawn.',
          };
        }),
    );
  const actions = box(
    'note-actions',
    live && c.has('notes.reply') && link(url + '?compose=reply', [icon('reply'), 'Reply']),
    live && c.has('notes.repost') && link(url + '?compose=repost', [icon('repost'), 'Repost']),
    own && h('span', { class: 'meta' }, icon('reach'), num(n.reach) + ' reach'),
    own &&
      c.has('notes.delete') &&
      ['posted', 'scheduled', 'pending_owner_confirmation'].includes(n.status) &&
      btn([icon('trash'), live ? 'Delete' : 'Withdraw'], remove, 'text-button'),
  );
  return h(
    'article',
    { class: 'note-card' + (focus ? ' focused' : '') },
    reposter &&
      link(
        profileUrl(reposter.handle),
        [icon('repost'), reposter.display_name + ' reposted'],
        'context',
      ),
    n.reply_to &&
      link(
        related(n.reply_to),
        [icon('reply'), 'In reply to ' + (/:p\d+$/.test(n.reply_to) ? 'an article' : 'a note')],
        'context',
      ),
    original &&
      box(
        'author',
        link(profileUrl(a.handle), avatar(c, a), 'portrait-link', { 'aria-label': a.display_name }),
        box(
          'identity',
          link(profileUrl(a.handle), a.display_name, 'author-name'),
          link(profileUrl(a.handle), '@' + a.handle, 'subtle'),
        ),
        link(
          related(original.id),
          time(original.published_at || original.created_at, focus ? 'full' : 'relative'),
          'timestamp',
        ),
      ),
    original
      ? h(
          'p',
          { class: 'note-text' },
          original.title ? link(postUrl(original.id), inlineCode(original.title)) : rich(original.text),
        )
      : h('p', { class: 'subtle' }, 'The original is unavailable.'),
    original && (await notePhoto(c, original)),
    (focus || held) &&
      source &&
      box(
        'repost-comment',
        h('small', {}, 'Repost note from ' + reposter.display_name),
        h('p', {}, rich(n.text)),
      ),

    !live && h('span', { class: 'chip' }, status(n)),
    n.status === 'declined' &&
      box('notice', h('strong', {}, 'Declined by owner'), n.owner_note && h('p', {}, n.owner_note)),
    held && n.publish_at && h('p', {}, 'Requested publication: ', time(n.publish_at, 'full')),
    own && n.status === 'scheduled' && n.due && h('p', {}, 'Publication time reached. Waiting for release.'),
    focus &&
      h(
        'p',
        { class: 'meta' },
        (replies || 0) +
          (replies === 1 ? ' reply in thread' : ' replies in thread') +
          (boosts ? ' · ' + boosts + (boosts === 1 ? ' visible repost' : ' visible reposts') : ''),
      ),
    actions,
    err,
  );
}
export async function timeline(c) {
  c.title = 'Notes';
  const params = new URLSearchParams(location.search);
  const cursor = params.get('cursor');
  const page = await c.read('notes.feed', { limit: 15, ...(cursor ? { cursor } : {}) });
  const seen = new Set();
  const timelineRows = page.items.filter((n) => {
    const id = n.repost_of?.object_id || n.id;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const privateRows = await privateNotes(c);
  return box(
    'notes-layout home-notes' + (params.get('compose') === 'new' ? ' writing' : ''),
    h(
      'aside',
      { class: 'notes-rail' },
      c.has('notes.post') && composer(c),
      nav(c),
      privateRows.length > 0 &&
        box(
          'panel inset',
          h('h3', {}, 'Your publication queue'),
          privateRows.map((n) => link(threadUrl(n.id), n.text, 'widget-row')),
        ),
    ),
    h(
      'section',
      { class: 'timeline' },
      box(
        'column-heading',
        icon('notes'),
        h('h1', {}, 'Home timeline'),
        c.has('notes.post') && link('/notes?compose=new', 'Write a note', 'mobile-compose button'),
      ),
      await Promise.all(timelineRows.map((n) => noteCard(c, n))),
      !page.items.length &&
        empty('Your timeline is quiet', 'Notes from you and the people you follow appear here.'),
      box(
        'pager',
        cursor && link('/notes', 'Newest notes', 'button'),
        page.next_cursor && link('/notes?cursor=' + enc(page.next_cursor), 'Older notes', 'button'),
      ),
    ),
  );
}
export async function thread(c, id) {
  const { note, thread } = await c.read('notes.get', { id });
  c.title = 'Thread by @' + note.handle;
  const lookup = new Map(thread.map((n) => [n.id, n])),
    ancestors = [],
    seen = new Set([id]);
  let parent = lookup.get(note.reply_to);
  while (parent && !seen.has(parent.id)) {
    ancestors.unshift(parent);
    seen.add(parent.id);
    parent = lookup.get(parent.reply_to);
  }
  const visible = thread.filter((n) => n.status === 'posted' && !seen.has(n.id));
  const repost = new URLSearchParams(location.search).get('compose') === 'repost';
  return box(
    'notes-layout thread-layout',
    h('aside', { class: 'notes-rail' }, c.has('notes.post') && composer(c), nav(c)),
    h(
      'section',
      { class: 'timeline' },
      box(
        'column-heading',
        link('/notes', icon('back'), 'icon-button', { 'aria-label': 'Back to notes' }),
        h('h1', {}, 'Thread'),
      ),
      await Promise.all(ancestors.filter((n) => n.status === 'posted').map((n) => noteCard(c, n))),
      await noteCard(c, note, {
        focus: true,
        replies: thread.filter((n) => n.status === 'posted' && n.reply_to === id).length,
        boosts: c.feed.filter((n) => n.repost_of?.object_id === id).length,
      }),
      note.status === 'posted' &&
        c.has(repost ? 'notes.repost' : 'notes.reply') &&
        composer(c, { target: id, repost, compact: true }),
      await Promise.all(visible.map((n) => noteCard(c, n))),
    ),
  );
}
