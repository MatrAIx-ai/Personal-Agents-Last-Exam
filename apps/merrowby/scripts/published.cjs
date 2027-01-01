'use strict';
// Rule values and offices of the shipped seeds. Values the State Department
// publishes follow its pages, read on the access date below; the others keep the
// approved plan's values. Office streets, towns and hours are public facts and
// follow the published agency pages; the agency and office names stay fictional.
const ACCESSED = '2026-12-28';
const BASE = 'https://travel.state.gov/en/passports';
const SOURCES = [
  {fact:'Adult renewal fees: book $130, card $30; expedited service $60; 1-3 day return delivery $26.87, not offered for a card alone.', url:BASE + '/apply/help/fees.html'},
  {fact:'Online renewal: no international travel for at least 6 weeks after submission; the renewed passport is cancelled after submission; respond to a request within 90 days.', url:BASE + '/renew-replace/online.html'},
  {fact:'Processing: routine 4-6 weeks, expedited 2-3 weeks, up to 2 weeks to receive the passport after mailing, 1-3 day return delivery for a fee.', url:BASE + '/apply/help/processing-time.html'},
  {fact:'A passport card is valid for land and sea entry from Canada, Mexico, Bermuda and some Caribbean destinations, never for international air travel; adult books and cards are valid 10 years.', url:BASE + '/apply/help/passport-card-vs-book.html'},
  {fact:'Urgent travel appointments: international travel within 14 days, or a foreign visa needed within 28 days.', url:BASE + '/apply/get-fast/make-appointment.html'},
  {fact:'A passport reported lost or stolen is cancelled and stays invalid even if found later.', url:BASE + '/renew-replace/report-passport-lost-stolen.html'}
].map(s => ({...s, accessed_on:ACCESSED}));

const RULES = {
  home_country:'US',
  fees_cents:{book:13000, card:3000, expedite:6000, fast_return:2687},
  // 16 at issue and 15 years since issue: a ten-year adult passport that expired less than five years ago.
  online_renewal:{min_age_at_issue:16, max_years_since_issue:15, min_days_to_departure:42},
  validity_years:10,
  // The upper end of each published range.
  estimates:{routine_days:42, expedited_days:21, standard_delivery_days:14, fast_delivery_days:3},
  correction_response_days:90,
  // Not published; the approved plan's values.
  draft_expiry_days:90, return_hold_days:60,
  urgent:{days:14, visa_days:28, change_cutoff_hours:3},
  // Sized to Core's asset budget of 1 MiB per App instance; the published limits are 54 KB to 10 MB.
  photo:{mime_types:['image/jpeg'], min_bytes:2048, max_bytes:204800},
  name_document:{kinds:['marriage_certificate', 'divorce_decree', 'court_order'], mime_types:['application/pdf', 'image/jpeg'], max_files:4},
  card_regions:['Canada', 'Mexico', 'Bermuda', 'the Caribbean'],
  sources:SOURCES
};

const page = slug => BASE + '/apply/get-fast/make-appointment/' + slug + '.html';
// map is the office's position in pixels on gui/public/usgs-central-us.jpg (960 by 720, Web Mercator), from its town's coordinates.
const OFFICES = [
  {id:'of-1', name:'Minneapolis Passport Office', street:'212 3rd Ave S', town:'Minneapolis', state:'MN', postal_code:'55401',
    time_zone:'America/Chicago', services:['urgent_travel', 'visa_travel'], hours:[{days:[1, 2, 4, 5], opens:'08:00', closes:'15:30'}, {days:[3], opens:'08:30', closes:'15:30'}],
    map:{x:456, y:68}, source_url:page('minneapolis'), accessed_on:ACCESSED},
  {id:'of-2', name:'Chicago Passport Office', street:'101 Ida B. Wells Drive', town:'Chicago', state:'IL', postal_code:'60605',
    time_zone:'America/Chicago', services:['urgent_travel', 'visa_travel'], hours:[{days:[1, 2, 3, 5], opens:'08:00', closes:'15:00'}, {days:[4], opens:'10:00', closes:'15:00'}],
    map:{x:633, y:203}, source_url:page('chicago'), accessed_on:ACCESSED},
  {id:'of-3', name:'Dallas Passport Office', street:'Earle Cabell Federal Building', town:'Dallas', state:'TX', postal_code:'75242',
    time_zone:'America/Chicago', services:['urgent_travel', 'visa_travel'], hours:[{days:[1, 2, 3, 4], opens:'08:00', closes:'15:00'}, {days:[5], opens:'09:00', closes:'15:00'}],
    map:{x:345, y:564}, source_url:page('dallas'), accessed_on:ACCESSED},
  {id:'of-4', name:'New Orleans Passport Center', street:'One Canal Place', town:'New Orleans', state:'LA', postal_code:'70130',
    time_zone:'America/Chicago', services:['urgent_travel', 'visa_travel'], hours:[{days:[1, 2, 3, 4, 5], opens:'08:00', closes:'15:30'}],
    map:{x:557, y:668}, source_url:page('new-orleans'), accessed_on:ACCESSED}
];
module.exports = {ACCESSED, SOURCES, RULES, OFFICES};
