import {read, write, can} from './api.js';
import {el, icon, link, notice, badge, merchantIcon, emptyState, backBand, dialog} from './ui.js';
import {money, plural, readableText, DISPUTE_STATES, REASON_NAMES} from './format.js';

export async function disputesPage(ctx) {
  const {clock, query} = ctx;
  const state = DISPUTE_STATES[query.get('state')] ? query.get('state') : '';
  const items = (await read('disputes.list', state ? {state} : {})).items.slice().reverse();
  const node = el('section', {class: 'page'},
    el('div', {class: 'row-between page-head'}, el('h1', {class: 'page-title'}, 'Disputes'),
      el('label', {class: 'field inline'}, el('span', {}, 'Status'), el('select', {name: 'state', onchange: e => ctx.navigate('/disputes' + (e.target.value ? '?state=' + e.target.value : ''))},
        el('option', {value: ''}, 'All disputes'), Object.entries(DISPUTE_STATES).map(([k, [label]]) => el('option', {value: k, selected: k === state ? true : null}, label))))),
    el('p', {class: 'small muted'}, 'To dispute a charge, open it in ', link('/activity', 'Activity'), ' and choose Report a problem.'),
    el('section', {class: 'card'},
      el('p', {class: 'small muted', 'data-count': items.length}, plural(items.length, 'dispute') + '.'),
      items.length ? el('table', {class: 'tx-table'}, el('caption', {class: 'sr-only'}, 'Disputes'),
        el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'Opened'), el('th', {scope: 'col'}, 'Charge and problem'), el('th', {scope: 'col'}, 'Status'), el('th', {scope: 'col', class: 'amount'}, 'Disputed'))),
        el('tbody', {}, items.map(d => el('tr', {'data-dispute': d.id},
          el('td', {class: 'when', 'data-label': 'Opened'}, clock.date(d.opened_at)),
          el('td', {class: 'what'}, el('span', {class: 'who'}, merchantIcon({kind: 'purchase', merchant: d.merchant}), el('span', {class: 'who-text'}, link('/disputes/' + encodeURIComponent(d.id), d.merchant), el('span', {class: 'sub'}, REASON_NAMES[d.reason] + ' · charge of ' + money(d.purchase_amount))))),
          el('td', {'data-label': 'Status'}, badge(DISPUTE_STATES[d.state][0], DISPUTE_STATES[d.state][1])),
          el('td', {class: 'amount', 'data-label': 'Disputed'}, money(d.amount)))))) : emptyState('shield', state ? 'No disputes with this status.' : 'You have no disputes.')));
  return {title: 'Disputes', band: null, node};
}

function historyLine(clock, h, first) {
  const who = h.actor === 'agent' ? 'You' : 'Brindle Card';
  const what = first ? 'opened the dispute' : h.status === 'withdrawn' ? 'withdrew the dispute' : h.status === 'open' ? 'updated the dispute' : 'ended the dispute: ' + DISPUTE_STATES[h.status][0].toLowerCase();
  return el('li', {}, el('span', {class: 'strong'}, who + ' ' + what), el('span', {class: 'muted small block'}, clock.dateTime(h.at)),
    h.note ? el('span', {class: 'block'}, readableText(h.note)) : null,
    h.credit_id ? el('span', {class: 'block small'}, link('/activity/' + encodeURIComponent(h.credit_id), 'Temporary credit added')) : null,
    h.reversal_id ? el('span', {class: 'block small'}, link('/activity/' + encodeURIComponent(h.reversal_id), 'Temporary credit taken back')) : null);
}

export async function disputePage(ctx) {
  const {clock} = ctx, id = ctx.params[0];
  let d;
  try { d = (await read('disputes.get', {id})).dispute; }
  catch (e) { if (e.code !== 'not_found') throw e; }
  if (!d) return {title: 'Dispute not found', band: backBand('/disputes', 'Dispute not found'), node: el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Dispute not found. '), 'No dispute has this ID. ', link('/disputes', 'Go to disputes')))};
  const [label, tone] = DISPUTE_STATES[d.state];
  const held = d.state === 'resolved_for_me' ? ['Credit you keep', money(d.outstanding)] : ['Temporary credit on your account', d.outstanding > 0 ? money(d.outstanding) : 'None now'];
  const rows = [
    ['Status', badge(label, tone)], ['Problem', REASON_NAMES[d.reason]], ['Your note', d.note],
    ['Charge', link('/activity/' + encodeURIComponent(d.transaction_id), d.merchant + ', ' + money(d.purchase_amount))],
    ['Opened on', clock.dateTime(d.opened_at)], held,
    d.withdrawn_at ? ['Withdrawn on', clock.dateTime(d.withdrawn_at)] : null,
    d.ended_at ? ['Ended on', clock.dateTime(d.ended_at)] : null,
  ].filter(Boolean);
  const kept = el('div', {class: 'form-message', 'aria-live': 'polite'});
  const withdraw = d.state === 'open' && can('disputes.withdraw') ? el('button', {type: 'button', class: 'button danger', onclick: async () => {
    kept.replaceChildren();
    const done = await dialog({title: 'Withdraw this dispute?', submitLabel: 'Withdraw dispute', backLabel: 'Keep dispute', danger: true,
      body: el('div', {}, el('p', {}, 'The dispute of ' + money(d.amount) + ' about ' + d.merchant + ' ends. You cannot change a dispute: withdraw it and report the problem again.'),
        d.outstanding > 0 ? el('p', {class: 'small muted'}, 'The temporary credit of ' + money(d.outstanding) + ' stays until Brindle Card takes it back.') : null,
        el('label', {class: 'field'}, el('span', {}, 'Reason (optional)'), el('textarea', {name: 'note', rows: 3, maxlength: 2000}))),
      submit: async form => {
        const now = await read('account.get'), note = String(form.get('note') || '').trim();
        return write('disputes.withdraw', note ? {id: d.id, note} : {id: d.id}, now.version);
      }});
    if (done) ctx.navigate(location.pathname, 'Dispute withdrawn.', true);
    else kept.replaceChildren(notice('info', 'Closed. Nothing was changed from this page.'));
  }}, 'Withdraw dispute') : null;
  const node = el('section', {class: 'page detail-page'},
    ctx.flash ? notice('success', ctx.flash) : null,
    el('div', {class: 'detail-panel'},
      el('div', {class: 'detail-top'},
        el('div', {class: 'detail-amount'}, el('div', {class: 'big-amount'}, money(d.amount)), el('div', {class: 'muted small'}, 'Amount disputed')),
        el('div', {class: 'detail-when'}, el('span', {class: 'round-icon'}, icon('calendar')), el('div', {}, el('div', {}, clock.date(d.opened_at)), el('div', {class: 'muted small'}, 'Opened'))),
        el('div', {class: 'detail-who'}, merchantIcon({kind: 'purchase', merchant: d.merchant}, 'lg'), el('div', {}, el('div', {class: 'strong'}, d.merchant), el('div', {class: 'muted small'}, 'Charge of ' + money(d.purchase_amount))))),
      el('dl', {class: 'detail-list'}, rows.map(([k, v]) => el('div', {class: 'detail-row'}, el('dt', {}, k), el('dd', {}, v)))),
      el('section', {class: 'detail-section'}, el('h2', {}, 'History'), el('ul', {class: 'timeline'}, d.history.map((h, i) => historyLine(clock, h, i === 0)))),
      kept, el('div', {class: 'detail-actions'}, withdraw)));
  return {title: 'Dispute details', band: backBand('/disputes', 'Dispute details'), node};
}
