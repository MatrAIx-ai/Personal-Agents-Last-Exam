import {read, write, can} from './api.js';
import {el, icon, link, badge, notice, errorNotice, dialog, field, fieldError, clearOnEdit, setBusy, fill} from './ui.js';
import {COVERAGES, REQUEST_STATES, EVIDENCE_KINDS, plural, claimNumber, subjectName} from './format.js';
import {typeIcon, itemArt} from './art.js';
import {evidenceItem} from './claims.js';

// Typed answers stay while the page reloads after an evidence item is added.
const drafts = new Map();

function notFound(text) {
  return {title: 'Request not found', node: el('section', {class: 'page narrow'}, el('h1', {}, 'Request not found'), notice('error', text, link('/claims', 'See your claims')))};
}

function addEvidence(ctx, claim) {
  const kind = el('select', {name: 'kind'}, el('option', {value: ''}, 'Choose a kind'), Object.entries(EVIDENCE_KINDS).map(([k, [label]]) => el('option', {value: k}, label)));
  const day = el('input', {type: 'date', name: 'day', max: ctx.clock.today, min: '1970-01-01'}), hour = el('input', {type: 'time', name: 'hour'});
  const description = el('textarea', {name: 'description', rows: 3, maxlength: 2000, placeholder: 'For example: Front of the car, taken from the left side.'});
  const reference = el('input', {type: 'text', name: 'reference', maxlength: 200, placeholder: 'For example a receipt or report number'});
  return dialog({title: 'Add an evidence item', intro: 'Describe a photo, a receipt, a report or a statement that you have. The item is a record: no file is uploaded.',
    body: el('div', {class: 'form-grid'}, field('Kind', kind), el('div', {class: 'two-fields'}, field('Day it was taken or written', day), field('Time', hour, ctx.clock.zoneName)),
      field('Description', description), field('Reference number', reference, 'Optional.')),
    submitLabel: 'Add item',
    submit: async () => {
      let bad = false;
      const stop = (n, t) => { fieldError(n, t); bad = true; };
      if (!kind.value) stop(kind, 'Choose the kind of item.');
      if (!day.value) stop(day, 'Enter the day.');
      else if (!/^(19[7-9]\d|2\d{3})-\d{2}-\d{2}$/.test(day.value)) stop(day, 'Enter the full date, with a four-digit year.');
      else if (day.value > ctx.clock.today) stop(day, 'The day cannot be after today.');
      if (!hour.value) stop(hour, 'Enter the time. A guess is fine.');
      else if (!bad && Date.parse(ctx.clock.toIso(day.value, hour.value)) > Date.parse(ctx.clock.now)) stop(hour, 'The time cannot be later than now.');
      if (!description.value.trim()) stop(description, 'Describe the item.');
      else if (description.value.trim().length > 2000) stop(description, 'Use at most 2,000 characters.');
      if (reference.value.trim().length > 200) stop(reference, 'Use at most 200 characters.');
      if (bad) return false;
      const item = {kind: kind.value, dated: ctx.clock.toIso(day.value, hour.value), description: description.value.trim()};
      if (reference.value.trim()) item.reference = reference.value.trim();
      // An added item never overwrites anything, so the latest version is used.
      return write('claims.add_evidence', {id: claim.id, items: [item]}, (await read('claims.get', {id: claim.id})).version);
    }});
}

export async function requestPage(ctx) {
  const [claimId, requestId] = ctx.params;
  let out;
  try { out = await read('claims.get', {id: claimId}); }
  catch (e) { if (e.code !== 'not_found') throw e; return notFound('No claim of yours has this number. '); }
  const claim = out.claim, request = claim.requests.find(r => r.id === requestId), policy = ctx.policyOf(claim.policy_id);
  if (!request) return notFound('This claim has no such information request. ');
  const [label, tone] = REQUEST_STATES[request.state];
  const open = request.state === 'open' && claim.state === 'open', canAnswer = open && can('requests.respond'), canAdd = open && can('claims.add_evidence');
  const draft = drafts.get(requestId) || {};
  const message = el('div', {class: 'form-message'});

  const head = el('div', {class: 'request-banner'}, el('span', {class: 'type-icon tone-blue lg'}, icon('question')),
    el('div', {class: 'grow'}, el('h2', {}, request.issued_by + ' asks for ' + plural(request.asks.length, 'answer')),
      el('p', {class: 'sub'}, 'Sent ' + ctx.clock.dateTime(request.issued_at) + ' · answer by ' + ctx.clock.dateTime(request.due_at))),
    request.overdue ? badge('Past due', 'bad') : badge(label, tone));

  const evidenceList = el('section', {class: 'panel', id: 'evidence'}, el('div', {class: 'panel-head'}, el('h2', {class: 'panel-title'}, el('span', {class: 'step-no'}, '1'), 'Your evidence items'),
    canAdd ? el('button', {type: 'button', class: 'button', 'data-action': 'add-evidence', onclick: async () => {
      saveDraft();
      const added = await addEvidence(ctx, claim);
      if (added) ctx.navigate(location.pathname, 'Evidence item added. You can attach it to an answer below.', true);
    }}, icon('plus'), 'Add an evidence item') : null),
    el('p', {class: 'muted'}, 'Photos, receipts and reports are described here. Attach them to the answers below.'),
    claim.evidence.length ? el('ul', {class: 'evidence-list'}, claim.evidence.map(item => evidenceItem(ctx, item))) : el('p', {class: 'empty-line'}, 'No evidence items yet.'));

  const askBlocks = request.asks.map((a, i) => {
    if (a.answer) return el('div', {class: 'ask answered', 'data-ask': a.key}, el('h3', {}, (i + 1) + '. ' + a.text),
      el('p', {class: 'answer'}, icon('check'), a.answer.text), el('p', {class: 'sub'}, 'Answered ' + ctx.clock.dateTime(a.answer.answered_at) +
        (a.answer.evidence_ids.length ? ' · attached: ' + a.answer.evidence_ids.map(id => (claim.evidence.find(e => e.id === id)?.description || 'an item').replace(/\.$/, '')).join('; ') : '')));
    if (!canAnswer) return el('div', {class: 'ask', 'data-ask': a.key}, el('h3', {}, (i + 1) + '. ' + a.text), el('p', {class: 'sub'}, 'Not answered.'));
    const text = el('textarea', {name: 'answer-' + a.key, rows: 3, maxlength: 2000, 'aria-label': 'Your answer to: ' + a.text});
    text.value = draft[a.key]?.text || '';
    const picks = claim.evidence.map(item => el('label', {class: 'pick'}, el('input', {type: 'checkbox', name: 'attach-' + a.key, value: item.id, checked: (draft[a.key]?.ids || []).includes(item.id)}),
      el('span', {}, EVIDENCE_KINDS[item.kind][0] + ': ' + item.description)));
    return el('div', {class: 'ask', 'data-ask': a.key}, el('h3', {}, (i + 1) + '. ' + a.text),
      el('div', {class: 'field'}, el('label', {for: 'answer-' + a.key}, 'Your answer'), Object.assign(text, {id: 'answer-' + a.key})),
      picks.length ? el('fieldset', {class: 'picks'}, el('legend', {}, 'Attach evidence items (optional)'), picks) : null);
  });

  const form = el('form', {class: 'panel answer-form', novalidate: true}, el('h2', {class: 'panel-title'}, el('span', {class: 'step-no'}, '2'), 'Answer each question'),
    askBlocks, message,
    canAnswer ? el('div', {class: 'form-actions'}, el('a', {href: '/claims/' + claim.id, 'data-link': '', class: 'button'}, 'Back to the claim'), el('span', {class: 'grow'}),
      el('button', {type: 'submit', class: 'button primary'}, 'Send answers')) : null);
  function saveDraft() {
    const d = {};
    for (const a of request.asks) if (!a.answer) {
      const t = form.querySelector(`[name="answer-${a.key}"]`);
      if (t) d[a.key] = {text: t.value, ids: [...form.querySelectorAll(`[name="attach-${a.key}"]:checked`)].map(x => x.value)};
    }
    drafts.set(requestId, d);
  }
  clearOnEdit(form, message);
  form.addEventListener('input', saveDraft); form.addEventListener('change', saveDraft);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.replaceChildren();
    const answers = [];
    let bad = false;
    for (const a of request.asks.filter(x => !x.answer)) {
      const t = form.querySelector(`[name="answer-${a.key}"]`), ids = [...form.querySelectorAll(`[name="attach-${a.key}"]:checked`)].map(x => x.value), text = t.value.trim();
      if (!text && ids.length) { fieldError(t, 'Write an answer for this question too, or clear the attached items.'); bad = true; }
      else if (text.length > 2000) { fieldError(t, 'Use at most 2,000 characters.'); bad = true; }
      else if (ids.length > 20) { fieldError(t, 'Attach at most 20 items to one answer.'); bad = true; }
      else if (text) answers.push(ids.length ? {key: a.key, text, evidence_ids: ids} : {key: a.key, text});
    }
    if (!bad && !answers.length) { fill(message, notice('error', el('strong', {}, 'Nothing to send. '), 'Write an answer to at least one question.')); return; }
    if (bad) { form.querySelector('[aria-invalid]')?.focus(); return; }
    const button = form.querySelector('button[type=submit]');
    button.disabled = true; setBusy(true);
    try {
      // An answer is never edited: the App refuses an ask that is already answered, so the latest version is used.
      await write('requests.respond', {id: request.id, answers}, (await read('claims.get', {id: claim.id})).version);
      setBusy(false); drafts.delete(requestId);
      const left = request.asks.filter(x => !x.answer).length - answers.length;
      ctx.navigate(location.pathname, left ? 'Your answers were sent. ' + plural(left, 'question') + (left === 1 ? ' still needs' : ' still need') + ' an answer.' : 'Your answers were sent. The request is now answered.', true);
    } catch (e) { setBusy(false); button.disabled = false; fill(message, errorNotice(e)); message.scrollIntoView({block: 'nearest'}); }
  });

  const node = el('div', {class: 'page request-page'},
    el('p', {class: 'crumbs'}, link('/claims/' + claim.id, icon('back'), 'Claim ' + claimNumber(claim.id))),
    el('h1', {}, 'Share information and evidence'),
    el('div', {class: 'claim-strip'}, typeIcon(claim.coverage, 'sm'), el('span', {class: 'grow'}, el('strong', {}, 'Claim ' + claimNumber(claim.id) + ' · ' + COVERAGES[claim.coverage].name),
      el('span', {class: 'sub'}, subjectName(policy, claim.subject_id) + ' · loss on ' + ctx.clock.date(claim.loss_at))), itemArt(policy, claim.subject_id, 'xs')),
    ctx.flash ? notice('success', ctx.flash) : null,
    head,
    !open ? notice('info', request.state === 'answered' ? 'Every question of this request is answered.' : request.state === 'void' ? 'This request is no longer needed.' : 'This claim is not open, so the request cannot be answered.')
      : !canAnswer ? notice('info', 'Answering and adding evidence are turned off for this view-only account.') : null,
    evidenceList, form,
    el('p', {class: 'muted small'}, 'Alderbrook Mutual keeps evidence items as records with a kind, a date and a description. This page does not upload files.'));
  return {title: 'Answer a request, claim ' + claimNumber(claim.id), node};
}
