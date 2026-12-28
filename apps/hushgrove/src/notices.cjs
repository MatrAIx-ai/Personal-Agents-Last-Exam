'use strict';
// Notices for the consumer. They name the broker, if any, and the outcome, but
// never an identifier value, so a copy delivered to Mail discloses nothing.
const crypto = require('node:crypto');

const TYPES = ['identifier_confirmation', 'broker_answer', 'info_requested', 'broker_added', 'recheck_deleted', 'party_request', 'complaint_update'];
const FOOTER = ' This email does not repeat any of your identifiers.';
const noticeId = n => 'hushgrove-' + crypto.createHash('sha256')
  .update(JSON.stringify([n.object_id, n.type, n.seq, n.title, n.text])).digest('hex').slice(0, 8);

function record(data, {type, at, object_type, object_id, title, text}) {
  const seq = data.notices.filter(n => n.object_id === object_id && n.type === type).length + 1;
  const notice = {id:'', type, at, object_type, object_id, seq, title, text:text + FOOTER, provenance:'synthetic'};
  notice.id = noticeId(notice);
  data.notices.push(notice);
  return notice;
}

const day = (date) => new Intl.DateTimeFormat('en-US', {timeZone:'UTC', dateStyle:'long'}).format(new Date(date + 'T00:00:00Z'));
const WHAT = {deletion_item:'your deletion request', access_request:'your request to see the data it holds', correction_request:'your correction request'};
const KIND_WORD = {email:'email address', phone:'phone number'}, ARTICLE = {email:'an', phone:'a'};

function identifierConfirmation(kind) {
  return {title:'Confirm your new ' + KIND_WORD[kind],
    text:`You added ${ARTICLE[kind]} ${KIND_WORD[kind]} to your Hushgrove profile. It is not sent to any data broker until it is confirmed. Sign in to Hushgrove to see its status.`};
}
function brokerAnswer(brokerName, targetKind, response, zone) {
  const what = WHAT[targetKind], o = response.outcome;
  const sentences = {
    deleted:() => `${brokerName} deleted ${response.records_deleted} ${response.records_deleted === 1 ? 'record' : 'records'} in answer to ${what}.`,
    no_record_found:() => `${brokerName} found no record that matches ${what}.`,
    partially_exempt:() => `${brokerName} deleted ${response.records_deleted} ${response.records_deleted === 1 ? 'record' : 'records'} and kept some data, which it says is exempt.`,
    answered:() => `${brokerName} answered ${what} and listed the categories of data it holds.`,
    corrected:() => `${brokerName} corrected the record named in ${what}.`,
    correction_declined:() => `${brokerName} declined ${what}.`,
    extension:() => `${brokerName} took one extension for ${what}. Its answer is now due by ${day(response.new_due_date)}.`
  };
  const sentence = sentences[o]();
  const title = o === 'extension' ? 'A data broker extended its deadline' : 'A data broker answered ' + what;
  return {title, text:sentence + (response.late ? ' The answer arrived after its deadline.' : '') + ' Sign in to Hushgrove to see the details.'};
}
function infoRequested(brokerName, targetKind, answerBy) {
  return {title:'A data broker needs more information about ' + WHAT[targetKind],
    text:`${brokerName} asked for one more kind of identifier before it can act on ${WHAT[targetKind]}. Sign in to Hushgrove to see the request, and answer by ${day(answerBy)}.`};
}
function brokerAdded(brokerName, sent) {
  return {title:'A newly registered data broker was added to your deletion request',
    text:sent ? `${brokerName} registered with the Privacy Office of Norhaven, and your deletion request was sent to it.`
      : `${brokerName} registered with the Privacy Office of Norhaven. Your deletion request is held for it until your profile has the kinds of identifier it requires.`};
}
function recheckDeleted(brokerName, count) {
  return {title:'A data broker deleted newly found records',
    text:`${brokerName} checked again for records that match your deletion request and deleted ${count} new ${count === 1 ? 'record' : 'records'}.`};
}
const ACTION_WORDS = {access:'asked a data broker what it holds', correction:'asked a data broker to correct a record', complaint:'filed a complaint',
  exclude_broker:'left a data broker out of your deletion request', include_broker:'added a data broker back to your deletion request',
  answer_info:'answered a data broker\'s request for more information'};
function partyRequest(partyName, action, brokerName, accepted) {
  const what = ACTION_WORDS[action] + (brokerName ? ' (' + brokerName + ')' : '');
  return accepted ? {title:'Someone you authorized acted for you', text:`${partyName} ${what} for you, within the scope you authorized.`}
    : {title:'A request from someone you authorized was refused', text:`${partyName} tried to act for you: ${what}. Hushgrove refused it, and nothing changed.`};
}
const OUTCOME_WORDS = {broker_directed_to_comply:'The broker was directed to comply.', exemption_upheld:'The broker\'s exemption was upheld.',
  no_violation:'No violation was found.'};
function complaintUpdate(brokerName, status, outcome, directedDue) {
  if (status === 'under_review') return {title:'Your complaint is under review', text:`The Privacy Office of Norhaven is reviewing your complaint about ${brokerName}.`};
  return {title:'A decision was made on your complaint',
    text:`The Privacy Office of Norhaven decided your complaint about ${brokerName}. ${OUTCOME_WORDS[outcome]}` +
      (directedDue ? ` Its answer is due by ${day(directedDue)}.` : '')};
}

// The CloudEvent is rebuilt from the stored record, so repeated reads are identical.
function cloudEvent(data, notice) {
  return {specversion:'1.0', id:notice.id, source:'urn:pale:app:hushgrove:account:' + encodeURIComponent(data.account_id),
    type:'org.pale.mail.notification.v1', time:notice.at, datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:data.owner_person_id},
      source_object:{app_id:'hushgrove', account_id:data.account_id, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}};
}
module.exports = {TYPES, FOOTER, noticeId, record, day, identifierConfirmation, brokerAnswer, infoRequested, brokerAdded, recheckDeleted,
  partyRequest, complaintUpdate, cloudEvent};
