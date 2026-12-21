'use strict';
/*
 * What claim.processed and estimate.decided share. Both payload checks come first: an unknown claim or
 * estimate is not_found and a network outside the member's plan is invalid_input, whatever its status.
 * One that is not open stays unchanged. Otherwise its lines are priced under the network as of its
 * date (src/engine/pricing.cjs) and stored with their outcome, their four amounts and, only when set,
 * the reason or note as printed; it takes its new status, the event time and the network.
 */
const {fail, REASONS, NOTES} = require('../contract.cjs');
const plans = require('../engine/plan.cjs');
const pricing = require('../engine/pricing.cjs');

/** A line with its priced fields as stored: reason and note as printed, and only when set. */
function stored(line, {reason, note, ...amounts}) {
  return {...line, ...amounts, ...(reason ? {reason: REASONS[reason]} : {}), ...(note ? {note: NOTES[note]} : {})};
}

/**
 * Applies a pricing event to the claim or estimate its payload names.
 * @param {object} kind list: the seed list (claims or estimates); idKey: the payload key of the ID;
 *   noun: the word for one in messages; date: the field it is priced as of; open: the status that is
 *   priced; status: the status it takes; at: the field that records the event time
 * @returns {object} data
 */
function decide(data, event, kind) {
  const {[kind.idKey]: id, network} = event.payload;
  const index = data[kind.list].findIndex(o => o.id === id);
  if (index < 0) fail('not_found', 'No ' + kind.noun + ' has the ID ' + id + '.');
  const object = data[kind.list][index];
  const member = data.members.find(m => m.id === object.member_id);
  const views = plans.viewIds(data.plans.find(p => p.id === member.plan_id));
  if (!views.includes(network)) fail('invalid_input', 'The network ' + network + " is not one of this plan's views: " + views.join(', ') + '.');
  if (object.status !== kind.open) return data;
  const priced = pricing.price(data, member, network, object[kind.date], object.lines);
  const {lines, ...head} = object;
  data[kind.list][index] = {...head, status: kind.status, [kind.at]: event.at, network_id: network,
    lines: lines.map((line, i) => stored(line, priced[i]))};
  return data;
}

module.exports = {decide};
