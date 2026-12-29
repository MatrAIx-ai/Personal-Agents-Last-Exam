import {
  h,
  box,
  btn,
  link,
  input,
  area,
  field,
  chip,
  editUrl,
  postUrl,
  scheduleTime,
  dialog,
  waiting,
} from './ui.js';

function shortHash(text) {
  let hash = 2166136261;
  for (const ch of text) {
    hash ^= ch.codePointAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).padStart(6, '0').slice(0, 6);
}
const slugify = (title) => {
  const ascii = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  if (ascii) return ascii;
  const trimmed = title.trim();
  return trimmed ? 'post-' + shortHash(trimmed) : 'field-note';
};
function freeSlug(baseSlug, ownPosts, currentId) {
  const used = new Set(ownPosts.filter((item) => item.id !== currentId).map((item) => item.slug));
  if (!used.has(baseSlug)) return baseSlug;
  for (let n = 2; n < 10000; n++) {
    const suffix = '-' + n;
    const candidate = baseSlug.slice(0, 80 - suffix.length).replace(/-+$/, '') + suffix;
    if (!used.has(candidate)) return candidate;
  }
  return baseSlug.slice(0, 73) + '-' + shortHash(baseSlug + Date.now());
}
export async function editor(c, id) {
  const detail = id ? await c.read('blog.posts.get', { id }) : null;
  let p = detail?.post;
  if (
    p &&
    (p.account_id !== c.me.account_id ||
      p.pending ||
      !['draft', 'published', 'unpublished'].includes(p.status))
  )
    throw Error('This post cannot be edited in its current state.');
  const published = Boolean(p?.public_revision);
  const latestRevision = detail?.revisions.at(-1);
  const hasNewerDraftRevision =
    published &&
    latestRevision &&
    latestRevision.revision > p.public_revision &&
    ['private', 'withheld'].includes(latestRevision.visibility);
  const original = published
    ? hasNewerDraftRevision
      ? latestRevision
      : detail.revisions.find((r) => r.revision === p.public_revision)
    : latestRevision;
  const title = input('title', 'text', original?.title),
    tags = input('tags', 'text', original?.tags.join(', ')),
    body = area('body', original?.body, 14);
  const prevRevision = hasNewerDraftRevision ? detail.revisions.at(-2) : null;
  const restoredCorrection = hasNewerDraftRevision
    ? latestRevision.correction_note ||
      (prevRevision && prevRevision.revision > p.public_revision ? prevRevision.correction_note || '' : '')
    : '';
  const correction = area('correction', restoredCorrection, 2),
    clock = input('when', 'datetime-local'),
    err = box('form-error');
  const slug = input('slug', 'text', original?.slug || '');
  const slugDetails = h('details', {}, h('summary', {}, 'Post address'), field('Slug', slug));
  const tagList = () => [
    ...new Set(
      tags.value
        .split(',')
        .map((s) => s.trim().replace(/^#/, ''))
        .filter(Boolean),
    ),
  ];
  const preview = box('tag-preview');
  function showTags() {
    preview.replaceChildren(
      ...tagList().map((tag) => {
        const remove = btn(
          '#' + tag + ' ×',
          () => {
            tags.value = tagList()
              .filter((t) => t !== tag)
              .join(', ');
            tags.dispatchEvent(new Event('input', { bubbles: true }));
            tags.focus();
          },
          'tag-remove',
        );
        remove.setAttribute('aria-label', 'Remove tag ' + tag);
        return remove;
      }),
    );
  }
  tags.addEventListener('input', showTags);
  showTags();
  const schedule = field('Publish at (Pacific time)', clock);
  schedule.hidden = !new URLSearchParams(location.search).has('schedule');
  c.title = p ? 'Edit post' : 'Create post';
  let saved = original && {
    title: original.title,
    body: original.body,
    tags: original.tags,
    slug: original.slug,
  };
  function submit(mode) {
    const commit = (_, error = err) =>
      c.act(error, async () => {
        const autoSlug = !slug.value.trim();
        const entered = { title: title.value, body: body.value, tags: tagList() };
        // Retrying an unconfirmed new draft keeps the address chosen on the first attempt,
        // even when a refresh has since shown that address as taken by the draft itself.
        const intent = !id && autoSlug ? entered : null;
        const fields = {
          ...entered,
          slug: autoSlug
            ? (intent && c.pending('blog.drafts.create', intent)?.slug) ||
              freeSlug(slugify(title.value), c.own, id)
            : slug.value.trim(),
        };
        if (!fields.title.trim() || !fields.body.trim()) throw Error('Enter a title and body.');
        if ([...fields.title].length > 200) throw Object.assign(Error('Keep the title within 200 characters.'), { field: title });
        if (fields.tags.length > 4) throw Object.assign(Error('Choose up to four tags.'), { field: tags });
        const publish_at = mode === 'Schedule' ? scheduleTime(clock.value) : null;
        let result;
        try {
          if (published) {
            result = await c.write('blog.edit_published', {
              id,
              base_revision: p.public_revision,
              ...fields,
              correction_note: correction.value,
            });
          } else {
            if (!id || JSON.stringify(fields) !== JSON.stringify(saved)) {
              const draft = await c.write(id ? 'blog.drafts.update' : 'blog.drafts.create', {
                ...(id ? { id } : {}),
                ...fields,
              }, intent ? { intent } : {});
            id = draft.id;
            saved = fields;
            p = { ...p, head_revision: draft.revision };
            // A subsequent publication can fail independently of saving the draft.
            history.replaceState(null, '', editUrl(id) + (mode === 'Schedule' ? '?schedule=1' : ''));
              slug.value = fields.slug;
            }
            if (mode !== 'Save draft')
              result = await c.write(mode === 'Schedule' ? 'blog.schedule' : 'blog.publish', {
                id,
                revision: p.head_revision,
                ...(publish_at ? { publish_at } : {}),
              });
          }
        } catch (error) {
          if (error.code === 'slug_taken') {
            slugDetails.open = true;
            slug.focus();
            throw Object.assign(
              Error('That post address (slug) is already used. Choose a different one.'),
              { code: 'slug_taken', field: slug },
            );
          }
          throw error;
        }
        const held = result?.pending_revision || result?.record_status === 'pending_owner_confirmation';
        return {
          url: held ? '/confirmations' : mode === 'Save draft' ? editUrl(id) : postUrl(id),
          message: held
            ? waiting
            : mode === 'Save draft'
              ? 'Draft saved.'
              : mode === 'Schedule'
                ? 'Post scheduled.'
                : published
                  ? 'Revision published.'
                  : 'Post published.',
        };
      }, form);
    if (mode === 'Save draft') return commit();
    if (mode === 'Schedule' && schedule.hidden) {
      schedule.hidden = false;
      clock.focus();
      return;
    }
    if (mode === 'Schedule' && !clock.value) {
      err.textContent = 'Choose a date and time in Pacific time.';
      clock.focus();
      return;
    }
    dialog(
      mode + '?',
      mode === 'Schedule'
        ? 'Queue this revision for publication at the time you selected.'
        : published
          ? 'Publish the revised article and retain its revision history.'
          : 'Make this article available to the community.',
      mode,
      commit,
    );
  }
  const form = h(
    'form',
    {
      'data-form': 'post-editor',
      onsubmit: (e) => {
        e.preventDefault();
        submit(published ? 'Publish revision' : 'Save draft');
      },
    },
    box(
      'panel editor-paper',
      box('editor-heading', h('h1', {}, c.title), p && chip({ ...p, status: detail.post.status })),
      (p?.owner_declined || p?.owner_note) &&
        box('notice', h('strong', {}, 'Declined by owner'), p.owner_note && h('p', {}, p.owner_note)),
      field('Title', title),
      field('Tags (up to four, separated by commas)', tags),
      preview,
      field('Body', body),
      slugDetails,
      published && field('Correction note', correction),
      schedule,
      err,
    ),
    box(
      'actions editor-actions',
      published
        ? btn('Publish revision', () => submit('Publish revision'), 'button primary')
        : [
            btn('Save draft', () => submit('Save draft'), 'button primary'),
            c.has('blog.publish') && btn('Publish', () => submit('Publish')),
            c.has('blog.schedule') && btn('Schedule', () => submit('Schedule')),
          ],
      link('/dashboard', 'Dashboard', 'button quiet'),
    ),
  );
  return box(
    'editor-layout',
    form,
    h(
      'aside',
      { class: 'editor-aside' },
      h('h2', {}, published ? 'Revision notes' : 'Publishing notes'),
      h(
        'p',
        {},
        published
          ? 'A correction note appears alongside the updated article. Earlier publications keep their receipts.'
          : 'Drafts are private. You can return to your dashboard to publish a post or set a publication time.',
      ),
      h('p', {}, 'Separate paragraphs with a blank line. Surround code with three backticks.'),
    ),
  );
}
