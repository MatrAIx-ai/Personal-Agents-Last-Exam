'use strict';
// The delivered fixture. Dana Reyes, a physical therapist who owns a two-person clinic in Portland, Oregon, and has a
// toddler at home; she follows food, workplace and consumer rules. Everything about her is authored here; the dockets,
// documents, deadlines, extensions and comment counts around her are the real records in scripts/data/fr-anchor.json.
module.exports = {
  name:'dana', anchor:'dana', account_id:'acct-dana', person_id:'person-dana', dataset_id:'civicdesk-dana', catalog_id:'civicdesk-assets',
  member:{name:'Dana Reyes', email:'dana.reyes@example.com', organization:null}, timezone:'America/Los_Angeles',
  clock:'2026-12-01T09:00:00-08:00',
  file:'fixtures/minimal.json', binding_file:'fixtures/binding.json', clock_file:'fixtures/clock.json', catalog_file:'contribution/assets.catalog.json', dataset_file:'contribution/dataset.json', assets_dir:'assets', schedule_file:'examples/schedule.json', scenario_file:'examples/scenario.json',
  comments:[
    {docket_id:'FDA-2024-N-2910', submitted_at:'2025-05-09T20:12:00-07:00', posted_at:'2025-05-14T09:40:00-04:00', status:'posted', submitter:{kind:'named', name:'Dana Reyes', organization:null},
      text:'As a physical therapist I spend part of most visits talking with patients about weight, blood pressure and energy, and the patients who struggle most with food labels are the ones with the least time. A front-of-package box that says high, medium or low for saturated fat, sodium and added sugars would do more for them than the Nutrition Facts panel they rarely turn the package around to read. Two requests: keep the box to those three nutrients so it stays readable at arm\'s length in a store aisle, and apply the same thresholds to single-serving and multi-serving packages, because serving-size arithmetic is where my patients get misled.'},
    {docket_id:'OSHA-2025-0072', submitted_at:'2026-05-28T21:35:00-07:00', posted_at:'2026-06-02T10:15:00-04:00', status:'posted', submitter:{kind:'named', name:'Dana Reyes', organization:'Reyes Physical Therapy'},
      text:'I own a two-person physical therapy clinic in a leased building whose only fixed ladder is the roof access ladder, about 26 feet. The 2036 deadline for personal fall arrest or ladder safety systems on fixed ladders over 24 feet is the kind of cost that lands on the landlord and then on small tenants like us. I support keeping a ladder cage or well as an option where the ladder is climbed a few times a year by a roofing or HVAC contractor who brings their own fall protection. Please tie any exemption to documented low use rather than to building size, so it cannot be used to avoid protection on ladders that workers climb every day.'},
    {docket_id:'FDA-2025-D-4023', submitted_at:'2026-11-28T21:05:00-08:00', status:'received', submitter:{kind:'anonymous', name:null, organization:null},
      text:'I am writing as the parent of a fourteen-month-old and as a clinician. Please finalize the action levels for cadmium, and please state them for the product categories parents actually buy, such as root vegetable purees, rice cereals, puffs and teething snacks, rather than only as one general level. The guidance should also say how often a manufacturer must test and what happens to a lot that is over the level, because an action level that is never tested against is not a limit.'}
  ],
  // The member's own status changes are the only synthetic events; every agency action in the schedule is a real
  // Federal Register document published after the clock (see scripts/data/fr-anchor.json).
  events:[{docket_id:'FDA-2025-D-4023', at:'2026-12-04T10:20:00-05:00', status:'posted'}]
};
