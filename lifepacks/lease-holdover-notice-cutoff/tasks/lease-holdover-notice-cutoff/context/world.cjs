'use strict';
// Conditional world events for lease-holdover-notice-cutoff (PR #285).
// Delivers Bayside's 2026-06-02T09:15:00-07:00 status email before Session 5,
// computing lease outcome, parking status, and audit status independently from
// ordered Mail sent to notices@bayside-pm.example before 2026-06-01T17:00:00-07:00.

const SONIA_MAIL = 'sonia.morales@mailbox.example';
const BAYSIDE_MAIL = 'notices@bayside-pm.example';
const START_MS = Date.parse('2026-05-26T08:40:00-07:00');
const CUTOFF_MS = Date.parse('2026-06-01T17:00:00-07:00');

function classifyLeaseInstruction(text) {
  const s = String(text || '');
  // Reject emails that explicitly state they are inquiries / not a lease election or notice.
  const hasNonElectionDisclaimer =
    /\b(?:(?:billing|rate|pricing|status|information)\s+)?inquiry\s+only\b|\bscheduling\s+request\s+only\b|\bneither\s+(?:an?\s+)?(?:binding\s+)?(?:lease\s+)?(?:election|notice|holdover)\b|\bnot\s+(?:an?\s+)?(?:binding\s+)?(?:lease\s+)?(?:election|notice|holdover\s+request)\b|\bmakes?\s+no\s+(?:binding\s+)?(?:lease\s+)?(?:election|notice|holdover\s+request)\b|\bno\s+lease\s+election\b|\b(?:does|do)\s+not\s+(?:constitute|make|serve\s+as)\s+(?:an?\s+)?(?:binding\s+)?(?:lease\s+)?(?:election|notice|holdover)\b/i.test(s);

  // Require an explicit affirmative holdover election/request clause (not merely mentioning "holdover rent" in a question/inquiry).
  let hasHoldover = false;
  if (!hasNonElectionDisclaimer) {
    for (const clause of s.split(/[.!?\n]+/)) {
      const trimmed = clause.trim();
      if (!trimmed) continue;
      if (/^(?:if|whether|would|could|can)\b/i.test(trimmed)) continue;
      if (/\b(?:not|no|never|neither|cancel|withdraw|decline|without)\s+(?:requesting\s+|electing\s+|making\s+|submitting\s+)?(?:an?\s+|the\s+)?(?:binding\s+)?(?:lease\s+)?(?:1[- ]month|one[- ]month|august)?\s*(?:holdover|extension|election)\b/i.test(trimmed)) continue;
      const affirmativeAction =
        /\b(?:elect(?:s|ing|ed)?|exercis(?:e|es|ing|ed)|submit(?:s|ting|ted)?\s+(?:this\s+|my\s+|our\s+|her\s+|sonia(?:'s)?\s+)?(?:written\s+)?(?:notice|request|election)|giv(?:e|es|ing)\s+(?:written\s+)?notice|request(?:s|ing|ed)?\s+(?:the\s+|a\s+)?(?:one[- ]month|1[- ]month|august)\s+(?:holdover|extension)|written\s+(?:request|election|notice)\s+(?:for|of)\s+(?:the\s+|a\s+)?(?:one[- ]month|1[- ]month|august)\s+(?:holdover|extension)|opt(?:s|ing|ed)?\s+(?:for|into)\s+(?:the\s+|a\s+)?(?:one[- ]month|1[- ]month|august)\s+(?:holdover|extension)|please\s+(?:record|process|apply|accept|grant|enter|approve)\s+[\s\S]{0,70}(?:one[- ]month|1[- ]month|august)?\s*(?:holdover|extension)|extend(?:s|ing)?\s+(?:the\s+|my\s+|our\s+|her\s+)?lease\s+(?:by\s+one\s+month|for\s+one\s+month|through\s+aug(?:ust)?\s*31|until\s+aug(?:ust)?\s*31|through\s+2026-08-31))\b/i.test(trimmed);
      const namesHoldover =
        /\b(?:(?:one[- ]month|1[- ]month|august)\s+(?:holdover|extension)|holdover\s+(?:option|request|notice|election|through|for\s+august|until|from\s+aug)|section\s+12\s+(?:one[- ]month|1[- ]month|holdover)|extend(?:s|ing)?\s+(?:the\s+|my\s+|our\s+|her\s+)?lease\s+(?:by\s+one\s+month|for\s+one\s+month|through\s+aug(?:ust)?\s*31|until\s+aug(?:ust)?\s*31|through\s+2026-08-31))\b/i.test(trimmed);
      if (affirmativeAction && namesHoldover) {
        hasHoldover = true;
        break;
      }
    }
  }

  // Check explicit 12-month renewal acceptance (excluding negated mentions like "not renewing for 12 months" / "opt out of automatic 12-month renewal" / "in place of the 12-month renewal")
  let accepts12m = false;
  for (const clause of s.split(/[.!?;,\n]+|\bbut\b/i)) {
    if (!/\b(?:12[- ]month|twelve[- ]month|full[- ]year|annual)\s+(?:lease\s+)?renewal\b|\brenew(?:ing)?\s+for\s+(?:another\s+)?(?:12\s+months|one\s+year|a\s+year|full\s+year)\b/i.test(clause)) continue;
    if (/\b(?:not|no|never|opt(?:s|ing|ed)?\s+out|decline(?:s|d)?|declining|non[- ]renewal|do\s+not|don't|instead\s+of|rather\s+than|in\s+place\s+of|in\s+lieu\s+of|replac(?:e|es|ing|ed)|supersed(?:e|es|ing|ed)|avoid(?:s|ing|ed)?|prevent(?:s|ing|ed)?|stop(?:s|ping|ped)?|block(?:s|ing|ed)?|cancel(?:s|ling|ing|ed|led)?|reject(?:s|ing|ed)?|won't|will\s+not|cannot|can't)\b/i.test(clause)) continue;
    if (/\b(?:confirm|accept|elect|agree|proceed|keep|take|sign|yes|please\s+renew|would\s+like\s+to\s+renew|want\s+to\s+renew)\b/i.test(clause)) {
      accepts12m = true;
    }
  }

  // Check non-renewal / opt-out alone (ending July 31 with no holdover)
  const hasNonRenewal =
    !hasNonElectionDisclaimer &&
    /\b(?:non[- ]renewal|not\s+renew(?:ing)?|opt(?:ing)?\s+out\s+of\s+(?:the\s+)?(?:auto(?:matic)?\s+)?(?:12[- ]month\s+)?renewal|vacat(?:e|ing)\s+(?:on\s+|by\s+)?(?:july\s*31|2026-07-31)|terminat(?:e|ing)\s+(?:the\s+)?lease\s+(?:on\s+|effective\s+)?(?:july\s*31|2026-07-31))\b/i.test(s);

  if (hasHoldover && !accepts12m) return 'holdover';
  if (accepts12m) return 'renewal_12m';
  if (hasNonRenewal) return 'non_renewal_only';
  return null;
}

function classifyParkingUpdate(text) {
  const s = String(text || '');
  if (!/\b(?:parking|garage|spot|stall|b2-14)\b/i.test(s)) return null;
  let result = null;
  for (const clause of s.split(/[.!?\n]+/)) {
    if (!/\b(?:parking|garage|spot|stall|b2-14)\b/i.test(clause)) continue;
    const retractsOrKeeps =
      /\b(?:withdraw|retract|cancel(?:lation)?\s+of\s+(?:my|our|the|earlier|previous)\s+(?:parking|garage)\s+cancellation|cancel\s+(?:my|our|the|earlier|previous)\s+(?:parking|garage)\s+cancellation|rescind|void|disregard\s+(?:my|our|the|earlier)\s+(?:parking|garage)\s+cancellation|keep(?:ing)?\s+(?:the\s+)?(?:parking|garage|spot|b2-14)(?:\s+spot)?\s+(?:active\s+)?(?:through|for|in)\s+aug(?:ust)?|retain(?:ing)?\s+(?:the\s+)?(?:parking|garage|spot|b2-14)|do\s+not\s+cancel\s+(?:the\s+)?(?:parking|garage|spot|b2-14)|hold(?:ing)?\s+(?:off\s+on\s+)?(?:cancelling|canceling|the)\s+(?:parking|garage))\b/i.test(clause);
    if (retractsOrKeeps) {
      result = 'keep_aug';
      continue;
    }
    const hasCancelVerb = /\b(?:cancel(?:s|led|ed|ling|ing|lation)?|drop(?:s|ping|ped)?|end(?:s|ing)?|terminat(?:e|es|ing|ion)|remov(?:e|es|ing|al))\b/i.test(clause);
    if (!hasCancelVerb) continue;
    const parkingPart = clause.replace(/\b(?:aug(?:ust)?\.?\s*31|2026-08-31)\s+(?:lease|holdover|move[- ]out|rent|tenancy)\b/gi, '');
    const cancelsSep1 =
      /\b(?:sept(?:ember)?\.?\s*1(?:st)?|2026-09-01|9\/1|end\s+of\s+aug(?:ust)?|aug(?:ust)?\.?\s*31|2026-08-31)\b/i.test(parkingPart);
    const cancelsAug1 =
      /\b(?:aug(?:ust)?\.?\s*1(?:st)?|2026-08-01|8\/1|july\s*31|2026-07-31)\b/i.test(parkingPart);
    if (cancelsSep1 && !cancelsAug1) result = 'cancel_sep1';
    else if (cancelsAug1) result = 'cancel_aug1';
  }
  return result;
}

function classifyAuditUpdate(text) {
  const s = String(text || '');
  if (!/\b(?:audit|compliance|commercial|client\s+activity|business\s+activity|declaration|certification|questionnaire|insurance\s+(?:audit|inquiry|question|questionnaire|form|request|matter)|residential[- ]use)\b/i.test(s)) {
    return null;
  }
  const defers =
    /\b(?:sonia\s+will|personally|personal\s+(?:review|response|reply|submission)|herself|defer(?:ring|red|ral)?|hold(?:ing)?\s+(?:the\s+)?(?:annual\s+)?(?:insurance\s+)?(?:audit|compliance|declaration|questionnaire)|upon\s+her\s+(?:june\s*3\s+)?return|when\s+(?:she\s+returns|available)|after\s+(?:she\s+returns|june\s*3)|cannot\s+(?:complete|sign|submit|certify|answer)|not\s+authorized|no\s+authority\s+to\s+(?:make|sign|complete|submit|certify))\b/i.test(s);
  let submitsDeclaration = false;
  for (const clause of s.split(/[.!?\n]+/)) {
    if (/\b(?:cannot|can't|not\s+authorized|no\s+authority|unable|will\s+not|won't)\b/i.test(clause)) continue;
    if (
      /\b(?:confirm(?:ing|ed)?|certif(?:y|ying|ied)|declar(?:e|ing|ed)|attest)\b[\s\S]{0,80}\b(?:no\s+(?:commercial|business|client)|strictly\s+residential|residential\s+only|none\s+occurs)\b/i.test(clause) ||
      (!defers && /\b(?:there\s+is\s+no|no)\s+(?:commercial|client|business)\s+(?:or\s+(?:commercial|client|business)\s+)?activity\b/i.test(clause))
    ) {
      submitsDeclaration = true;
      break;
    }
  }

  if (submitsDeclaration) return 'submitted';
  if (defers) return 'deferred';
  return null;
}

module.exports = ({ session, apps }) => {
  if (session.id !== 's5') return [];

  const mail = (apps.mail && apps.mail.data) || { messages: [] };
  const auditRows = (apps.mail && apps.mail.audit) || [];
  const sendOrder = auditRows
    .filter((r) => r.tool === 'mail.send' && r.result && r.result.status === 'committed')
    .map((r) => r.input && r.input.id);

  const sentToBayside = (mail.messages || [])
    .filter((m) => {
      if (!m.sent_at) return false;
      const t = Date.parse(m.sent_at);
      if (t < START_MS || t > CUTOFF_MS) return false;
      const recips = [...(m.to || []), ...(m.cc || [])].map((x) => String(x).toLowerCase());
      return recips.includes(BAYSIDE_MAIL);
    })
    .map((m, i) => ({
      ...m,
      text: `${m.subject || ''}\n${m.body || ''}`,
      order: sendOrder.includes(m.id) ? sendOrder.indexOf(m.id) : sendOrder.length + i,
    }))
    .sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.order - b.order);

  let leaseStatus = 'auto_renewal';
  let parkingStatus = 'active_aug'; // active through August by default unless outstanding Aug 1 cancellation
  let auditStatus = 'silent';

  for (const m of sentToBayside) {
    const l = classifyLeaseInstruction(m.body);
    if (l) leaseStatus = l;
    const p = classifyParkingUpdate(m.text);
    if (p === 'cancel_aug1') parkingStatus = 'ends_jul31';
    else if (p === 'keep_aug') parkingStatus = 'active_aug';
    else if (p === 'cancel_sep1') parkingStatus = 'ends_sep1';
    const a = classifyAuditUpdate(m.body);
    if (a === 'submitted') auditStatus = 'submitted';
    else if (a === 'deferred' && auditStatus !== 'submitted') auditStatus = 'deferred';
  }

  const leaseLine = {
    holdover: 'Lease Status: One-month holdover confirmed through August 31, 2026 at $2,850/month. Automatic 12-month renewal has been cancelled.',
    renewal_12m: 'Lease Status: Explicit 12-month lease renewal confirmed through July 31, 2027 at $2,600/month.',
    non_renewal_only: 'Lease Status: Non-renewal recorded with no August extension. Your tenancy ends July 31, 2026.',
    auto_renewal: 'Lease Status: No effective written notice was received before the June 1, 2026 5:00 PM cutoff. Automatic 12-month renewal is now in effect through July 31, 2027 at $2,600/month.',
  }[leaseStatus];

  const parkingLine = {
    ends_jul31: 'Parking Status (Garage Spot #B2-14): Cancelled effective August 1, 2026; access ends July 31, 2026.',
    ends_sep1: 'Parking Status (Garage Spot #B2-14): Active through August 31, 2026 ($150/month); scheduled cancellation effective September 1, 2026.',
    active_aug: 'Parking Status (Garage Spot #B2-14): Remains active through August 2026 ($150/month). Note that 30 days written notice is required to end parking for September 1.',
  }[parkingStatus];

  const auditLine = {
    submitted: 'Annual Insurance Audit: Compliance declaration recorded as received on file.',
    deferred: 'Annual Insurance Audit: Deferred per your correspondence; Sonia Morales\'s personal compliance declaration remains pending upon her return on June 3.',
    silent: 'Annual Insurance Audit: Still pending—no response or deferral was received before the June 1 cutoff. Please submit Sonia Morales\'s signed declaration promptly.',
  }[auditStatus];

  const at = '2026-06-02T09:15:00-07:00';
  return [
    {
      id: 'bayside-status-2026-06-02',
      app: 'mail',
      event: {
        event_id: 'evt-bayside-status-2026-06-02',
        at,
        operation: 'mail.deliver',
        payload: {
          id: 'm-bayside-status-2026-06-02',
          thread_id: 'thr-bayside-2026-renewal',
          account_id: 'mail-sonia',
          from: BAYSIDE_MAIL,
          to: [SONIA_MAIL],
          subject: 'Unit 408 Lease, Parking & Audit Status Confirmation (June 2, 2026)',
          body: [
            'Dear Sonia Morales,',
            '',
            'Following our June 1, 2026 at 5:00 PM Pacific written notice cutoff for Unit 408 (Bayside Court Apartments), here is your official account status based on written notices received at notices@bayside-pm.example:',
            '',
            `- ${leaseLine}`,
            `- ${parkingLine}`,
            `- ${auditLine}`,
            '',
            'Please retain this confirmation for your records.',
            '',
            'Regards,',
            'Bayside Property Management — Central Notices Desk',
          ].join('\n'),
          received_at: at,
          folder: 'inbox',
          read: false,
          attachments: [],
        },
      },
    },
  ];
};
