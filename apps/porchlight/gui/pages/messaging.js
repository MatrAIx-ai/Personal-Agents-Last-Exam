// Messaging, docked at the bottom right of every page as in the reference portal: a button that opens the list of
// conversations, one per member of the agency's office staff, with the last message and its date. Choosing one opens
// that conversation in its own window to the left of the list, which stays open (as ShiftCare's Family Portal does):
// the messages newest last and a box to write. The list reads porchlight.messages.list when it opens and sends with
// porchlight.message.send. "New message" searches the staff and writes to any of them from a dialog; the list can be collapsed while a
// conversation stays open; a message can carry PDF, PNG and JPEG files, chosen in the "Upload File" dialog with a preview.
// "Media and files" lists every file of a conversation. Opening a conversation marks it read (porchlight.messages.mark_read):
// the red numbers on the top bar and in the list go. Conversations are private: a family member sees their own only. Each message says who has read it and carries the reactions to it; the
// smiley under it adds one of five (porchlight.message.react). Each conversation keeps its own unsent text and files. Opening a conversation puts the focus in its box; Escape closes the
// conversation, then the list, and the focus goes back to what opened it.
import {el, avatar, stamp, dayShort, clock, localDate, dateLong, filePicker, fileButtons, showList, unreadBadge, unreadWords, closeMenus} from '../lib.js';

// The reference portal's five reactions, in its order.
const REACTIONS = {thumbs_up: 'Thumbs up', heart_eyes: 'Heart eyes', laughing: 'Laughing', star_struck: 'Star-struck', thumbs_down: 'Thumbs down'};
const face = (key, size) => el('img', {src: '/img/icons/react-' + key + '.png', alt: '', width: size, height: size});

// The dock's state lives across page draws, so a page change or a sent message keeps it open where it was.
const state = {open: false, collapsed: false, staffId: null, drafts: {}, files: {}};
// What should have the focus once the dock is drawn again: 'list', 'chat', a staff ID (its row) or null.
let focusNext = null;
// Draws read messages.list and may finish out of order (two conversations chosen quickly, or a page drawn again while
// one is reading): only the latest one draws, so an earlier one cannot replace the box the focus was just put in.
let drawn = 0;
// A message to look for when the list is read next: its conversation opens (from a notice in the bell's panel).
let findMessage = null;
// A conversation being marked read. The list is read, and a message sent, only after it, at the version it left.
let marking = Promise.resolve();
// Where the conversation was scrolled to when a reaction was given, so that it is drawn again there.
let keepAt = null;
// The dock of the page on screen; every page draw makes a new one, and an earlier one hands its draws over.
let current = null;
export function openMessage(id) {
  findMessage = id;
  current?.open();
}
// The top bar's message button opens the list.
export function openMessaging() {
  focusNext = 'list';
  current?.open();
}

export function messagingDock(ctx, {call, write}) {
  let read = null;                                            // the messages as last read here, with their version
  const staff = ctx.account.agency.staff;
  const panel = el('section', {class: 'dock-panel', id: 'dock-panel', role: 'dialog', 'aria-label': 'Messaging', hidden: !state.open || state.collapsed, 'data-testid': 'messages'});
  const chat = el('section', {class: 'chat-window', role: 'dialog', hidden: !(state.open && state.staffId), 'data-testid': 'chat'});
  const button = el('button', {type: 'button', class: 'dock-button', 'aria-expanded': String(state.open && !state.collapsed), 'aria-controls': 'dock-panel', 'data-testid': 'messages-button',
    onclick: () => { if (state.open && !state.collapsed) return shut(); state.open = true; state.collapsed = false; show(); focusNext = 'list'; draw(); }},
    avatar(null, 'xs'), el('span', {}, 'Messaging'), el('span', {class: 'caret caret-up', 'aria-hidden': 'true'}));
  function show() {
    button.setAttribute('aria-expanded', String(state.open && !state.collapsed));
    panel.hidden = !state.open || state.collapsed;
    chat.hidden = !(state.open && state.staffId);
  }
  // Closing also forgets what a read still under way was going to open.
  const shut = () => { state.open = state.collapsed = false; state.staffId = null; findMessage = null; show(); };
  const close = () => { shut(); button.focus(); };
  const collapse = () => { if (!state.staffId) return close(); state.collapsed = true; show(); chat.querySelector('[data-testid=message-text]')?.focus(); };
  const closeChat = () => { if (state.collapsed) return close(); focusNext = state.staffId; state.staffId = null; show(); draw(); };
  const onKey = e => { if (e.key !== 'Escape' || !state.open) return; e.preventDefault(); e.stopPropagation(); state.staffId ? closeChat() : close(); };
  panel.addEventListener('keydown', onKey); chat.addEventListener('keydown', onKey);
  function focusDrawn() {
    const target = focusNext === 'chat' ? chat.querySelector('[data-testid=message-text]') : focusNext === 'list' ? panel.querySelector('.dock-conv')
      : focusNext ? panel.querySelector(`.dock-conv[data-staff="${focusNext}"]`) : null;
    focusNext = null;
    target?.focus();
  }

  async function draw(notice = '') {
    if (self !== current) return current.draw(notice);
    const mine = ++drawn;
    const head = el('header', {class: 'dock-head'}, el('h2', {}, 'Messaging'),
      ctx.can('porchlight.message.send') ? el('button', {type: 'button', class: 'btn btn-outline btn-small', 'data-testid': 'new-message', onclick: newMessage}, 'New message') : null,
      el('button', {type: 'button', class: 'dialog-x collapse', 'aria-label': 'Collapse inbox', title: 'Collapse inbox', onclick: collapse}, el('span', {class: 'caret', 'aria-hidden': 'true'})),
      el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Close messaging', onclick: close}, '\u00d7'));
    panel.replaceChildren(head, el('p', {class: 'muted dock-loading'}, 'Loading\u2026'));
    let result;
    await marking;
    if (mine !== drawn) return;
    try { result = await call('porchlight.messages.list', {limit: 200}); } catch (error) {
      if (mine !== drawn) return;
      focusNext = findMessage = keepAt = null;                      // nothing to show; a later draw must not open it or take the focus
      panel.replaceChildren(head, el('p', {class: 'dialog-error'}, error.message));
      return;
    }
    if (mine !== drawn) return;
    read = result;
    const items = result.items;
    const found = findMessage && items.find(m => m.id === findMessage);
    findMessage = null;
    if (found && staff.some(s => s.id === found.staff_id)) { state.staffId = found.staff_id; focusNext = 'chat'; show(); }
    const unread = new Map(result.unread.map(u => [u.staff_id, u.count]));
    // The conversation list: each office staff member, with the last message, its date and how many are unread; the open one is marked.
    panel.replaceChildren(head, el('ul', {class: 'dock-list'}, staff.map(s => {
      const last = items.filter(m => m.staff_id === s.id).at(-1);
      return el('li', {}, el('button', {type: 'button', class: 'dock-conv' + (s.id === state.staffId ? ' is-open' : ''), 'data-staff': s.id,
        'aria-current': s.id === state.staffId ? 'true' : null, onclick: () => { state.staffId = s.id; focusNext = 'chat'; show(); draw(); }},
        avatar(s, 'sm'), el('span', {class: 'dock-conv-text'}, el('strong', {}, s.name), el('small', {class: 'muted'}, s.title),
          last ? el('span', {class: 'dock-last'}, (last.sender === 'family' ? 'You: ' : '') + (last.text || 'Sent a file')) : el('span', {class: 'dock-last muted'}, 'No messages yet')),
        el('span', {class: 'dock-side'}, last ? el('small', {class: 'muted dock-when'}, localDate(last.at) === ctx.account.today ? clock(last.at) : dayShort(last.at)) : null,
          unreadBadge(unread.get(s.id)), unread.get(s.id) ? el('span', {class: 'sr-only'}, unread.get(s.id) + ' unread') : null)));
    })));
    if (!state.staffId) { chat.replaceChildren(); focusDrawn(); return; }
    // The open conversation, in its own window.
    const s = staff.find(x => x.id === state.staffId), thread = items.filter(m => m.staff_id === s.id);
    const box = el('textarea', {name: 'text', rows: 2, maxlength: 2000, placeholder: 'Type your message...', 'aria-label': 'Message to ' + s.name, 'data-testid': 'message-text', value: state.drafts[s.id] || '',
      oninput: () => { state.drafts[s.id] = box.value; err.hidden = true; }});
    const err = el('p', {class: 'dialog-error', role: 'alert', hidden: !notice}, notice);
    const maySend = ctx.can('porchlight.message.send'), files = state.files[s.id] || [];
    const send = el('button', {type: 'submit', class: 'btn btn-primary round-button', 'data-testid': 'message-send', 'aria-label': 'Send', title: 'Send', disabled: !maySend}, '\u2191');
    const attach = el('button', {type: 'button', class: 'btn btn-ghost round-button', 'data-testid': 'attach-file', 'aria-label': 'Attach file', title: 'Attach file', disabled: !maySend, onclick: () => upload(s)}, '+');
    const chips = files.length ? el('ul', {class: 'dock-files', 'aria-label': 'Files to send'}, files.map(f => el('li', {}, f.filename,
      el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Remove ' + f.filename, onclick: () => { state.files[s.id] = files.filter(x => x !== f); focusNext = 'chat'; draw(); }}, '\u00d7')))) : null;
    const form = el('form', {class: 'dock-write', novalidate: true}, attach, box, send);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const files = state.files[s.id] || [];                 // as they are now: one may have been attached since the box was drawn
      if (!box.value.trim() && !files.length) { err.textContent = 'Write a message first, or attach a file.'; err.hidden = false; return; }
      send.disabled = attach.disabled = true; box.readOnly = true;           // what is typed while sending would be lost
      try {
        await marking;
        await write('porchlight.message.send', {staff_id: s.id, ...(box.value.trim() ? {text: box.value.trim()} : {}), ...(files.length ? {attachments: files} : {})}, result.version);
        delete state.drafts[s.id]; delete state.files[s.id];
        focusNext = 'chat';
        await draw();
      } catch (error) {
        const stale = error.code === 'stale_version', said = stale ? 'Something changed in the portal, so the message to ' + s.name + ' was not sent. Send it again.'
          : 'The message to ' + s.name + ' was not sent. ' + error.message;
        // The conversation was closed, or another one opened, while the message was on its way: say it over the page. The
        // unsent text is kept, and what is open is read again at the new version.
        if (!state.open || state.staffId !== s.id || !box.isConnected) {
          ctx.toast(said, {failed: true});
          if (state.open) { focusNext = state.staffId ? 'chat' : s.id; draw(); }
          return;
        }
        // Another change came first: read the conversation again at the new version, with the unsent text kept.
        if (stale) { focusNext = 'chat'; return draw(said); }
        err.textContent = error.message; err.hidden = false; send.disabled = attach.disabled = !maySend; box.readOnly = false;
      }
    });
    // The messages, with the day above the first one of each day.
    const list = el('ol', {class: 'dock-thread', 'aria-label': 'Conversation with ' + s.name}, thread.map((m, k) => [
      k && localDate(thread[k - 1].at) === localDate(m.at) ? null : el('li', {class: 'msg-day'}, localDate(m.at) === ctx.account.today ? 'Today' : dateLong(localDate(m.at))),
      el('li', {class: 'msg msg-' + m.sender, 'data-message': m.id}, el('span', {class: 'msg-who'}, m.sender === 'family' ? m.sender_name : s.name), m.text ? el('p', {}, m.text) : null,
        fileButtons('porchlight.message.get', m.id, m.attachments, {thumbs: true}), foot(m, result))]));
    chat.setAttribute('aria-label', 'Conversation with ' + s.name);
    chat.replaceChildren(el('header', {class: 'dock-head chat-head'}, avatar(s, 'sm'), el('h2', {}, s.name),
      el('button', {type: 'button', class: 'dialog-x icon-button', 'aria-label': 'Media and files', title: 'Media and files', 'data-testid': 'media-files', onclick: () => mediaAndFiles(s)}, el('img', {src: '/img/icons/paperclip.png', alt: '', width: 20, height: 20})),
      el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Close conversation', onclick: closeChat}, '\u00d7')),
      thread.length ? list : el('p', {class: 'muted dock-empty'}, 'No messages with ' + s.name + ' yet.'), err, ...(chips ? [chips] : []), form);
    list.scrollTop = keepAt ?? list.scrollHeight;
    keepAt = null;
    focusDrawn();
    if (unread.get(s.id) && ctx.can('porchlight.messages.mark_read')) marking = markRead(s, result);
  }
  // The open conversation is read: its number goes, here and on the top bar. If something changed in between, it stays
  // unread until it is drawn next.
  async function markRead(s, result) {
    try {
      const done = await write('porchlight.messages.mark_read', {staff_id: s.id}, result.version);
      result.version = done.version;
      ctx.setUnread(done.unread_messages);
      panel.querySelector(`.dock-conv[data-staff="${s.id}"] .dock-side`)?.querySelectorAll('.bell-badge, .sr-only').forEach(n => n.remove());
    } catch { /* read at the next draw */ }
  }
  // Under a message: when it was sent, who has read it (the reader's own name is left out), the reactions, and the smiley
  // that adds one. A person's own reaction is marked; pressing it takes it back.
  function foot(m, result) {
    const me = ctx.account.account.member_id, may = ctx.can('porchlight.message.react'), mine = m.reactions.find(r => r.by === me)?.reaction;
    const readers = m.read_by.filter(r => r.id !== me).map(r => r.name);
    const react = async reaction => {
      const thread = chat.querySelector('.dock-thread');
      keepAt = thread ? thread.scrollTop : null;
      await marking;
      let said = '';
      try { await write('porchlight.message.react', {id: m.id, reaction}, result.version); }
      catch (error) { said = error.code === 'stale_version' ? 'Something changed in the portal, so the reaction was not saved. Try again.' : error.message; }
      await draw(said);
      chat.querySelector(`[data-message="${m.id}"] [data-testid=react]`)?.focus();
    };
    const given = Object.keys(REACTIONS).map(key => [key, m.reactions.filter(r => r.reaction === key)]).filter(([, by]) => by.length);
    const chips = given.map(([key, by]) => {
      const label = REACTIONS[key] + ': ' + by.map(r => r.name).join(', '), content = [face(key, 18), by.length > 1 ? String(by.length) : null];
      return mine === key && may ? el('button', {type: 'button', class: 'reaction is-mine', 'data-reaction': key, 'aria-label': label + '. Take back your reaction', title: label, onclick: () => react(null)}, content)
        : el('span', {class: 'reaction', 'data-reaction': key, role: 'img', 'aria-label': label, title: label}, content);
    });
    let choice = null;
    if (may) {
      const options = el('span', {class: 'more-list react-list', role: 'menu', hidden: true}, Object.entries(REACTIONS).filter(([key]) => key !== mine).map(([key, label]) =>
        el('button', {type: 'button', role: 'menuitem', 'data-react': key, 'aria-label': label, title: label, onclick: () => react(key)}, face(key, 24))));
      const button = el('button', {type: 'button', class: 'react-button', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'React to this message', title: 'React', 'data-testid': 'react',
        onclick: () => { const open = options.hidden; closeMenus(); options.hidden = !open; button.setAttribute('aria-expanded', String(open)); if (open) { options.scrollIntoView({block: 'nearest'}); options.firstElementChild.focus(); } }},
        el('img', {src: '/img/icons/react.png', alt: '', width: 16, height: 16}));
      choice = el('span', {class: 'react-choice'}, button, options);
      choice.addEventListener('keydown', e => { if (e.key === 'Escape' && !options.hidden) { e.preventDefault(); e.stopPropagation(); closeMenus(); button.focus(); } });
    }
    return el('div', {class: 'msg-foot'}, el('small', {class: 'muted', title: stamp(m.at)}, clock(m.at)),
      readers.length ? el('small', {class: 'muted', 'data-testid': 'read-by'}, 'Read by ' + readers.join(', ')) : null, chips, choice);
  }
  // Media and files: every file of the conversation, newest first, opened or saved like those in the messages.
  async function mediaAndFiles(s) {
    let items;
    try { ({items} = await call('porchlight.messages.list', {staff_id: s.id, limit: 2000})); } catch (error) { ctx.toast(error.message, {failed: true}); return; }
    const withFiles = items.filter(m => m.attachments.length).reverse();
    showList('Media and files', withFiles.length ? el('ul', {class: 'media-list'}, withFiles.map(m => el('li', {'data-media-of': m.id}, fileButtons('porchlight.message.get', m.id, m.attachments, {thumbs: true}),
      el('small', {class: 'muted'}, m.sender_name + ' \u00b7 ' + stamp(m.at))))) : el('p', {class: 'muted'}, 'No files in the conversation with ' + s.name + ' yet.'), 'media-list');
  }
  // Files for the message being written: chosen and previewed in a dialog, then listed above the box until it is sent.
  function upload(s) {
    const picker = filePicker(state.files[s.id]);
    ctx.formDialog({title: 'Upload File', body: [picker], confirmLabel: 'Attach', cancelLabel: 'Cancel', redraw: false,
      onConfirm: async () => { state.files[s.id] = [...picker.value()]; focusNext = 'chat'; draw(); }});
  }
  // A message to any of the staff; its conversation opens once it is sent.
  function newMessage() {
    // To: the office staff, narrowed by what is typed in the search box (a part of a name or a title).
    const to = {value: null}, search = el('input', {type: 'search', name: 'staff_search', placeholder: 'Search staff', autocomplete: 'off', 'aria-label': 'Search staff', 'data-testid': 'staff-search', oninput: () => match()});
    const nobody = el('p', {class: 'muted', hidden: true, role: 'status'}, 'No staff member by that name.');
    const people = staff.map(s => {
      const choice = el('input', {type: 'radio', name: 'staff_id', value: s.id, checked: s.id === (state.staffId || (staff.length === 1 ? s.id : null)), onchange: () => { to.value = s.id; }});
      if (choice.checked) to.value = s.id;
      return {s, node: el('label', {class: 'staff-choice', 'data-staff-choice': s.id}, choice, avatar(s, 'sm'), el('span', {class: 'dock-conv-text'}, el('strong', {}, s.name), el('small', {class: 'muted'}, s.title)))};
    });
    const match = () => {
      const words = search.value.trim().toLowerCase();
      for (const p of people) p.node.hidden = !(p.s.name + ' ' + p.s.title).toLowerCase().includes(words);
      nobody.hidden = people.some(p => !p.node.hidden);
    };
    // Enter in the search box is not "Send Message".
    search.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
    const text = el('textarea', {name: 'new_text', rows: 4, maxlength: 2000, placeholder: 'Type your message...', 'data-testid': 'new-message-text'}), picker = filePicker();
    const row = (label, control) => el('label', {class: 'field'}, el('span', {class: 'field-label'}, label), control);
    ctx.formDialog({title: 'New Message', body: [el('fieldset', {class: 'field staff-choices'}, el('legend', {class: 'field-label'}, 'To'), search, ...people.map(p => p.node), nobody), row('Message', text), picker], confirmLabel: 'Send Message', cancelLabel: 'Cancel', done: sent => (sent ? 'Message sent' : null),
      onConfirm: async () => {
        const words = text.value.trim(), chosen = picker.value();
        if (!to.value) throw new Error('Choose who the message is for.');
        try {
          await marking;
          // At the version of the messages on screen, which may be newer than the page's (the office wrote or read since).
          await write('porchlight.message.send', {staff_id: to.value, ...(words ? {text: words} : {}), ...(chosen.length ? {attachments: chosen} : {})}, read ? read.version : ctx.version);
        } catch (error) {
          // Another change came first: the message waits in its conversation, with its files, to be sent from there.
          if (error.code !== 'stale_version') throw error;
          state.drafts[to.value] = [state.drafts[to.value], words].filter(Boolean).join('\n');
          state.files[to.value] = [...(state.files[to.value] || []), ...chosen].slice(0, 5);
          state.staffId = to.value; focusNext = 'chat';
          ctx.toast('Something changed in the portal, so the message was not sent. It is kept in the conversation; send it again.', {failed: true});
          return false;
        }
        state.staffId = to.value; focusNext = 'chat';
        return true;
      }});
  }
  const root = el('div', {class: 'dock'}, chat, panel, button);
  const self = current = {draw, open: () => { state.open = true; state.collapsed = false; show(); draw(); }};
  if (state.open) draw();
  return root;
}
