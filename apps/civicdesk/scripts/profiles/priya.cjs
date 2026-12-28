'use strict';
// Priya Natarajan, operations manager of a twelve-truck freight carrier in Phoenix, Arizona, that also handles air
// cargo for a regional airline; she follows trucking, hazardous materials, customs and aviation rules. Authored
// member; real dockets around her. Arizona keeps standard time all year.
module.exports = {
  name:'priya', anchor:'priya', account_id:'acct-priya', person_id:'person-priya', dataset_id:'civicdesk-priya', catalog_id:'civicdesk-assets-priya',
  member:{name:'Priya Natarajan', email:'priya.natarajan@example.com', organization:'Saguaro Freight Lines'}, timezone:'America/Phoenix',
  clock:'2026-12-08T08:00:00-07:00',
  file:'fixtures/profiles/priya.json', binding_file:'fixtures/profiles/priya.binding.json', clock_file:'fixtures/profiles/priya.clock.json', catalog_file:'fixtures/profiles/priya.catalog.json', dataset_file:'fixtures/profiles/priya.dataset.json', assets_dir:'assets/priya', schedule_file:'examples/scenarios/priya.json',
  comments:[
    {docket_id:'FAA-2025-1908', submitted_at:'2025-10-02T17:25:00-07:00', posted_at:'2025-10-07T09:10:00-04:00', status:'posted', submitter:{kind:'named', name:'Priya Natarajan', organization:'Saguaro Freight Lines'},
      text:'We operate twelve trucks out of Phoenix and handle air cargo at a regional airport, and our customers already ask about drone delivery of parts to job sites. Two points on the beyond-visual-line-of-sight proposal. First, the right-of-way rules near uncontrolled airports should name a distance, not a judgment call; our ramp sits inside two miles of a runway and crews cannot be expected to know who yields to whom. Second, the package delivery provisions should require the operator, not the shipper, to classify hazardous materials, because a shipper who hands a lithium battery pack to a drone service has no idea the quantity limits differ from the ones for trucks.'},
    {docket_id:'FMCSA-2025-0655', submitted_at:'2026-05-04T16:05:00-07:00', posted_at:'2026-05-07T13:45:00-04:00', status:'posted', submitter:{kind:'named', name:'Priya Natarajan', organization:'Saguaro Freight Lines'},
      text:'Saguaro Freight Lines runs twelve power units, so we sit in the 6 to 20 vehicle bracket. A twenty percent average increase for 2027 is manageable for us, but the brackets themselves are the problem: a carrier with six trucks and one with twenty pay the same fee while a carrier with twenty-one pays several times more. If the Board needs more revenue, please add a bracket at 11 to 20 vehicles rather than raising every bracket by the same share, and please publish the 2027 fee by August so it can go into next year\'s budget.'},
    {docket_id:'PHMSA-2025-0048', submitted_at:'2026-12-04T15:30:00-07:00', status:'received', submitter:{kind:'named', name:'Priya Natarajan', organization:'Saguaro Freight Lines'},
      text:'Harmonizing with the latest UN Model Regulations is welcome; the differences in proper shipping names between the air and ground sides cost us re-labeling time every week. Please adopt the new entries for sodium-ion batteries and the revised lithium battery marking at the same time so a shipment does not need one label for the truck and another for the aircraft. Please also allow a transition period of at least one year for the packaging changes, because our small shippers buy UN-rated boxes a pallet at a time.'}
  ],
  events:[{docket_id:'PHMSA-2025-0048', at:'2026-12-10T11:00:00-05:00', status:'posted'}]
};
