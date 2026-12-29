// VowPlan view helpers: labels and formatting shared by the GUI controller.
// Route ids stay internal; people see Venues / Vendors / Guests / Budget / RSVP.
export const VIEWS = [
  { route: 'vp-venue-list', label: 'Venues', heading: 'Wedding venues',
    sub: 'Barns, ballrooms, gardens and estates — hold a date, then confirm the exact terms.' },
  { route: 'vp-vendor-list', label: 'Vendors', heading: 'Wedding vendors',
    sub: 'Photographers, caterers, florists, music, cake and planners for the day.' },
  { route: 'vp-guest-list', label: 'Guests', heading: 'Guest list',
    sub: 'Everyone invited, their reply and what they eat.' },
  { route: 'vp-budget', label: 'Budget', heading: 'Wedding budget',
    sub: 'Planned against committed, line by line.' },
  { route: 'vp-rsvp', label: 'RSVP', heading: 'RSVPs',
    sub: 'Who is coming, who cannot, and who still owes you an answer.' },
];
// The sign goes before the dollar sign: -$86,316, never $-86,316.
const dollars = (amount, options) => (amount < 0 ? '-$' : '$') + Math.abs(amount).toLocaleString('en-US', options);
export const money = cents => dollars(Math.round((cents || 0) / 100));
export const moneyExact = cents => dollars((cents || 0) / 100,
  { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// The App refuses more than this (src/common.cjs); the pages say so first.
export const MAX_AMOUNT = 10000000, MAX_NAME = 100;
export const day = (iso, tz) => iso ? new Intl.DateTimeFormat('en-US',
  { timeZone: tz || 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  .format(new Date(iso)) : '';
export const fmt = n => Number(n || 0).toLocaleString('en-US');
export const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
export const STATUS = {
  available: 'Available', held: 'On hold', expired: 'Hold expired',
  prepared_confirmation: 'Awaiting your confirmation',
  booked: 'Booked', cancelled: 'Cancelled', invited: 'Awaiting reply',
  rsvp_attending: 'Attending', rsvp_declined: 'Declined', removed: 'Removed',
  planned: 'Planned', committed: 'Committed', released: 'Released',
};
export const statusLabel = s => STATUS[s] || String(s || '').replace(/_/g, ' ');
export const CATEGORIES = [
  ['all', 'All vendors'], ['photography', 'Photographers'], ['catering', 'Caterers'],
  ['florist', 'Florists'], ['music', 'Bands & DJs'], ['cake', 'Cake & desserts'],
  ['planner', 'Planners'],
];

export const DIETARY = { vegetarian: 'Vegetarian', vegan: 'Vegan', 'gluten-free': 'Gluten-free',
  'nut allergy': 'Nut allergy', halal: 'Halal', kosher: 'Kosher' };
// Words, not a bare dash: at 390px the stacked rows hide the column
// headers, so a lone '—' line says nothing.
export const dietaryLabel = d => DIETARY[d] || d || 'No dietary needs';
