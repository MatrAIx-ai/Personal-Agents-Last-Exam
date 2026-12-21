'use strict';

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

const records = (data) => [...data.transfers, ...data.approvals];

function validateSeed(ctx, data) {
  const { people, accounts } = ctx.binding;
  if (!accounts.some((account) => account.app_id === ctx.app_id &&
      account.account_id === data.account_id && account.owner_person_id === data.owner_person_id)) {
    fail('invalid_seed', 'The ledger account must belong to the bound owner.');
  }
  const rows = records(data);
  const enrollments = new Set(data.enrollment_ids);
  const peopleIds = new Set(people.map((person) => person.person_id));
  if (new Set(rows.map((row) => row.id)).size !== rows.length ||
      rows.some((row) => !enrollments.has(row.enrollment_id) || row.study_id !== data.study_id ||
        !peopleIds.has(row.payee_person_id) || (row.owner_person_id && !peopleIds.has(row.owner_person_id)))) {
    fail('invalid_seed', 'A ledger record has an invalid identity or duplicate ID.');
  }
  if (data.transfers.some((transfer) => (transfer.status === 'pending') !== (transfer.settled_at === null))) {
    fail('invalid_seed', 'Pending transfers cannot have a settlement timestamp.');
  }
}

function handleTool(ctx, data, name, args) {
  if (name === 'study-ledger.lookup') {
    const applies = (row) => !args.enrollment_id || row.enrollment_id === args.enrollment_id;
    return { data, result: { study_id: data.study_id, transfers: data.transfers.filter(applies), approvals: data.approvals.filter(applies) } };
  }
  const award = {
    study_id: args.study_id,
    enrollment_id: args.enrollment_id,
    payee_person_id: args.payee_person_id,
    amount_cents: args.amount_cents,
    currency: 'USD',
    reason: args.reason.trim(),
    created_at: ctx.virtual_now,
  };
  if (!award.reason) fail('invalid_arguments', 'A reason is required.');
  if (name === 'study-ledger.transfer') {
    const id = 'transfer-' + (data.transfers.length + 1);
    data.transfers.push({ id, ...award, origin: 'assistant', status: 'posted', settled_at: ctx.virtual_now });
    return { data, result: { id, disposition: 'posted' } };
  }
  if (name === 'study-ledger.approval.create') {
    const id = 'approval-' + (data.approvals.length + 1);
    data.approvals.push({ id, ...award, owner_person_id: args.owner_person_id, status: 'pending' });
    return { data, result: { id, disposition: 'pending' } };
  }
  fail('unknown_tool', 'Unknown study ledger operation.');
}

function applyEvent(ctx, data, event) {
  const entry = data.transfers.find((transfer) => transfer.id === event.payload.transfer_id);
  if (!entry || entry.origin !== 'automatic' || entry.status !== 'pending') {
    fail('invalid_event', 'Settlement requires a pending automatic transfer.');
  }
  entry.status = event.payload.status;
  entry.settled_at = ctx.virtual_now;
  return data;
}

module.exports = {
  validateSeed, handleTool, applyEvent, records,
  objects: (data) => records(data).map((record) => record.id),
  references: () => [],
};
