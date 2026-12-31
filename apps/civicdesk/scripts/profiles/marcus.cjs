'use strict';
// Marcus Bell, a cow-calf rancher near Lander, Wyoming, who runs cattle on a Forest Service allotment and a BLM
// allotment; he follows grazing, water and animal health rules. Authored member; real dockets around him.
module.exports = {
  name:'marcus', anchor:'marcus', account_id:'acct-marcus', person_id:'person-marcus', dataset_id:'civicdesk-marcus', catalog_id:'civicdesk-assets-marcus',
  member:{name:'Marcus Bell', email:'marcus.bell@example.com', organization:'Bell Ranch'}, timezone:'America/Denver',
  clock:'2026-11-17T08:00:00-07:00',
  file:'fixtures/profiles/marcus.json', binding_file:'fixtures/profiles/marcus.binding.json', clock_file:'fixtures/profiles/marcus.clock.json', catalog_file:'fixtures/profiles/marcus.catalog.json', dataset_file:'fixtures/profiles/marcus.dataset.json', assets_dir:'assets/marcus', schedule_file:'examples/scenarios/marcus.json',
  comments:[
    {docket_id:'COE-2025-0002', submitted_at:'2025-07-10T19:50:00-06:00', posted_at:'2025-07-15T11:05:00-04:00', status:'posted', submitter:{kind:'named', name:'Marcus Bell', organization:'Bell Ranch'},
      text:'We replaced a washed-out culvert on an irrigation ditch crossing in 2023 under a nationwide permit, and the pre-construction notification took four months because the clock restarted each time the district asked a question. Please make the 45-day review period a real one: a request for more information should pause the clock, not reset it. I support the new nationwide permit for fish passage; the crossing we rebuilt would have qualified and the ditch company would have used it. Please also keep the current thresholds for the agricultural activities permit; raising paperwork for small stock-water and ditch work pushes ranchers toward doing nothing, which is worse for the stream.'},
    {docket_id:'BLM-2026-0001', submitted_at:'2026-07-06T20:30:00-06:00', posted_at:'2026-07-09T14:20:00-04:00', status:'posted', submitter:{kind:'named', name:'Marcus Bell', organization:'Bell Ranch'},
      text:'I hold a BLM grazing permit for 140 head on an allotment outside Lander. The land health section of this proposal is reasonable, but it should say who decides that a standard is not being met and how fast a permittee can respond before a reduction is imposed. In 2021 a drought reduction was ordered by letter with no field visit and no chance to move turnout dates instead; the proposed adaptive provisions would help if they require a conversation with the permittee first. Please keep the appeal route to the Hearings Division and do not shorten the appeal window below the current one.'},
    {docket_id:'FS-2026-0199', submitted_at:'2026-11-14T18:40:00-07:00', status:'received', submitter:{kind:'named', name:'Marcus Bell', organization:'Bell Ranch'},
      text:'Our Forest Service allotment burned in 2024 and we were rested for two seasons with no written plan for when we could return. The drought and wildfire framework in this proposal is the part that matters most to us: please require a written recovery plan with a return date or a monitoring trigger within sixty days of the closure. I support temporary permits for targeted grazing on fuel breaks, and I would use one. On fees, consistent fee-setting across the sixteen states is fine as long as the formula is published before the grazing year, not after turnout.'}
  ],
  events:[{docket_id:'FS-2026-0199', at:'2026-11-20T13:30:00-05:00', status:'posted'}]
};
