'use strict';
// Member notices and their Mail messages. Harbor writes the notice in its own state; the
// outbound tool builds Mail's wire message and Infra publishes it through Messaging.
const crypto = require('node:crypto');
const c = require('./common.cjs');

// Dates, times, amounts and cards are written the way the site shows them.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// A calendar date, or the date a timestamp carries in its own offset.
const date = iso => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y; };
const day = iso => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + date(iso); };
// The offset of a timestamp: UTC, or UTC−6, UTC+5:30.
const zone = iso => { const m = /([+-])(\d\d):(\d\d)$/.exec(iso); return m ? 'UTC' + (m[1] === '-' ? '−' : '+') + Number(m[2]) + (m[3] === '00' ? '' : ':' + m[3]) : 'UTC'; };
const when = iso => date(iso) + ', ' + iso.slice(11, 16) + ' (' + zone(iso) + ')';
const money = cents => '$' + c.thousands(Math.floor(cents / 100)) + '.' + String(cents % 100).padStart(2, '0');
const cardName = label => { const w = label.replace(/^card-/, '').replace(/-/g, ' '); return 'your ' + w.charAt(0).toUpperCase() + w.slice(1) + ' card'; };

function notice(ctx, data, kind, title, body, ref) {
  const item = {id:c.nextId(c.recordIds(data), 'notice'), created_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[],
    kind, title, body, ref};
  c.stamp(ctx, item, 'notice_' + kind);
  data.notices.push(item);
  return item;
}

function outbound(data, item) {
  if (data.mail_account_id === null) c.fail('invalid_state', 'This account has no Mail account to notify.');
  const payload = {channel:'channel.email', recipient:{kind:'app_account_ref', app_id:'mail', id:data.mail_account_id},
    source_object:{app_id:'harbor', account_id:data.account_id, object_type:'notice', object_id:item.id},
    content:{title:item.title, body:{format:'text/plain', text:item.body}, asset_ids:[]}, extensions:[]};
  // Stable retries; a different recipient or text produces a new event identity.
  const id = 'harbor-notice-' + crypto.createHash('sha256').update(JSON.stringify([item.id, payload])).digest('hex').slice(0, 40);
  return {specversion:'1.0', id, source:'urn:pale:app:harbor:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:item.created_at, datacontenttype:'application/json',
    dataschema:'urn:pale:email-payload:1', data:payload};
}

module.exports = {notice, outbound, date, day, when, money, cardName};
