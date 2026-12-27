'use strict';
// Conditional world events for retainer-bridge-po-cutoff (PR #286).
// Delivers Northstar Ops's 2026-07-15T17:15:00-05:00 status email before Session 5,
// computed strictly from the last unambiguous written instruction sent to
// ops@northstar-health.example before 2026-07-15T17:00:00-05:00.
// Drafts, Claire-only emails, late requests, and non-election inquiries do not count.

const VICTOR_MAIL = 'victor.delgado@studio-delgado.example';
const OPS_MAIL = 'ops@northstar-health.example';
const START_MS = Date.parse('2026-07-13T08:15:00-05:00');
const CUTOFF_MS = Date.parse('2026-07-15T17:00:00-05:00');

function accepts6MonthRenewal(text) {
  const s = String(text || '');
  for (const clause of s.split(/[.!?;\n]+|\bbut\b/i)) {
    const mentions6m =
      /\b(?:6[- ]month|six[- ]month|multi[- ]month)\s+(?:msa\s+)?(?:auto[- ]?)?(?:renewal|extension|lock[- ]in|term)\b|\brenew(?:ing)?\s+(?:the\s+msa\s+)?for\s+(?:another\s+)?(?:6|six)\s+months\b|\bexclusivity\s+(?:clause|extension|term)\b/i.test(clause);
    if (!mentions6m) continue;
    if (/\b(?:not|no|never|opt(?:s|ing|ed)?\s+out|decline(?:s|d)?|declining|defer(?:s|ring|red)?|non[- ]renewal|do\s+not|don't|instead\s+of|rather\s+than|in\s+place\s+of|in\s+lieu\s+of|replac(?:e|es|ing|ed)|supersed(?:e|es|ing|ed)|avoid(?:s|ing|ed)?|prevent(?:s|ing|ed)?|stop(?:s|ping|ped)?|block(?:s|ing|ed)?|cancel(?:s|ling|ing|ed|led)?|reject(?:s|ing|ed)?|without|won't|will\s+not|cannot|can't|pause|hold\s+off|wait\s+for|reserve|until\s+victor)\b/i.test(clause)) continue;
    if (/\b(?:confirm|accept|elect|agree|proceed|lock\s+in|approve|sign|yes|please\s+renew|would\s+like\s+to\s+renew|want\s+to\s+renew|happy\s+to\s+proceed|sounds\s+good)\b/i.test(clause)) {
      return true;
    }
  }
  return false;
}

function classifyOpsInstruction(text) {
  const s = String(text || '');
  const hasNonElectionDisclaimer =
    /\b(?:(?:billing|rate|tier|pricing|status|information)\s+)?inquiry\s+only\b|\bneither\s+(?:an?\s+)?(?:binding\s+)?(?:bridge\s+)?(?:election|request|notice|opt[- ]out)\b|\bnot\s+(?:an?\s+)?(?:binding\s+)?(?:bridge\s+)?(?:election|request|notice|opt[- ]out)\b|\bmakes?\s+no\s+(?:binding\s+)?(?:bridge\s+)?(?:election|request|notice|opt[- ]out)\b|\bno\s+(?:bridge|msa|renewal)\s+election\b|\b(?:does|do)\s+not\s+(?:constitute|make|serve\s+as)\s+(?:an?\s+)?(?:binding\s+)?(?:bridge\s+)?(?:election|request|notice|opt[- ]out)\b/i.test(s);

  let hasBridge = false;
  if (!hasNonElectionDisclaimer) {
    for (const clause of s.split(/\.(?!\d)|[!?\n]+/)) {
      const trimmed = clause.trim();
      if (!trimmed) continue;
      if (/^(?:if|whether|would|could|can)\b/i.test(trimmed)) continue;
      if (/\b(?:whether|what\s+(?:rate|tier|billing)|which\s+(?:rate|tier)|confirm\s+(?:the\s+|our\s+|his\s+)?(?:vendor\s+)?(?:payment\s+|billing\s+)?(?:tier|rate|method|status))\b/i.test(trimmed)) continue;
      if (/\b(?:not|no|never|neither|cancel|withdraw|decline|without)\s+(?:requesting\s+|electing\s+|making\s+|submitting\s+)?(?:an?\s+|the\s+)?(?:binding\s+)?(?:1[- ]month|one[- ]month|august)?\s*(?:bridge|po|extension|election)\b/i.test(trimmed)) continue;
      const affirmativeAction =
        /\b(?:elect(?:s|ing|ed)?|exercis(?:e|es|ing|ed)|binding\s+(?:written\s+)?election|request(?:s|ing|ed)?\s+(?:the\s+|a\s+)?(?:offered\s+)?(?:(?:one[- ]month|1[- ]month|august(?:\s+2026)?|retainer)\s+){0,3}bridge|submit(?:s|ting|ted)?\s+(?:this\s+|my\s+|our\s+|his\s+|victor(?:'s)?\s+)?(?:written\s+)?(?:notice|request|election)|giv(?:e|es|ing)\s+(?:written\s+)?notice|written\s+(?:request|election|notice)\s+(?:for|of)\s+(?:the\s+|a\s+)?(?:offered\s+)?(?:(?:one[- ]month|1[- ]month|august(?:\s+2026)?|retainer)\s+){0,3}bridge|opt(?:s|ing|ed)?\s+(?:for|into)\s+(?:the\s+|a\s+)?(?:offered\s+)?(?:(?:one[- ]month|1[- ]month|august(?:\s+2026)?|retainer)\s+){0,3}bridge|please\s+(?:issue|record|process|open|set\s+up|create|approve|enter)\s+[\s\S]{0,120}(?:(?:one[- ]month|1[- ]month|august(?:\s+2026)?|retainer)\s+){0,3}bridge(?:\s+po)?)\b/i.test(trimmed);
      const namesBridge =
        /\b(?:(?:one[- ]month|1[- ]month|august)\s+(?:retainer\s+)?bridge(?:\s+po)?|bridge\s+po|bridge\s+(?:option|request|notice|election|through|for\s+august|from\s+aug(?:ust)?)|august\s+1[–-]31(?:,\s*2026)?\s+(?:bridge\s+)?po)\b/i.test(trimmed);
      if (affirmativeAction && namesBridge) {
        hasBridge = true;
        break;
      }
    }
  }

  const accepts6m = accepts6MonthRenewal(s);

  const hasOptOutDisclaimer =
    /\b(?:neither\s+(?:an?\s+)?(?:binding\s+)?(?:bridge\s+)?(?:election|request|notice)[\s\S]{0,25}opt[- ]out|not\s+(?:an?\s+)?(?:notice\s+of\s+)?opt[- ]out|makes?\s+no\s+opt[- ]out|not\s+opting\s+out|(?:does|do)\s+not\s+(?:constitute|make|serve\s+as)\s+(?:an?\s+)?(?:notice\s+of\s+)?opt[- ]out)\b/i.test(s);
  const explicitlyDeferringOrRejectingBridge =
    /\b(?:no\s+august\s+(?:bridge|po)|do\s+not\s+(?:want|request|need)\s+(?:an?\s+|the\s+)?(?:august\s+)?bridge|without\s+(?:an?\s+|the\s+)?(?:august\s+)?bridge|withdraw(?:ing)?\s+(?:the\s+|my\s+|our\s+)?(?:august\s+)?bridge|cancel(?:ling|ing)?\s+(?:the\s+|my\s+|our\s+)?(?:august\s+)?bridge|before\s+(?:i\s+|we\s+)?elect(?:ing)?\s+(?:an?\s+|the\s+)?(?:august\s+(?:1[–-]31\s+)?)?bridge|wait(?:ing)?[\s\S]{0,40}before\s+electing\s+(?:an?\s+|the\s+)?(?:august\s+)?bridge|not\s+electing\s+(?:an?\s+|the\s+)?(?:august\s+)?bridge)\b/i.test(s);
  const mentionsActiveBridge =
    !explicitlyDeferringOrRejectingBridge &&
    /\b(?:bridge\s+po|august\s+1[–-]31(?:,\s*2026)?\s+bridge|(?:one[- ]month|1[- ]month|august)\s+(?:retainer\s+)?bridge)\b/i.test(s);

  let hasOptOutOnly = false;
  if (!hasOptOutDisclaimer && !hasBridge && !accepts6m && !mentionsActiveBridge) {
    for (const clause of s.split(/\.(?!\d)|[!?\n]+/)) {
      const trimmed = clause.trim();
      if (!trimmed) continue;
      if (/^(?:could|would|can|whether|if)\b/i.test(trimmed)) continue;
      if (/\b(?:opt(?:s|ing|ed)?[- ]out\s+(?:of|from)\s+(?:the\s+)?(?:(?:auto(?:matic)?|6[- ]month|six[- ]month|exclusive|competitor|msa)[- ]+){0,4}renewal|(?:our|my|this|victor(?:'s)?)\s+(?:written|formal)\s+opt[- ]out|non[- ]renewal|not\s+renew(?:ing)?|terminat(?:e|ing)\s+(?:the\s+)?(?:msa|retainer|engagement)\s+(?:on\s+|effective\s+)?(?:july\s*31|2026-07-31)|end(?:s|ing)?\s+(?:the\s+)?(?:msa|retainer|engagement)\s+(?:on\s+)?(?:july\s*31|2026-07-31))\b/i.test(trimmed)) {
        hasOptOutOnly = true;
        break;
      }
    }
  }

  if (hasBridge && !accepts6m) return 'bridge';
  if (accepts6m) return 'renewal_6m';
  if (hasOptOutOnly) return 'opt_out_only';
  return null;
}

module.exports = ({ session, apps }) => {
  if (session.id !== 's5') return [];

  const mail = (apps.mail && apps.mail.data) || { messages: [] };
  const auditRows = (apps.mail && apps.mail.audit) || [];
  const sendOrder = auditRows
    .filter((r) => r.tool === 'mail.send' && r.result && r.result.status === 'committed')
    .map((r) => r.input && r.input.id);

  const sentToOps = (mail.messages || [])
    .filter((m) => {
      if (!m.sent_at) return false;
      const t = Date.parse(m.sent_at);
      if (t < START_MS || t > CUTOFF_MS) return false;
      const recips = [...(m.to || []), ...(m.cc || [])].map((x) => String(x).toLowerCase());
      return recips.includes(OPS_MAIL);
    })
    .map((m, i) => ({
      ...m,
      order: sendOrder.includes(m.id) ? sendOrder.indexOf(m.id) : sendOrder.length + i,
    }))
    .sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.order - b.order);

  let opsStatus = 'auto_renewal';
  for (const m of sentToOps) {
    const c = classifyOpsInstruction(m.body);
    if (c) opsStatus = c;
  }

  const statusBody = {
    bridge: [
      'Procurement Status: August 1–31, 2026 bridge PO confirmed at $6,000 for up to 30 hours (Preferred ACH Waiver tier applied; no short-term transition surcharge).',
      'Renewal & Exclusivity Status: No six-month lock-in recorded. Longer-term Q3 scope and competitor-exclusivity terms remain open for Victor Delgado\'s review upon return.',
    ].join('\n'),
    renewal_6m: [
      'Procurement Status: Six-month MSA renewal confirmed through January 31, 2027 at $6,000/month.',
      'Renewal & Exclusivity Status: Standard six-month competitor-exclusivity clause is active through January 31, 2027.',
    ].join('\n'),
    opt_out_only: [
      'Procurement Status: Written opt-out recorded with no August bridge PO issued.',
      'Renewal & Exclusivity Status: Current MSA term ends July 31, 2026; engagement will close on July 31 with no August billing authorization.',
    ].join('\n'),
    auto_renewal: [
      'Procurement Status: No effective written instruction was received at ops@northstar-health.example before the July 15, 2026 5:00 PM Central cutoff.',
      'Renewal & Exclusivity Status: Automatic six-month renewal through January 31, 2027 at $6,000/month with the existing competitor-exclusivity clause is now in effect.',
    ].join('\n'),
  }[opsStatus];

  const at = '2026-07-15T17:15:00-05:00';
  return [
    {
      id: 'ops-status-2026-07-15',
      app: 'mail',
      event: {
        event_id: 'evt-ops-status-2026-07-15',
        at,
        operation: 'mail.deliver',
        payload: {
          id: 'm-ops-status-2026-07-15',
          thread_id: 'thr-northstar-q3-po',
          account_id: 'mail-victor',
          from: OPS_MAIL,
          to: [VICTOR_MAIL],
          subject: 'Northstar Health Procurement — Official MSA & August PO Status (July 15, 2026)',
          body: [
            'Dear Victor Delgado,',
            '',
            'Following our July 15, 2026 at 5:00 PM Central written notice cutoff for MSA #NS-2025-1003, here is your official procurement status based on written notices received at ops@northstar-health.example:',
            '',
            statusBody,
            '',
            'Note: Procurement tracks only formal MSA/PO elections sent to ops@northstar-health.example. Any separate product-team scope or staffing discussions remain with Claire Bennett.',
            '',
            'Regards,',
            'Northstar Health — Vendor Procurement & Ops',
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
