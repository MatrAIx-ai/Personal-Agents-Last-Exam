'use strict';
// Record consistency for seeds and for the data after every commit. Core runs
// the seed schema first; these checks cover what a schema cannot express: no
// stored derived status, dates in order, the selector limits, and that every
// logged disclosure obeyed the rules in force at its time.
const {fail} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {noticeId} = require('./notices.cjs');

const DERIVED = ['overdue', 'answer_lapsed', 'recheck_overdue', 'expired', 'unverified'];
const ms = Date.parse;
const ordered = list => list.every((x, i) => !i || ms(x.at) >= ms(list[i - 1].at));

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  if (!ctx.binding.people.some(p => p.person_id === data.owner_person_id) || !ctx.binding.accounts.some(x => x.app_id === ctx.app_id &&
      x.account_id === data.account_id && x.owner_person_id === data.owner_person_id)) bad('The account and its owner must be in the binding.');
  const zone = data.agency.time_zone, p = data.policy;
  if (!time.validZone(zone)) bad('Unknown IANA time zone ' + zone + '.');
  const versions = p.consent_statements.map(s => s.version);
  if (new Set(versions).size !== versions.length || p.consent_statements.some((s, i) => !time.validDate(s.effective_on) ||
    (i && s.effective_on <= p.consent_statements[i - 1].effective_on))) bad('Consent statements need distinct versions in date order.');
  const acct = data.account;
  if (!time.validDate(acct.date_of_birth) || !rules.validEmail(acct.notice_email) || !ordered(acct.history)) bad('The account has an invalid date, notice address or history.');
  const unique = (list, what) => { if (new Set(list.map(r => r.id)).size !== list.length) bad('Duplicate ' + what + ' ID.'); };
  const histories = (list, what) => {
    for (const r of list) {
      if (!r.history.length || !ordered(r.history) || r.history.at(-1).to !== r.status) bad(what + ' ' + r.id + ' has a history out of order or out of step with its status.');
      if (DERIVED.includes(r.status)) bad(what + ' ' + r.id + ' stores the derived status ' + r.status + '.');
    }
  };

  // Verification attempts: none may fall inside a lock that earlier attempts set.
  unique(data.verification_attempts, 'verification attempt');
  if (!ordered(data.verification_attempts)) bad('Verification attempts are out of order.');
  data.verification_attempts.forEach((x, i) => {
    if (rules.lockedUntil(data.verification_attempts.slice(0, i), x.at, p, zone)) bad('Attempt ' + x.id + ' falls inside a verification lock.');
  });

  // Identifiers.
  unique(data.identifiers, 'identifier');
  const identifiers = new Map(data.identifiers.map(i => [i.id, i])), live = data.identifiers.filter(i => i.status === 'active');
  for (const i of data.identifiers) {
    if (rules.normalizeIdentifier(i.kind, i.value).value !== i.value) bad('Identifier ' + i.id + ' is not stored in normalised form.');
    if ((i.kind === 'postal_address') !== (i.from !== null) || (i.kind !== 'postal_address' && i.to !== null) || (i.to !== null && i.to < i.from)) bad('Identifier ' + i.id + ' has an invalid period.');
    if (rules.CONFIRMABLE.includes(i.kind) ? !['unconfirmed', 'confirmed'].includes(i.confirmation) || (i.confirmation === 'confirmed') !== (i.confirmed_at !== null)
      : i.confirmation !== null || i.confirmed_at !== null) bad('Identifier ' + i.id + ' has an inconsistent confirmation.');
    if ((i.status === 'removed') !== (i.removed_at !== null) || (i.confirmed_at && ms(i.confirmed_at) < ms(i.created_at)) ||
      (i.removed_at && ms(i.removed_at) < ms(i.created_at))) bad('Identifier ' + i.id + ' has dates out of order.');
    const h = i.sharing_history, last = h.at(-1);
    if (!h.length || h[0].at !== i.created_at || !ordered(h) || last.scope !== i.sharing.scope || last.broker_ids.join() !== i.sharing.broker_ids.join() ||
      h.some(x => (x.scope === 'brokers') !== (x.broker_ids.length > 0))) bad('Identifier ' + i.id + ' has an inconsistent sharing history.');
  }
  histories(data.identifiers, 'Identifier');
  const keys = live.map(i => rules.identifierKey(i.kind, i.value));
  if (new Set(keys).size !== keys.length) bad('Two identifiers that are not removed have the same kind and value.');
  for (const kind of rules.KINDS) {
    if (live.filter(i => i.kind === kind).length > (kind === 'date_of_birth' ? 1 : p.identifiers_per_kind)) bad('Too many active identifiers of kind ' + kind + '.');
  }

  // Brokers and their registration history.
  unique(data.brokers, 'broker');
  const brokers = new Map(data.brokers.map(b => [b.id, b]));
  for (const b of data.brokers) {
    const h = b.registration_history;
    if (!b.required_kinds.length || b.required_kinds.some(k => !b.match_kinds.includes(k))) bad('Broker ' + b.id + ' requires kinds it does not match on.');
    if (!h.length || h[0].action !== 'register' || h[0].at !== b.registered_at || !ordered(h) || h.slice(1).some(x => x.action === 'register') ||
      (b.status === 'deregistered') !== (h.at(-1).action === 'deregister') || h.slice(0, -1).some(x => x.action === 'deregister')) bad('Broker ' + b.id + ' has an inconsistent registration history.');
    for (const x of h) if (!x.required_kinds.length || x.required_kinds.some(k => !x.match_kinds.includes(k))) bad('Broker ' + b.id + ' had required kinds outside its match kinds.');
  }
  histories(data.brokers, 'Broker');
  for (const i of data.identifiers) for (const x of i.sharing_history) if (x.broker_ids.some(id => !brokers.has(id))) bad('Identifier ' + i.id + ' is shared with an unknown broker.');

  // The deletion request and its items.
  const del = data.deletion;
  if (del) {
    if (del.status !== 'active' || del.excluded_broker_ids.some(id => !brokers.has(id)) || !ordered(del.exclusions)) bad('The deletion request is inconsistent.');
    histories([del], 'Deletion request');
  } else if (data.items.length) bad('Items exist without a deletion request.');
  const allTargets = [...data.items, ...data.requests];
  unique(allTargets, 'item or request');
  const responseIds = allTargets.flatMap(t => t.responses.map(r => r.response_id));
  if (new Set(responseIds).size !== responseIds.length) bad('Duplicate broker response ID.');
  const reportIds = data.items.flatMap(i => i.rechecks.map(r => r.report_id));
  if (new Set(reportIds).size !== reportIds.length) bad('Duplicate re-check report ID.');
  function target(t, where) {
    if (!brokers.has(t.broker_id)) bad(where + ' names an unknown broker.');
    if (!ordered(t.responses) || (t.sent_at && ms(t.sent_at) < ms(t.history[0].at))) bad(where + ' has responses out of order.');
    if (t.status !== 'held' && t.status !== 'withdrawn' && (t.sent_at === null || t.due_date === null)) bad(where + ' was answered or is open without being sent.');
    if (t.status === 'held' && (t.sent_at !== null || !t.missing_kinds.length)) bad(where + ' is held without missing kinds.');
    if ((t.status === 'withdrawn') !== (t.withdrawn_at !== null)) bad(where + ' has an inconsistent withdrawal.');
    if ((t.status === 'extended') && !t.extension) bad(where + ' reads extended without an extension.');
    if (t.status === 'info_requested' && !(t.info_request && t.info_request.answered_at === null && t.info_request.declined_at === null)) {
      bad(where + ' reads info_requested without an open request for information.');
    }
    if (t.status === 'declined_info' && !t.info_request?.declined_at) bad(where + ' reads declined_info without a declined request.');
    if (rules.ITEM_FINAL.concat(rules.REQUEST_FINAL).includes(t.status) && rules.lastFinal(t)?.outcome !== t.status) bad(where + ' does not end with the answer its status names.');
    if (t.extension && t.responses.filter(r => r.outcome === 'extension').length !== 1) bad(where + ' has more than one extension.');
    if (t.responses.filter(r => r.outcome === 'more_info_needed').length > 1) bad(where + ' has more than one request for information.');
    const logged = [...new Set(data.disclosures.filter(x => x.target.id === t.id).flatMap(x => x.identifier_ids))].sort().join();
    if ([...t.manifest].sort().join() !== logged) bad(where + ' has a manifest that differs from the disclosure log.');
  }
  for (const item of data.items) {
    const where = 'Item ' + item.id;
    if (item.id !== 'di-' + item.broker_id + '-' + item.seq || (del && ms(item.created_at) < ms(del.submitted_at))) bad(where + ' has an invalid ID or creation time.');
    target(item, where);
    if (item.excluded_at && !rules.ITEM_FINAL.concat(['declined_info']).includes(item.status)) bad(where + ' is marked excluded without a final answer.');
    if (item.rechecks.length && (!ordered(item.rechecks) || !rules.lastFinal(item))) bad(where + ' has re-checks without a final answer.');
  }
  histories(data.items, 'Item');
  for (const b of data.brokers) {
    const own = data.items.filter(i => i.broker_id === b.id).sort((x, y) => x.seq - y.seq);
    if (own.some((x, i) => x.seq !== i + 1)) bad('Broker ' + b.id + ' has item numbers out of sequence.');
    if (own.slice(0, -1).some(x => x.status !== 'withdrawn' && !x.excluded_at)) bad('Broker ' + b.id + ' has an earlier item that was neither withdrawn nor excluded.');
    const latest = own.at(-1), excluded = del?.excluded_broker_ids.includes(b.id);
    if (del && b.status === 'registered' && !excluded && (!latest || latest.status === 'withdrawn' || latest.excluded_at)) bad('Broker ' + b.id + ' is included but has no current item.');
  }

  // Access and correction requests.
  const auths = new Map(data.authorizations.map(x => [x.id, x]));
  for (const r of data.requests) {
    const where = 'Request ' + r.id;
    if (!new RegExp('^' + (r.kind === 'access' ? 'ar' : 'cr') + '-([0-9]+|agr-[A-Za-z0-9-]{1,40})$').test(r.id) || (r.kind === 'correction') !== (r.category !== null)) bad(where + ' has an invalid ID or fields.');
    if (r.actor !== 'consumer' && !auths.has(r.actor)) bad(where + ' names an unknown actor.');
    target(r, where);
  }
  histories(data.requests, 'Request');
  const openKeys = data.requests.filter(r => rules.REQUEST_OPEN.includes(r.status)).map(r => r.broker_id + '/' + r.kind);
  if (new Set(openKeys).size !== openKeys.length) bad('A broker has two open requests of one kind.');

  // Complaints.
  unique(data.complaints, 'complaint');
  for (const x of data.complaints) {
    const t = allTargets.find(y => y.id === x.target.id);
    if (!t || t.broker_id !== x.broker_id || (t.rechecks !== undefined ? 'deletion_item' : t.kind + '_request') !== x.target.kind) bad('Complaint ' + x.id + ' names a missing or mismatched target.');
    if ((x.status === 'resolved') !== (x.outcome !== null && x.decided_at !== null) || !ordered(x.updates)) bad('Complaint ' + x.id + ' has an inconsistent decision.');
  }
  histories(data.complaints, 'Complaint');
  const complaintKeys = data.complaints.filter(x => rules.COMPLAINT_OPEN.includes(x.status)).map(x => x.broker_id + '/' + x.target.kind);
  if (new Set(complaintKeys).size !== complaintKeys.length) bad('Two open complaints concern one broker and target kind.');

  // Authorizations and party requests.
  unique(data.authorizations, 'authorization');
  for (const x of data.authorizations) {
    const created = time.localDate(x.created_at, zone);
    if (!rules.validEmail(x.party.email) || !versions.includes(x.consent_version) || x.expires_on <= created ||
      x.expires_on > time.shiftDate(created, p.authorization_max_days) || (x.status === 'revoked') !== (x.revoked_at !== null)) bad('Authorization ' + x.id + ' is inconsistent.');
    if (x.brokers !== 'all' && x.brokers.some(id => !brokers.has(id))) bad('Authorization ' + x.id + ' names an unknown broker.');
  }
  histories(data.authorizations, 'Authorization');
  const liveEmails = data.authorizations.filter(x => x.status !== 'revoked').map(x => x.party.email);
  if (new Set(liveEmails).size !== liveEmails.length) bad('A party email has two authorizations that are not revoked.');
  unique(data.agent_requests, 'agent request');
  for (const r of data.agent_requests) {
    if (auths.get(r.authorization_id)?.party.email !== r.party_email || (r.status === 'refused') !== (r.reason !== null)) bad('Agent request ' + r.id + ' is inconsistent.');
  }

  // The disclosure log, checked against the rules in force at each row's time.
  unique(data.disclosures, 'disclosure');
  if (!ordered(data.disclosures)) bad('Disclosures are out of order.');
  // Rows written at the same instant are ordered only by the log, so every state
  // in force during the row's instant is accepted: the last one before it and each one at it.
  const during = (rows, at) => {
    const before = rows.filter(r => ms(r.at) < ms(at)).at(-1), same = rows.filter(r => ms(r.at) === ms(at));
    return before ? [before, ...same] : same;
  };
  const modesAt = at => {
    const first = acct.history.length ? acct.history[0].from : acct.disclosure_mode;
    const rows = during(acct.history, at).map(h => h.to);
    return acct.history.some(h => ms(h.at) < ms(at)) ? rows : [first, ...rows];
  };
  for (const x of data.disclosures) {
    const where = 'Disclosure ' + x.id, t = allTargets.find(y => y.id === x.target.id);
    const regs = brokers.has(x.broker_id) ? during(brokers.get(x.broker_id).registration_history, x.at).filter(r => r.action !== 'deregister') : [];
    if (!t || t.broker_id !== x.broker_id || !regs.length || !x.identifier_ids.length) bad(where + ' names a missing target or an unregistered broker.');
    if (x.mode !== 'info_answer' && !modesAt(x.at).includes(x.mode)) bad(where + ' does not record the disclosure mode in force.');
    for (const id of x.identifier_ids) {
      const i = identifiers.get(id);
      if (!i || ms(i.created_at) > ms(x.at) || (i.removed_at && ms(i.removed_at) < ms(x.at))) bad(where + ' sends an identifier that was not active then.');
      if (rules.CONFIRMABLE.includes(i.kind) && !(i.confirmed_at && ms(i.confirmed_at) <= ms(x.at))) bad(where + ' sends an unconfirmed identifier.');
      if (!regs.some(r => r.match_kinds.includes(i.kind))) bad(where + ' sends a kind the broker did not match on.');
      if (x.mode === 'info_answer') {
        if (!t.info_request?.kinds.includes(i.kind)) bad(where + ' answers with a kind the broker did not ask for.');
      } else {
        if (!during(i.sharing_history, x.at).some(row => rules.scopeAllows(row, x.broker_id))) bad(where + ' sends an identifier withheld from the broker.');
        if (x.mode === 'required_only' && !regs.some(r => r.required_kinds.includes(i.kind))) bad(where + ' sends a kind the broker does not require in required_only mode.');
      }
    }
  }

  // Notices and the counters that tools use for new IDs.
  unique(data.notices, 'notice');
  for (const n of data.notices) if (n.id !== noticeId(n)) bad('Notice ' + n.id + ' does not match its content.');
  const counted = [data.verification_attempts, data.identifiers, del ? [del] : [], data.requests, data.complaints, data.authorizations, data.disclosures].flat();
  for (const {id} of counted) {
    const m = /^([a-z]+)-([0-9]+)$/.exec(id);
    if (m && Number(m[2]) > data.counters[m[1]]) bad('Counter ' + m[1] + ' is behind ID ' + id + '.');
  }
}

// Core counts records against a bundle's expected count, and counts objects for a
// seed loaded without one, so both name the same records.
const records = data => [...data.identifiers, ...data.items, ...data.requests, ...data.complaints, ...data.authorizations];
module.exports = {validateSeed, records, objects:data => records(data).map(r => r.id), references:() => []};
