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

const slugify = (title) =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'field-note';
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
  const original = published
    ? detail.revisions.find((r) => r.revision === p.public_revision)
    : detail?.revisions.at(-1);
  const title = input('title', 'text', original?.title),
    tags = input('tags', 'text', original?.tags.join(', ')),
    body = area('body', original?.body, 14);
  const correction = area('correction', '', 2),
    clock = input('when', 'datetime-local'),
    err = box('form-error');
  const slug = input('slug', 'text', original?.slug || '');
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
        const fields = {
          title: title.value,
          body: body.value,
          tags: tagList(),
          slug: slug.value.trim() || slugify(title.value),
        };
        if (!fields.title.trim() || !fields.body.trim()) throw Error('Enter a title and body.');
        if ([...fields.title].length > 200) throw Object.assign(Error('Keep the title within 200 characters.'), { field: title });
        if (fields.tags.length > 4) throw Object.assign(Error('Choose up to four tags.'), { field: tags });
        const publish_at = mode === 'Schedule' ? scheduleTime(clock.value) : null;
        let result;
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
            });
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
      p?.owner_note && box('notice', h('strong', {}, 'Declined by owner'), h('p', {}, p.owner_note)),
      field('Title', title),
      field('Tags (up to four, separated by commas)', tags),
      preview,
      field('Body', body),
      h('details', {}, h('summary', {}, 'Post address'), field('Slug', slug)),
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
