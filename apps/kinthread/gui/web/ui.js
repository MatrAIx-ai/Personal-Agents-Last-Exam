import { el as element } from '/shared/client.js';
import { has, writer, friendlyError } from './api.js';

export const el = (tag, attrs = {}, ...children) =>
  element(tag, attrs, ...children.flat(Infinity).filter((x) => x != null && x !== false));
export const box = (cls, ...content) => el('div', { class: cls }, ...content);
export const p = (text) => el('p', { class: 'muted' }, text);
export const small = (text) => el('small', {}, text);
export const link = (href, cls, ...content) => el('a', { href, class: cls }, ...content);
export const btn = (label, fn, cls = '') => el('button', { type: 'button', onclick: fn, class: cls }, label);
export const title = (level, text) => el('h' + level, {}, text);
let fieldCount = 0;
export function field(name, input) {
  input.id = 'field-' + ++fieldCount;
  return box('field', el('label', { for: input.id }, name), input);
}
export const input = (attrs = {}) => el('input', attrs);
export const select = (options, current) =>
  el(
    'select',
    {},
    options.map(([value, name]) => el('option', { value, selected: current === value }, name))
  );
export const countLabel = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
export const human = (value) =>
  ({
    owner: 'Group owner',
    admin: 'Group admin',
    id_document: 'Identity document',
    card_image: 'Card',
    ssn: 'Social Security number',
    where: 'Location',
    member_id: 'Member ID',
    edit_care_note: 'Edit care notes',
    edit_settings: 'Edit group settings',
    manage_vault_access: 'Manage vault access'
  })[value] ||
  String(value)
    .replaceAll('_', ' ')
    .replace(/^./, (x) => x.toUpperCase());
const paths = {
  attach: 'm8 13 7-7a3 3 0 0 1 4 4l-9 9a5 5 0 0 1-7-7L14 2m-3 12 6-6',
  mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-4 0h8',
  chats: 'M20 12a8 8 0 0 1-8 8H5l-3 2 1-6a8.5 8.5 0 1 1 17-4ZM7 10h8m-8 4h5',
  vault: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  settings:
    'm9 3 1-1h4l1 3 3 1 2-1 2 4-2 2v3l2 2-2 4-3-1-2 1-1 2h-4l-1-3-3-1-2 1-2-4 2-2v-3L2 9l2-4 3 1 2-1z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  group:
    'M14 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM3 20v-2a7.5 7.5 0 0 1 15 0v2ZM17 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 22v-2a9 9 0 0 1 18 0v2Z',
  school: 'm2 9 10-6 10 6-10 6Zm4 3v5q6 5 12 0v-5m3-2v7',
  cup: 'M4 8h13v5a6.5 6.5 0 0 1-13 0Zm13 1h2a3 3 0 0 1 0 6h-2M3 21h17M8 3v2m4-3v3',
  pin: 'm9 3 10 4-3 2-2 5 1 3-10-4 3-2 2-5ZM10 15l-4 7',
  note: 'M5 3h11l4 4v14H5zM15 3v5h5M8 12h9m-9 4h7',
  list: 'm2 6 2 2 3-4m3 3h11M2 13l2 2 3-4m3 3h11M3 20h3m4 0h11',
  back: 'm14 5-7 7 7 7M7 12h14',
  next: 'm9 6 6 6-6 6',
  down: 'm5 9 7 7 7-7',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6m0-11v1',
  key: 'M12 9a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-1 3 9 9 2-3-2-2-2 1-1-3',
  card: 'M2 5h20v14H2zM2 10h20m-16 5h5',
  check: 'm4 12 5 5L21 5',
  plus: 'M12 4v16M4 12h16',
  history: 'M4 8a9 9 0 1 1-1 8M2 3v6h6m4-3v6l4 2',
  leaf: 'M20 3C9 2 2 8 5 16s17 4 15-13ZM4 21l10-12',
  shield: 'M12 2 3 6v6c0 5 5 9 9 11 4-2 9-6 9-11V6ZM8 12l3 3 6-7',
  image: 'M3 3h18v18H3zM4 17l6-6 4 4 3-3 4 5',
  eye: 'M1 12q11-16 22 0-11 16-22 0Zm14 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
};
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.7',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true'
  }))
    svg.setAttribute(k, v);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name] || paths.note);
  svg.append(path);
  return svg;
}

export function avatar(member, large = false) {
  const name = member?.display_name || 'Your account';
  const size = large ? ' large' : '';
  if (member?.avatar_asset_id) {
    return el('img', { class: 'avatar person' + size, src: '/avatars/' + encodeURIComponent(member.avatar_asset_id) + '.png',
      alt: name + ' profile picture' });
  }
  return el('img', { class: 'avatar person default' + size, src: '/avatars/avatar-default.png',
    alt: name + ' default profile picture' });
}

export function roleRestrictions(g, self, roles) {
  const member = active(g).find(m => m.person_id === self);
  const permissions = roles.find(row => row.role === member?.role)?.permissions || [];
  return power => {
    if (!member) return 'This change requires group membership.';
    if (power === 'ownership') return member.role === 'owner' ? '' : 'Only the group owner can transfer ownership.';
    if (power === 'edit_settings' && g.settings.admins_only_settings && !['admin', 'owner'].includes(member.role))
      return 'Only admins can change these settings.';
    return permissions.includes(power) ? '' : 'Your group role does not allow this change.';
  };
}

export function restricted(button, reason) {
  if (!reason) return button;
  button.disabled = true;
  button.title = reason;
  return box('restricted', button, small(reason));
}
export function groupAvatar(group, large = false) {
  const kind = /school|parent/i.test(group.name) ? 'school' : /table|friend/i.test(group.name) ? 'cup' : 'group';
  return box('avatar ' + kind + (large ? ' large' : ''), icon(kind));
}
export const route = (g, page = '') =>
  '/groups/' + encodeURIComponent(g.group_id).replaceAll('.', '%2E') + (page ? '/' + page : '');
export const active = (g) => g.members.filter((m) => m.membership === 'member');
export const memberName = (g, id) => g.members.find((m) => m.person_id === id)?.display_name || 'Former member';
export const memberOptions = (g) => active(g).map((m) => [m.person_id, m.display_name + ' · @' + m.handle]);
export const zone = 'America/Los_Angeles';
const dateFmt = (opts) => new Intl.DateTimeFormat('en-US', { timeZone: zone, ...opts });
const calendarDay = dateFmt({ year: 'numeric', month: 'short', day: 'numeric' });
const clock = dateFmt({ hour: 'numeric', minute: '2-digit' });
export let runNow;
export function setRunNow(at) {
  runNow = Number.isFinite(Date.parse(at)) ? at : undefined;
}
export const isPast = (at) => Date.parse(at) < Date.parse(runNow);
export const time = (at) => clock.format(new Date(at));
export function day(at) {
  const date = calendarDay.format(new Date(at));
  if (!runNow) return date;
  const today = calendarDay.format(new Date(runNow));
  if (date === today) return 'Today';
  const yesterday = new Date(today + ' 12:00 UTC');
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return date === calendarDay.format(yesterday) ? 'Yesterday' : date;
}
export const stamp = (at) => day(at) + ' · ' + time(at);
export function localInstant(value) {
  if (!value) return null;
  const invalid = () => Error('Enter a valid date and time.');
  // datetime-local accepts years with one to six digits. Only a real four-digit year is a valid date here.
  const match = /^(\d{4,})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  if (!match || match[1].length !== 4 || Number(match[1]) < 1000) throw invalid();
  const [, year, month, dayOfMonth, hour, minute] = match;
  const civil = year + '-' + month + '-' + dayOfMonth + 'T' + hour + ':' + minute;
  const check = new Date(civil + ':00Z');
  if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0, 16) !== civil) throw invalid();
  // A civil time in the account zone can fall in a spring gap or a repeated fall hour.
  for (const offset of ['-07:00', '-08:00']) {
    const instant = civil + ':00' + offset;
    const date = new Date(instant);
    if (!Number.isFinite(date.getTime())) throw invalid();
    const parts = Object.fromEntries(
      dateFmt({
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      })
        .formatToParts(date)
        .map((p) => [p.type, p.value])
    );
    if (parts.year.padStart(4, '0') + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute === civil)
      return instant;
  }
  // Before standard time was adopted, Pacific clocks ran on local mean time, so neither offset matches.
  if (Number(year) < 1884) throw invalid();
  throw Error('Choose a time outside the daylight saving change.');
}
export const empty = (symbol, heading, detail) => box('empty', icon(symbol), title(3, heading), p(detail));
export const section = (heading, ...content) =>
  el('section', { class: 'section' }, title(3, heading), ...content);
export function modal(heading, content, trigger) {
  const dialog = el('dialog', { 'aria-label': heading }, title(2, heading), content);
  document.body.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
  if (trigger) {
    const rect = dialog.getBoundingClientRect();
    if (trigger.y >= rect.top - 24 && trigger.y <= rect.bottom + 24) {
      const margin = 16;
      const height = rect.height;
      const maxTop = Math.max(margin, window.innerHeight - height - margin);
      const below = trigger.y + 48;
      const above = trigger.y - height - 48;
      let top;
      if (below <= maxTop) top = below;
      else if (above >= margin) top = above;
      else top = Math.abs(margin - trigger.y) > Math.abs(maxTop - trigger.y) ? margin : maxTop;
      dialog.style.marginTop = Math.round(top) + 'px';
      dialog.style.marginBottom = 'auto';
      // Later messages make the dialog taller. Keep its buttons on screen.
      const fit = new ResizeObserver(() => {
        const limit = Math.max(margin, window.innerHeight - dialog.getBoundingClientRect().height - margin);
        dialog.style.marginTop = Math.round(Math.min(top, limit)) + 'px';
      });
      fit.observe(dialog);
      dialog.addEventListener('close', () => fit.disconnect(), { once: true });
    }
  }
  return dialog;
}
let renderCurrentPage;
export function onRefresh(render) {
  renderCurrentPage = render;
}
let clearFormDraft;
export function onDraftClear(fn) {
  clearFormDraft = fn;
}
export const editorForms = new WeakMap();
// Capture logical controls while the original row still exists. A save replaces the drawer.
function focusAfterRedraw(opener) {
  const keys = [opener.dataset.focusKey, opener.dataset.focusFallback].filter(Boolean);
  return () => {
    for (const key of keys) {
      const control = document.querySelector('[data-focus-key="' + CSS.escape(key) + '"]:not(:disabled)');
      if (control) {
        control.focus({ preventScroll: true });
        return;
      }
    }
    document.querySelector('.drawer-head a')?.focus({ preventScroll: true });
  };
}
export async function refreshSaved(_result, restoreFocus) {
  const notice = el('div', {class: 'toast', role: 'status'}, 'Saved');
  document.querySelector('.toast')?.remove();
  try {
    await renderCurrentPage(undefined, undefined, true);
    restoreFocus();
    document.body.append(notice);
    setTimeout(() => notice.remove(), 2400);
  } catch {
    notice.replaceChildren('Saved. The view could not be refreshed. ', btn('Retry', () => location.reload()));
    document.body.append(notice);
  }
}

export function confirmClear() {
  const dialog = modal('Clear the care note?', p('This removes the text for everyone in the group.'));
  dialog.append(box('actions', btn('Cancel', () => dialog.close(), 'secondary'),
    btn('Clear', () => dialog.close('clear'), 'danger')));
  dialog.querySelector('button').focus();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'clear'), {once: true}));
}

let saveFormDrafts;
export function onDraftChange(fn) {
  saveFormDrafts = fn;
}
const valueOf = (control) => control.type === 'checkbox' ? control.checked : control.value;
const setValue = (control, value) => {
  if (control.type === 'checkbox') control.checked = value;
  else control.value = value;
};

export let pendingWrites = 0;
// Each form owns its read version, validation, pending request and inline feedback.
// `record` describes the saved record a form replaces. A draft stays bound to the record version it
// started from until the person has seen a newer version and chosen to keep the draft.
export function editForm({ name, version, fields = [], args, submit = 'Save changes', dialog = false,
  after = refreshSaved, reason, dirty = () => true, confirm, submitIcon, restoreFocus, recheck, onReload, trigger,
  record, pin = [] }) {
  const alert = el('div', { role: 'alert', class: 'error' });
  const save = el('button', {type: 'submit', class: submitIcon ? 'primary round' : 'primary',
    'aria-label': submit, title: reason || submit}, submitIcon ? icon(submitIcon) : submit);
  if (dialog && trigger) {
    save.addEventListener('click', (event) => {
      if (event.detail > 0 && performance.now() - trigger.at < 1200 &&
          Math.hypot(event.clientX - trigger.x, event.clientY - trigger.y) < 44) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    });
  }
  const cancel = dialog && btn('Cancel', () => form.closest('dialog').close(), 'secondary');
  const blocked = reason || (!has(name) && 'Editing is unavailable.');
  const form = el('form', { class: 'editor' }, fields, blocked && small(blocked), alert, box('actions', cancel, save));
  const inputs = () => Array.from(form.querySelectorAll('input, select, textarea'));
  const defaults = inputs().map(valueOf);
  let current = { version, record: record ? record.key : null };
  const state = { name, alert, submitted: null, committed: null, base: current, conflict: false,
    pin: pin.map(control => inputs().indexOf(control)) };
  editorForms.set(form, state);
  if (!dialog) {
    save.dataset.focusKey = name;
    const firstField = form.querySelector('input,select,textarea');
    if (firstField) {
      firstField.dataset.focusKey = name + '-field';
      save.dataset.focusFallback = firstField.dataset.focusKey;
    }
  }
  if (blocked) form.querySelectorAll('input,select,textarea').forEach(control => { control.disabled = true; });
  let pending = false;
  let panel = null;
  const sync = () => { save.disabled = Boolean(blocked || pending || state.conflict || !dirty()); };
  const write = writer(name, version, recheck && (payload => recheck(payload, state.base.record)));
  state.unanswered = () => (dialog ? null : write.unanswered());
  const bind = (base) => {
    state.base = base;
    if (base.version && base.version.epoch === current.version?.epoch) write.setVersion(base.version);
  };
  const closePanel = () => {
    panel?.remove();
    panel = null;
  };
  const settle = (keep) => {
    state.conflict = false;
    bind(current);
    alert.replaceChildren();
    if (keep) {
      panel.classList.add('reviewed');
      panel.querySelector('.draft-conflict-message').textContent =
        'Your draft is kept. Saving it will replace this latest version.';
      panel.querySelector('.draft-choices').remove();
    } else {
      closePanel();
      if (dialog) {
        form.closest('dialog')?.close();
        return;
      }
      inputs().forEach((control, index) => {
        setValue(control, defaults[index]);
        control.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    sync();
    saveFormDrafts?.();
    inputs()[0]?.focus({ preventScroll: true });
  };
  const showConflict = (latest, known = true) => {
    closePanel();
    state.conflict = true;
    const message = (known ? record.subject + (record.plural ? ' have' : ' has') + ' changed after your draft was written. '
      : record.subject + ' may have changed after your draft was written. ') +
      'Compare your draft with the latest version, then choose which one to keep.';
    panel = el('div', { class: 'draft-conflict', role: 'group', 'aria-label': 'Newer version available' },
      el('p', { class: 'draft-conflict-message', role: 'alert' }, message),
      box('draft-latest', el('strong', {}, 'Latest version'), latest),
      box('actions draft-choices',
        btn('Discard my draft', () => settle(false), 'secondary'),
        btn('Keep my draft', () => settle(true), 'secondary')));
    form.prepend(panel);
    const details = form.closest('details');
    if (details) details.open = true;
    sync();
  };
  // Called once a draft's values are back in the form.
  state.adopt = (base, request) => {
    const known = Boolean(base && base.version);
    const moved = record && (!known || base.record !== current.record);
    if (moved && dirty() && !record.same?.()) {
      bind({ version: known ? base.version : current.version, record: known ? base.record : null });
      showConflict(record.latest(), known);
      return;
    }
    if (known && !moved) bind({ version: base.version, record: current.record });
    if (request && !moved) write.resume(request);
    sync();
  };
  form.addEventListener('input', () => {
    alert.replaceChildren();
    if (!state.conflict && !dirty()) closePanel();
    sync();
  });
  sync();
  const guard = (event) => event.preventDefault();
  const showError = (e, message) => {
    alert.textContent = message || friendlyError(e, 'This change could not be saved.');
    if (e.code !== 'stale_version') return;
    alert.append(' ', btn('Reload', async () => {
      try {
        await renderCurrentPage(undefined, undefined, true);
        if (dialog) {
          if (onReload) {
            const next = await onReload();
            current = { version: next.version, record: next.record };
            alert.replaceChildren();
            if (next.record === state.base.record) bind(current);
            else showConflict(next.latest);
          } else {
            form.closest('dialog')?.close();
          }
        }
      } catch (reloadError) {
        // Keep the way back: the form is still bound to the older version.
        showError(e, friendlyError(reloadError));
      }
    }, 'text-button'));
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (save.disabled) return;
    const shell = form.closest('dialog');
    const restore = restoreFocus || focusAfterRedraw(save);
    pending = true;
    pendingWrites++;
    sync();
    shell?.addEventListener('cancel', guard);
    if (cancel) cancel.disabled = true;
    alert.replaceChildren();
    try {
      const payload = args(state.base.record);
      if (confirm && !(await confirm(payload))) return;
      const submitted = inputs().map(valueOf);
      const writing = write(payload);
      if (!dialog) saveFormDrafts?.();
      const result = await writing;
      state.submitted = submitted;
      state.committed = record?.committed?.(result, payload) ?? null;
      if (!dialog) clearFormDraft?.(form, state);
      shell?.close();
      await after(result, restore);
    } catch (e) {
      showError(e);
      if (!dialog && form.isConnected) saveFormDrafts?.();
    } finally {
      state.submitted = null;
      state.committed = null;
      pending = false;
      pendingWrites--;
      sync();
      if (cancel) cancel.disabled = false;
      shell?.removeEventListener('cancel', guard);
      if (form.isConnected && document.activeElement === document.body) save.focus({ preventScroll: true });
    }
  };
  return form;
}
export function action(label, options, cls = 'secondary') {
  if (!has(options.name)) return null;
  const button = btn(label, (event) => {
    const trigger = event && event.detail > 0 ? { x: event.clientX, y: event.clientY, at: performance.now() } : null;
    button.focus({ preventScroll: true });
    const restoreFocus = focusAfterRedraw(button);
    modal(label, editForm({
      ...options, fields: options.fields?.() || [], submit: options.submit || label, dialog: true, restoreFocus, trigger
    }), trigger);
  }, cls);
  button.dataset.focusKey = options.focusKey || options.name;
  if (options.focusFallback) button.dataset.focusFallback = options.focusFallback;
  return restricted(button, options.reason);
}
