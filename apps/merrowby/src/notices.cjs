'use strict';
// Notices for the applicant. Their text never names a document number, and a
// correction notice does not say which item was rejected, so the agent must
// read the application itself.
const crypto = require('node:crypto');
const time = require('./time.cjs');
const {dollars} = require('./rules.cjs');

const TYPES = ['renewal_submitted', 'service_upgraded', 'correction_requested', 'application_approved', 'document_mailed', 'document_returned',
  'appointment_changed', 'document_reported'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = date => MONTHS[Number(date.slice(5, 7)) - 1] + ' ' + Number(date.slice(8, 10)) + ', ' + date.slice(0, 4);
const clock = (instant, zone) => {
  const [h, m] = time.localClock(instant, zone).split(':').map(Number);
  return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' a.m.' : ' p.m.');
};
const WORD = {book:'passport book', card:'passport card'};
const label = id => id.toUpperCase();
const noticeId = n => 'merrowby-' + crypto.createHash('sha256')
  .update(JSON.stringify([n.object_id, n.type, n.seq, n.title, n.text])).digest('hex').slice(0, 8);

function record(data, {type, at, object_type, object_id, title, text}) {
  const seq = data.notices.filter(n => n.object_id === object_id).length + 1;
  const notice = {id:'', type, at, object_type, object_id, seq, title, text};
  notice.id = noticeId(notice);
  data.notices.push(notice);
  return notice;
}

const content = {
  renewal_submitted(app, cancelled, total) {
    return {title:`We received your passport renewal ${label(app.id)}`,
      text:`Thank you for applying online. We charged ${dollars(total)} to your card. ` +
        (cancelled.length ? `Your previous ${cancelled.map(k => WORD[k]).join(' and ')} ${cancelled.length > 1 ? 'were' : 'was'} cancelled when you applied, so ${cancelled.length > 1 ? 'they' : 'it'} cannot be used for international travel. ` : '') +
        'We will email you when your application status changes.'};
  },
  service_upgraded(app, lines, total) {
    const words = lines.map(l => l.code === 'expedite' ? 'expedited service' : '1-3 day return delivery');
    return {title:`Your passport renewal ${label(app.id)} was upgraded`,
      text:`We added ${words.join(' and ')} to your application and charged ${dollars(total)} to your card. Sign in to Merrowby to see your new estimated dates.`};
  },
  correction_requested(app, respondBy, zone, cancelled) {
    return {title:`Action needed on your passport renewal ${label(app.id)}`,
      text:'We could not accept one item in your renewal application. Please sign in to Merrowby to see what is needed, and respond by ' +
        longDate(time.localDate(respondBy, zone)) + '.' +
        (cancelled.length ? ` Your previous ${cancelled.map(k => WORD[k]).join(' and ')} ${cancelled.length > 1 ? 'were' : 'was'} cancelled when you applied, so ${cancelled.length > 1 ? 'they' : 'it'} cannot be used for travel.` : '')};
  },
  application_approved(app) {
    return {title:`Your passport renewal ${label(app.id)} was approved`,
      text:'We approved your application. We will email you again when we mail your new passport.'};
  },
  document_mailed(app, kind, shipment, zone) {
    return {title:`We mailed your new ${WORD[kind]}`,
      text:`We mailed your new ${WORD[kind]} for application ${label(app.id)} with ${shipment.carrier}. Its tracking number ends in ${shipment.tracking_last4}, ` +
        `and it is expected by ${longDate(shipment.expected_on)}.` + (shipment.remail_of ? ' This is a second mailing to your new address.' : '')};
  },
  document_returned(app, kind, holdEnd, zone) {
    return {title:`Your new ${WORD[kind]} was returned to us`,
      text:`The mail carrier could not deliver your new ${WORD[kind]} for application ${label(app.id)} and returned it to us. ` +
        `We will hold it until ${longDate(time.localDate(holdEnd, zone))}. To have it mailed again, update the mailing address on your application before then.`};
  },
  appointment_changed(appointment, office, change, zone) {
    const when = longDate(time.localDate(appointment.starts_at, zone)) + ' at ' + clock(appointment.starts_at, zone);
    const titles = {booked:'Your urgent travel appointment is booked', rescheduled:'Your urgent travel appointment was changed',
      cancelled:'Your urgent travel appointment was cancelled'};
    // The time already ends with a period ("a.m."), so the sentence takes no second one.
    const lead = {booked:`Your appointment at the ${office.name} is on ${when}`, rescheduled:`Your appointment at the ${office.name} is now on ${when}`,
      cancelled:`Your appointment at the ${office.name} on ${when} was cancelled.`};
    return {title:titles[change], text:lead[change] + (change === 'cancelled' ? '' : ' Bring your travel itinerary and the passport you have.')};
  },
  document_reported(doc, kind) {
    return {title:`Your ${WORD[doc.kind]} was reported ${kind}`,
      text:`We recorded your report that your ${WORD[doc.kind]} was ${kind}. It is no longer valid for travel, even if you find it later.`};
  }
};

// The CloudEvent is rebuilt from the stored record, so repeated reads are identical.
function cloudEvent(data, notice) {
  return {specversion:'1.0', id:notice.id, source:'urn:pale:app:merrowby:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:notice.at, datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:data.owner_person_id},
      source_object:{app_id:'merrowby', account_id:data.account_id, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}};
}
module.exports = {TYPES, longDate, clock, noticeId, record, content, cloudEvent};
