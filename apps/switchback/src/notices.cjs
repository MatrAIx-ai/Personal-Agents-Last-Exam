'use strict';
// Outgoing notices. Each committed write or event stores its notices in the
// same commit; a host-side Messaging caller publishes them to Mail's
// channel.email contract (urn:pale:email-message:2) using the notice ID as the
// CloudEvents id. Switchback does not record delivery.
const {iso} = require('./clock.cjs');
const {nextId} = require('./ids.cjs');

function lines(fields) {
  return fields.filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${v}`).join('\n');
}

function money(cents) {
  return '$' + (cents / 100).toFixed(2);
}

// Notice text reads the way the pages show it: reservation numbers without
// their record prefix, dates and times in words, sites by name and loop. The
// stored IDs stay in source_object for the Mail side to link back.
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function ref(reservationId) {
  return String(reservationId).replace(/^res-/, '');
}

function day(date) {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number), x = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[x.getUTCDay()]}, ${MONTHS[m - 1]} ${d}, ${y}`;
}

function stay(arrival, departure) {
  return `${day(arrival)} to ${day(departure)}`;
}

// A facility-time instant such as 2027-06-18T21:00:00-07:00 as "Fri, Jun 18, 2027 at 9:00 PM".
function when(instant) {
  const [hh, mm] = instant.slice(11, 16).split(':').map(Number);
  return `${day(instant)} at ${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
}

function siteName(site) {
  return site ? `${site.name}, loop ${site.loop}` : 'your site';
}

// A site inside a sentence. Some published names already say "site" ("Lewis Lake site #2"); the word is not said twice.
function atSite(site) {
  return /\bsite\b/i.test(site.name) ? site.name : `site ${site.name}`;
}

function notify(ctx, data, {kind, title, fields, object_type, object_id}) {
  const id = nextId(data.notices, 'sb-notice');
  const message = {
    specversion: '1.0',
    id,
    source: `urn:pale:app:switchback:account:${data.account_id}`,
    type: 'org.pale.mail.notification.v1',
    time: ctx.virtual_now,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: data.owner_person_id},
      source_object: {app_id: 'switchback', account_id: data.account_id, object_type, object_id},
      content: {
        title: title.slice(0, 200),
        body: {format: 'text/plain', text: lines(fields)},
        asset_ids: [],
      },
      extensions: [],
    },
  };
  data.notices.push({id, kind, created_at: ctx.virtual_now, object_type, object_id, message});
  return id;
}

module.exports = {notify, money, iso, ref, day, stay, when, siteName, atSite};
