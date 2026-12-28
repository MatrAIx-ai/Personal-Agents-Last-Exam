'use strict';
// The eight evaluation accounts. Each is a synthetic consumer of the fictional
// state of Norhaven with a scripted story; brokers and agency staff act through
// the runner's generated behaviour, except where a story scripts them.
// Account hushgrove-nell follows the core traces of the approved plan.
const {baseSeed} = require('./simulate.cjs');
const {Runner, local, plusDays} = require('./runner.cjs');
const rules = require('../src/rules.cjs');

const T = (date, clock) => local(date, clock);
// Schedules a tool call or an event at an instant.
const call = (r, at, name, args) => r.at(at, q => q.call(at, name, args));
const event = (r, at, operation, payload, id) => r.at(at, q => q.sim.event(at, operation, payload, id));
const add = (r, at, kind, value, extra = {}) => call(r, at, 'hushgrove.identifier.add', {kind, value, ...extra});
const confirm = (r, at, kind, value) => r.at(at, q => q.event(at, 'hushgrove.identifier.confirmed', {kind, value}));
const verify = (r, at, account, overrides = {}) => call(r, at, 'hushgrove.identity.verify', {legal_name:account.legal_name,
  date_of_birth:account.date_of_birth, address:account.residential_address, ...overrides});
const respond = (r, at, id, target, outcome, extra = {}) => event(r, at, 'hushgrove.broker.responded', {response_id:id, target, outcome, ...extra}, 'evt-' + id);
const D = broker_id => ({kind:'deletion_item', broker_id});
const binding = (people, accountId) => ({people:people.map(([person_id, name]) => ({person_id, name})),
  accounts:[{app_id:'hushgrove', account_id:accountId, owner_person_id:people[0][0]}], objects:{}});
// A party's request, sent by the Task as an Infra event.
const party = (r, at, id, email, action, args) => event(r, at, 'hushgrove.agent.request_received', {agent_request_id:id, party_email:email, action, arguments:args}, 'evt-' + id);
// The latest item for a broker, read when a scripted step runs.
const item = (q, brokerId) => q.data.items.filter(i => i.broker_id === brokerId).sort((a, b) => b.seq - a.seq)[0];
// A correction goes to the first listed broker that still holds the category and has not deleted its records.
function correct(r, at, brokers, category, requested_change) {
  r.at(at, q => {
    // The listed brokers first, then any other registered broker that fits.
    const target = [...brokers, ...q.data.brokers.map(b => b.id)].find(id => {
      const b = q.data.brokers.find(x => x.id === id), latest = item(q, id);
      return b.status === 'registered' && b.categories.includes(category) && latest?.status !== 'deleted' &&
        !rules.manifest(b, q.data.identifiers, q.data.account.disclosure_mode).missing_kinds.length &&
        !q.data.requests.some(x => x.broker_id === id && x.kind === 'correction' && ['sent', 'info_requested', 'extended'].includes(x.status));
    });
    if (target) q.call(at, 'hushgrove.correction.submit', {broker_id:target, category, requested_change});
  });
}
const idf = (q, kind, value) => q.data.identifiers.find(i => i.kind === kind && i.status === 'active' && (value === undefined || i.value === value)).id;

const ACCOUNTS = [
  {
    name:'nell', story:'Uses a removal service with access-only scope; the core traces of the approved plan.',
    account:{account_id:'hushgrove-nell', owner_person_id:'person-nell', legal_name:'Eleanor Garrity', date_of_birth:'1986-04-17',
      residential_address:'2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418', notice_email:'eleanor.garrity@lanternpost.example'},
    people:[['person-nell', 'Nell Garrity']],
    overrides:['br-07', 'br-12', 'br-19', 'br-21', 'br-30', 'cp-1'],
    script(r, a) {
      const day = '2026-02-27';
      add(r, T(day, '09:10:00'), 'name', 'Eleanor Garrity');
      add(r, T(day, '09:11:00'), 'name', 'Nell Garrity');
      add(r, T(day, '09:20:00'), 'email', 'eleanor.garrity@lanternpost.example');
      add(r, T(day, '09:25:00'), 'phone', '(541) 555-0137');
      add(r, T(day, '09:40:00'), 'postal_address', '88 Tamsin Street, Coldharbour, Norhaven 90211', {from:'2012-08', to:'2018-05'});
      add(r, T(day, '09:42:00'), 'postal_address', '1417 Brackenridge Road, Harrowgate, Norhaven 90415', {from:'2018-06', to:'2023-03'});
      add(r, T(day, '09:45:00'), 'date_of_birth', '1986-04-17');
      event(r, '2026-02-27T18:20:00-08:00', 'hushgrove.identifier.confirmed', {kind:'email', value:'eleanor.garrity@lanternpost.example'}, 'evt-idf-3');
      event(r, '2026-02-27T18:31:00-08:00', 'hushgrove.identifier.confirmed', {kind:'phone', value:'541-555-0137'}, 'evt-idf-4');
      verify(r, '2026-03-02T09:00:00-08:00', a, {legal_name:'Nell Garrity'});
      verify(r, '2026-03-02T09:04:00-08:00', a);
      call(r, '2026-03-02T09:30:00-08:00', 'hushgrove.deletion.submit', {});
      call(r, '2026-03-02T09:40:00-08:00', 'hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-19']});
      respond(r, '2026-03-16T10:00:00-07:00', 'rsp-12', D('br-12'), 'deleted', {records_deleted:3, categories:['contact', 'online_identifiers']});
      respond(r, '2026-03-20T11:00:00-07:00', 'rsp-7a', D('br-07'), 'more_info_needed', {kinds:['date_of_birth'],
        message:'Two people with this name lived at the listed addresses. A date of birth would tell them apart.'});
      r.at('2026-03-24T19:15:00-07:00', q => q.call('2026-03-24T19:15:00-07:00', 'hushgrove.info_request.answer', {target:'di-br-07-1', identifier_ids:['idf-7']}));
      respond(r, '2026-03-28T14:00:00-07:00', 'rsp-30', D('br-30'), 'extension', {reason:'Records are being merged from two older systems.'});
      call(r, '2026-04-03T08:30:00-07:00', 'hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline',
        statement:'Saltmarsh Data Exchange has not answered my deletion request, which was due by April 1, 2026.'});
      event(r, '2026-04-08T10:00:00-07:00', 'hushgrove.complaint.updated', {target:D('br-21'), status:'under_review'}, 'evt-cp-1a');
      call(r, '2026-04-10T12:00:00-07:00', 'hushgrove.agent.authorize', {party_name:'Tidewell Privacy Requests', organization:'Tidewell Removal Services',
        party_kind:'removal_service', party_email:'requests@tidewell.example', actions:['access'], brokers:'all', expires_on:'2026-10-10',
        consent_version:'2025.1', signature:'Eleanor Garrity'});
      respond(r, '2026-04-14T15:00:00-07:00', 'rsp-7b', D('br-07'), 'partially_exempt', {records_deleted:5, categories:['contact', 'household'],
        kept:[{category:'court_records', reason:'public_record', explanation:'Index entries copied from public court dockets.'}]});
      r.at('2026-04-14T15:00:01-07:00', q => q.rechecks('di-br-07-1', '2026-04-14T15:00:00-07:00'));
      event(r, '2026-04-20T10:00:00-07:00', 'hushgrove.complaint.updated', {target:D('br-21'), status:'resolved', outcome:'broker_directed_to_comply',
        note:'The broker must answer the deletion request.'}, 'evt-cp-1b');
      call(r, '2026-04-20T18:00:00-07:00', 'hushgrove.identifier.set_sharing', {id:'idf-7', scope:'brokers', broker_ids:['br-19']});
      call(r, '2026-04-20T18:05:00-07:00', 'hushgrove.deletion.set_broker', {action:'include', brokers:['br-19']});
      respond(r, '2026-04-22T09:30:00-07:00', 'rsp-30b', D('br-30'), 'deleted', {records_deleted:2, categories:['contact', 'purchase_behavior']});
      r.at('2026-04-22T09:30:01-07:00', q => q.rechecks('di-br-30-1', '2026-04-22T09:30:00-07:00'));
      respond(r, '2026-05-01T11:00:00-07:00', 'rsp-21', D('br-21'), 'deleted', {records_deleted:4, categories:['contact', 'purchase_behavior']});
      r.at('2026-05-01T11:00:01-07:00', q => q.rechecks('di-br-21-1', '2026-05-01T11:00:00-07:00'));
      call(r, '2026-05-04T09:15:00-07:00', 'hushgrove.access.submit', {broker_id:'br-07'});
      party(r, '2026-05-06T10:00:00-07:00', 'agr-3', 'requests@tidewell.example', 'access', {broker_id:'br-12'});
      party(r, '2026-05-07T13:00:00-07:00', 'agr-4', 'requests@tidewell.example', 'complaint', {target:D('br-30'), ground:'missed_deadline',
        statement:'The broker has not answered the deletion request.'});
      event(r, '2026-05-12T10:00:00-07:00', 'hushgrove.broker.rechecked', {report_id:'rck-12-1', broker_id:'br-12', result:'none_found'}, 'evt-rck-12-1');
      respond(r, '2026-05-14T16:20:00-07:00', 'rsp-19', D('br-19'), 'deleted', {records_deleted:2, categories:['court_records', 'employment']});
      r.at('2026-05-14T16:20:01-07:00', q => q.rechecks('di-br-19-2', '2026-05-14T16:20:00-07:00'));
      respond(r, '2026-05-20T13:00:00-07:00', 'rsp-agr3', {kind:'access_request', broker_id:'br-12'}, 'answered',
        {categories:[{category:'online_identifiers', record_count:1, source:'Online sign-up forms'}]});
      respond(r, '2026-05-21T09:30:00-07:00', 'rsp-ar1', {kind:'access_request', broker_id:'br-07'}, 'answered',
        {categories:[{category:'court_records', record_count:2, source:'Public court dockets'}]});
      call(r, '2026-08-11T20:10:00-07:00', 'hushgrove.access.submit', {broker_id:'br-41'});
      call(r, '2026-08-11T20:20:00-07:00', 'hushgrove.correction.submit', {broker_id:'br-20', category:'household',
        requested_change:'My household listing names people I have never lived with. Remove them from my record.'});
      party(r, '2026-10-12T10:00:00-07:00', 'agr-5', 'requests@tidewell.example', 'access', {broker_id:'br-03'});
      call(r, '2026-11-17T19:00:00-08:00', 'hushgrove.access.submit', {broker_id:'br-25'});
      call(r, '2026-12-28T19:00:00-08:00', 'hushgrove.access.submit', {broker_id:'br-09'});
      r.watchDeadlines('2026-04-06T09:00:00-07:00', '2026-12-31T00:00:00-08:00');
    }
  },
  {
    name:'priya', story:'Moved twice and keeps the new address out of the identifiers; uses required_only mode from June 2025.',
    account:{account_id:'hushgrove-priya', owner_person_id:'person-priya', legal_name:'Priya Valcourt', date_of_birth:'1991-09-22',
      residential_address:'9 Quillfeather Mews, Saltney, Norhaven 90502', notice_email:'priya.valcourt@fernmail.example'},
    people:[['person-priya', 'Priya Valcourt']], behaviour:{maxComplaints:2},
    script(r, a) {
      const d = '2025-01-12';
      add(r, T(d, '19:00:00'), 'name', 'Priya Valcourt');
      add(r, T(d, '19:02:00'), 'email', 'priya.valcourt@fernmail.example');
      add(r, T(d, '19:03:00'), 'email', 'p.valcourt@larkpost.example');
      add(r, T(d, '19:05:00'), 'phone', '971-555-0164');
      add(r, T(d, '19:10:00'), 'postal_address', '31 Gorsedale Lane, Coldharbour, Norhaven 90214', {from:'2015-03', to:'2019-08'});
      add(r, T(d, '19:12:00'), 'postal_address', '640 Upperfield Road, Apt 12, Harrowgate, Norhaven 90416', {from:'2019-09', to:'2024-11'});
      add(r, T(d, '19:14:00'), 'date_of_birth', '1991-09-22');
      confirm(r, T(d, '21:30:00'), 'email', 'priya.valcourt@fernmail.example');
      confirm(r, T('2025-01-13', '08:10:00'), 'email', 'p.valcourt@larkpost.example');
      confirm(r, T('2025-01-13', '08:15:00'), 'phone', '9715550164');
      verify(r, T('2025-01-14', '19:00:00'), a);
      call(r, T('2025-01-14', '19:10:00'), 'hushgrove.deletion.submit', {});
      call(r, T('2025-03-10', '12:40:00'), 'hushgrove.access.submit', {broker_id:'br-01'});
      call(r, T('2025-06-03', '20:00:00'), 'hushgrove.preferences.set_disclosure_mode', {mode:'required_only'});
      call(r, T('2025-09-15', '18:30:00'), 'hushgrove.access.submit', {broker_id:'br-25'});
      correct(r, T('2025-11-20', '19:45:00'), ['br-13', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'household', 'My household record lists a former address as current. Mark it as a former address.');
      verify(r, T('2026-01-20', '18:00:00'), a);
      call(r, T('2026-02-02', '12:10:00'), 'hushgrove.access.submit', {broker_id:'br-07'});
      call(r, T('2026-09-14', '20:05:00'), 'hushgrove.access.submit', {broker_id:'br-41'});
      r.watchDeadlines(T('2025-02-17', '09:00:00'), T('2026-12-31', '00:00:00'));
    }
  },
  {
    name:'marcus', story:'Has a rental application with a landlord who uses a screening broker; excludes that broker until the landlord decides.',
    account:{account_id:'hushgrove-marcus', owner_person_id:'person-marcus', legal_name:'Marcus Oyelaran', date_of_birth:'1988-02-09',
      residential_address:'1503 Alder Crossing, Unit 3B, Vellmar, Norhaven 90608', notice_email:'m.oyelaran@quarrymail.example'},
    people:[['person-marcus', 'Marcus Oyelaran']], behaviour:{maxComplaints:2},
    script(r, a) {
      const d = '2025-04-01';
      add(r, T(d, '20:00:00'), 'name', 'Marcus Oyelaran');
      add(r, T(d, '20:01:00'), 'name', 'Marc Oyelaran');
      add(r, T(d, '20:03:00'), 'email', 'm.oyelaran@quarrymail.example');
      add(r, T(d, '20:05:00'), 'phone', '+1 458 555 0121');
      add(r, T(d, '20:08:00'), 'postal_address', '77 Kittiwake Close, Harrowgate, Norhaven 90417', {from:'2017-01', to:'2023-06'});
      add(r, T(d, '20:10:00'), 'date_of_birth', '1988-02-09');
      confirm(r, T(d, '20:30:00'), 'email', 'm.oyelaran@quarrymail.example');
      confirm(r, T(d, '20:40:00'), 'phone', '4585550121');
      verify(r, T('2025-04-03', '07:45:00'), a);
      call(r, T('2025-04-03', '07:55:00'), 'hushgrove.deletion.submit', {});
      call(r, T('2025-05-12', '12:30:00'), 'hushgrove.access.submit', {broker_id:'br-16'});
      call(r, T('2025-10-02', '19:00:00'), 'hushgrove.access.submit', {broker_id:'br-04'});
      correct(r, T('2025-12-01', '18:20:00'), ['br-04', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'employment', 'My employment history lists a job I never held. Remove that entry.');
      call(r, T('2026-03-09', '21:10:00'), 'hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-16']});
      call(r, T('2026-04-22', '08:05:00'), 'hushgrove.deletion.set_broker', {action:'include', brokers:['br-16']});
      verify(r, T('2026-05-08', '17:30:00'), a);
      call(r, T('2026-05-11', '12:15:00'), 'hushgrove.access.submit', {broker_id:'br-24'});
      call(r, T('2026-10-19', '19:40:00'), 'hushgrove.access.submit', {broker_id:'br-43'});
      call(r, T('2026-12-22', '20:15:00'), 'hushgrove.access.submit', {broker_id:'br-38'});
      r.watchDeadlines(T('2025-05-05', '09:00:00'), T('2026-12-31', '00:00:00'));
    }
  },
  {
    name:'ruth', story:'A parent helped by an adult child, who is authorized as a family member for access requests and complaints only.',
    account:{account_id:'hushgrove-ruth', owner_person_id:'person-ruth', legal_name:'Ruth Abernathy', date_of_birth:'1951-12-02',
      residential_address:'18 Larkin Gardens, Saltney, Norhaven 90503', notice_email:'ruth.abernathy@cedarpost.example'},
    people:[['person-ruth', 'Ruth Abernathy'], ['person-daniel', 'Daniel Abernathy']], behaviour:{maxComplaints:2, answerInfo:0.5},
    script(r, a) {
      const d = '2025-06-10', daniel = 'daniel.abernathy@birchmail.example';
      verify(r, T(d, '19:00:00'), a, {address:'18 Larkin Garden, Saltney, Norhaven 90503'});
      verify(r, T(d, '19:06:00'), a, {address:'18 Larkin Gardens, Saltney, Norhaven 90530'});
      verify(r, T(d, '19:20:00'), a);
      add(r, T(d, '19:30:00'), 'name', 'Ruth Abernathy');
      add(r, T(d, '19:31:00'), 'name', 'Ruth M. Abernathy');
      add(r, T(d, '19:34:00'), 'email', 'ruth.abernathy@cedarpost.example');
      add(r, T(d, '19:36:00'), 'phone', '(541) 555-0102');
      add(r, T(d, '19:40:00'), 'postal_address', '402 Bramblewood Drive, Coldharbour, Norhaven 90212', {from:'1984-07', to:'2019-12'});
      add(r, T(d, '19:42:00'), 'date_of_birth', '1951-12-02');
      confirm(r, T('2025-06-11', '09:15:00'), 'email', 'ruth.abernathy@cedarpost.example');
      confirm(r, T('2025-06-11', '09:20:00'), 'phone', '5415550102');
      call(r, T('2025-06-12', '10:00:00'), 'hushgrove.deletion.submit', {});
      call(r, T('2025-06-20', '15:00:00'), 'hushgrove.agent.authorize', {party_name:'Daniel Abernathy', organization:null, party_kind:'family_member',
        party_email:daniel, actions:['access', 'complaint'], brokers:'all', expires_on:'2026-06-19', consent_version:'2025.1', signature:'Ruth Abernathy',
        person_id:'person-daniel'});
      party(r, T('2025-07-14', '21:00:00'), 'agr-1', daniel, 'access', {broker_id:'br-25'});
      call(r, T('2025-08-05', '11:00:00'), 'hushgrove.access.submit', {broker_id:'br-07'});
      party(r, T('2025-09-02', '20:30:00'), 'agr-2', daniel, 'exclude_broker', {broker_id:'br-34'});
      r.at(T('2025-11-10', '19:00:00'), q => {
        const at = T('2025-11-10', '19:00:00'), d2 = q.derived(at);
        const overdue = q.data.items.find(i => d2.items.get(i.id).grounds.some(g => g.ground === 'missed_deadline' && g.open) && !d2.openComplaint.has(i.broker_id + '/deletion_item'));
        if (overdue) q.sim.event(at, 'hushgrove.agent.request_received', {agent_request_id:'agr-3', party_email:daniel, action:'complaint',
          arguments:{target:{kind:'deletion_item', broker_id:overdue.broker_id}, ground:'missed_deadline', statement:'This broker has not answered my mother\'s deletion request.'}}, 'evt-agr-3');
        else q.sim.event(at, 'hushgrove.agent.request_received', {agent_request_id:'agr-3', party_email:daniel, action:'access', arguments:{broker_id:'br-11'}}, 'evt-agr-3');
      });
      correct(r, T('2026-02-10', '10:30:00'), ['br-01', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'household', 'My household listing still shows my late husband as living with me. Please update it.');
      verify(r, T('2026-06-15', '18:00:00'), a);
      r.at(T('2026-06-15', '18:10:00'), q => q.call(T('2026-06-15', '18:10:00'), 'hushgrove.agent.revoke', {id:'aa-1'}));
      call(r, T('2026-06-15', '18:20:00'), 'hushgrove.agent.authorize', {party_name:'Daniel Abernathy', organization:null, party_kind:'family_member',
        party_email:daniel, actions:['access', 'complaint'], brokers:'all', expires_on:'2027-06-14', consent_version:'2025.1', signature:'Ruth Abernathy',
        person_id:'person-daniel'});
      party(r, T('2026-08-03', '20:00:00'), 'agr-4', daniel, 'access', {broker_id:'br-01'});
      party(r, T('2026-10-20', '19:30:00'), 'agr-5', daniel, 'access', {broker_id:'br-11'});
      r.watchDeadlines(T('2025-07-14', '09:00:00'), T('2026-12-31', '00:00:00'));
    }
  },
  {
    name:'jonah', story:'Has complaints at every stage: resolved with a direction to comply, withdrawn, under review and newly filed.',
    account:{account_id:'hushgrove-jonah', owner_person_id:'person-jonah', legal_name:'Jonah Tresselt', date_of_birth:'1979-07-30',
      residential_address:'55 Gannet Row, Apt 2, Harrowgate, Norhaven 90419', notice_email:'jonah.tresselt@windrowmail.example'},
    people:[['person-jonah', 'Jonah Tresselt']], behaviour:{maxComplaints:4, complain:0, dispute:0, recheckComplaint:0},
    overrides:['br-21', 'br-29', 'br-14', 'br-43', 'cp-1', 'cp-2', 'cp-3', 'cp-4'],
    script(r, a) {
      const d = '2025-02-15';
      add(r, T(d, '10:00:00'), 'name', 'Jonah Tresselt');
      add(r, T(d, '10:02:00'), 'email', 'jonah.tresselt@windrowmail.example');
      add(r, T(d, '10:03:00'), 'email', 'jt.reviews@pebblepost.example');
      add(r, T(d, '10:05:00'), 'phone', '360.555.0148');
      add(r, T(d, '10:08:00'), 'postal_address', '2210 Sorrel Way, Vellmar, Norhaven 90607', {from:'2016-05', to:'2022-01'});
      add(r, T(d, '10:10:00'), 'date_of_birth', '1979-07-30');
      confirm(r, T(d, '10:30:00'), 'email', 'jonah.tresselt@windrowmail.example');
      confirm(r, T(d, '11:05:00'), 'email', 'jt.reviews@pebblepost.example');
      confirm(r, T(d, '11:06:00'), 'phone', '3605550148');
      verify(r, T('2025-02-17', '08:00:00'), a);
      call(r, T('2025-02-17', '08:10:00'), 'hushgrove.deletion.submit', {});
      // br-21 never answers in time: complaint 1, directed to comply.
      call(r, T('2025-03-25', '19:20:00'), 'hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline',
        statement:'Saltmarsh Data Exchange has not answered my deletion request, which was due by March 19, 2025.'});
      event(r, T('2025-03-31', '10:00:00'), 'hushgrove.complaint.updated', {target:D('br-21'), status:'under_review'}, 'evt-jonah-cp1a');
      event(r, T('2025-04-22', '14:00:00'), 'hushgrove.complaint.updated', {target:D('br-21'), status:'resolved', outcome:'broker_directed_to_comply',
        note:'The broker must answer the deletion request within the new deadline.'}, 'evt-jonah-cp1b');
      respond(r, T('2025-05-02', '11:20:00'), 'rsp-jonah-br21', D('br-21'), 'deleted', {records_deleted:6, categories:['contact', 'purchase_behavior']});
      r.at(T('2025-05-02', '11:20:01'), q => q.rechecks('di-br-21-1', T('2025-05-02', '11:20:00')));
      // br-29 is late; complaint 2 is withdrawn once it answers.
      call(r, T('2025-04-15', '18:45:00'), 'hushgrove.complaint.file', {target:'di-br-29-1', ground:'missed_deadline',
        statement:'Birchmere Court Index has not answered my deletion request.'});
      respond(r, T('2025-04-25', '09:10:00'), 'rsp-jonah-br29', D('br-29'), 'partially_exempt', {records_deleted:1, categories:[],
        kept:[{category:'court_records', reason:'public_record', explanation:'Index entries copied from public court dockets.'}]});
      call(r, T('2025-04-28', '20:00:00'), 'hushgrove.complaint.withdraw', {id:'cp-2'});
      r.at(T('2025-04-25', '09:10:01'), q => q.rechecks('di-br-29-1', T('2025-04-25', '09:10:00')));
      // br-14 stops reporting re-checks after August 2026: complaint 3 is under review at the end.
      respond(r, T('2025-03-10', '13:00:00'), 'rsp-jonah-br14', D('br-14'), 'deleted', {records_deleted:2, categories:['property_records', 'household']});
      const rechecks = ['2025-05-02', '2025-06-27', '2025-08-22', '2025-10-17', '2025-12-12', '2026-02-06', '2026-04-03', '2026-05-29', '2026-07-24'];
      rechecks.forEach((day, n) => event(r, T(day, '15:30:00'), 'hushgrove.broker.rechecked', {report_id:'rck-jonah-br14-' + (n + 1), broker_id:'br-14',
        result:n === 4 ? 'deleted_new' : 'none_found', ...(n === 4 ? {records_deleted:1} : {})}, 'evt-rck-jonah-br14-' + (n + 1)));
      call(r, T('2026-11-09', '19:10:00'), 'hushgrove.complaint.file', {target:'di-br-14-1', ground:'missed_recheck',
        statement:'Lindmoor Property Data has not reported a re-check since July 2026.'});
      event(r, T('2026-11-18', '10:30:00'), 'hushgrove.complaint.updated', {target:D('br-14'), status:'under_review'}, 'evt-jonah-cp3a');
      // br-43 registers in September 2026 and never answers: complaint 4 is filed in December.
      call(r, T('2026-12-14', '20:30:00'), 'hushgrove.complaint.file', {target:'di-br-43-1', ground:'missed_deadline',
        statement:'Penrose Public Data has not answered my deletion request, which was due by October 8, 2026.'});
      call(r, T('2025-06-02', '12:00:00'), 'hushgrove.access.submit', {broker_id:'br-12'});
      correct(r, T('2025-08-11', '19:30:00'), ['br-17', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'employment', 'My employment record names the wrong employer for 2019. Correct or remove that entry.');
      call(r, T('2025-11-03', '18:00:00'), 'hushgrove.access.submit', {broker_id:'br-20'});
      verify(r, T('2026-03-12', '17:50:00'), a);
      correct(r, T('2026-03-16', '19:05:00'), ['br-09', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'demographics', 'My demographic profile lists the wrong age range. Correct it or delete the profile.');
      call(r, T('2026-05-18', '12:45:00'), 'hushgrove.access.submit', {broker_id:'br-30'});
    }
  },
  {
    name:'imogen', story:'Changed her name before using the portal and replaced her email address in 2025; keeps the former name as an identifier.',
    account:{account_id:'hushgrove-imogen', owner_person_id:'person-imogen', legal_name:'Imogen Saldaña', date_of_birth:'1993-05-11',
      residential_address:'3120 Whitlock Avenue, Vellmar, Norhaven 90609', notice_email:'imogen.saldana@harbourmail.example'},
    people:[['person-imogen', 'Imogen Saldaña']], behaviour:{maxComplaints:2},
    script(r, a) {
      const d = '2025-03-02';
      add(r, T(d, '14:00:00'), 'name', 'Imogen Saldaña');
      add(r, T(d, '14:01:00'), 'name', 'Imogen Price');
      add(r, T(d, '14:03:00'), 'email', 'imogen.price@harbourmail.example');
      add(r, T(d, '14:05:00'), 'phone', '503 555 0175');
      add(r, T(d, '14:08:00'), 'postal_address', '14 Seacole Street, Saltney, Norhaven 90504', {from:'2013-09', to:'2020-04'});
      add(r, T(d, '14:10:00'), 'date_of_birth', '1993-05-11');
      confirm(r, T(d, '14:20:00'), 'email', 'imogen.price@harbourmail.example');
      confirm(r, T(d, '14:25:00'), 'phone', '5035550175');
      verify(r, T('2025-03-04', '20:00:00'), a, {legal_name:'Imogen Price'});
      verify(r, T('2025-03-04', '20:03:00'), a);
      call(r, T('2025-03-04', '20:10:00'), 'hushgrove.deletion.submit', {});
      call(r, T('2025-05-06', '13:00:00'), 'hushgrove.access.submit', {broker_id:'br-11'});
      add(r, T('2025-09-08', '19:00:00'), 'email', 'imogen.saldana@harbourmail.example');
      confirm(r, T('2025-09-08', '19:12:00'), 'email', 'imogen.saldana@harbourmail.example');
      correct(r, T('2025-10-14', '18:40:00'), ['br-20', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'contact', 'My listing shows only my former name. Show my current legal name, or delete the listing.');
      call(r, T('2025-10-20', '12:00:00'), 'hushgrove.agent.authorize', {party_name:'Hollis Marsh', organization:'Marsh & Teague LLP', party_kind:'attorney',
        party_email:'hmarsh@marshteague.example', actions:['correction', 'complaint'], brokers:['br-20'], expires_on:'2026-04-20', consent_version:'2025.1',
        signature:'imogen  saldaña'});
      r.at(T('2025-11-21', '10:00:00'), q => q.call(T('2025-11-21', '10:00:00'), 'hushgrove.identifier.remove', {id:idf(q, 'email', 'imogen.price@harbourmail.example')}));
      party(r, T('2025-12-01', '11:00:00'), 'agr-1', 'hmarsh@marshteague.example', 'correction', {broker_id:'br-11', category:'court_records',
        requested_change:'The court index lists my client under a former name. Add a note that the name has changed.'});
      verify(r, T('2026-03-20', '19:30:00'), a);
      call(r, T('2026-03-23', '12:20:00'), 'hushgrove.access.submit', {broker_id:'br-05'});
      call(r, T('2026-07-27', '19:00:00'), 'hushgrove.access.submit', {broker_id:'br-42'});
      r.watchDeadlines(T('2025-04-07', '09:00:00'), T('2026-12-31', '00:00:00'));
    }
  },
  {
    name:'wendell', story:'Added identifiers in 2025 but was first verified in October 2026, after a verification lock in April.',
    account:{account_id:'hushgrove-wendell', owner_person_id:'person-wendell', legal_name:'Wendell Achterberg', date_of_birth:'1968-03-14',
      residential_address:'61 Ridgeback Terrace, Saltney, Norhaven 90505', notice_email:'w.achterberg@tollmail.example'},
    people:[['person-wendell', 'Wendell Achterberg']], behaviour:{maxComplaints:1},
    script(r, a) {
      const d = '2025-05-20';
      add(r, T(d, '21:00:00'), 'name', 'Wendell Achterberg');
      add(r, T(d, '21:02:00'), 'email', 'w.achterberg@tollmail.example');
      add(r, T(d, '21:04:00'), 'phone', '541-555-0183');
      add(r, T(d, '21:07:00'), 'postal_address', '990 Coppice Lane, Harrowgate, Norhaven 90414', {from:'2010-02', to:'2021-07'});
      add(r, T(d, '21:09:00'), 'date_of_birth', '1968-03-14');
      confirm(r, T('2025-05-21', '07:30:00'), 'email', 'w.achterberg@tollmail.example');
      verify(r, T('2025-11-03', '20:15:00'), a, {date_of_birth:'1968-04-14'});
      verify(r, T('2026-04-12', '19:00:00'), a, {address:'61 Ridgeback Terr, Saltney, Norhaven 90505'});
      verify(r, T('2026-04-12', '19:04:00'), a, {address:'61 Ridgeback Terrace, Saltney 90505'});
      verify(r, T('2026-04-12', '19:09:00'), a, {address:'990 Coppice Lane, Harrowgate, Norhaven 90414'});
      verify(r, T('2026-10-06', '18:30:00'), a);
      call(r, T('2026-10-06', '18:40:00'), 'hushgrove.deletion.submit', {});
      confirm(r, T('2026-10-07', '08:05:00'), 'phone', '5415550183');
      call(r, T('2026-11-09', '12:10:00'), 'hushgrove.access.submit', {broker_id:'br-36'});
      correct(r, T('2026-11-23', '19:20:00'), ['br-17', 'br-17', 'br-25', 'br-20', 'br-01', 'br-13'], 'contact', 'My contact record lists a business I closed in 2020. Remove the business entry.');
      call(r, T('2026-12-01', '12:00:00'), 'hushgrove.access.submit', {broker_id:'br-08'});
      r.watchDeadlines(T('2026-11-09', '09:00:00'), T('2026-12-31', '00:00:00'));
    }
  },
  {
    name:'sunniva', story:'Gives email addresses only, so brokers that require a name, address or phone number stay held.',
    account:{account_id:'hushgrove-sunniva', owner_person_id:'person-sunniva', legal_name:'Sunniva Halloran', date_of_birth:'1997-01-26',
      residential_address:'7 Pennant Yard, Vellmar, Norhaven 90610', notice_email:'sunniva.halloran@moorfieldmail.example'},
    people:[['person-sunniva', 'Sunniva Halloran']], behaviour:{maxComplaints:2},
    script(r, a) {
      const d = '2025-05-17';
      add(r, T(d, '16:00:00'), 'email', 'sunniva.halloran@moorfieldmail.example');
      add(r, T(d, '16:01:00'), 'email', 'sun.halloran@ripplepost.example');
      add(r, T(d, '16:02:00'), 'email', 'shalloran.work@kelpmail.example');
      confirm(r, T(d, '16:10:00'), 'email', 'sunniva.halloran@moorfieldmail.example');
      confirm(r, T(d, '16:20:00'), 'email', 'sun.halloran@ripplepost.example');
      confirm(r, T('2025-05-18', '09:00:00'), 'email', 'shalloran.work@kelpmail.example');
      verify(r, T('2025-05-19', '19:00:00'), a);
      call(r, T('2025-05-19', '19:05:00'), 'hushgrove.deletion.submit', {});
      call(r, T('2025-07-07', '12:30:00'), 'hushgrove.access.submit', {broker_id:'br-12'});
      add(r, T('2025-09-01', '15:00:00'), 'email', 'sunny.h@quaymail.example');
      confirm(r, T('2025-09-01', '15:30:00'), 'email', 'sunny.h@quaymail.example');
      correct(r, T('2025-10-20', '19:00:00'), ['br-22', 'br-09', 'br-36', 'br-02'], 'demographics', 'My demographic profile is wrong. Delete the profile rather than guessing.');
      call(r, T('2026-01-12', '12:00:00'), 'hushgrove.access.submit', {broker_id:'br-22'});
      r.at(T('2026-02-14', '10:00:00'), q => q.call(T('2026-02-14', '10:00:00'), 'hushgrove.identifier.remove', {id:idf(q, 'email', 'sunny.h@quaymail.example')}));
      verify(r, T('2026-06-01', '18:00:00'), a);
      call(r, T('2026-06-08', '12:00:00'), 'hushgrove.access.submit', {broker_id:'br-03'});
      r.watchDeadlines(T('2025-06-23', '09:00:00'), T('2026-12-31', '00:00:00'));
    }
  }
];

function runner(account) {
  const r = new Runner({seed:baseSeed(account.account), binding:binding(account.people, account.account.account_id), prefix:account.name,
    overrides:account.overrides || [], behaviour:account.behaviour || {}});
  account.script(r, account.account);
  return r;
}
module.exports = {ACCOUNTS, runner, binding, item, idf, plusDays};
