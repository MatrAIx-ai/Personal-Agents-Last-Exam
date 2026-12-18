// Receipt view (/receipt): the deposit record as regalia.status.get returns it. Before a deposit it says so and links
// to the status view. It has no action; a reload reads the same record again.
import {el, EMBARGO, dayShort, stamp, versionLabel} from '../lib.js';

export default async function receiptPage(ctx) {
  const [s] = await ctx.read([['regalia.status.get']]);
  ctx.status = s;
  const r = s.deposit.record;
  if (!r) {
    return {title: 'Receipt', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Deposit receipt')),
      el('div', {class: 'card empty', 'data-testid': 'no-receipt'}, el('h2', {}, 'No receipt yet'),
        el('p', {}, 'You have not deposited your dissertation, so there is no receipt. The receipt appears here as soon as a deposit is accepted.'),
        el('a', {href: '/status', 'data-link': true, class: 'btn btn-primary', 'data-action': 'to-status'}, 'Go to submission status')))};
  }
  const v = s.versions.find(x => x.version_id === r.version_id) || {number: r.version_number};
  const embargo = EMBARGO[r.embargo_months] ? EMBARGO[r.embargo_months][0] : r.embargo_months + ' months';
  return {title: 'Receipt', node: el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('h1', {}, 'Deposit receipt'),
      el('p', {class: 'lead'}, 'Keep this receipt. The Graduate College uses the deposit ID and the file fingerprint (SHA-256) to identify the exact file you deposited.')),
    el('article', {class: 'card receipt', 'data-testid': 'receipt'},
      el('header', {class: 'receipt-head'}, el('img', {src: '/img/crest.png', alt: '', width: 48, height: 55}),
        el('div', {}, el('strong', {}, s.university.graduate_office), el('span', {}, 'Dissertation deposit confirmation')),
        el('span', {class: 'chip chip-green', 'data-status': 'deposited'}, 'Deposited')),
      el('dl', {class: 'summary'},
        row('Deposit ID', r.id, 'receipt-id'),
        row('Student', s.account.name + ' · ' + s.account.program),
        row('Dissertation', v.document_title || ''),
        row('Version', versionLabel(v) + (v.filename ? ' · ' + v.filename : ''), 'receipt-version'),
        row('SHA-256', el('code', {class: 'hash'}, r.sha256), 'receipt-sha'),
        row('Embargo', embargo, 'receipt-embargo'),
        row('Deposited', stamp(r.created_at), 'receipt-time'),
        row('Defense', s.defense && s.defense.result_at ? 'Result recorded ' + dayShort(s.defense.result_at) : '')),
      el('p', {class: 'final-note'}, 'A deposit is final: the version and the embargo cannot be changed. Write to ', s.university.office_email, ' if something here looks wrong.')))};
}
function row(label, value, testid) { return el('div', {class: 'summary-row', 'data-testid': testid || false}, el('dt', {}, label), el('dd', {}, value)); }
