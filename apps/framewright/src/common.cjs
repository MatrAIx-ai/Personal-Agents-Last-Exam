'use strict';
// Shared helpers: clock, lookups, the labels the pages and the tools both show, and the signed-out guard.
// No persistence, authentication or platform runtime lives here.
const {fail, copy, references} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const APP = require('../app.json').app_id;
const PREFIX = APP + '.';

// ---- clock ------------------------------------------------------------------
const parse = value => Date.parse(value);
function now(ctx) {
  const t = Date.parse(ctx.virtual_now);
  if (!Number.isFinite(t)) fail('invalid_time', 'The run clock is not a valid time.');
  return t;
}
const dayLabel = day => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', month:'short', day:'numeric', year:'numeric'}).format(Date.parse(day + 'T00:00:00Z'));
// The calendar day at a moment, in the store's time zone.
function today(ctx, data) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:data.settings.timezone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now(ctx)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
}
function money(cents) {
  const abs = Math.abs(cents), whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (cents < 0 ? '-' : '') + '$' + whole + '.' + String(abs % 100).padStart(2, '0');
}

// ---- lookups ----------------------------------------------------------------
function byId(list, key, id, what) {
  const item = list.find(x => x[key] === id);
  if (!item) fail('not_found', what + ' ' + id + ' does not exist.');
  return item;
}
const frame = (data, id) => byId(data.frames, 'frame_id', id, 'Frame');
function color(f, id) {
  const c = f.colors.find(x => x.color_id === id);
  if (!c) fail('unknown_color', f.brand + ' ' + f.name + ' is not made in a color ' + id + '. Its colors are: ' + f.colors.map(x => x.color_id).join(', ') + '.');
  return c;
}
const favorite = (data, id) => byId(data.favorites, 'favorite_id', id, 'Favorite');
const prescription = (data, id) => byId(data.prescriptions, 'prescription_id', id, 'Prescription');
const wearer = (data, id) => byId(data.wearers, 'wearer_id', id, 'Wearer');
const plan = (data, id) => byId(data.plans, 'plan_id', id, 'Plan');
const order = (data, id) => byId(data.orders, 'order_id', id, 'Order');
const preview = (data, id) => byId(data.previews, 'preview_id', id, 'Preview');
const returned = (data, id) => byId(data.returns, 'return_id', id, 'Return');
const paymentMethod = (data, id) => byId(data.payment_methods, 'payment_method_id', id, 'Payment method');
const paymentLabel = m => m.brand + ' ending in ' + m.last4;
// A moment as the store's time zone shows it: "Jan 21, 2027, 4:30 PM".
// Some versions of the language data put a narrow no-break space before AM and PM. The label always has an ordinary space, so that a
// stored notice or receipt reads the same on every machine.
const momentLabel = (data, at) => new Intl.DateTimeFormat('en-US', {timeZone:data.settings.timezone, month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'}).format(Date.parse(at)).replace(/[\u202f\u00a0]/g, ' ');
// The calendar day of a moment in the store's time zone, and a day some days after another.
function dayOf(data, at) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:data.settings.timezone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(Date.parse(at)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
}
const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
// The same moment some minutes or days later, written with the offset of the moment it starts from.
function later(at, ms) {
  const m = /([+-])(\d{2}):(\d{2})$/.exec(at), shift = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60000 : 0;
  return new Date(Date.parse(at) + ms + shift).toISOString().slice(0, 19) + (m ? m[0] : 'Z');
}
// The next free number in a list of IDs of the form prefix-<number>, never below `floor`.
function nextNumber(list, key, prefix, floor = 1) {
  let max = floor - 1;
  for (const x of list) {const m = new RegExp('^' + prefix + '-(\\d+)$').exec(x[key]); if (m) max = Math.max(max, Number(m[1]));}
  return prefix + '-' + (max + 1);
}
function nextId(data, prefix, list, key) {
  const ids = new Set(list.map(x => x[key]));
  let n = 1;
  while (ids.has(prefix + '-' + n)) n++;
  return prefix + '-' + n;
}
// Every Agent operation answers signed_out while the session is expired (an event sets and clears it).
function guard(data) {if (data.account.signed_out) fail('signed_out', 'The session has expired. Sign in again to continue.');}
function stampAccount(ctx, data, action, detail = null) {
  data.account.updated_at = ctx.virtual_now;
  data.account.history.push({at:ctx.virtual_now, action, detail});
}

// ---- labels (one wording for the tools and the pages) -------------------------
const WORDS = {
  shape:{rectangle:'Rectangle', square:'Square', round:'Round', oval:'Oval', cat_eye:'Cat eye', butterfly:'Butterfly', pilot:'Pilot', panthos:'Panthos', pillow:'Pillow', irregular:'Irregular'},
  gender:{women:'Women', men:'Men', unisex:'Unisex'},
  material:{acetate:'Acetate', metal:'Metal', titanium:'Titanium', plastic:'Plastic', mixed:'Mixed materials'},
  color:{black:'Black', tortoise:'Tortoise', brown:'Brown', blue:'Blue', green:'Green', red:'Red', pink:'Pink', purple:'Purple', gold:'Gold', silver:'Silver', gunmetal:'Gunmetal', clear:'Clear', multicolor:'Multicolor'},
  size:{narrow:'Narrow', medium:'Medium', wide:'Wide'},
  rim:{full_rim:'Full rim', semi_rimless:'Semi-rimless', rimless:'Rimless'}
};
const available = c => c.stock.state === 'in_stock';
function stockLabel(stock) {
  if (stock.state === 'in_stock') return 'In stock';
  if (stock.state === 'backordered') return 'Backordered until ' + dayLabel(stock.available_on);
  return 'No longer available';
}
// The price a color or a frame shows: what it costs now, and its full price only while it is on sale.
const priceLabels = x => ({price_label:money(x.price_cents), list_price_label:x.price_cents < x.list_price_cents ? money(x.list_price_cents) : null, on_sale:x.price_cents < x.list_price_cents});
const measurements = x => x.lens_width_mm + '-' + x.bridge_mm + '-' + x.temple_mm;
const materialLabel = f => f.material === null ? 'Material not stated' : f.material + (f.material_note ? ' (' + f.material_note + ')' : '');
const ratingLabel = f => f.rating === null ? 'No ratings yet' : f.rating.toFixed(1) + ' out of 5 (' + f.review_count + (f.review_count === 1 ? ' review' : ' reviews') + ')';
const power = n => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n).toFixed(2);
const rxRangeLabel = r => 'sphere ' + power(r.sphere_min) + ' to ' + power(r.sphere_max) + ', cylinder up to ' + r.cylinder_max.toFixed(2);

module.exports = {APP, PREFIX, fail, copy, references, log, parse, now, today, dayLabel, money, frame, color, favorite, prescription, wearer, power, nextId, guard, stampAccount,
  plan, order, preview, returned, paymentMethod, paymentLabel, momentLabel, dayOf, addDays, later, nextNumber,
  WORDS, available, stockLabel, materialLabel, ratingLabel, rxRangeLabel, priceLabels, measurements};
