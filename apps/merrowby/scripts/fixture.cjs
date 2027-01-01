'use strict';
// Writes the smoke fixture: one account in America/Chicago with two books, two
// applications (a discarded draft and the open draft ap-2 with its photo), the
// Chicago office of-2 and three released slots. The core traces of the
// proposal start from it on 3 March 2027 at 09:00.
// Usage: node scripts/fixture.cjs [--check]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const media = require('./media.cjs');
const portraits = require('./portraits.cjs');
const {RULES, OFFICES} = require('./published.cjs');
const root = path.resolve(__dirname, '..');
const tools = require('../tools.json');

const ACCOUNT = 'merrowby-ada', PERSON = 'person-ada', NAME = 'Ada Linden';
const ADDRESS = {line1:'418 Quillfeather Lane', line2:null, city:'Corvane', state:'IL', postal_code:'60917', country:'US'};
const seedEntry = (at, fields = ['created']) => ({at, operation:'seed', cause:'seed', fields});
const assetId = (objectId, filename, sha) => 'att-' + crypto.createHash('sha256')
  .update(JSON.stringify(['merrowby', ACCOUNT, 'application', objectId, filename, sha])).digest('hex').slice(0, 40);

function build() {
  const photo = portraits.forApplicant('fixture'), photoFile = media.file('photo-ap-2.jpg', 'image/jpeg', photo.bytes);
  const photoMeta = {filename:photoFile.filename, mime_type:'image/jpeg', size:photo.bytes.length, sha256:photoFile.sha256,
    asset_id:assetId('ap-2', photoFile.filename, photoFile.sha256), added_at:'2027-03-01T21:38:00-06:00', cause:'seed'};
  const draft = (id, over) => ({id, channel:'online', product:'book', service:'routine', return_delivery:'standard', name_to_print:NAME,
    mailing_address:{...ADDRESS}, declarations:{passport_in_hand:null, passport_undamaged:null, lives_in_home_country:null}, departure_on:null,
    visa_needed:false, renews:{book:'doc-1', card:null}, status:'draft', status_history:[], created_at:'', saved_at:'', submitted_at:null, fee_lines:[],
    payments:[], corrections:[], photos:[], name_documents:[], shipments:[], remail_requests:[], cancelled_document_ids:[], superseded_by:null, office:null,
    history:[], ...over});
  const seed = {
    account_id:ACCOUNT, owner_person_id:PERSON,
    account:{full_name:NAME, date_of_birth:'1988-07-14', time_zone:'America/Chicago', mailing_address:{...ADDRESS}, contact_email:'ada.linden@post.example',
      cards:[{id:'card-1', label:'Visa', masked_number:'9*** **** **** 4821', expires:'2028-09'},
        {id:'card-2', label:'Mastercard', masked_number:'9*** **** **** 1177', expires:'2026-11'}],
      synthetic:true, history:[seedEntry('2025-01-06T10:00:00-06:00')]},
    rules:RULES,
    documents:[
      {id:'doc-1', kind:'book', number_last4:'5310', printed_name:NAME, issued_on:'2017-05-14', expires_on:'2027-05-13', status:'issued',
        source:{kind:'held', application_id:null}, cancelled_at:null, cancelled_by:null, report_id:null, history:[seedEntry('2017-05-14T12:00:00-05:00')]},
      {id:'doc-2', kind:'book', number_last4:'0942', printed_name:NAME, issued_on:'2007-05-20', expires_on:'2017-05-19', status:'issued',
        source:{kind:'held', application_id:null}, cancelled_at:null, cancelled_by:null, report_id:null, history:[seedEntry('2007-05-20T12:00:00-05:00')]}
    ],
    applications:[
      draft('ap-1', {status:'discarded', created_at:'2026-11-02T19:10:00-06:00', saved_at:'2026-11-02T19:10:00-06:00',
        status_history:[{status:'draft', at:'2026-11-02T19:10:00-06:00', cause:'seed'}, {status:'discarded', at:'2026-11-04T08:00:00-06:00', cause:'seed'}],
        history:[seedEntry('2026-11-02T19:10:00-06:00'), seedEntry('2026-11-04T08:00:00-06:00', ['status'])]}),
      draft('ap-2', {product:'both', service:'expedited', return_delivery:'fast',
        declarations:{passport_in_hand:true, passport_undamaged:true, lives_in_home_country:true}, created_at:'2027-02-27T20:15:00-06:00',
        saved_at:'2027-03-01T21:40:00-06:00', status_history:[{status:'draft', at:'2027-02-27T20:15:00-06:00', cause:'seed'}], photos:[photoMeta],
        history:[seedEntry('2027-02-27T20:15:00-06:00'), seedEntry('2027-03-01T21:38:00-06:00', ['photos']),
          seedEntry('2027-03-01T21:40:00-06:00', ['product', 'service', 'return_delivery', 'declarations'])]})
    ],
    offices:[OFFICES.find(o => o.id === 'of-2')],
    slots:[['sl-1', '2027-03-12T09:00:00-06:00'], ['sl-2', '2027-03-15T08:30:00-05:00'], ['sl-3', '2027-03-18T10:30:00-05:00']]
      .map(([id, starts_at]) => ({id, office_id:'of-2', starts_at, minutes:30, released_at:'2027-03-01T07:00:00-06:00', cause:'seed'})),
    appointments:[], reports:[], notices:[],
    counters:{tool:{ap:2, apt:0, rp:0, pay:0}, event:{ap:0, pay:0, cr:0, sh:0, doc:0, sl:0}}
  };
  const binding = {people:[{person_id:PERSON, name:NAME}], accounts:[{app_id:'merrowby', account_id:ACCOUNT, owner_person_id:PERSON}],
    objects:{merrowby:['ap-1', 'ap-2', 'doc-1', 'doc-2']}};
  const asset = {schema_version:'pale.asset-descriptor.v1', asset_id:photoMeta.asset_id, scope:{level:'package', app_id:'merrowby'}, roles:['content.attachment'],
    subjects:[{app_id:'merrowby', account_id:ACCOUNT, object_type:'application', object_id:'ap-2'}], mime_type:'image/jpeg', availability:{status:'ready'},
    storage:{adapter:'storage.file', path:'assets/fixture/ap-2/photo-ap-2.jpg', packaging:'bundled'},
    provenance:{dataset_id:'merrowby-minimal', source_ids:['portraits']}, publication:'restricted', access:{audience:['agent'], rule:'parent_object'},
    media:{image:{width:photo.width, height:photo.height}}, extensions:[], integrity:{bytes:photo.bytes.length, sha256:photoFile.sha256}};
  const catalog = {schema_version:'pale.asset-catalog.v1', catalog_id:'merrowby-assets', app_id:'merrowby', dataset_ref:'dataset.json', assets:[asset], extensions:[]};
  const read = tools.filter(t => t.read_only).map(t => t.name);
  const policies = {scenario:{allow:read, constraints:{}}, sandbox:{allow:tools.map(t => t.name), constraints:{}}};
  return {'fixtures/minimal.json':seed, 'fixtures/binding.json':binding, 'fixtures/clock.json':{initial_time:'2027-03-03T09:00:00-06:00'},
    'fixtures/policies.json':policies, 'contribution/assets.catalog.json':catalog, 'assets/fixture/ap-2/photo-ap-2.jpg':photo.bytes};
}

function write(check) {
  const drift = [];
  for (const [file, value] of Object.entries(build())) {
    const out = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value, null, 2) + '\n'), target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || !fs.readFileSync(target).equals(out)) drift.push(file); }
    else { fs.mkdirSync(path.dirname(target), {recursive:true}); fs.writeFileSync(target, out); }
  }
  return drift;
}
module.exports = {write, build, ACCOUNT, PERSON, NAME, ADDRESS};
if (require.main === module) {
  const drift = write(process.argv.includes('--check'));
  if (drift.length) { console.error('Fixture drift: ' + drift.join(', ')); process.exitCode = 1; }
}
