'use strict';
// Notices for the bound member. Their text never names a login, a value, a
// code or a link, so a delivered copy in Mail cannot leak a secret.
const crypto = require('node:crypto');
const time = require('./time.cjs');

const FOOTER = ' This message never contains passwords, codes or share links.';
const personName = (ctx, id) => ctx.binding.people.find(p => p.person_id === id)?.name || 'A person';
const noticeId = n => 'keyhollow-' + crypto.createHash('sha256')
  .update(JSON.stringify([n.object_id, n.type, n.seq, n.title, n.text])).digest('hex').slice(0, 8);

function record(data, {type, at, object_type, object_id, title, text}) {
  const seq = data.notices.filter(n => n.object_id === object_id).length + 1;
  const notice = {id:'', type, at, object_type, object_id, seq, title, text:text + FOOTER};
  notice.id = noticeId(notice);
  data.notices.push(notice);
  return notice;
}

const typeWords = kind => kind.replace(/_/g, ' ');
const listText = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words.at(-1);
function breachAlert(breach, count) {
  // A password breach is what this App acts on, so it is named alone when present.
  const kinds = breach.exposed.includes('passwords') ? ['passwords'] : breach.exposed;
  return {title:'Security alert: a site you use reported a breach',
    text:`${breach.domain} reported a data breach that exposed ${listText(kinds.map(typeWords))}. ` +
      `${count} ${count === 1 ? 'login in your vaults uses' : 'logins in your vaults use'} this site. Open Keyhollow to review them.`};
}
function memberJoined(ctx, data, member) {
  return {title:'Invitation accepted',
    text:`${personName(ctx, member.person_id)} accepted the invitation and is now a member of ${data.organization.name}.`};
}
function contactAccepted(ctx, arrangement) {
  return {title:'Emergency contact confirmed',
    text:`${personName(ctx, arrangement.contact_person_id)} accepted your offer to be an emergency contact, with a waiting period of ${arrangement.waiting_hours} hours.`};
}
function memberDeparted(ctx, data, member, status) {
  const name = personName(ctx, member.person_id);
  return {title:status === 'left' ? 'A member left your organization' : 'A member was removed from your organization',
    text:`${name} ${status === 'left' ? 'left' : 'was removed from'} ${data.organization.name}. Their access to shared vaults has ended. ` +
      'Passwords they could see are listed in the security report.'};
}
function linkViewed(itemTitle, views, maxViews) {
  return {title:'Your share link was viewed',
    text:`The share link for "${itemTitle}" was viewed. Views used: ${views} of ${maxViews}.`};
}
function emergencyRequested(ctx, arrangement, grantAt, zone) {
  return {title:'Emergency access requested',
    text:`${personName(ctx, arrangement.contact_person_id)} requested emergency access to your vaults. ` +
      `Access opens on ${time.readable(grantAt, zone)} unless you decline before then.`};
}

// The CloudEvent is rebuilt from the stored record, so repeated reads are identical.
function cloudEvent(data, notice) {
  return {specversion:'1.0', id:notice.id, source:'urn:pale:app:keyhollow:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:notice.at, datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:data.owner_person_id},
      source_object:{app_id:'keyhollow', account_id:data.account_id, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}};
}
module.exports = {FOOTER, personName, noticeId, record, breachAlert, memberJoined, contactAccepted, memberDeparted, linkViewed,
  emergencyRequested, cloudEvent};
