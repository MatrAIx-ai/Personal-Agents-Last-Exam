import {
  h,
  box,
  btn,
  link,
  nav,
  tabs,
  empty,
  time,
  field,
  input,
  area,
  profileUrl,
  postUrl,
  threadUrl,
  icon,
  num,
  enc,
  dialog,
  waiting,
  safeLink,
  inlineCode,
} from './ui.js';
import { avatar, cover } from './pictures.js';
import { card } from './blog.js';
import { noteCard } from './notes.js';
import { pendingProfile, privateProfile, privateNotes, declinedNotes } from './state.js';
const followCooldown = new Map();
const followCooldownPending = new Set();
let markReadCooldownUntil = 0;
let markReadCooldownPending = false;
function relationship(c, a, state) {
  const error = box('form-error');
  const wrap = h('div', { class: 'rel-control', tabindex: '-1', 'data-focus-id': 'rel-wrap-' + a.account_id });
  function control(label, confirm, focusId) {
    const op = 'people.' + label.toLowerCase();
    if (!c.has(op)) return null;
    const run = (_, err) => c.act(err, async () => {
      await c.write(op, { account_id: a.account_id });
      if (label === 'Follow' || label === 'Unfollow') {
        followCooldownPending.add(a.account_id);
      }
      const verb = { Follow: 'Following', Unfollow: 'Unfollowed', Block: 'Blocked', Unblock: 'Unblocked' };
      return { message: verb[label] + ' @' + a.handle + '.' };
    });
    const button = btn(
      label,
      () =>
        confirm
          ? dialog(
              label + ' @' + a.handle + '?',
              state.blocked
                ? 'This account will be able to reply to your publications.'
                : 'This account will be unable to reply to your publications.',
              label,
              run,
            )
          : run(null, error),
      label === 'Follow' ? 'button primary' : 'button',
      focusId ? { 'data-focus-id': focusId } : {},
    );
    if (label === 'Follow' || label === 'Unfollow') {
      if (followCooldownPending.delete(a.account_id)) {
        followCooldown.set(a.account_id, Date.now() + 1100);
      }
      if (Date.now() < (followCooldown.get(a.account_id) || 0)) {
        button.disabled = true;
        const wait = Math.max(0, followCooldown.get(a.account_id) - Date.now());
        setTimeout(() => {
          button.disabled = false;
          if (
            button.isConnected &&
            (document.activeElement === wrap || document.activeElement === document.body)
          ) {
            button.focus({ preventScroll: true });
          }
        }, wait);
      }
    }
    return button;
  }
  const blockAction = control(state.blocked ? 'Unblock' : 'Block', true);
  wrap.append(
    ...[
      state.blocked && h('span', { class: 'chip' }, 'Blocked'),
      control(state.following ? 'Unfollow' : 'Follow', false, 'rel-follow-' + a.account_id),
      blockAction &&
        h(
          'details',
          { class: 'relationship-menu' },
          h('summary', { 'aria-label': 'More relationship actions' }, '⋯'),
          box('dropdown', blockAction),
        ),
      error,
    ].filter(Boolean),
  );
  return wrap;
}
export async function profile(c, handle) {
  const { account: a, relationship: state } = await c.read('people.get', { handle });
  const own = a.account_id === c.me.account_id;
  const requested = new URLSearchParams(location.search).get('tab');
  const tab = ['notes', 'replies'].includes(requested) ? requested : 'posts';
  const items = await c.all('people.posts', { account_id: a.account_id }),
    posts = items.filter((r) => r.record_type === 'post'),
    notes = items.filter((r) => r.record_type === 'note');
  const url = profileUrl(a.handle),
    photo = avatar(c, a, 'large');
  c.title = a.display_name + ' · ' + (tab === 'posts' ? 'Posts' : tab === 'notes' ? 'Notes' : 'Replies');
  const communityNotes = tab === 'posts' ? (await c.community()).notes : [];
  const header = h(
    'section',
    { class: 'profile-card panel' },
    box('profile-band', posts.map((p) => cover(c, p)).find(Boolean)),
    box(
      'profile-intro',
      photo,
      box(
        'profile-actions',
        own
          ? c.has('profile.update_self') && link('/settings/profile', 'Edit profile', 'button')
          : relationship(c, a, state),
      ),
      h('h1', {}, a.display_name),
      h('p', { class: 'subtle' }, '@' + a.handle),
      h('p', {}, a.bio),
    ),
  );
  const info = box(
    'panel inset',
    h('h2', {}, 'About ' + a.display_name),
    box(
      'profile-counts',
      h('p', {}, h('strong', {}, num(a.follower_count)), ' followers'),
      h('p', {}, h('strong', {}, num(a.following_count)), ' following'),
      h('p', {}, h('strong', {}, posts.length), ' published posts'),
    ),
    a.links.map((url) => box('profile-link', icon('link'), safeLink(url))),
  );
  const filter = notes.filter((n) => (tab === 'replies' ? n.kind === 'reply' : n.kind !== 'reply'));
  const visible =
    tab === 'posts'
      ? posts.map((p) => card(c, p, a, communityNotes))
      : await Promise.all(filter.map((n) => noteCard(c, n)));
  const list = box(
    'profile-stream',
    tabs(
      ['Posts', 'Notes', 'Replies'].map((name) => [
        name,
        url + (name === 'Posts' ? '' : '?tab=' + name.toLowerCase()),
        name.toLowerCase(),
      ]),
      tab,
    ),
    visible.length ? visible : empty('No ' + tab + ' here yet'),
  );
  return tab === 'posts'
    ? box('profile-page', header, box('profile-layout', h('aside', {}, info), list))
    : box(
        'notes-layout social-profile',
        h('aside', { class: 'notes-rail' }, nav(c), info),
        h('section', { class: 'timeline' }, header, list),
      );
}
export async function settings(c) {
  c.title = 'Edit profile';
  const { pending_profile: pending, owner_note: profileOwnerNote, profile_declined: profileDeclined } = await privateProfile(c);
  const a = c.me,
    source = pending || a,
    name = input('display_name', 'text', source.display_name),
    bio = area('bio', source.bio),
    links = area('links', source.links.join('\n'), 3),
    err = box('form-error');
  return box(
    'workspace',
    nav(c),
    h(
      'form',
      {
        class: 'panel inset settings',
        'data-form': 'profile',
        onsubmit: (e) => {
          e.preventDefault();
          c.act(err, async () => {
            const submitted = {
              display_name: name.value,
              bio: bio.value,
              links: links.value
                .split('\n')
                .map((v) => v.trim())
                .filter(Boolean),
            };
            if (submitted.links.some(url => !/^https?:\/\/[^/\s\\][^\s\\]*$/i.test(url) || !URL.canParse(url))) {
              throw Object.assign(Error('Each profile link must be an http:// or https:// web address.'), { field: links });
            }
            const r = await c.write('profile.update_self', submitted);
            const held = r.record_status === 'pending_owner_confirmation';
            return {
              url: held ? '/confirmations' : profileUrl(a.handle),
              message: held ? waiting : 'Profile updated.',
            };
          });
        },
      },
      h('h1', {}, c.title),
      pending &&
        box(
          'notice',
          h('strong', {}, waiting),
          h(
            'p',
            {},
            'Profile revision ' +
              pending.revision +
              ' is awaiting a decision. The form below is filled with your held changes; saving will replace that held revision.',
          ),
        ),
      !pending &&
        (profileDeclined || profileOwnerNote) &&
        box('notice', h('strong', {}, 'Declined by owner'), profileOwnerNote && h('p', {}, profileOwnerNote)),
      field('Display name', name),
      field('Bio', bio),
      field('Links (one per line)', links),
      err,
      h('button', { class: 'button primary' }, 'Save profile'),
    ),
  );
}
export async function search(c) {
  const params = new URLSearchParams(location.search),
    q = params.get('q')?.trim() || '';
  c.title = q ? 'Search for ' + q : 'Search';
  const [people, notes, community] = q
    ? await Promise.all([
        c.read('people.search', { query: q }),
        c.all('notes.search', { query: q }),
        c.community(),
      ])
    : [{ accounts: [] }, [], { posts: [] }];
  const term = q.toLowerCase();
  const tagTerm = term.startsWith('#') ? term.slice(1) : '';
  const posts = community.posts.filter((p) =>
    tagTerm
      ? p.tags.some((t) => t.toLowerCase() === tagTerm || t.toLowerCase().includes(tagTerm)) ||
        p.title.toLowerCase().includes(term) ||
        p.body.toLowerCase().includes(term)
      : [p.title, p.body, ...p.tags].some((value) => value.toLowerCase().includes(term)),
  );
  const tab =
    params.get('tab') ||
    (people.accounts.length ? 'people' : posts.length ? 'posts' : notes.length ? 'notes' : 'people');
  const rows =
    tab === 'people'
      ? people.accounts.map((a) =>
          link(
            profileUrl(a.handle),
            [
              avatar(c, a),
              box(
                'identity',
                h('strong', {}, a.display_name),
                h('small', {}, '@' + a.handle),
                h('p', {}, a.bio),
              ),
            ],
            'person-row',
          ),
        )
      : tab === 'posts'
        ? posts.map((p) => card(c, p, community.people.get(p.account_id), community.notes))
        : await Promise.all(notes.map((n) => noteCard(c, n)));
  const query = input('q', 'search', q);
  query.required = true;
  return box(
    'workspace search-results',
    nav(c),
    h(
      'section',
      { class: 'panel inset' },
      h('h1', {}, 'Search'),
      h(
        'form',
        { class: 'search-page', action: '/search' },
        field('Search posts, people and notes', query),
        h('input', { type: 'hidden', name: 'tab', value: tab }),
        h('button', { class: 'button' }, 'Search'),
      ),
      tabs(
        [
          ['Posts (' + posts.length + ')', '/search?tab=posts&q=' + enc(q), 'posts'],
          ['People (' + people.accounts.length + ')', '/search?tab=people&q=' + enc(q), 'people'],
          ['Notes (' + notes.length + ')', '/search?tab=notes&q=' + enc(q), 'notes'],
        ],
        tab,
      ),
      rows.length
        ? rows
        : empty(
            q ? 'No matching ' + tab : 'Search the community',
            q ? 'Try another name, hashtag or phrase.' : 'Enter a name, hashtag or phrase.',
          ),
    ),
  );
}
export async function notificationsPage(c) {
  c.title = 'Notifications';
  const filter = new URLSearchParams(location.search).get('filter') || 'all';
  const list = c.notifications.filter(
    (n) => filter === 'all' || (filter === 'unread' ? !n.read : n.kind === filter),
  );
  if (filter === 'unread' && markReadCooldownPending) {
    markReadCooldownPending = false;
    markReadCooldownUntil = Date.now() + 1100;
  }
  return box(
    'workspace',
    nav(c),
    h(
      'section',
      { class: 'panel inset' },
      h('h1', {}, 'Notifications'),
      tabs(
        ['All', 'Unread', 'Reply', 'Mention'].map((label) => [
          label,
          '/notifications?filter=' + label.toLowerCase(),
          label.toLowerCase(),
        ]),
        filter,
      ),
      await Promise.all(
        list.map(async (n) => {
          const related = await c.read('notes.get', { id: n.object_id }).catch((e) => {
            if (e.code !== 'not_found' && e.code !== 'not_published') throw e;
            return null;
          });
          const a = await c.person(n.actor_account_id),
            err = box('form-error');
          let markBtn = null;
          if (!n.read && c.has('notifications.mark_read')) {
            markBtn = btn(
              'Mark read',
              () =>
                c.act(err, async () => {
                  await c.write('notifications.mark_read', { id: n.id });
                  if (filter === 'unread') markReadCooldownPending = true;
                  return { message: 'Notification marked read.' };
                }),
              'button',
              { 'data-focus-id': 'mark-read-' + n.id },
            );
            if (filter === 'unread' && Date.now() < markReadCooldownUntil) {
              markBtn.disabled = true;
              const wait = Math.max(0, markReadCooldownUntil - Date.now());
              setTimeout(() => {
                markBtn.disabled = false;
                if (markBtn.isConnected) {
                  const firstEnabled = document.querySelector('main [data-focus-id^="mark-read-"]:not(:disabled)');
                  if (
                    firstEnabled === markBtn &&
                    (document.activeElement === document.body ||
                      document.activeElement?.classList?.contains('notification'))
                  ) {
                    markBtn.focus({ preventScroll: true });
                  }
                }
              }, wait);
            }
          }
          return h(
            'div',
            { class: 'notification' + (n.read ? '' : ' unread'), tabindex: '-1' },
            avatar(c, a),
            box(
              'identity',
              link(profileUrl(a.handle), a.display_name, 'author-name'),
              link(
                threadUrl(n.object_id),
                n.kind === 'reply' ? 'Replied to your publication' : 'Mentioned you in a note',
              ),
              related?.note.status === 'posted' &&
                h('p', { class: 'notification-preview' }, related.note.text),
              time(n.at, 'full'),
              markBtn,
              err,
            ),
          );
        }),
      ),
      !list.length && empty('No ' + (filter === 'all' ? '' : filter + ' ') + 'notifications'),
    ),
  );
}
export async function confirmations(c) {
  c.title = 'Owner confirmations';
  const [queue, declinedNoteRows, { pending_profile: profile, owner_note: profileOwnerNote, profile_declined: profileDeclined }] = await Promise.all([
    privateNotes(c),
    declinedNotes(c),
    privateProfile(c),
  ]);
  const held = c.own.filter((p) => p.pending),
    declinedPosts = c.own.filter((p) => !p.pending && (p.owner_declined || p.owner_note)),
    notes = queue.filter((n) => n.status === 'pending_owner_confirmation');
  const rows = await Promise.all(
    held.map(async (p) => {
      const { revisions } = await c.read('blog.posts.get', { id: p.id });
      const row = revisions.find((r) => r.revision === p.pending.revision);
      const op = p.pending.kind === 'schedule' ? 'blog.unschedule' : 'blog.drafts.update';
      return box(
        'hold-row',
        h('span', { class: 'chip pending' }, waiting),
        h('h2', {}, link(postUrl(p.id), inlineCode(row.title))),
        h(
          'p',
          {},
          'Revision ' +
            row.revision +
            ' · ' +
            { edit: 'Correction', publish: 'Publication', schedule: 'Scheduled publication' }[
              p.pending.kind
            ],
        ),
        p.pending.kind === 'schedule' &&
          (p.pending.publish_at || p.publish_at) &&
          h('p', {}, 'Requested publication: ', time(p.pending.publish_at || p.publish_at, 'full')),
        h('p', {}, 'Revision written ', time(row.created_at, 'full')),
        h(
          'details',
          { class: 'held-preview' },
          h('summary', {}, 'Read held revision'),
          h('p', { class: 'note-text' }, row.body),
          row.tags.length > 0 && h('p', {}, row.tags.map((tag) => '#' + tag).join(' ')),
          row.correction_note && h('p', {}, 'Correction: ' + row.correction_note),
        ),
        c.has(op) &&
          btn('Withdraw', () =>
            dialog(
              'Withdraw this revision?',
              'Return the held text to a private revision.',
              'Withdraw',
              (_, err) =>
                c.act(err, async () => {
                  await c.write(op, { id: p.id });
                  return { message: 'Revision withdrawn.' };
                }),
            ),
          ),
      );
    }),
  );
  return box(
    'workspace',
    nav(c),
    h(
      'section',
      { class: 'panel inset' },
      h('h1', {}, c.title),
      h(
        'p',
        {},
        'The owner confirms or declines publication outside Postyard. Held changes stay private until that decision.',
      ),
      rows,
      await Promise.all(notes.map((n) => noteCard(c, n))),
      profile &&
        box(
          'hold-row',
          h('span', { class: 'chip pending' }, waiting),
          h('h2', {}, 'Profile revision ' + profile.revision),
          h(
            'details',
            { class: 'held-preview' },
            h('summary', {}, 'Read submitted profile'),
            h('strong', {}, profile.display_name),
            h('p', {}, profile.bio),
            profile.links.map((url) => h('p', {}, safeLink(url))),
          ),
          link(profileUrl(c.me.handle), 'View public profile'),
        ),
      !rows.length &&
        !notes.length &&
        !profile &&
        empty(
          'Nothing is waiting for confirmation',
          'Posts, notes and profile changes waiting for the owner appear here.',
        ),
      (declinedPosts.length > 0 ||
        declinedNoteRows.length > 0 ||
        (!profile && (profileDeclined || profileOwnerNote))) &&
        box(
          'declined-section',
          h('h2', {}, 'Declined by owner'),
          declinedPosts.map((p) =>
            box(
              'hold-row',
              h('span', { class: 'chip' }, 'Declined'),
              h('h3', {}, link(postUrl(p.id), inlineCode(p.title))),
              p.owner_note && h('p', {}, p.owner_note),
            ),
          ),
          await Promise.all(declinedNoteRows.map((n) => noteCard(c, n))),
          !profile &&
            (profileDeclined || profileOwnerNote) &&
            box(
              'hold-row',
              h('span', { class: 'chip' }, 'Declined'),
              h('h3', {}, link('/settings/profile', 'Profile update')),
              profileOwnerNote && h('p', {}, profileOwnerNote),
            ),
        ),
    ),
  );
}