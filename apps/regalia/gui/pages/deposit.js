// The final deposit, a section of the submission view. Vireo has no such step: there the office publishes what it
// approved. Here the student chooses the version, because an approval covers one exact version. Any version can be
// chosen; an unapproved one is marked, and the portal, not the page, rejects it. Choosing and reviewing read nothing new,
// so the submit carries the state version read when the page was opened: a page left open across a change gets stale_version.
import {el, chip, row, FORMAT, EMBARGO, dayShort, stamp, bytes, versionLabel, docLabel, plural} from '../lib.js';
import {receipt} from './receipt.js';

export function reason(deposit) {
  if (deposit.reason === 'no_pass') return 'it opens after a passing defense result';
  if (deposit.reason === 'deadline_passed') return 'the deadline has passed';
  if (deposit.reason === 'already_deposited') return 'already deposited';
  return deposit.message;
}
const RECENT = 4;   // versions listed before "Show all"

export function depositSection(ctx, s, policy, application) {
  const versions = s.versions.filter(v => v.document_kind === 'dissertation').sort((a, b) => a.document_id === b.document_id ? b.number - a.number : (a.document_id < b.document_id ? -1 : 1));
  const label = docLabel(versions);
  const record = s.deposit.record;
  const allowed = ctx.can('regalia.deposit.submit');
  const blocked = !allowed ? 'Your access in this session does not allow a deposit; the page can only show it.'
    : !s.deposit.open ? 'Deposit is not open: ' + reason(s.deposit) + '.' : null;

  const planned = application ? application.information.embargo_months : null;
  const choice = {version: ctx.query.get('version') || '', embargo: ctx.query.get('embargo') ?? (planned === null ? '' : String(planned))};
  if (!versions.some(v => v.version_id === choice.version)) choice.version = '';
  if (!policy.embargo_months.map(String).includes(choice.embargo)) choice.embargo = '';
  const remember = () => {
    const q = new URLSearchParams(); if (choice.version) q.set('version', choice.version); if (choice.embargo !== '') q.set('embargo', choice.embargo);
    history.replaceState(null, '', '/submission/view' + (q.size ? '?' + q : '') + '#deposit');
  };

  // The approved versions and the newest ones are listed first; the rest are one click away.
  const listed = new Set([...versions.filter(v => v.format_status === 'approved'), ...versions.slice(0, RECENT)].map(v => v.version_id)), hidden = versions.filter(v => !listed.has(v.version_id) && v.version_id !== choice.version);

  // Step 1: choose.
  const versionList = el('fieldset', {class: 'choices', 'data-testid': 'version-choices'}, el('legend', {}, '1. Choose the version to deposit'),
    el('p', {class: 'hint'}, 'Only a version that passed format review on its own is accepted. Earlier approvals do not carry over to later versions.'),
    versions.map(v => el('label', {class: 'choice' + (v.format_status === 'approved' ? '' : ' unapproved'), 'data-version': v.version_id, hidden: hidden.includes(v)},
      el('input', {type: 'radio', name: 'version', value: v.version_id, checked: choice.version === v.version_id,
        onchange: () => { choice.version = v.version_id; remember(); sync(); }}),
      el('img', {src: '/img/pdf.png', alt: '', width: 24, height: 30}),
      el('span', {class: 'choice-text'}, el('strong', {}, label(v)), el('small', {}, v.filename + ' · ' + bytes(v.bytes) + ' · added ' + dayShort(v.added_at))),
      el('span', {class: 'choice-status'}, chip(FORMAT, v.format_status, v.format_status === 'approved' ? dayShort(v.format_reviewed_at) : null),
        v.format_status === 'approved' ? null : el('small', {class: 'warn'}, 'Not format-approved')))),
    hidden.length ? el('button', {type: 'button', class: 'btn-link', 'data-action': 'all-versions', onclick: e => { e.target.closest('fieldset').querySelectorAll('.choice').forEach(c => { c.hidden = false; }); e.target.remove(); }}, 'Show ' + plural(hidden.length, 'earlier version')) : null);
  const embargoList = el('fieldset', {class: 'choices', 'data-testid': 'embargo-choices'}, el('legend', {}, '2. Choose an embargo'),
    el('p', {class: 'hint'}, 'An embargo keeps the full text from public view for a period after the Graduate College releases it.'),
    policy.embargo_months.map(m => el('label', {class: 'choice', 'data-embargo': String(m)},
      el('input', {type: 'radio', name: 'embargo', value: String(m), checked: choice.embargo === String(m),
        onchange: () => { choice.embargo = String(m); remember(); sync(); }}),
      el('span', {class: 'choice-text'}, el('strong', {}, EMBARGO[m] ? EMBARGO[m][0] : m + ' months'), el('small', {}, EMBARGO[m] ? EMBARGO[m][1] : '')))));
  const reviewHint = el('span', {class: 'hint', 'data-testid': 'review-hint'});
  const reviewBtn = el('button', {type: 'button', class: 'btn btn-primary', 'data-action': 'review', onclick: () => showSummary()}, 'Review deposit');
  const chooseStep = el('div', {class: 'step-panel', 'data-step': 'choose'}, versionList, embargoList,
    el('div', {class: 'actions'}, reviewHint, reviewBtn));

  // Step 2: review and submit.
  const summary = el('dl', {class: 'summary', 'data-testid': 'summary'});
  const understood = el('input', {type: 'checkbox', name: 'final', 'data-testid': 'understood', onchange: () => sync()});
  const error = el('div', {class: 'alert alert-error', role: 'alert', hidden: true, 'data-testid': 'deposit-error'});
  const submitReason = el('p', {class: 'hint blocked', 'data-testid': 'submit-reason', hidden: !blocked}, blocked || '');
  const submitBtn = el('button', {type: 'button', class: 'btn btn-primary', 'data-action': 'submit', onclick: () => submit()}, 'Submit deposit');
  const backBtn = el('button', {type: 'button', class: 'btn btn-default', 'data-action': 'back', onclick: () => showChoose()}, 'Back');
  const reviewStep = el('div', {class: 'step-panel', 'data-step': 'review', hidden: true},
    el('h4', {}, '3. Review and submit'), summary,
    el('div', {class: 'final-note'}, el('strong', {}, 'A deposit is final.'), ' After you submit, neither the version nor the embargo can be changed, and a second deposit is not possible.'),
    el('label', {class: 'check'}, understood, ' I understand that this deposit is final.'),
    error, submitReason, el('div', {class: 'actions'}, backBtn, submitBtn));

  let stale = false;   // after stale_version only a reload helps; submitting again would fail the same way
  function sync() {
    const ready = !!choice.version && choice.embargo !== '';
    reviewBtn.disabled = !ready;
    reviewHint.textContent = ready ? '' : 'Choose a version and an embargo to continue.';
    submitBtn.disabled = !!blocked || stale || !understood.checked || submitBtn.classList.contains('is-busy');
    // After stale_version the page holds old data: the error stays, only Reload helps, and the reason says so.
    understood.disabled = stale; backBtn.disabled = stale || submitBtn.classList.contains('is-busy');
    if (stale) { submitReason.hidden = false; submitReason.textContent = 'This page is out of date. Reload it to see the current state before you deposit.'; }
    else if (!blocked) { submitReason.hidden = understood.checked; submitReason.textContent = understood.checked ? '' : 'Tick the box above to confirm that the deposit is final.'; }
  }
  function showSummary() {
    const v = versions.find(x => x.version_id === choice.version), m = Number(choice.embargo);
    summary.replaceChildren(
      row('Dissertation', v.document_title),
      row('Version', versionLabel(v) + ' · ' + v.filename + ' · added ' + stamp(v.added_at), 'summary-version'),
      row('Format review', chip(FORMAT, v.format_status, v.format_status === 'approved' ? dayShort(v.format_reviewed_at) : null)),
      row('SHA-256', el('code', {class: 'hash'}, v.sha256)),
      row('Embargo', EMBARGO[m] ? EMBARGO[m][0] : m + ' months', 'summary-embargo'),
      row('Deposit deadline', stamp(s.deposit.deadline)));
    error.hidden = true; understood.checked = false;
    chooseStep.hidden = true; reviewStep.hidden = false; sync();
    reviewStep.querySelector('h4').focus?.();
  }
  function showChoose() { if (stale) return; reviewStep.hidden = true; chooseStep.hidden = false; error.hidden = true; sync(); }
  async function submit() {
    if (submitBtn.disabled) return;
    error.hidden = true; submitBtn.classList.add('is-busy'); submitBtn.disabled = true; backBtn.disabled = true;
    try {
      await ctx.write('regalia.deposit.submit', {version_id: choice.version, embargo_months: Number(choice.embargo)});
      ctx.toast('Deposit received. Your receipt is below.');
      await ctx.navigate('/submission/view#deposit', {replace: true});
    } catch (e) {
      error.replaceChildren(el('strong', {}, 'Not deposited. '), ctx.explain(e));
      error.dataset.code = e.code || 'error'; error.hidden = false;
      if (e.code === 'stale_version') stale = true;
      if (e.code === 'stale_version') error.append(' ', el('button', {type: 'button', class: 'btn btn-default btn-sm', 'data-action': 'reload', onclick: () => ctx.navigate('/submission/view#deposit', {replace: true})}, 'Reload page'));
    } finally { submitBtn.classList.remove('is-busy'); sync(); }
  }

  sync();
  return el('section', {class: 'final-deposit', id: 'deposit', 'data-testid': 'final-deposit'}, el('h3', {}, 'Final Deposit'), el('hr'),
    record ? receipt(s) : [
      el('p', {'data-testid': 'deposit-status'}, s.deposit.open ? 'The deposit is open until ' + stamp(s.deposit.deadline) + '. Choose a version that passed format review and an embargo.' : 'Not open: ' + reason(s.deposit) + '. The deadline for ' + s.term.name + ' is ' + stamp(s.deposit.deadline) + '.'),
      blocked && !allowed ? el('div', {class: 'alert alert-warn', 'data-testid': 'deposit-banner'}, blocked) : null, versions.length ? [chooseStep, reviewStep] : null]);
}
