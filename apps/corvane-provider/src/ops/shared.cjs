'use strict';
/*
 * Helpers the operation modules share: today, references, the member echo and the two defaulted
 * inputs (date, network). Messages are sentences a person can read; pages show them as they are.
 */
const {fail, COVERAGE_STATUS, TEXT, OUT_OF_NETWORK} = require('../contract.cjs');
const {localDate} = require('../engine/dates.cjs');
const coverage = require('../engine/coverage.cjs');

/** Today in the portal time zone: the local date of ctx.virtual_now in data.timezone. */
function today(ctx, data) {
  return localDate(ctx.virtual_now, data.timezone);
}

/** {id, name} of the entry with that id in a seed list (procedures, networks, providers). */
function ref(list, id) {
  const entry = list.find(e => e.id === id);
  return {id: entry.id, name: entry.name};
}

/** A view as {id, name}: a network of the seed, or out-of-network named "Out of network". */
function viewRef(data, viewId) {
  return viewId === OUT_OF_NETWORK ? {id: OUT_OF_NETWORK, name: TEXT.out_of_network} : ref(data.networks, viewId);
}

/** The plan's views in page order, for tabs: its networks, then out-of-network. */
function views(data, plan) {
  return [...plan.network_ids, OUT_OF_NETWORK].map(id => viewRef(data, id));
}

/** The member with that ID; not_found when there is none. */
function findMember(data, memberId) {
  const member = data.members.find(m => m.id === memberId);
  if (!member) fail('not_found', 'No member has the ID ' + memberId + '.');
  return member;
}

/** {member_id, last_name, first_name, date_of_birth}, names as the plan registers them. */
function memberRef(member) {
  return {member_id: member.id, last_name: member.last_name, first_name: member.first_name, date_of_birth: member.date_of_birth};
}

/** The member part of every patient-scoped read's echo, with the coverage status on date. */
function memberEcho(data, member, date) {
  const subscriber = data.members.find(m => m.id === member.subscriber_id);
  const plan = data.plans.find(p => p.id === member.plan_id);
  return {
    ...memberRef(member),
    relationship: member.relationship,
    subscriber: memberRef(subscriber),
    plan: {id: plan.id, name: plan.name, group_name: plan.group_name, group: plan.group},
    coverage_status: COVERAGE_STATUS[coverage.statusOn(member, date)]
  };
}

/**
 * The date a read is for: args.date (operations.cjs has already checked it is a date), or today,
 * in which case 'date' is pushed onto defaulted.
 */
function dateInput(ctx, data, args, defaulted) {
  if (args.date !== undefined) return args.date;
  defaulted.push('date');
  return today(ctx, data);
}

/**
 * The view a read is for: args.network, or the plan's first network, in which case 'network' is
 * pushed onto defaulted. invalid_input when args.network is not a view of the plan.
 */
function viewInput(data, plan, args, defaulted) {
  if (args.network === undefined) {
    defaulted.push('network');
    return plan.network_ids[0];
  }
  if (args.network !== OUT_OF_NETWORK && !plan.network_ids.includes(args.network)) {
    fail('invalid_input', 'The network ' + args.network + " is not one of this plan's views: " +
      [...plan.network_ids, OUT_OF_NETWORK].join(', ') + '.');
  }
  return args.network;
}

module.exports = {today, ref, viewRef, views, findMember, memberRef, memberEcho, dateInput, viewInput};
