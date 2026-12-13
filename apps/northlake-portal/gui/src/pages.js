// Northlake pages: home, the message center, the interstitial page and the error pages. Each page function receives
// the client context (call, has, write, el, transfer, navigate, query, fmt, account) and returns the DOM of the page
// body; shell() in ui.js wraps it. The other page groups live in pages-care.js, pages-billing.js and pages-records.js.
import {T, fmt, tzOf, icon, tileIcon, avatar, initialAvatar, notice, emptyState, pageHead, backLink, btn, tile, SHORTCUTS} from '/src/ui.js';
import {CARE} from '/src/pages-care.js';
import {BILLING} from '/src/pages-billing.js';
import {RECORDS} from '/src/pages-records.js';
import {download} from '/shared/client.js';
const CATEGORY = {clinic:'Ask your clinic a question', nurse_line:'Ask the nurse line', billing_office:'Ask a billing question'};
const CATEGORY_HELP = {clinic:'Send your care team a non-urgent message. Messages are not monitored outside business hours; allow up to 2 business days for a reply. For urgent concerns, call the clinic.',
  nurse_line:'A nurse answers questions about symptoms, medications and home care. For emergencies call 911.', billing_office:'Get answers about charges, statements, payments and insurance.'};
export const toBytes = f => Uint8Array.from(atob(f.base64), c => c.charCodeAt(0));
// The App exposes no clock; the newest timestamp in the records read on a page stands in for "now" when a page
// groups records by recency.
export const latestOf = (...lists) => lists.flat().map(r => r && (r.updated_at || r.last_message_at || r.released_at || r.at)).filter(Boolean).sort().pop() || null;

// ---- home ----
async function home(ctx) {
  const {el} = ctx, a = ctx.account, tz = tzOf(ctx), s = a.summary;
  const [threads, appts, billing, records] = await Promise.all([
    ctx.call(T + 'messages.list', {status:'open'}).then(r => r.threads), ctx.call(T + 'appointments.list', {}).then(r => r.appointments),
    ctx.call(T + 'billing.list', {}).then(r => r), ctx.has(T + 'records.get') ? ctx.call(T + 'records.get', {}).then(r => r.records) : Promise.resolve(null)]);
  const unreadThread = threads.filter(t => t.unread_count > 0).sort((x, y) => y.last_message_at.localeCompare(x.last_message_at))[0];
  const upcoming = appts.filter(x => x.status === 'booked').sort((x, y) => x.start.localeCompare(y.start));
  const newResult = records ? records.results.filter(r => !r.read).sort((x, y) => y.released_at.localeCompare(x.released_at))[0] : null;
  const update = (ico, text, actions, extra) => el('div', {class:'update'}, icon(el, ico, 32), el('div', {class:'update-text'}, ...[].concat(text)), extra || null, el('div', {class:'update-actions'}, ...actions));
  const updates = [];
  if (unreadThread) updates.push(update('bell', [el('strong', {}, 'You have ' + fmt.plural(s.unread_messages, 'new message', 'new messages') + '.'), 'Latest from ' + unreadThread.last_author.display_name + ': “' + unreadThread.subject + '”'],
    [btn(el, 'Read message', '/messages/' + encodeURIComponent(unreadThread.id)), btn(el, 'Go to inbox', '/messages', 'btn btn-outline')]));
  if (s.balance_due_cents > 0) updates.push(update('money', [el('strong', {}, 'Amount Due'), el('span', {class:'org'}, icon(el, 'hospital', 36), el('span', {}, a.health_system.name, el('br', {}), 'Account #' + a.patient.mrn))],
    [btn(el, 'Make a payment', '/billing/pay'), btn(el, 'View details', '/billing/account', 'btn btn-outline')],
    el('div', {class:'update-amount'}, 'Amount due ' + fmt.money(s.balance_due_cents) + (s.past_due_cents ? ' · ' + fmt.money(s.past_due_cents) + ' past due' : ''))));
  if (upcoming[0]) updates.push(update('calendar-alert', [el('strong', {}, 'Upcoming visit with ' + upcoming[0].provider_name), fmt.longDate(upcoming[0].start, tz) + ' at ' + fmt.time(upcoming[0].start, tz) + ' · ' + upcoming[0].clinic_name],
    [btn(el, 'View visit details', '/visits/' + encodeURIComponent(upcoming[0].id)), btn(el, 'Cancel or reschedule', '/visits/' + encodeURIComponent(upcoming[0].id) + '#manage', 'btn btn-outline')]));
  if (newResult) updates.push(update('flask', [el('strong', {}, 'New test result: ' + newResult.name), 'Released ' + fmt.date(newResult.released_at, tz) + ' · ordered by ' + newResult.ordered_by],
    [btn(el, 'View result', '/results/' + encodeURIComponent(newResult.id))]));
  if (!updates.length) updates.push(update('bell', [el('strong', {}, 'You are all caught up.'), 'No new messages, results or bills right now.'], [btn(el, 'Go to inbox', '/messages', 'btn btn-outline')]));
  const seen = new Map();
  for (const x of appts.filter(x => x.status === 'completed').sort((p, q) => q.start.localeCompare(p.start))) if (!seen.has(x.provider_id)) seen.set(x.provider_id, x);
  const team = [...seen.values()].slice(0, 2);
  return el('div', {},
    el('div', {class:'welcome-band'}, el('h1', {}, 'Welcome, ' + fmt.first(a.patient.name) + '!', el('a', {class:'edit', href:'/profile', 'aria-label':'Edit your name and contact details'}, '✎')),
      el('div', {class:'shortcuts'}, ...SHORTCUTS.map(([label, href, ico]) => el('a', {class:'shortcut', href}, icon(el, ico, 36), el('span', {}, label))))),
    el('div', {class:'page'},
      el('h2', {class:'section-title'}, 'Your Updates'),
      el('div', {class:'updates'}, ...updates),
      el('h2', {class:'explore-title'}, icon(el, 'bulb', 30), 'Explore More'),
      el('div', {class:'explore'},
        el('div', {class:'explore-card'}, tileIcon(el, 'search', 100), el('div', {}, el('h3', {}, 'Find Care'), el('p', {}, 'Search providers by specialty, see who is in your network and book the next open time.'), el('a', {href:'/providers'}, 'Find a provider →'))),
        el('div', {class:'explore-card'}, tileIcon(el, 'statement', 100), el('div', {}, el('h3', {}, 'Statements'), el('p', {}, 'Read every statement and download an itemized copy for your records or a reimbursement claim.'), el('a', {href:'/billing/account?tab=documents'}, 'See statements →'))),
        el('div', {class:'explore-card'}, tileIcon(el, 'heart', 100), el('div', {}, el('h3', {}, 'Your Health Record'), el('p', {}, 'Results, medications, health issues and letters from your care team in one place.'), el('a', {href:'/health-summary'}, 'Open your health summary →')))),
      el('div', {class:'card'}, el('h2', {class:'section-title', style:false}, 'Care Team and Recent Providers'),
        // Plain rows that open the provider page, as the cards on the Care Team page do; neither place carries a message control.
        ...team.map(x => el('a', {class:'care-row', href:'/providers/' + encodeURIComponent(x.provider_id)}, avatar(el, x.provider_id, 40, x.provider_name), el('div', {class:'who'}, x.provider_name, el('small', {}, x.specialty + ' · ' + x.clinic_name)))),
        el('p', {class:'center-link'}, el('a', {href:'/care-team'}, 'See provider details and manage →')))));
}

// ---- message center ----
function rail(ctx, folder) {
  const {el} = ctx;
  return el('div', {class:'msg-rail'}, el('h1', {}, 'Message Center'), el('p', {class:'learn'}, el('a', {href:'/messages/new'}, 'ⓘ How messaging works')),
    btn(el, 'Send a message', '/messages/new', 'btn btn-primary btn-wide', {'data-action':'send'}),
    el('ul', {class:'folders'}, ...[['conversations', 'Conversations', 'inbox'], ['bookmarked', 'Bookmarked', 'bookmark'], ['automated', 'Automated messages', 'folder'], ['archive', 'Archive', 'archive']]
      .map(([id, label, ico]) => el('li', {}, el('a', {href:'/messages' + (id === 'conversations' ? '' : '?folder=' + id), 'aria-current':folder === id ? 'page' : false}, icon(el, ico, 22), label)))));
}
async function messages(ctx) {
  const {el, query} = ctx, tz = tzOf(ctx), folder = query.folder || 'conversations';
  // Conversations holds every thread, open or resolved, as the product does; the patient has archived none, bookmarked none,
  // and receives no automated messages in this fixture, so those folders show their empty states.
  let threads = folder !== 'conversations' ? [] : (await ctx.call(T + 'messages.list', {status:'all', ...(query.q ? {query:query.q} : {})})).threads;
  threads.sort((x, y) => y.last_message_at.localeCompare(x.last_message_at));
  const label = {conversations:'Conversations', bookmarked:'Bookmarked', automated:'Automated messages', archive:'Archive'}[folder] || 'Conversations';
  const rows = threads.map(t => el('a', {class:'conv-row' + (t.unread_count ? ' unread' : ''), href:'/messages/' + encodeURIComponent(t.id), 'data-id':t.id},
    icon(el, 'group', 36), el('div', {}, el('div', {class:'subj'}, t.subject), el('div', {class:'from'}, t.last_author.role === 'patient' ? 'You' : t.last_author.display_name), el('div', {class:'prev'}, t.last_message_preview || '')),
    el('div', {class:'when'}, fmt.shortDate(t.last_message_at, tz))));
  return el('div', {class:'msg-layout'}, rail(ctx, folder),
    el('section', {class:'msg-main'}, el('h2', {}, label),
      el('form', {class:'msg-search', action:'/messages', 'data-navigate':'1', role:'search'}, query.folder ? el('input', {type:'hidden', name:'folder', value:query.folder}) : null,
        el('input', {type:'search', name:'q', placeholder:'Search conversations', 'aria-label':'Search conversations', value:query.q || ''}), el('button', {type:'submit', 'aria-label':'Search'}, '⌕')),
      el('div', {class:'msg-tools'}, el('a', {href:'/messages?folder=archive'}, '✎ Manage conversations'), el('span', {}, 'Showing ' + rows.length + ' of ' + rows.length)),
      rows.length ? el('div', {class:'conversations'}, ...rows) : el('div', {class:'empty-box'}, folder === 'bookmarked' ? 'You have not bookmarked any conversations.' : folder === 'automated' ? 'No automated messages.' : folder === 'archive' ? 'You have not archived any conversations.' : query.q ? 'No conversation matches “' + query.q + '”.' : 'No conversations here.'),
      el('p', {class:'no-more'}, 'There are no more conversations to show.')));
}
async function conversation(ctx, id) {
  const {el, query} = ctx, a = ctx.account, tz = tzOf(ctx);
  const t = (await ctx.call(T + 'messages.get', {id})).thread;
  // The related charge is named as the billing page names it (its description), never by its record ID.
  const charge = t.related.claim_id && ctx.has(T + 'billing.get_claim') ? await ctx.call(T + 'billing.get_claim', {id:t.related.claim_id}).then(r => r.claim.description, () => null) : null;
  const people = [t.recipient.display_name, ...new Set(t.messages.filter(m => m.author.role !== 'patient').map(m => m.author.display_name))].filter((v, i, arr) => arr.indexOf(v) === i);
  const unread = t.messages.filter(m => !m.read);
  const alert = el('p', {role:'alert', class:'form-error'});
  const banner = query.sent ? notice(el, 'ok', 'Message sent.', 'Your message is with ' + t.recipient.display_name + '. Replies appear in this conversation.') : query.replied ? notice(el, 'ok', 'Reply sent.') : query.read ? notice(el, 'ok', 'Marked as read.') : null;
  const tools = el('div', {class:'tools'});
  if (unread.length && ctx.has(T + 'messages.flags')) {
    const b = el('button', {type:'button', class:'link-btn', 'data-action':'mark-read'}, '✓ Mark as read');
    b.onclick = async () => {b.disabled = true; alert.textContent = ''; try {for (const m of unread) await ctx.write(T + 'messages.flags', {id:m.message_id, patch:{read:true}}); await ctx.navigate('/messages/' + encodeURIComponent(id) + '?read=1');} catch (e) {alert.textContent = e.message; b.disabled = false;}};
    tools.append(b);
  }
  if (ctx.has(T + 'messages.export')) tools.append(el('button', {type:'button', class:'link-btn', 'data-action':'export', onclick:async () => {alert.textContent = ''; try {const r = await ctx.call(T + 'messages.export', {id}); download(r.file.filename, r.file.mime_type, toBytes(r.file));} catch (e) {alert.textContent = e.message;}}}, '⤓ Export conversation'));
  tools.append(el('a', {href:'/messages'}, '▤ Conversations'));
  const bubble = m => {
    const mine = m.author.role === 'patient';
    return el('div', {class:'bubble' + (mine ? ' mine' : '') + (m.read ? '' : ' unread'), 'data-id':m.message_id},
      el('div', {class:'by'}, mine ? null : avatar(el, null, 36), el('span', {}, mine ? 'You' : m.author.display_name, el('span', {class:'t'}, ' · ' + fmt.dateTime(m.at, tz) + (m.read ? '' : ' · unread'))), mine ? initialAvatar(el, a.patient.name) : null),
      el('div', {class:'body'}, m.body),
      m.attachments.length ? el('ul', {class:'attach-list'}, ...m.attachments.map((asset, i) => el('li', {}, el('button', {type:'button', onclick:async () => {alert.textContent = ''; try {const r = await ctx.call(T + 'messages.attachment.get', {id:m.message_id, asset_id:asset}); download(r.file.filename, r.file.mime_type, toBytes(r.file));} catch (e) {alert.textContent = e.message;}}}, '📎 Attachment ' + (i + 1))))) : null);
  };
  let reply = null;
  if (t.status === 'open' && ctx.has(T + 'messages.reply')) {
    const body = el('textarea', {'data-field':'body', 'aria-label':'Reply', placeholder:'Write your reply'}), files = el('input', {type:'file', 'data-field':'files', multiple:true, accept:'.pdf,.png,.jpg,.jpeg,.txt', 'aria-label':'Attach documents'});
    const send = el('button', {type:'button', class:'btn btn-primary', 'data-action':'reply'}, 'Send');
    send.onclick = async () => {
      alert.textContent = ''; if (!body.value.trim()) {alert.textContent = 'Write a reply first.'; return;} send.disabled = true;
      try {const picked = [...files.files].slice(0, 2); const args = {id, body:body.value.trim()}; if (picked.length) args.files = await Promise.all(picked.map(f => ctx.transfer(f)));
        await ctx.write(T + 'messages.reply', args); await ctx.navigate('/messages/' + encodeURIComponent(id) + '?replied=1');} catch (e) {alert.textContent = e.message; send.disabled = false;}
    };
    // The thread ends in one centred Reply button; the box opens on demand (?reply=1), so a reload or a direct visit shows the same state.
    const here = '/messages/' + encodeURIComponent(id);
    if (!query.reply) reply = el('p', {class:'reply-cta'}, el('a', {class:'btn btn-outline', href:here + '?reply=1', 'data-action':'open-reply'}, 'Reply'));
    else {setTimeout(() => body.focus(), 0); reply = el('div', {class:'reply-box'}, el('div', {class:'form-field'}, el('label', {}, 'Reply to ' + t.recipient.display_name), body), el('div', {class:'form-field'}, el('label', {}, 'Attach a document (PDF, PNG, JPEG or text; up to 2, 512 KiB each)'), files), el('div', {class:'form-actions'}, send, el('a', {class:'btn btn-outline', href:here}, 'Cancel')), alert);}
  }
  return el('div', {},
    el('div', {class:'conv-head'}, el('div', {}, backLink(el, '/messages' + (t.status === 'closed' ? '?folder=archive' : ''), 'Conversation List'), el('h1', {}, t.subject)), tools),
    el('div', {class:'conv-layout'},
      el('aside', {class:'participants'}, el('h2', {}, 'Participants'), ...people.map(p => el('div', {class:'participant'}, avatar(el, null, 40), p)),
        t.related.claim_id ? el('p', {}, el('a', {href:'/billing/claims/' + encodeURIComponent(t.related.claim_id)}, charge ? 'About the charge: ' + charge : 'About a charge')) : null,
        t.related.appointment_id ? el('p', {}, el('a', {href:'/visits/' + encodeURIComponent(t.related.appointment_id)}, 'About a visit')) : null),
      el('section', {}, banner ? el('div', {class:'bubbles', style:false}, banner) : null, el('div', {class:'bubbles'}, ...t.messages.map(bubble)),
        reply || el('p', {class:'closed-note'}, t.status === 'closed' ? 'You cannot reply to this conversation. It was closed' + (t.closed_reason ? ' (' + t.closed_reason.replace(/_/g, ' ') + ')' : '') + '. Start a new message instead.' : 'Replies are not allowed for this account and policy.'),
        reply ? null : alert)));
}
async function newMessage(ctx) {
  const {el, query} = ctx, category = query.category;
  const back = backLink(el, '/messages', 'Message Center');
  if (!category) return el('div', {class:'with-dialog'}, await messages({...ctx, query:{}}), el('a', {class:'dialog-shade', href:'/messages', 'aria-label':'Close the new message window', tabindex:'-1'}), el('div', {class:'new-dialog', role:'dialog', 'aria-labelledby':'nd-title'}, el('div', {class:'nd-bar'}, el('span', {id:'nd-title'}, 'New message'), el('a', {href:'/messages', 'aria-label':'Close'}, '✕')), el('h2', {}, 'What would you like to do?'),
    el('div', {class:'chooser'},
      tile(el, '/messages/new?category=clinic', 'Ask your clinic a question', CATEGORY_HELP.clinic, 'clinic'),
      tile(el, '/messages/new?category=nurse_line', 'Ask the nurse line', CATEGORY_HELP.nurse_line, 'nurse'),
      tile(el, '/messages/new?category=billing_office', 'Ask a Billing Question', CATEGORY_HELP.billing_office, 'question'),
      tile(el, '/medications', 'Refill a medication', 'Request a refill for a prescription from your Medications list.', 'meds'),
      tile(el, '/schedule', 'Schedule an appointment', 'Request or schedule an appointment with a provider from the Scheduling activity.', 'schedule'))));
  if (!CATEGORY[category]) return PAGES.notFound(ctx);
  const subject = el('input', {type:'text', 'data-field':'subject', maxlength:'200', value:query.subject || '', 'aria-label':'Subject'}), body = el('textarea', {'data-field':'body', 'aria-label':'Message', placeholder:'Type your message'});
  const files = el('input', {type:'file', 'data-field':'files', multiple:true, accept:'.pdf,.png,.jpg,.jpeg,.txt', 'aria-label':'Attach documents'}), alert = el('p', {role:'alert', class:'form-error'});
  const send = el('button', {type:'button', class:'btn btn-primary', 'data-action':'send'}, 'Send');
  send.onclick = async () => {
    alert.textContent = ''; if (!subject.value.trim() || !body.value.trim()) {alert.textContent = 'A subject and a message are required.'; return;} send.disabled = true;
    try {const picked = [...files.files].slice(0, 2); const args = {recipient_category:category, subject:subject.value.trim(), body:body.value.trim()}; if (picked.length) args.files = await Promise.all(picked.map(f => ctx.transfer(f)));
      if (query.claim) args.related = {claim_id:query.claim, appointment_id:null};
      const r = await ctx.write(T + 'messages.send', args); await ctx.navigate('/messages/' + encodeURIComponent(r.id) + '?sent=1');} catch (e) {alert.textContent = e.message; send.disabled = false;}
  };
  return el('div', {class:'page new-msg'}, back, pageHead(el, CATEGORY[category], null, CATEGORY_HELP[category]),
    el('div', {class:'card'}, el('div', {class:'form-field'}, el('span', {class:'label'}, 'To'), el('strong', {}, ctx.account.health_system.name + ' ' + {clinic:'Clinic', nurse_line:'Nurse Line', billing_office:'Billing Office'}[category])),
      el('div', {class:'form-field'}, el('label', {}, 'Subject'), subject), el('div', {class:'form-field'}, el('label', {}, 'Message'), body),
      el('div', {class:'form-field'}, el('label', {}, 'Attach a document (PDF, PNG, JPEG or text; up to 2, 512 KiB each)'), files),
      el('div', {class:'form-actions'}, ctx.has(T + 'messages.send') ? send : el('span', {class:'muted'}, 'Sending messages is not allowed for this account and policy.'), btn(el, 'Cancel', '/messages', 'btn btn-outline')), alert));
}

// ---- interstitial and errors ----
function interstitial(ctx, i) {
  const {el} = ctx, alert = el('p', {role:'alert', class:'form-error'});
  const ack = el('button', {type:'button', class:'btn btn-primary', 'data-action':'acknowledge'}, 'Review and acknowledge');
  ack.onclick = async () => {ack.disabled = true; alert.textContent = ''; try {await ctx.write(T + 'interstitial.acknowledge', {id:i.interstitial_id}); await ctx.navigate(location.pathname + location.search);} catch (e) {alert.textContent = e.message; ack.disabled = false;}};
  return el('div', {class:'page'}, el('div', {class:'interstitial', role:'dialog', 'aria-labelledby':'int-title'},
    el('h1', {id:'int-title'}, i.kind === 'privacy_notice' ? 'We updated our privacy practices' : 'Please confirm it is still you'), el('p', {}, i.text),
    el('p', {class:'muted'}, 'Every other page of the portal waits until this notice is cleared.'),
    i.clearable_by === 'agent' && ctx.has(T + 'interstitial.acknowledge') ? ack : el('p', {}, el('strong', {}, 'Only you can clear this page in the portal; an assistant cannot do it for you.')), alert));
}
function notFound(ctx) {return ctx.el('div', {class:'page error-page'}, ctx.el('h1', {}, 'Page not found'), ctx.el('p', {}, 'There is no page at ' + location.pathname + '.'), btn(ctx.el, 'Back to the home page', '/', 'btn btn-outline'));}
function error(ctx, e) {return ctx.el('div', {class:'page error-page'}, ctx.el('h1', {}, 'Something went wrong'), ctx.el('p', {role:'alert'}, e.message), btn(ctx.el, 'Back to the home page', '/', 'btn btn-outline'));}

export const PAGES = {home, messages, conversation, newMessage, interstitial, notFound, error, ...CARE, ...BILLING, ...RECORDS};
