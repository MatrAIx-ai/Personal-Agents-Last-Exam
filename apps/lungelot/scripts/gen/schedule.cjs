'use strict';
// examples/schedule.json: the log's calls after the default clock, in `at` order. events are Infra events a task author
// may schedule (the proposal's evt-4101, evt-4106, evt-4102 and evt-4109 keep their IDs; the others are seed-evt-<n>);
// storyline_member_actions are the seeded portal actions of the end seed ({at, request_id, tool, args}), listed for
// transparency: in a task they are the agent's. replay() applies both arrays in `at` order to the default seed through
// the test harness (input and output schemas, the seed schema and validateSeed after every call, as Core does) with the
// stored request_id and event_id, then sets seeded: true on every activity entry, as the generator's post-pass does.
const c = require('../../src/common.cjs');
const {zone} = c;

function build(log, defaultClock) {
  const after = log.filter(x => zone.parse(x.at) > zone.parse(defaultClock));
  return {
    schema:'lungelot.schedule.v1',
    starts_from:{seed:'apps/lungelot/data/default-seed.json', virtual_now:defaultClock},
    events:after.filter(x => x.type === 'event').map(x => x.event),
    storyline_member_actions:after.filter(x => x.type === 'tool').map(x => ({at:x.at, request_id:x.request_id, tool:x.tool, args:x.args}))
  };
}

const steps = schedule => [...schedule.events.map(e => ({at:e.at, event:e})), ...schedule.storyline_member_actions.map(a => ({at:a.at, action:a}))]
  .sort((a, b) => zone.parse(a.at) - zone.parse(b.at) || (a.event ? 0 : 1) - (b.event ? 0 : 1));

function replay(seed, schedule, clock) {
  const {fixture} = require('../../tests/harness.cjs');
  const f = fixture({clock, patch:d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, structuredClone(seed)); }});
  for (const s of steps(schedule)) {
    if (s.event) { f.event(s.event); continue; }
    if (zone.parse(s.at) > zone.parse(f.now)) f.advance(s.at);
    f.call(s.action.tool, {...s.action.args, request_id:s.action.request_id});
  }
  const data = f.data;
  for (const e of data.activity) e.seeded = true;
  return {data, now:f.now, steps:steps(schedule).length};
}

module.exports = {build, replay, steps};
