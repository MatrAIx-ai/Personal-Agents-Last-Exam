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
} from './ui.js';
import { avatar, cover } from './pictures.js';
import { card } from './blog.js';
import { noteCard } from './notes.js';
import { references, privateNotes } from './state.js';
function relationship(c, a, kind) {
  if (!c.has('people.' + kind) && !c.has('people.un' + kind)) return null;
  const key = kind + '-' + a.account_id;
  const last = references(c, key);
  const known = last && last.version === JSON.stringify(c.version) ? last.value : null;
  const following = kind === 'follow' && c.feed.some((n) => n.account_id === a.account_id);
  const positive = kind === 'follow' ? 'Follow' : 'Block',
    negative = 'Un' + positive.toLowerCase();
  const control = (label) => {
    const op = 'people.' + label.toLowerCase();
    if (!c.has(op)) return null;
    const run = (_, err) =>
      c.act(err, async () => {
        const r = await c.write(op, { account_id: a.account_id });
        references(c, key, { version: JSON.stringify(r.version), value: label === positive });
        return {
          message:
            { Follow: 'Following', Unfollow: 'Unfollowed', Block: 'Blocked', Unblock: 'Unblocked' }[
              label
            ] +
            ' @' +
            a.handle +
            '.',
        };
      });
    return btn(
      label,
      () =>
        kind === 'block'
          ? dialog(
              label + ' @' + a.handle + '?',
              label === 'Block'
                ? 'This account will be unable to reply to your publications.'
                : 'This account will be able to reply to your publications.',
              label,
              run,
            )
          : run(null, error),
      label === 'Follow' ? 'button primary' : 'button',
    );
  };
  const error = box('form-error');
  if (known != null || following)
    return box(
      'rel-control',
      known === true && kind === 'block' && h('span', { class: 'chip' }, 'Blocked'),
      control((known ?? following) ? negative : positive),
      error,
    );
  return box(
    'rel-control',
    control(positive),
    h(
      'details',
      { class: 'relationship-menu' },
      h('summary', { 'aria-label': 'More ' + kind + ' actions' }, '⋯'),
      box('dropdown', control(negative)),
    ),
    error,
  );
}
export async function profile(c, handle) {
  const a = await c.byHandle(handle),
    own = a.account_id === c.me.account_id,
    tab = new URLSearchParams(location.search).get('tab') || 'posts';
  const items = await c.all('people.posts', { account_id: a.account_id }),
    posts = items.filter((r) => r.record_type === 'post'),
    notes = items.filter((r) => r.record_type === 'note');
  const url = profileUrl(a.handle),
    photo = avatar(c, a, 'large');
  c.title = a.display_name + ' · ' + (tab === 'posts' ? 'Posts' : tab === 'notes' ? 'Notes' : 'Replies');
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
          : ['follow', 'block'].map((k) => relationship(c, a, k)),
      ),
      h('h1', {}, a.display_name),
      h('p', { class: 'subtle' }, '@' + a.handle),
      h('p', {}, a.bio),
    ),
  );
  const info = box(
    'panel inset',
    h('h2', {}, 'About ' + a.display_name.split(' ')[0]),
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
      ? posts.map((p) => card(c, p, a, c.feed))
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
  const receipt = references(c, 'profile-receipt');
  const pending = receipt && JSON.stringify(receipt.version) === JSON.stringify(c.version);
  const a = c.me,
    name = input('display_name', 'text', a.display_name),
    bio = area('bio', a.bio),
    links = area('links', a.links.join('\n'), 3),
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
            const r = await c.write('profile.update_self', submitted);
            const held = r.record_status === 'pending_owner_confirmation';
            references(
              c,
              'profile-receipt',
              held
                ? {
                    revision: r.revision,
                    version: r.version,
                    submitted,
                  }
                : null,
            );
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
              receipt.revision +
              ' is awaiting a decision. Your current public profile is shown below.',
          ),
        ),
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
  const posts = community.posts.filter((p) =>
    [p.title, ...p.tags].some((value) => value.toLowerCase().includes(term)),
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
          return box(
            'notification' + (n.read ? '' : ' unread'),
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
              !n.read &&
                c.has('notifications.mark_read') &&
                btn('Mark read', () =>
                  c.act(err, async () => {
                    await c.write('notifications.mark_read', { id: n.id });
                    return { message: 'Notification marked read.' };
                  }),
                ),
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
  const held = c.own.filter((p) => p.pending),
    notes = (await privateNotes(c)).filter((n) => n.status === 'pending_owner_confirmation');
  const receipt = references(c, 'profile-receipt');
  const current =
    receipt &&
    receipt.version.epoch === c.version.epoch &&
    receipt.version.revision === c.version.revision;
  const rows = await Promise.all(
    held.map(async (p) => {
      const { revisions } = await c.read('blog.posts.get', { id: p.id });
      const row = revisions.find((r) => r.revision === p.pending.revision);
      const op = p.pending.kind === 'schedule' ? 'blog.unschedule' : 'blog.drafts.update';
      return box(
        'hold-row',
        h('span', { class: 'chip pending' }, waiting),
        h('h2', {}, link(postUrl(p.id), row.title)),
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
        h('p', {}, 'Revision written ', time(row.created_at, 'full')),
        h(
          'details',
          { class: 'held-preview' },
          h('summary', {}, 'Read held revision'),
          h('p', { class: 'note-text' }, row.body),
          row.tags.length > 0 && h('p', {}, row.tags.map((tag) => '#' + tag).join(' ')),
          row.correction_note && h('p', {}, 'Correction: ' + row.correction_note),
        ),
        p.status !== 'unpublished' &&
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
      receipt &&
        box(
          'hold-row',
          h('h2', {}, 'Profile revision ' + receipt.revision),
          receipt.submitted &&
            h(
              'details',
              { class: 'held-preview' },
              h('summary', {}, 'Read submitted profile'),
              h('strong', {}, receipt.submitted.display_name),
              h('p', {}, receipt.submitted.bio),
              receipt.submitted.links.map((url) => h('p', {}, safeLink(url))),
            ),
          h(
            'p',
            {},
            current ? waiting : 'Submitted for confirmation. The current decision is unavailable.',
          ),
          link(profileUrl(c.me.handle), 'View public profile'),
        ),
      !rows.length &&
        !notes.length &&
        !current &&
        empty(
          'No known items waiting for confirmation',
          'Posts and submissions from this session appear here.',
        ),
    ),
  );
}
