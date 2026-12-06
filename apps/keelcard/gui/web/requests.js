import { box, el, p, input, field, panel, human, chip, date, money } from './ui.js';

export function merchantName(s, id) {
  return s.controls.merchants.find(row => row.merchant_id === id)?.name ||
    s.transactions.find(row => row.merchant_id === id)?.merchant_name || 'Linked merchant';
}

function verifyRequest(s, r) {
  const code = input({ required: true, inputmode: 'numeric', pattern: '[0-9]{6}', maxlength: 6, autocomplete: 'one-time-code' });
  s.openForm({ title: 'Verify change', content: field('6-digit email code', code), submit: 'Confirm code',
    prepare: () => ['controls.confirm_change', { change_request_id: r.change_request_id, code: code.value }],
    success: result => ({
      applied: 'Change approved and applied.',
      code_rejected: 'Incorrect code. ' + result.attempts_remaining + ' attempts remaining.',
      attempts_exhausted: 'No attempts remain. Open a new request to try again.',
      code_expired: 'The code expired. Open a new request to try again.'
    })[result.outcome] });
}

export function requestsPanel(s, requests) {
  return panel('Change requests', !requests.length ? p('No change requests yet.') : requests.slice().reverse().map(r => {
    const status = r.effective_status;
    const pending = ['pending_verification', 'pending_owner'].includes(status);
    const target = r.merchant_id ? merchantName(s, r.merchant_id) : r.category ? human(r.category) :
      r.alert ? human(r.alert) : r.to_cents != null ? money(r.to_cents) : '';
    const title = human(r.field) + (target ? ' · ' + target : '');
    return box('request', box('between', el('strong', {}, title), chip(status)), p('Requested ' + date(r.created_at)),
      pending && p(status === 'pending_owner' ? 'Only the account owner can approve this request.' :
        (r.max_attempts - r.attempts_used) + ' attempts remaining. Check the owner’s email for the verification code.'),
      pending && p('Expires ' + date(r.expires_at)),
      pending && box('actions', status === 'pending_verification' && s.action('controls.confirm_change', 'Enter code', () => verifyRequest(s, r)),
        s.confirm('controls.cancel_request', 'Cancel request', { change_request_id: r.change_request_id }, 'Cancel this pending change?',
          result => result.request_status === 'expired' ? 'The request expired.' : 'Request cancelled.')));
  }));
}
