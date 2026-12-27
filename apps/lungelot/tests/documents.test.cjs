'use strict';
// Item 17: the agreement and receipt PDFs and the PT session export [§3 Shared data "Documents", §3 Calendar].
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {agreement} = require('../src/documents/agreement.cjs');
const {receipt} = require('../src/documents/receipt.cjs');
const {ics} = require('../src/documents/ics.cjs');

const RIVERSIDE = {club_id:'club-riverside', name:'Riverside', address:{line1:'1140 Larkspur Avenue', city:'Kestrel Falls', region:'CO', postal:'80000'}, phone:'555-0110'};
// Records in their stored shapes, only the fields the three documents read.
const DATA = {
  profile:{person_id:'person-nadia', member_id:'mbr-nadia', name:'Nadia Brennan', email:'nadia.brennan@mail.example', phone:'555-0123',
    birth_date:'1990-04-02', home_club_id:'club-riverside', time_zone:'America/Denver'},
  agreement:{agreement_id:'agr-nadia', signed_on:'2024-09-05', member_since:'2024-09-05', enrollment:{fee_cents:2900, paid_on:'2024-09-05'},
    terms:{billing_day:5, annual_fee_cents:4500, annual_fee_date:'02-01', price_notice_days:30,
      freeze:{min_cycles:1, max_cycles:3, yearly_cap_cycles:3, lead_days:10, fee_cents:1000, medical_waiver:true, note_max_bytes:262144, note_max_count:3,
        note_mime_types:['application/pdf', 'image/png', 'image/jpeg']},
      past_due_grace_days:10, guests:{min_age:18, window_days:30},
      household:{max_addons:3, adult_min_age:18, teen_min_age:14, teen_max_age:17, teen_hours:{from:'06:00', to:'20:00'}},
      pt:{cancel_hours:24, book_min_hours:2, book_max_days:30, session_minutes:60}},
    cancellation:{method:'online', notice_days:30, clause:'Notice may be given online, by mail or at any club.', club_id:'club-riverside'},
    promotion:{promotion_id:'promo-allclubs-2799', plan_id:'all_clubs', monthly_cents:2799, from:'2025-03-12', through:'2026-12-31', lost_on:null, ended_on:null},
    text_ids:['agreement:billing', 'agreement:conduct']},
  plans:[{plan_id:'home_club', name:'Home Club', clubs:'home', passes_per_cycle:0, addons_allowed:false, description:'One club.'},
    {plan_id:'all_clubs', name:'All Clubs', clubs:'all', passes_per_cycle:4, addons_allowed:true, description:'Every club.'}],
  price_book:[{price_id:'price-home_club-20240101', plan_id:'home_club', monthly_cents:1999, effective_from:'2024-01-01', notice_id:null},
    {price_id:'price-all_clubs-20240101', plan_id:'all_clubs', monthly_cents:3099, effective_from:'2024-01-01', notice_id:null},
    {price_id:'price-all_clubs-20260101', plan_id:'all_clubs', monthly_cents:3299, effective_from:'2026-01-01', notice_id:'pcn-allclubs-2026'},
    {price_id:'price-addon-20240101', plan_id:'addon', monthly_cents:1499, effective_from:'2024-01-01', notice_id:null}],
  clubs:[RIVERSIDE],
  cards:[{method_id:'pm-mc-8812', brand:'credit', last4:'8812', expires:'2028-03', is_default:true, declines:false, added_on:'2024-09-05'}],
  charges:[{charge_id:'chg-20261105', kind:'dues', date:'2026-11-05', amount_cents:5797, state:'paid', declined_since:null, payment_ids:['pay-20261105'],
    receipt_id:'rcp-20261105', posted_at:'2026-11-05T03:00:00-07:00', lines:[{code:'promotion', label:'All Clubs (promotion)', member_id:'mbr-nadia', cents:2799},
      {code:'addon', label:'Add-on: Owen', member_id:'mbr-owen', cents:1499}, {code:'addon', label:'Add-on: Isla', member_id:'mbr-isla', cents:1499}],
    attempts:[{attempt:1, at:'2026-11-05T03:00:00-07:00', outcome:'paid', method_id:'pm-mc-8812', event_id:'seed-evt-1', request_id:null}]}],
  payments:[{payment_id:'pay-20261105', at:'2026-11-05T03:00:00-07:00', method_id:'pm-mc-8812', amount_cents:5797, charge_ids:['chg-20261105'],
    kind:'posting', request_id:null, event_id:'seed-evt-1'}],
  receipts:[{receipt_id:'rcp-20261105', payment_id:'pay-20261105', charge_ids:['chg-20261105'], issued_at:'2026-11-05T03:00:00-07:00', number:'RCP-20261105'}],
  trainers:[{trainer_id:'trn-marisol', name:'Marisol Vega', club_id:'club-riverside'}],
  pt_sessions:[{session_id:'pts-nadia-20261124', package_id:'ptp-nadia-20260820', trainer_id:'trn-marisol', club_id:'club-riverside',
    start:'2026-11-24T18:00:00-07:00', end:'2026-11-24T19:00:00-07:00', state:'booked', booked_at:'2026-11-10T12:00:00-07:00', changed_at:null,
    cancelled_at:null, cancel_reason:null, ics_sequence:0, note:null}]
};
const TEXTS = {'agreement:billing':'Dues are collected in advance each month.', 'agreement:conduct':'Members respect staff, other members and the equipment.'};
const bytesOf = file => Buffer.from(file.base64, 'base64');
// Core's and Files' PDF check (runtime/core/assets.cjs): the header at the start, %%EOF in the last 1024 bytes.
const pdfOk = b => b.length >= 20 && /^%PDF-[12]\.[0-9]/.test(b.toString('ascii', 0, 8)) && /%%EOF\s*$/.test(b.toString('ascii', Math.max(0, b.length - 1024)));
// Every xref offset points at its object, and startxref at the table.
function xrefOk(b) {
  const s = b.toString('latin1'), start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(s)[1]);
  const rows = s.slice(start).split('\n').slice(2).filter(r => / 00000 n $/.test(r));
  return s.startsWith('xref\n', start) && rows.length > 0 && rows.every((r, i) => s.startsWith((i + 1) + ' 0 obj\n', Number(r.slice(0, 10))));
}

test('agreement and receipt PDFs pass the format check, stay small and repeat byte for byte; the .ics is one UTC VEVENT', () => {
  const text = key => TEXTS[key] || null;
  const docs = [[agreement(DATA, text), agreement(DATA, text), 'agreement-agr-nadia.pdf', 100 * 1024],
    [receipt(DATA, 'rcp-20261105'), receipt(DATA, 'rcp-20261105'), 'receipt-rcp-20261105.pdf', 20 * 1024]];
  for (const [file, again, name, limit] of docs) {
    const b = bytesOf(file);
    assert.equal(file.filename, name);
    assert.equal(file.mime_type, 'application/pdf');
    assert.equal(b.toString('latin1', 0, 15), '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    assert.ok(b.toString('ascii').endsWith('%%EOF\n'));
    assert.ok(pdfOk(b) && xrefOk(b), name + ' is a well-formed PDF');
    assert.ok(b.length < limit, name + ' is ' + b.length + ' bytes');
    assert.equal(file.sha256, crypto.createHash('sha256').update(b).digest('hex'));
    assert.equal(Buffer.from(file.base64, 'base64').toString('base64'), file.base64);
    assert.deepEqual(again, file);
  }
  const agr = bytesOf(docs[0][0]).toString('latin1'), rcp = bytesOf(docs[1][0]).toString('latin1');
  assert.match(agr, /\/CreationDate \(D:20240905000000-06'00'\)/);
  assert.ok(agr.includes('(Members respect staff, other members and the equipment.)') && agr.includes('(Signed online by Nadia Brennan on September 5, 2024.)'));
  assert.ok(rcp.includes('(Receipt number RCP-20261105)') && rcp.includes('(Credit card ending 8812)') && rcp.includes('($57.97)'));

  const out = ics(DATA, 'pts-nadia-20261124');
  assert.equal(out.text, ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lungelot//Member Portal//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:pts-nadia-20261124@lungelot.example', 'DTSTAMP:20261110T190000Z', 'DTSTART:20261125T010000Z', 'DTEND:20261125T020000Z',
    'SUMMARY:Personal training with Marisol Vega', 'LOCATION:Lungelot Riverside', 'SEQUENCE:0', 'STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'));
  assert.deepEqual([out.file.filename, out.file.mime_type, bytesOf(out.file).toString('utf8')], ['pts-nadia-20261124.ics', 'text/calendar', out.text]);
  assert.equal(out.text.match(/BEGIN:VEVENT/g).length, 1);
  assert.doesNotMatch(out.text, /DESCRIPTION|TZID/);
  const cancelled = structuredClone(DATA);
  Object.assign(cancelled.pt_sessions[0], {state:'cancelled_by_trainer', changed_at:'2026-11-23T19:40:00-07:00', ics_sequence:1});
  assert.match(ics(cancelled, 'pts-nadia-20261124').text, /\r\nDTSTAMP:20261124T024000Z\r\n[^]*\r\nSEQUENCE:1\r\nSTATUS:CANCELLED\r\n/);
});
