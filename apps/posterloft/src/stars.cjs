'use strict';
// Stars and acknowledgements: the attendee's own changes to the agenda.
const {APP, MAX_STARS} = require('./constants.cjs');
const {fail, receipt, label} = require('./util.cjs');
const P = require('./program.cjs');
const agenda = require('./agenda.cjs');
const {track} = require('./calendar.cjs');

function target(ix, args) {
  if (args.target_type === 'paper') {
    const paper = P.need(ix.papers, args.target_id, 'Paper');
    return {edition_id: paper.edition_id, paper, name: `paper ${label(paper.number)}`};
  }
  const session = P.need(ix.sessions, args.target_id, 'Session');
  return {edition_id: session.edition_id, name: `session ${session.title}`};
}

function handle(ctx, data, name, args) {
  const now = ctx.virtual_now;
  switch (name) {
    case `${APP}.agenda.star`: {
      const ix = P.index(data), t = target(ix, args);
      if (ix.stars.has(`${args.target_type}|${args.target_id}`)) fail('already_starred', `This ${args.target_type} is already starred.`);
      if (t.paper && t.paper.status === 'withdrawn') fail('paper_withdrawn', `Paper ${t.paper.number} was withdrawn and cannot be starred.`);
      if (data.stars.length >= MAX_STARS) fail('too_many_stars', `An account holds at most ${MAX_STARS} stars.`);
      track(data, now, () => data.stars.push({target_type: args.target_type, target_id: args.target_id, starred_at: now, revision: P.currentRevision(ix, t.edition_id)}));
      return {id: args.target_id, receipt_id: receipt(data, now, 'agenda.starred', args.target_type, args.target_id, `Starred ${t.name}.`)};
    }
    case `${APP}.agenda.unstar`: {
      const ix = P.index(data), t = target(ix, args);
      const at = data.stars.findIndex(s => s.target_type === args.target_type && s.target_id === args.target_id);
      if (at < 0) fail('not_starred', `This ${args.target_type} is not starred.`);
      track(data, now, () => data.stars.splice(at, 1));
      return {id: args.target_id, receipt_id: receipt(data, now, 'agenda.unstarred', args.target_type, args.target_id, `Removed the star on ${t.name}.`)};
    }
    case `${APP}.agenda.acknowledge`: {
      const ix = P.index(data);
      P.edition(ix, args.edition_id);
      const revision = P.currentRevision(ix, args.edition_id), open = agenda.build(data, ix, args.edition_id).changes.length;
      if (!open) fail('nothing_to_acknowledge', 'No agenda change is waiting to be acknowledged.');
      const row = data.acknowledged.find(a => a.edition_id === args.edition_id);
      if (row) Object.assign(row, {revision, at: now}); else data.acknowledged.push({edition_id: args.edition_id, revision, at: now});
      return {id: args.edition_id, acknowledged_revision: revision, acknowledged: open,
        receipt_id: receipt(data, now, 'agenda.acknowledged', 'edition', args.edition_id, `Acknowledged ${open} agenda change${open === 1 ? '' : 's'} up to revision ${revision}.`)};
    }
    default:
      return undefined;
  }
}
module.exports = {handle};
