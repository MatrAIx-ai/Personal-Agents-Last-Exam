'use strict';
// Spread and order of the times in a Dayline seed, checked independently of dev/build-dataset.cjs. Records copied
// from fixtures/minimal.json are left out of the spread figures, since they are hand-written. Used by
// tests/business.test.cjs on the evaluation dataset.
const TZ = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hour12: false, hour: '2-digit', minute: '2-digit'});
const clock = at => fmt.format(new Date(at)).replace(/^24/, '00');
const top = values => {const c = new Map(); for (const v of values) c.set(v, (c.get(v) || 0) + 1); return {distinct: c.size, most: Math.max(0, ...c.values())};};
function spread(seed, fixture) {
  const fx = new Set(fixture.editions.map(e => e.edition_id)), fxStories = new Set(fixture.stories.map(s => s.story_id));
  const fxReads = new Set(fixture.reading_history.map(h => h.edition_id + h.read_at)), fxSaves = new Set(fixture.reading_list.map(s => s.edition_id + s.saved_at));
  const editions = seed.editions.filter(e => !fx.has(e.edition_id));
  // The share of each outlet's editions published at its most common clock time.
  const outlets = {};
  for (const id of new Set(editions.map(e => e.outlet_id))) {
    const own = editions.filter(e => e.outlet_id === id), t = top(own.map(e => clock(e.published_at)));
    outlets[id] = {editions: own.length, clock_times: t.distinct, most_common_share: +(t.most / own.length).toFixed(3)};
  }
  // How long before its first edition each story group was opened.
  const first = new Map();
  for (const e of seed.editions) first.set(e.story_id, Math.min(first.get(e.story_id) ?? Infinity, Date.parse(e.added_at)));
  const leads = seed.stories.filter(s => !fxStories.has(s.story_id)).map(s => (first.get(s.story_id) - Date.parse(s.created_at)) / 60000);
  const reads = seed.reading_history.filter(h => !fxReads.has(h.edition_id + h.read_at)), saves = seed.reading_list.filter(s => !fxSaves.has(s.edition_id + s.saved_at));
  const readAt = new Map(seed.reading_history.map(h => [h.edition_id, Date.parse(h.read_at)]));
  const delays = saves.filter(s => readAt.has(s.edition_id)).map(s => (Date.parse(s.saved_at) - readAt.get(s.edition_id)) / 1000);
  const whole = list => list.filter(x => x.slice(17, 19) === '00').length;
  return {outlets, story_leads: {stories: leads.length, ...top(leads)}, save_delays: {saves: delays.length, ...top(delays)},
    whole_minute: {reads: whole(reads.map(h => h.read_at)), of_reads: reads.length, saves: whole(saves.map(s => s.saved_at)), of_saves: saves.length}};
}
// Order: a story group opens before its editions, a credit follows its source, and a read or save follows the edition.
function order(seed) {
  const problems = [], editions = new Map(seed.editions.map(e => [e.edition_id, e])), stories = new Map(seed.stories.map(s => [s.story_id, s]));
  for (const e of seed.editions) {
    if (Date.parse(stories.get(e.story_id).created_at) > Date.parse(e.added_at)) problems.push(e.edition_id + ' is added before its story group opens');
    if (Date.parse(e.added_at) < Date.parse(e.published_at)) problems.push(e.edition_id + ' is added before it is published');
    for (const c of e.credits) if (editions.has(c.edition_id) && Date.parse(editions.get(c.edition_id).published_at) > Date.parse(e.published_at)) problems.push(e.edition_id + ' credits a later edition');
  }
  for (const h of seed.reading_history) if (Date.parse(h.read_at) < Date.parse(editions.get(h.edition_id).added_at)) problems.push(h.edition_id + ' is read before Dayline shows it');
  for (const s of seed.reading_list) if (Date.parse(s.saved_at) < Date.parse(editions.get(s.edition_id).added_at)) problems.push(s.edition_id + ' is saved before Dayline shows it');
  return problems;
}
module.exports = {spread, order};
