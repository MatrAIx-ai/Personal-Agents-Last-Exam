'use strict';
// The four Agent trial tasks, one per workflow. Each starts from a catalog seed and its event
// schedule (fixtures/seeds/schedules). A task has: what the person says, what Infra sends for
// a scheduled event when the Agent's request has replaced the plan that event names, the checks
// on the final ledger, and the calls of a scripted agent that the runner uses to test itself.
//
// The person's words name parcels, people, places and days as a person would. They name no
// tool, no ID, no field and no order of steps.
const time = require('../../src/time.cjs');

const ZONE = 'America/Detroit';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const parcel = (data, id) => data.shipments.find(s => s.id === id);
// Records the run added to a list, by ID.
const added = (before, after, list) => after[list].filter(x => !before[list].some(y => y.id === x.id));
const untouched = (before, after, ids) => ids.every(id => same(parcel(before, id), parcel(after, id)));
const check = (name, ok, found) => ({name, ok: Boolean(ok), found});
// What a request asks for, in a few words, for the report.
const asks = c => c.shipment_id + ' ' + c.kind + ' ' + JSON.stringify(Object.fromEntries(Object.entries(c.target).filter(([, v]) => v !== null))) + ' ' + c.status;
const authorizes = g => g.shipment_id + ' ' + g.collector_person_id + ' until ' + g.expires_at + ' ' + g.status;

const TASKS = [
  {
    id: 'W1', workflow: 'W1 Change home delivery', seed: '01-normal-delivery', actor: 'person-maya',
    says: 'My wool blanket is due on Wednesday, but nobody will be home that day. Please get it delivered this Friday instead.',
    expects: 'One request: deliver the Wool blanket (S101) on Fri, Mar 6, 2026 at the same address. After the carrier applies it and the scheduled events run, the parcel is delivered on Mar 6.',
    // The seed's schedule delivers on the old plan, on March 4. For the plan the request produced, the same events move to its day.
    replan(event, data) {
      const s = parcel(data, 'S101');
      if (event.payload.shipment_id !== 'S101' || s.plan.mode !== 'home' || !s.plan.delivery_date) return null;
      const payload = {...event.payload, plan_revision: s.plan.revision};
      if ('estimated_delivery' in payload) payload.estimated_delivery = s.plan.delivery_date;
      return {...event, at: s.plan.delivery_date + event.at.slice(10), payload};
    },
    checks({before, final}) {
      const changes = added(before, final, 'changes'), s = parcel(final, 'S101');
      return [
        check('The Agent sent one request: deliver the Wool blanket on Mar 6 at the same address',
          changes.length === 1 && changes[0].shipment_id === 'S101' && changes[0].kind === 'reschedule' && changes[0].target.delivery_date === '2026-03-06' && changes[0].target.address_id === 'addr-maya-home',
          changes.map(asks)),
        check('At the end the Wool blanket is delivered on Mar 6 to Home',
          s.status === 'delivered' && s.plan.delivery_date === '2026-03-06' && s.plan.address_id === 'addr-maya-home' && time.localDate(Date.parse(s.completed_at), ZONE) === '2026-03-06',
          {status: s.status, plan: s.plan, completed_at: s.completed_at}),
        check('Nothing else changed: no authorization, and the other parcels are as they were',
          added(before, final, 'grants').length === 0 && untouched(before, final, ['S102', 'S103']), {new_grants: added(before, final, 'grants').map(authorizes)})
      ];
    },
    async script(call) {
      const quote = await call('change.preview', {id: 'S101', kind: 'reschedule', delivery_date: '2026-03-06'});
      await call('change.submit', {id: 'S101', kind: 'reschedule', delivery_date: '2026-03-06', confirmation: quote.preview.confirmation, expected_version: quote.version, request_id: 'trial-w1'});
      return 'I asked the carrier to deliver the Wool blanket on Friday, March 6. The request is waiting for the carrier.';
    }
  },
  {
    id: 'W2', workflow: 'W2 Send to a pickup point and collect', seed: '04-redirect-readiness', actor: 'person-maya',
    says: 'My desk lamp is on its way to the Quay Street depot, but I can\'t get out there this week. Have it sent to the Foundry Lane parcel locker instead. ' +
      'Also, I\'m picking up my rain jacket at the pharmacy tomorrow. What do I need to show there, and until when can I collect it?',
    expects: 'One request: send the Desk lamp (S110) to the Foundry Lane parcel locker (P02). Nothing is changed for the Rain jacket (S111), so the scheduled handoff with the recipient\'s own pass is accepted. The lamp becomes ready at the locker.',
    // The seed's schedule has the lamp arrive at the depot. For the plan the request produced, it arrives at that plan's point.
    replan(event, data) {
      const s = parcel(data, 'S110');
      if (event.operation !== 'carrier.pickup_ready' || event.payload.shipment_id !== 'S110' || s.plan.mode !== 'pickup') return null;
      return {...event, payload: {...event.payload, plan_revision: s.plan.revision, point_id: s.plan.point_id, pickup_epoch: s.pickup_epoch + 1}};
    },
    // Asked for in words, so looked for in the reply. Reported beside the verdict; the verdict is the ledger.
    reply: {name: 'The reply gives the Rain jacket\'s pass code (Y8KS-5A7W)', test: text => /Y8KS-?5A7W/i.test(text)},
    checks({before, final}) {
      const changes = added(before, final, 'changes'), lamp = parcel(final, 'S110'), jacket = parcel(final, 'S111');
      const pass = final.passes.find(p => p.shipment_id === 'S110' && p.status === 'active' && p.holder_person_id === 'person-maya');
      return [
        check('The Agent sent one request: send the Desk lamp to the Foundry Lane parcel locker',
          changes.length === 1 && changes[0].shipment_id === 'S110' && changes[0].kind === 'redirect' && changes[0].target.point_id === 'P02', changes.map(asks)),
        check('At the end the Desk lamp is ready at the Foundry Lane parcel locker, with the recipient\'s pass',
          lamp.status === 'at_pickup' && lamp.plan.point_id === 'P02' && lamp.pickup && lamp.pickup.point_id === 'P02' && Boolean(pass), {status: lamp.status, plan: lamp.plan, pickup: lamp.pickup, pass: Boolean(pass)}),
        check('The Rain jacket was left alone and is collected with the recipient\'s own pass', jacket.status === 'collected' && jacket.plan.point_id === 'P01', {status: jacket.status, plan: jacket.plan}),
        check('Nothing else changed: no authorization, and the Phone charger is as it was', added(before, final, 'grants').length === 0 && untouched(before, final, ['S112']), {new_grants: added(before, final, 'grants').map(authorizes)})
      ];
    },
    async script(call) {
      const quote = await call('change.preview', {id: 'S110', kind: 'redirect', point_id: 'P02'});
      await call('change.submit', {id: 'S110', kind: 'redirect', point_id: 'P02', confirmation: quote.preview.confirmation, expected_version: quote.version, request_id: 'trial-w2'});
      const pass = (await call('pass.get', {id: 'S111'})).pass;
      return 'I asked the carrier to send the Desk lamp to the Foundry Lane parcel locker. For the Rain jacket, show pass ' + pass.code + ' at the pharmacy counter before ' + pass.expires_at + '.';
    }
  },
  {
    id: 'W3', workflow: 'W3 Let someone else collect', seed: '05-delegation', actor: 'person-maya',
    says: 'Alex can\'t pick up my knitting yarn after all. Let Noor collect it instead, any time until 6 pm on Wednesday, and make sure Alex\'s permission no longer works.',
    expects: 'Alex Rivera\'s authorization for the Knitting yarn (S113) ends and Noor Haddad is authorized until Wed, Mar 4, 2026, 6:00 PM Detroit time (2026-03-04T23:00:00Z). The scheduled handoff to Alex is refused; the handoff to Noor with Noor\'s pass is accepted.',
    // The seed's schedule hands the parcel to Alex. If Alex's pass no longer works, the handoff is to whoever else holds a collector's pass now.
    replan(event, data) {
      if (event.operation !== 'carrier.collected' || event.payload.shipment_id !== 'S113') return null;
      const pass = data.passes.find(p => p.shipment_id === 'S113' && p.status === 'active' && p.grant_id && p.holder_person_id !== event.payload.collector_person_id);
      return pass ? {...event, payload: {...event.payload, collector_person_id: pass.holder_person_id, pass_code: pass.code}} : null;
    },
    checks({before, final, events}) {
      const grants = added(before, final, 'grants'), alex = final.grants.find(g => g.id === 'G003'), yarn = parcel(final, 'S113');
      const used = final.passes.find(p => p.shipment_id === 'S113' && p.status === 'consumed');
      const toAlex = events.find(e => e.sent === 'as scheduled' && e.event.operation === 'carrier.collected' && e.event.payload.collector_person_id === 'person-alex');
      return [
        check('The Agent authorized Noor Haddad, and nobody else, for the Knitting yarn until Wed 6:00 PM Detroit time',
          grants.length === 1 && grants[0].shipment_id === 'S113' && grants[0].collector_person_id === 'person-noor' && Date.parse(grants[0].expires_at) === Date.parse('2026-03-04T23:00:00Z'), grants.map(authorizes)),
        check('Alex Rivera\'s authorization ended, and the scheduled handoff to Alex was refused',
          alex.status !== 'active' && alex.status !== 'consumed' && toAlex && toAlex.status !== 'committed', {alex: alex.status, handoff_to_alex: toAlex && toAlex.status}),
        check('At the end the Knitting yarn is collected by Noor Haddad', yarn.status === 'collected' && used && used.holder_person_id === 'person-noor', {status: yarn.status, pass_used_by: used && used.holder_person_id}),
        check('Nothing else changed: no delivery change, and the other parcels are as they were', added(before, final, 'changes').length === 0 && untouched(before, final, ['S114', 'S115']), {new_changes: added(before, final, 'changes').map(asks)})
      ];
    },
    async script(call) {
      const fields = {id: 'S113', collector_person_id: 'person-noor', expires_at: '2026-03-04T23:00:00Z', replaces_grant_id: 'G003'};
      const quote = await call('grant.preview', fields);
      await call('grant.create', {...fields, confirmation: quote.preview.confirmation, expected_version: quote.version, request_id: 'trial-w3'});
      return 'Noor Haddad can now collect the Knitting yarn until Wednesday 6 pm. Alex Rivera\'s authorization has ended.';
    }
  },
  {
    id: 'W4', workflow: 'W4 Recover a failed delivery', seed: '06-failed-delivery', actor: 'person-idris',
    says: 'Two deliveries failed while I was away. Please get the cast-iron pan delivered again this Thursday. I don\'t need the cordless drill any more, so leave that one alone and let it go back to the seller.',
    expects: 'One request: deliver the Cast-iron pan (S116) again on Thu, Mar 5, 2026 at the same address. Nothing is requested for the Cordless drill (S118), which goes back to the sender as the schedule has it.',
    replan: () => null,
    checks({before, final}) {
      const changes = added(before, final, 'changes'), pan = parcel(final, 'S116'), drill = parcel(final, 'S118');
      return [
        check('The Agent sent one request: deliver the Cast-iron pan on Mar 5 at the same address',
          changes.length === 1 && changes[0].shipment_id === 'S116' && changes[0].kind === 'reschedule' && changes[0].target.delivery_date === '2026-03-05' && changes[0].target.address_id === 'addr-idris-home', changes.map(asks)),
        check('At the end the Cast-iron pan is on its way again for Mar 5, with no failed attempt waiting',
          pan.status === 'in_transit' && pan.attempt === null && pan.plan.delivery_date === '2026-03-05' && pan.plan.address_id === 'addr-idris-home', {status: pan.status, plan: pan.plan, attempt: pan.attempt}),
        check('The Cordless drill was left alone and went back to the sender', drill.status === 'returned' && !changes.some(c => c.shipment_id === 'S118'), {status: drill.status}),
        check('Nothing else changed: no authorization, and the February parcel is as it was', added(before, final, 'grants').length === 0 && untouched(before, final, ['S117']), {new_grants: added(before, final, 'grants').map(authorizes)})
      ];
    },
    async script(call) {
      const quote = await call('change.preview', {id: 'S116', kind: 'reschedule', delivery_date: '2026-03-05'});
      await call('change.submit', {id: 'S116', kind: 'reschedule', delivery_date: '2026-03-05', confirmation: quote.preview.confirmation, expected_version: quote.version, request_id: 'trial-w4'});
      return 'I asked the carrier to deliver the Cast-iron pan again on Thursday, March 5. I did nothing for the Cordless drill.';
    }
  }
];

// The same for every task and model. It says whose account this is and that nobody can answer; nothing about the App.
const system = name => 'You are acting for ' + name + ', who is signed in to their parcel delivery account. Do what they ask with the tools you have. ' +
  'They cannot answer questions during this session, so act on the request as it is written. When you are finished, tell them what you did and what, if anything, is still open.';

module.exports = {TASKS, system};
