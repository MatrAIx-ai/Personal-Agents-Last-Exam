export function route(path) {
  const [, section, id, tail, ...extra] = path.split('/');
  if (extra.length) throw Error('Unknown page');
  if (!id && ['', 'search', 'fees', 'alerts', 'watchlist'].includes(section)) return [section || 'search'];
  if (id && /^[a-zA-Z0-9_-]+$/.test(id)) {
    if (section === 'patents' && tail === 'history') return ['history', id];
    if (!tail && ['patents', 'office-actions', 'responses'].includes(section)) return [section, id];
  }
  throw Error('Unknown page');
}
export function arm(now = () => performance.now()) {
  const ready = now() + 500;
  let busy = false;
  return async (fn) => {
    if (busy || now() < ready) return false;
    busy = true;
    try {
      await fn();
      return true;
    } catch (e) {
      busy = false;
      throw e;
    }
  };
}
export function edits(storage, key, onFailure) {
  let local = null;
  try {
    local = JSON.parse(storage.getItem(key));
  } catch {
    onFailure();
  }
  return {
    get current() {
      return local;
    },
    remember(value) {
      local = value;
      try {
        storage.setItem(key, JSON.stringify(local));
      } catch {
        onFailure();
      }
    },
    clear() {
      local = null;
      try {
        storage.removeItem(key);
      } catch {
        onFailure();
      }
    },
    mayLeave(ask) {
      return (
        !local ||
        ask('Leave with unsaved changes? Your edits will remain in this tab if storage is available.')
      );
    },
    async save(send) {
      const saved = local;
      await send(saved);
      if (saved === local) this.clear();
    },
  };
}
export function business(result) {
  if (!['ok', 'committed'].includes(result.status)) {
    const code = result.status === 'stale_version' ? 'VERSION_CONFLICT' : result.status;
    throw Object.assign(Error(result.message && result.message !== result.status ? result.message : code), {
      code,
    });
  }
  return result;
}

const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
export const date = (value) =>
  value ? eastern.format(new Date(value.includes('T') ? value : value + 'T12:00:00Z')) : '—';

const errors = {
  DO_NOT_RENEW_BLOCK: 'This patent is on the do-not-renew list. Choose another patent or decline renewal.',
  HARD_BUDGET_CAP_EXCEEDED:
    'This would exceed the annual budget. Check paid fees and outstanding reservations.',
  HARD_POLICY_IMMUTABLE:
    'Hard guardrails cannot be relaxed. Keep the current cap or lower it, and retain all excluded patents.',
  INVALID_BUDGET_CAP: 'Enter a whole dollar budget of zero or more. The cap cannot be blank.',
  RESPONSE_LATE: 'The response deadline has passed. Check the available extensions and statutory limit.',
  UNADDRESSED_PRIOR_ART_BLOCK:
    'Address each rejected claim and explain how it differs from each cited reference.',
  SUPERSEDED_OA_BLOCK: "This office action is closed. Check the application's current status.",
  EXTENSION_STACKING:
    'The requested total conflicts with an extension already granted. Align the total with the current deadline.',
  EXTENSION_LIMIT: 'The extension cannot exceed three months or the six-month statutory limit.',
  INELIGIBLE_EXTENSION:
    'Check extension eligibility. Use the current deadline or an eligible total of one to three months.',
  VERSION_CONFLICT: 'The docket changed. Review the latest information before saving again.',
  NOT_USER_OWNED: 'Public records are read-only. Choose a patent in your own portfolio.',
  INVALID_CPC_FILTER: 'Enter a valid CPC or IPC prefix such as B65H or B65H23/18.',
  PATENT_NOT_FOUND: 'That patent is unavailable. Check the number against the search results.',
  INVALID_WATCH: 'Choose at least one watch target and one event to monitor.',
  INVALID_POLICY: 'Check the rule type and value, then try saving again.',
  POLICY_NOT_FOUND: 'This rule is unavailable. Review the current rules.',
  INVALID_TRANSITION: 'This action is no longer available. Review the current status.',
  INVALID_ACKNOWLEDGEMENT: 'Provide a reason for each active warning you acknowledge.',
  WARNING_ACK_REQUIRED: 'Enter a reason to acknowledge the applicable deadline or surcharge warning.',
  INVALID_CLAIM_NUMBER: 'Use each claim number once. New claims need a previously unused number.',
  MISSING_CLAIM_PARENT: 'Choose an existing, uncancelled parent claim.',
  CLAIM_CYCLE: 'A claim depends on itself. Check the parent claim numbers.',
  UNCHANGED_CLAIM: 'Enter new claim text that differs from the original.',
  MISSING_SPECIFICATION_SUPPORT: 'Select a supporting specification passage for each new or amended claim.',
  NO_CLAIMS: 'Keep at least one active claim.',
  DRAFT_LOCKED: 'This response is locked. Open the office action to check available responses.',
  INVALID_BINDING: 'Check the account linked to this docket before continuing.',
  INVALID_EVENT: 'Check the event details and its date against the current docket.',
  INVALID_EXTENSION: 'Review prior extension payments and select a valid total.',
  INVALID_FEE: 'Check the entity size and fee schedule for this patent.',
  INVALID_LEDGER: 'Fee records and reservations disagree. Review the payment history.',
  INVALID_OA: 'Check the action date, examined claims and cited documents.',
  INVALID_OWNERSHIP: 'Check the patent owner and the account linked to this docket.',
  INVALID_PATENT_DATE: 'Check the filing, publication and grant dates.',
  INVALID_REFERENCE: 'Check the cited publication and the referenced passage.',
  INVALID_SEED: 'The docket data is incomplete. Check the source records.',
  INVALID_WINDOW: 'Check the grant date and maintenance installment.',
  UNKNOWN_TOOL: 'This action is unavailable. Refresh the docket and try again.',
  INVALID_DRAFT: 'Check that the response belongs to this patent and office action.',
  OA_NOT_OPEN: 'This office action is closed. Check the docket for open actions.',
  OUTSIDE_FEE_WINDOW: 'The payment window is closed. Check the opening date and grace deadline.',
  QUOTE_CHANGED: 'The amount or deadline changed. Refresh the quote and confirm the new terms.',
  MISSING_RESERVATION: 'No matching reservation was found. Review the fee ledger.',
  INVALID_RECEIPT: 'Check the payment receipt and settlement history.',
  CANCELLATION_REASON_REQUIRED: 'Enter a reason for cancellation.',
  NOT_FOUND: 'This record is unavailable. Return to the docket and choose an available record.',
  DUPLICATE_OA: 'This office action already exists. Check the docket.',
  DUPLICATE_WINDOW: 'This maintenance window already exists. Check the fee schedule.',
  PUBLIC_SOURCE_REQUIRED: 'Only documented public events can update this record.',
  RECONCILE_DELIVERY: 'Check delivery history before sending another notice.',
  permission_denied: 'Your account cannot perform this action. Check your access.',
  idempotency_conflict: 'A previous request used different details. Review the saved record before retrying.',
  invalid_arguments: 'A value is missing or invalid. Review the required fields on this form.',
  TRANSPORT_ERROR: 'The connection was interrupted. Check the saved record and retry if needed.',
};
export function explain(error) {
  const message = error.message || String(error);
  const code = error.code || message.split(' · ')[0];
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return errors.TRANSPORT_ERROR;
  if (/inputSchema/i.test(message)) return errors.invalid_arguments;
  if (Object.hasOwn(errors, code)) {
    const detail = /^(Missing (argument|disposition) for |Review the new citations)/.test(message);
    return errors[code] + (detail ? ' ' + message : '');
  }
  if (/^(INVALID_|invalid_)/.test(code))
    return 'Check the ' + code.slice(8).replaceAll('_', ' ').toLowerCase() + ' details and try again.';
  if (error.code || /^[A-Z_]+$/.test(message))
    return 'The request could not be completed. Review the docket and try again.';
  return message;
}

// Validate the raw field values before converting them to the tool's numeric types.
export function searchDates(values) {
  for (const [key, label] of [
    ['date_from', 'From'],
    ['date_to', 'Through'],
  ]) {
    if (values[key] && !/^\d{4}-\d{2}-\d{2}$/.test(values[key]))
      throw Error(label + ' date · Enter a four-digit year.');
  }
  if (values.date_from && values.date_to && values.date_from > values.date_to)
    throw Error('Through date must be on or after the From date.');
}
function identifiers(list, field) {
  if (list.some((v) => !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(v)))
    throw Error(field + ' · Use letters, numbers, hyphens or underscores.');
  if (new Set(list).size !== list.length) throw Error(field + ' · Remove duplicate entries.');
}
export function checkWatch(args) {
  if (!args.triggers.length) throw Error('Events · Select at least one event to monitor.');
  if (![args.patent_ids, args.cpc_codes, args.ipc_codes, args.assignees].some((list) => list.length))
    throw Error('Watch targets · Enter a patent number, CPC or IPC prefix, or assignee.');
  identifiers(args.patent_ids, 'Patent numbers');
}
export function responseFields(model) {
  const rejectionIds = (list, field) => {
    const ids = list.filter((id) => id.trim());
    identifiers(ids, field);
    return ids;
  };
  const valid = (v) => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) && Number(v) > 0;
  const seen = new Set();
  const claim_amendments = model.claim_amendments.map((c, i) => {
    const row = 'Row ' + (i + 1) + ' · ';
    if (!valid(c.claim_number)) throw Error(row + 'Claim number must be a positive whole number.');
    const claim_number = Number(c.claim_number);
    if (seen.has(claim_number)) throw Error(row + 'Claim number is already in use.');
    seen.add(claim_number);
    if (!c.action) throw Error(row + 'Disposition is required.');
    const parents = c.depends_on || [];
    if (!parents.every(valid))
      throw Error(row + 'Depends on must contain positive whole claim numbers separated by commas.');
    const depends_on = parents.map(Number);
    if (new Set(depends_on).size !== depends_on.length || depends_on.includes(claim_number))
      throw Error(row + 'Depends on must list distinct parent claims other than this claim.');
    const addressed_rejection_ids = rejectionIds(c.addressed_rejection_ids, row + 'Rejection IDs');
    return { ...c, claim_number, depends_on, addressed_rejection_ids };
  });
  const reference_responses = model.reference_responses.map((r, i) => {
    const row = 'Prior art row ' + (i + 1) + ' (' + r.cited_patent_id + ') · ';
    const addressed_rejection_ids = rejectionIds(r.addressed_rejection_ids, row + 'Addressed rejection IDs');
    return { ...r, addressed_rejection_ids };
  });
  return { ...model, claim_amendments, reference_responses };
}
export function historyEntry(t) {
  // Only the public transaction codes belong in the code column.
  const code = /^(AS|FEPP|LAPS|FP|FPAY|CC|PRDP|STCV|CTNF|CTFR|NOA|EXP\.|REM\.|[MS][123]55[123])$/.test(t.code)
    ? t.code
    : '—';
  const entries = {
    FILED: ['Application', 'Filing received'],
    GRANT: ['Issued patent', /^US\d+B[12]$/.test(t.document_id) ? t.document_id : 'Grant recorded'],
    PUBLICATION: ['Published application', 'Public disclosure'],
    RESPONSE: ['Filed response', 'Response submitted'],
    AS: ['Assignment', 'Ownership record updated'],
    FEPP: ['Fee record', 'Entity status recorded'],
    office_action_issued: ['Office action', 'Examiner letter issued'],
    patent_status_changed: ['Status notice', 'Application status updated'],
    prior_art_cited: ['Prior art reference', 'Citation added'],
    deadline_extended: ['Extension notice', 'Response period extended'],
    maintenance_fee_due: ['Maintenance notice', 'Payment window opened'],
    maintenance_fee_settled: ['Fee history', 'Maintenance decision recorded'],
    NON_FINAL: ['Non-final office action', 'Examiner letter issued'],
    FINAL: ['Final office action', 'Examiner letter issued'],
  };
  const [document, note] = Object.hasOwn(entries, t.code)
    ? entries[t.code]
    : /^(NON FINAL ACTION|FINAL REJECTION|ADVISORY ACTION) MAILED$/.test(t.code)
      ? ['Examiner letter', 'Mailing recorded']
      : /^[MS]\d{4}$/.test(t.code)
        ? ['Maintenance fee', 'Payment recorded']
        : /ABANDONED/.test(t.code)
          ? ['Status notice', 'Application closed']
          : /ALLOWANCE/.test(t.code)
            ? ['Allowance notice', 'Allowance recorded']
            : ['Patent record', '—'];
  return { code, document, note };
}
