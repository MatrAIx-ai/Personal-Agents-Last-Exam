'use strict';
// The receipt PDF (lungelot.billing.receipt) [§3 Shared data "Documents"]: the receipt number, the issue time, the member,
// the masked card, the charges with their lines, the total and the home club's address, from the stored records only.
const zone = require('../zone.cjs');
const money = require('../money.cjs');
const {fail} = require('../errors.cjs');
const pdf = require('./pdf.cjs');

const KIND_LABELS = {dues:'Monthly dues', freeze_fee:'Freeze fee', annual_fee:'Annual fee', upgrade:'Plan upgrade, prorated',
  addon:'Household add-on, prorated', freeze_end:'Freeze ended early, prorated dues'};
const find = (list, key, id) => (list || []).find(r => r[key] === id) || null;
const cardLabel = card => (card.brand === 'debit' ? 'Debit' : 'Credit') + ' card ending ' + card.last4;
const when = t => zone.longDate(t) + ', ' + zone.clock(t) + ' ' + zone.abbr(t);

function receipt(data, receiptId) {
  const r = find(data.receipts, 'receipt_id', receiptId);
  if (!r) fail('not_found', 'There is no receipt ' + receiptId + '.');
  const pay = find(data.payments, 'payment_id', r.payment_id);
  if (!pay) throw new Error('Receipt ' + receiptId + ' names no stored payment');
  const card = find(data.cards, 'method_id', pay.method_id), p = data.profile, home = find(data.clubs, 'club_id', p.home_club_id);
  const blocks = [
    {type:'title', text:'Lungelot payment receipt'},
    {type:'small', text:'Receipt number ' + r.number},
    {type:'rule'},
    {type:'row', left:'Issued', right:when(r.issued_at)},
    {type:'row', left:'Member', right:p.name + ' (' + p.member_id + ')'},
    {type:'row', left:'Paid with', right:card ? cardLabel(card) : pay.method_id},
    {type:'row', left:'Payment', right:pay.payment_id + ', ' + when(pay.at)},
    {type:'heading', text:'Charges'}
  ];
  for (const id of r.charge_ids) {
    const c = find(data.charges, 'charge_id', id);
    if (!c) throw new Error('Receipt ' + receiptId + ' names no stored charge ' + id);
    blocks.push({type:'row', bold:true, left:(KIND_LABELS[c.kind] || c.kind) + ', ' + zone.longDate(c.date), right:money.format(c.amount_cents)});
    for (const line of c.lines) blocks.push({type:'row', left:'    ' + line.label, right:money.format(line.cents)});
    blocks.push({type:'small', text:'Charge ' + c.charge_id});
  }
  blocks.push(
    {type:'rule'},
    {type:'row', bold:true, left:'Total paid', right:money.format(pay.amount_cents)},
    {type:'heading', text:'Home club'},
    {type:'text', text:home ? home.name + ', ' + home.address.line1 + ', ' + home.address.city + ', ' + home.address.region + ' ' +
      home.address.postal + (home.phone ? ', ' + home.phone : '') : p.home_club_id},
    {type:'space', size:10},
    {type:'small', text:'Lungelot member portal. Keep this receipt for your records.'}
  );
  const bytes = pdf.render({title:'Lungelot receipt ' + r.number, created:r.issued_at, blocks});
  return pdf.fileOf('receipt-' + r.receipt_id + '.pdf', 'application/pdf', bytes);
}

module.exports = {receipt};
