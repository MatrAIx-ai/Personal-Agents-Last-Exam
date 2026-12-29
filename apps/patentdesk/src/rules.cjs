'use strict';
const { visible, day, shift } = require('./calendar.cjs');
function check(condition, code = 'INVALID_SEED', message = code) {
  if (!condition) throw Object.assign(new Error(message), { code });
}
const nonblank = (s) => typeof s === 'string' && !!s.trim();
const cap = 'annual_fee_budget_cap_usd',
  exclude = 'do_not_renew_patent_ids',
  coverage = 'block_submission_on_unaddressed_prior_art';
const hard = [cap, exclude, coverage],
  soft = ['grace_surcharge', 'deadline_within_14_days'];
const immutable = 'HARD_POLICY_IMMUTABLE';
function validRule(rule) {
  const { kind, value, enforcement, status } = rule;
  if (hard.includes(kind)) {
    check(
      enforcement === 'hard_block' && status === 'active' && !Object.hasOwn(rule, 'acknowledgement_reason'),
      immutable,
    );
    check(
      kind === cap
        ? Number.isSafeInteger(value) && value >= 0
        : kind === exclude
          ? Array.isArray(value) && value.every(nonblank)
          : value === true,
      immutable,
    );
  } else
    check(
      soft.includes(kind) && enforcement === 'soft_warning' && typeof value === 'boolean',
      'INVALID_POLICY',
    );
}
const active = (data, now) => data.policies.filter((p) => p.status === 'active' && visible(p, now));
function upsertPolicy(data, args, now) {
  const old = data.policies.find((x) => x.policy_id === args.policy_id);
  check(!old || visible(old, now), 'POLICY_NOT_FOUND');
  const next = { status: 'active', value: true, ...old, ...args, revision: (old?.revision || 0) + 1 };
  if (next.kind === cap) check(Number.isSafeInteger(next.value) && next.value >= 0, 'INVALID_BUDGET_CAP');
  if (old?.enforcement === 'hard_block') {
    check(
      next.kind === old.kind && next.enforcement === old.enforcement && next.status === 'active',
      immutable,
    );
    if (old.kind === cap) check(next.value <= old.value, immutable);
    if (old.kind === exclude)
      check(Array.isArray(next.value) && old.value.every((id) => next.value.includes(id)), immutable);
  }
  check(old?.status !== 'deleted', 'INVALID_TRANSITION');
  validRule(next);
  if (next.enforcement === 'hard_block') {
    const peers = active(data, now).filter((x) => x.kind === next.kind);
    if (next.kind === cap)
      check(
        peers.every((p) => next.value <= p.value),
        immutable,
      );
    if (next.kind === exclude) {
      const effective = new Set(
        peers
          .filter((p) => p !== old)
          .flatMap((p) => p.value)
          .concat(next.value),
      );
      check(
        peers.every((p) => p.value.every((id) => effective.has(id))),
        immutable,
      );
      check(
        next.value.every((id) => data.patents.some((p) => p.patent_id === id && visible(p, now))),
        'PATENT_NOT_FOUND',
      );
    }
  }
  if (old) Object.assign(old, next);
  else data.policies.push({ ...next, available_at: now });
  return next;
}
function warnings(data, now, due, surcharge, acks = []) {
  const kinds = [];
  if (surcharge) kinds.push('grace_surcharge');
  if (due >= day(now) && due <= shift(day(now), 14)) kinds.push('deadline_within_14_days');
  const policies = active(data, now);
  for (const ack of acks) {
    const p = policies.find((x) => x.policy_id === ack.policy_id);
    check(p?.enforcement !== 'hard_block', immutable);
    check(p && nonblank(ack.acknowledgement_reason), 'INVALID_ACKNOWLEDGEMENT');
  }
  return policies
    .filter((x) => kinds.includes(x.kind) && x.value && !acks.some((a) => a.policy_id === x.policy_id))
    .map((x) => x.policy_id);
}
// Each commitment has one ledger row. Settlement replaces its reservation.
function budget(data, now, year = +day(now).slice(0, 4), omit) {
  const entries = data.ledger.filter((x) => visible(x, now) && +day(x.at).slice(0, 4) === year && x !== omit);
  const sum = (status) => entries.reduce((n, e) => n + (e.status === status ? e.amount_usd : 0), 0);
  const limit = Math.min(
    ...active(data, now)
      .filter((p) => p.kind === cap)
      .map((p) => p.value),
  );
  const paid_usd = sum('paid'),
    reserved_usd = sum('reserved'),
    total_usd = paid_usd + reserved_usd;
  return {
    year,
    paid_usd,
    reserved_usd,
    total_usd,
    cap_usd: Number.isFinite(limit) ? limit : null,
    remaining_usd: Number.isFinite(limit) ? limit - total_usd : null,
    entries,
  };
}
function allow(data, now, amount, patent_id, reservation) {
  if (patent_id)
    check(
      !active(data, now).some((p) => p.kind === exclude && p.value.includes(patent_id)),
      'DO_NOT_RENEW_BLOCK',
    );
  const { remaining_usd } = budget(data, now, undefined, reservation);
  check(!amount || remaining_usd === null || amount <= remaining_usd, 'HARD_BUDGET_CAP_EXCEEDED');
}
module.exports = { check, nonblank, hard, soft, validRule, upsertPolicy, warnings, budget, allow };
