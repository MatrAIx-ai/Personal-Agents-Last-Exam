// Status view (/status): the defense result, the deposit deadline and every dissertation version with its format
// review status, read from regalia.status.get, regalia.documents.list and regalia.submissions.list.
import {el, chip, RESULT, FORMAT, MODE, dayLong, dayShort, stamp, localDate, daysBetween, plural, bytes, versionLabel, docLabel, programLine, readable} from '../lib.js';

export default async function statusPage(ctx) {
  const [s, formats] = await ctx.read([['regalia.status.get'], ['regalia.submissions.list', {kind: 'format'}]]);
  ctx.status = s;
  const versions = s.versions.filter(v => v.document_kind === 'dissertation').sort((a, b) => a.document_id === b.document_id ? b.number - a.number : (a.document_id < b.document_id ? -1 : 1));
  const label = docLabel(versions), titles = [...new Set(versions.map(v => v.document_title))];
  const submissionsByVersion = new Map(formats.items.map(x => [x.version_id, x]));
  const d = s.defense, record = s.deposit.record;
  const left = daysBetween(s.today, localDate(s.deposit.deadline));

  const defenseCard = el('section', {class: 'card', 'data-testid': 'defense'}, el('h2', {}, 'Defense'),
    d ? el('div', {class: 'facts'},
      fact('Date', dayLong(d.start)), fact('Place', d.room + ' · ' + (MODE[d.mode] || d.mode)),
      fact('Result', d.result ? chip(RESULT, d.result) : el('span', {class: 'muted'}, d.status === 'cancelled' ? 'Cancelled' : 'Not recorded yet'), 'defense-result'),
      d.result_at ? fact('Recorded', stamp(d.result_at)) : null)
      : el('p', {class: 'muted'}, 'No defense has been requested yet.'));

  const depositCard = el('section', {class: 'card deposit-card ' + (record ? 'is-done' : s.deposit.open ? 'is-open' : 'is-closed'), 'data-testid': 'deposit-state'},
    el('h2', {}, 'Final deposit'),
    el('div', {class: 'facts'},
      fact('Deadline', stamp(s.deposit.deadline), 'deposit-deadline'),
      fact('Status', record ? 'Deposited on ' + stamp(record.created_at)
        : s.deposit.open ? 'Open · ' + (left > 0 ? plural(left, 'day') + ' left' : left === 0 ? 'closes today' : 'closed')
          : 'Not open · ' + reason(s.deposit), 'deposit-status')),
    el('div', {class: 'card-actions'}, record
      ? el('a', {href: '/receipt', 'data-link': true, class: 'btn btn-primary', 'data-action': 'open-receipt'}, 'View your receipt')
      : el('a', {href: '/deposit', 'data-link': true, class: 'btn ' + (s.deposit.open ? 'btn-primary' : 'btn-secondary'), 'data-action': 'open-deposit'},
        s.deposit.open ? 'Start your deposit' : 'See deposit options')));

  const rows = versions.map(v => {
    const sub = submissionsByVersion.get(v.version_id), deposited = record && record.version_id === v.version_id;
    return el('tr', {'data-version': v.version_id},
      el('td', {}, el('div', {class: 'file'}, el('img', {src: '/img/pdf.png', alt: '', width: 20, height: 25}),
        el('div', {}, el('strong', {}, label(v)), el('small', {}, v.filename + ' · ' + bytes(v.bytes))))),
      el('td', {class: 'nowrap'}, dayShort(v.added_at)),
      el('td', {}, chip(FORMAT, v.format_status), deposited ? el('span', {class: 'chip chip-ink'}, 'Deposited') : null),
      el('td', {class: 'review-note'}, v.format_status === 'approved' ? 'Approved ' + dayShort(v.format_reviewed_at)
        : v.format_status === 'changes_required' ? el('div', {}, 'Returned ' + dayShort(v.format_reviewed_at), el('ul', {class: 'changes'}, v.format_changes.map(c => el('li', {}, c))))
          : v.format_status === 'in_review' ? 'Submitted ' + (sub ? dayShort(sub.created_at) : '') : el('span', {class: 'muted'}, '—')));
  });
  const table = el('section', {class: 'card', 'data-testid': 'versions'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Dissertation versions'),
      el('p', {class: 'muted'}, plural(versions.length, 'version') + ' of ' + titles.map(t => '“' + t + '”').join(' and ') + '. Only a version that passed format review on its own can be deposited.')),
    el('table', {class: 'table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Version'), el('th', {}, 'Added'), el('th', {}, 'Format review'), el('th', {}, 'Reviewer notes'))),
      el('tbody', {}, rows)));

  return {title: 'Submission status', node: el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('h1', {}, 'Submission status'),
      el('p', {class: 'lead'}, s.account.name + ' · ' + programLine(s.account) + ' · Today is ' + dayLong(s.now))),
    el('div', {class: 'grid-2'}, defenseCard, depositCard), table)};
}

function fact(label, value, testid) { return el('div', {class: 'fact', 'data-testid': testid || false}, el('span', {class: 'fact-label'}, label), el('span', {class: 'fact-value'}, value)); }
export function reason(deposit) {
  if (deposit.reason === 'no_pass') return 'it opens after a passing defense result';
  if (deposit.reason === 'deadline_passed') return 'the deadline has passed';
  if (deposit.reason === 'already_deposited') return 'already deposited';
  return readable(deposit.message);
}
