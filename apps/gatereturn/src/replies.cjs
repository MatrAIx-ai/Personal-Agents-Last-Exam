'use strict';

// How long a desk's reply counts. A reply answers the report as it stood when the desk wrote it. Every update adds a
// revision, so a reply stays in force through the updates that leave what it answered unchanged, and ends with the
// first one that changes it. A reply that ended never comes back; only a new reply replaces it. The summaries, the
// claims, the transfer, the desk events and the notices all read this one rule.
const {isDeepStrictEqual} = require('node:util');
const {deskFor, sameWindow} = require('./policy.cjs');

const samePlace = (first, second) => first.location.kind === second.location.kind && first.location.area === second.location.area;
const searched = ({revision: _number, at: _at, preferred_return: _preference, loss_window: _window, ...details}) => details;

// What each kind of reply answered. answered: the revision the desk replied to; row: a later one at the same desk.
const ANSWERS = {
  // "Items lost there are handled by the other desk" is about the place. It also covers a place that other desk serves.
  referral: (answered, row, reply) => samePlace(answered, row) || deskFor(row.location) === reply.destination_desk_id,
  // Items of this category that could be what was lost then, in the part of the airport this desk serves. Ownership is
  // decided by proof, never by the description, so a better description does not take the items off the table.
  candidates: (answered, row) => row.category === answered.category && sameWindow(row.loss_window, answered.loss_window) &&
    (samePlace(answered, row) || deskFor(row.location) === row.desk_id),
  // Nothing fits these details: any change of them is a new search.
  no_match: (answered, row) => sameWindow(row.loss_window, answered.loss_window) && isDeepStrictEqual(searched(row), searched(answered))
};

// The desk's reply in force at the last of these revisions, or undefined. Both lists are in time order.
function replyInForce(revisions, replies) {
  const reply = replies.at(-1);
  if (!reply) return undefined;
  const answered = revisions[reply.report_revision - 1];
  return revisions.slice(reply.report_revision)
    .every(row => row.desk_id === answered.desk_id && ANSWERS[reply.outcome](answered, row, reply)) ? reply : undefined;
}

// Which of the changes between two revisions end possible matches, in a traveler's words.
function endsMatches(answered, row) {
  return [[row.category !== answered.category, 'the category'], [!sameWindow(row.loss_window, answered.loss_window), 'when you lost it'],
    [!samePlace(answered, row) && deskFor(row.location) !== row.desk_id, 'where you lost it']].filter(([differs]) => differs).map(([, label]) => label);
}

module.exports = {replyInForce, endsMatches};
