// The deposit receipt, shown in the Final Deposit section once a deposit exists: the record as regalia.status.get returns
// it. It has no action; a reload reads the same record again.
import {el, row, EMBARGO, dayShort, stamp, versionLabel} from '../lib.js';

export function receipt(s) {
  const r = s.deposit.record;
  const v = s.versions.find(x => x.version_id === r.version_id) || {number: r.version_number};
  const embargo = EMBARGO[r.embargo_months] ? EMBARGO[r.embargo_months][0] : r.embargo_months + ' months';
  return el('article', {class: 'card receipt', 'data-testid': 'receipt'},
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
      el('p', {class: 'final-note'}, 'A deposit is final: the version and the embargo cannot be changed. Write to ', s.university.office_email, ' if something here looks wrong.'));
}
