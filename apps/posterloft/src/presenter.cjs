'use strict';
// Who presents a paper in person. Any author may name the presenter until the edition's cutoff.
const {APP} = require('./constants.cjs');
const {fail, at, log, receipt, label} = require('./util.cjs');
const P = require('./program.cjs');
const {track} = require('./calendar.cjs');

const MAX_CHANGES = 100;

function handle(ctx, data, name, args) {
  if (name !== `${APP}.presenter.set`) return undefined;
  const now = ctx.virtual_now, me = data.owner_person_id;
  const ix = P.index(data);
  const paper = P.need(ix.papers, args.paper_id, 'Paper');
  const ed = ix.editions.get(paper.edition_id);
  if (!paper.author_ids.includes(me)) fail('not_author', `Only an author of paper ${paper.number} can name its presenter.`);
  if (paper.status === 'withdrawn') fail('paper_withdrawn', `Paper ${paper.number} was withdrawn.`);
  if (at(now) > at(ed.deadlines.presenter_change)) fail('past_cutoff', `Presenter changes for ${ed.name} closed at ${ed.deadlines.presenter_change}. There is no late path.`);
  const person = P.need(ix.people, args.person_id, 'Person');
  if (!P.inPerson(ix, ed.id, person.id)) fail('presenter_not_registered', `${person.name} is not registered in person for ${ed.name}.`);
  if (paper.presenter_id === person.id) fail('already_presenter', `${person.name} is already the presenter of paper ${paper.number}.`);
  if (paper.presenter_history.length >= MAX_CHANGES) fail('too_many_changes', `A paper keeps at most ${MAX_CHANGES} presenter changes.`);
  const previous = paper.presenter_id;
  track(data, now, () => {
    paper.presenter_history.push({at: now, from_person_id: previous, to_person_id: person.id, by_person_id: me, note: args.note || '', revision: P.currentRevision(ix, ed.id)});
    paper.presenter_id = person.id;
    // A slot-change request belongs to the presenter. It does not pass to the next one.
    if (previous === me) {
      const own = new Set((ix.ofPaper.get(paper.id) || []).map(p => p.id));
      for (const r of data.requests) {
        if (r.status !== 'pending' || !own.has(r.presentation_id)) continue;
        Object.assign(r, {status: 'withdrawn', decided_at: now});
        receipt(data, now, 'request.withdrawn', 'request', r.id, `Withdrawn with the presenter change: the request to move paper ${label(paper.number)} was the former presenter's.`);
      }
    }
  });
  log(ctx, 'posterloft.presenter.set', {paper_id: paper.id});
  return {id: paper.id, presenter_id: person.id, previous_presenter_id: previous,
    receipt_id: receipt(data, now, 'presenter.changed', 'paper', paper.id, `Named ${person.name} as presenter of paper ${label(paper.number)}, in place of ${ix.people.get(previous).name}.`)};
}
module.exports = {handle};
