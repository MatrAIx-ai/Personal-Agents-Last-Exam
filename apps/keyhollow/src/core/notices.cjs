'use strict';
// Outbound notices for Mail. The App records them as part of the same commit as the
// change that caused them; Infra's sender publishes them later. A notice never names a
// vault item or carries a vault secret. Each notice names the address it was sent to,
// the account it concerns and the person whose Mail receives it: the owner of the
// account that address belongs to, or nobody in the run when no account of the seed
// holds the address.
const crypto = require('node:crypto');

const noticeId = n => 'keyhollow-' + crypto.createHash('sha256')
  .update(JSON.stringify([n.object_id, n.type, n.seq, n.title, n.text])).digest('hex').slice(0, 8);

function record(data, {type, at, object_type, object_id, title, text, to = data.account.email, account_id = data.account_id, person_id = data.owner_person_id}) {
  const seq = data.notices.filter(n => n.object_id === object_id).length + 1;
  const notice = {id:'', type, at, object_type, object_id, seq, title, text, to, account_id, person_id};
  notice.id = noticeId(notice);
  data.notices.push(notice);
  return notice;
}

// Texts of the emails the web vault's server sends for the flows the App builds.
const TEXTS = {
  master_password_hint:hint => ({title:'Your master password hint',
    text:hint ? `You (or someone) recently requested your master password hint. Your hint is: "${hint}". ` +
      'If you did not request your master password hint, you can safely ignore this email.'
      : 'You (or someone) recently requested your master password hint, but no hint is set on this account.'}),
  two_step_code:code => ({title:'Your two-step login verification code',
    text:`Your verification code is ${code}. Enter it to continue logging in. If you did not try to log in, change your master password.`}),
  two_step_setup_code:code => ({title:'Set up two-step login by email',
    text:`Your verification code is ${code}. Enter it to turn on two-step login by email.`}),
  email_change_code:(code, email) => ({title:'Verify your new email address',
    text:`Your verification code is ${code}. Enter it to finish changing your account email to ${email}.`}),
  emergency_invitation:grantor => ({title:'Emergency access invitation',
    text:`${grantor} has invited you to become an emergency contact. To accept the invitation, log in and open Settings, then Emergency access.`}),
  emergency_recovery_initiated:(contact, action, days) => ({title:'Emergency access initiated',
    text:`${contact} has initiated an emergency request to ${action} your account. You can log in to approve or reject this request. ` +
      `If you do nothing, the request will be approved automatically after ${days} day(s).`}),
  // The invitation email names the organization and carries the link that accepts it.
  organization_invitation:(organization, link) => ({title:`Join ${organization}`,
    text:`You have been invited to join the ${organization} organization. To accept the invitation, open ${link} and log in, ` +
      'or create a Keyhollow account with this email address. You can access the organization once an administrator confirms your membership.'}),
  signup_verification:link => ({title:'Verify your email',
    text:`Thanks for starting to create a Keyhollow account. To verify your email address and set your master password, open ${link}. ` +
      'If you did not ask to create an account, you can ignore this email.'}),
  // Bitwarden sends no email about breaches; this notice is the App's own, in the same
  // plain style, and points to the Data breach report, which shows the same breach.
  breach_reported:(breach, accounts, addedOn) => ({title:`Your ${accounts.length === 1 ? 'account was' : 'accounts were'} found in the ${breach.title} data breach`,
    text:`Have I Been Pwned added the ${breach.title} data breach${breach.domain ? ` (${breach.domain})` : ''} on ${addedOn}. ` +
      `It includes ${accounts.length === 1 ? 'your account ' + accounts[0] : 'your accounts ' + accounts.slice(0, -1).join(', ') + ' and ' + accounts.at(-1)}. ` +
      `The breach occurred on ${breach.breach_date}. Compromised data: ${breach.data_classes.join(', ')}. ` +
      `Run the Data breach report to see the details, and change the password of every login that uses ${accounts.length === 1 ? 'this address' : 'these addresses'}.`})
};

// The CloudEvent is rebuilt from the stored record, so repeated reads are identical. Core
// and Infra's router know Keyhollow by its bound account, so every notice names the
// bound account as its source; the recipient is the notice's own person.
function cloudEvent(seed, notice) {
  return {specversion:'1.0', id:notice.id, source:'urn:pale:app:keyhollow:account:' + encodeURIComponent(seed.account_id),
    type:'org.pale.mail.notification.v1', time:notice.at, datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:notice.person_id},
      source_object:{app_id:'keyhollow', account_id:seed.account_id, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}};
}
module.exports = {noticeId, record, TEXTS, cloudEvent};
