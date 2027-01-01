'use strict';
// Writes examples/notices.json: one notice of each of the eight types, built by
// running the core traces on the smoke fixture, each checked against Mail's wire
// schema. Usage: node scripts/notice-examples.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const {fixture} = require('../tests/harness.cjs');
const {jpeg, event, EVENTS} = require('../tests/support.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {TYPES} = require('../src/notices.cjs');
const root = path.resolve(__dirname, '..'), target = path.join(root, 'examples/notices.json');
const wire = compile(require('../schemas/router-message.schema.json'), path.join(root, 'schemas'));

function build() {
  const picked = new Map();
  const take = (f, producedBy) => {
    for (const n of f.call('merrowby.outbound').notices) {
      const type = f.data.notices.find(x => x.id === n.id).type;
      if (!picked.has(type)) picked.set(type, {type, produced_by:producedBy, notice:n});
    }
  };
  const f = fixture();
  f.call('merrowby.application.update', {id:'ap-2', patch:{service:'routine', return_delivery:'standard'}});
  f.call('merrowby.application.submit', {id:'ap-2', card_id:'card-1', confirm_fee_cents:16000, acknowledge_cancellation:true});
  take(f, 'merrowby.application.submit');
  f.call('merrowby.application.upgrade', {id:'ap-2', expedite:true, fast_return:true, card_id:'card-1', confirm_fee_cents:8687});
  take(f, 'merrowby.application.upgrade');
  f.event(EVENTS['evt-cr-1']);
  take(f, 'merrowby.agency.correction_requested');
  f.at('2027-03-12T09:00:00-06:00');
  f.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('retake.jpg')});
  f.event(EVENTS['evt-ap-1']);
  take(f, 'merrowby.agency.status_changed');
  f.event(EVENTS['evt-dm-1']);
  take(f, 'merrowby.agency.documents_mailed');
  f.event(EVENTS['evt-su-1']);
  f.event(event('evt-ret', '2027-04-02T16:00:00-05:00', 'merrowby.carrier.shipment_updated',
    {document_kind:'card', status:'returned_to_agency', scanned_at:'2027-04-02T10:00:00-05:00', location:'Corvane'}));
  take(f, 'merrowby.carrier.shipment_updated');
  f.event(event('evt-sr', '2027-04-05T07:00:00-05:00', 'merrowby.office.slots_released', {office_id:'of-2', slots:[{starts_at:'2027-04-09T09:00:00-05:00', minutes:30}]}));
  f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-15', destination_country:'Mexico', visa_needed:false});
  take(f, 'merrowby.appointment.book');
  f.call('merrowby.document.report', {document_id:'doc-e1', kind:'stolen', missing_on:'2027-04-04', place:'Corvane bus station', confirm_permanent:true});
  take(f, 'merrowby.document.report');
  const notices = TYPES.map(type => picked.get(type));
  if (notices.some(n => !n || !wire(n.notice))) throw Error('A notice type is missing or does not match Mail\'s wire schema.');
  return {note:'One notice of each type, built by scripts/notice-examples.cjs from the core traces on the smoke fixture. Each notice is valid against Mail\'s wire schema, schemas/router-message.schema.json.', notices};
}
function write(check) {
  const out = JSON.stringify(build(), null, 2) + '\n';
  if (check) return fs.existsSync(target) && fs.readFileSync(target, 'utf8') === out ? [] : ['examples/notices.json'];
  fs.writeFileSync(target, out);
  return [];
}
module.exports = {write, build};
if (require.main === module) {
  const drift = write(process.argv.includes('--check'));
  if (drift.length) { console.error('Notice example drift: ' + drift.join(', ')); process.exitCode = 1; }
}
