// Chalkline view helpers: labels and formatting shared by the GUI controller.
// Route ids stay internal; people see Membership / Certifications / Guest
// Passes / Routes / Sends / Calendar, as on the reference gym's pages.
export const VIEWS = [
  { route: 'cl-membership', label: 'Membership', heading: 'Memberships & Passes',
    sub: 'Plans, prices and your membership — climbing, yoga and fitness under one roof at Movement Portland.' },
  { route: 'cl-certifications', label: 'Certifications', heading: 'Classes & certifications',
    sub: 'Intro classes are free for members. Learn to Lead needs a top-rope belay certification first.' },
  { route: 'cl-guest-passes', label: 'Guest Passes', heading: 'Guest passes',
    sub: 'One free guest pass each month, plus two free first-time guest passes a day.' },
  { route: 'cl-routes', label: 'Routes', heading: 'Routes set for you',
    sub: 'What the tag tells you: hold colour and grade, on the bouldering and rope walls.' },
  { route: 'cl-sends', label: 'Sends', heading: 'Your sends',
    sub: 'Every route you have logged, newest first.' },
  { route: 'cl-competitions', label: 'Calendar', heading: 'Calendar',
    sub: 'Classes, meet-ups, competitions and community nights — register from the card.' },
];
export const money = cents => cents == null ? 'See front desk'
  : cents === 0 ? 'Free' : '$' + Math.round(cents / 100).toLocaleString('en-US');
export const day = iso => iso ? new Intl.DateTimeFormat('en-US',
  { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  .format(new Date(iso)) : '';
export const time = iso => iso ? new Intl.DateTimeFormat('en-US',
  { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : '';
export const fmt = n => Number(n || 0).toLocaleString('en-US');
export const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : /(s|x|ch|sh)$/.test(word) ? 'es' : 's');
export const STATUS = {
  active: 'Active', frozen: 'Frozen', cancelled: 'Cancelled', expired: 'Expired', sale: 'Gear sale', passed: 'Passed',
  expiring: 'Expiring soon', expired: 'Expired', booked: 'Booked', failed: 'Failed',
  issued: 'Issued', redeemed: 'Redeemed', revoked: 'Revoked', current: 'Current set',
  reset: 'Retired', logged: 'Logged', updated: 'Updated', scheduled: 'Scheduled',
  completed: 'Completed', open: 'Open', closed: 'Closed', registered: 'Registered',
};
export const statusLabel = s => STATUS[s] || String(s || '').replace(/_/g, ' ');
export const WALL_NAMES = {
  'wall-lead': 'Lead Wall', 'wall-toprope': 'Top Rope Wall', 'wall-boulder': 'Boulder Wall',
  'wall-speed': 'Speed Wall', 'wall-training': 'Training Wall', 'wall-youth': 'Youth Wall',
};
export const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const PLAN_KIND = { membership: 'Membership', trial: 'Trial membership', pass: 'Pass' };
export const GYM = { name: 'Movement Portland', address: '1405 NW 14th Ave, Portland, OR 97209',
  phone: '(503) 477-5666', email: 'portland@movementgyms.com',
  url: 'https://movementgyms.com/portland/' };
