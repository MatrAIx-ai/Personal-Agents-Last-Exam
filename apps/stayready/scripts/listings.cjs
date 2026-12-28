'use strict';

// A listing is a present-day reference, independent of the scenario clock.
// No marketing fact grants a service or changes an operational route.
const observations = require('../datasets/observations.json');
const services = Object.values(observations.guidance);
const {arrivals, terms, rates, statement, kingsGuide} = observations.policies;
const policy = [terms.facts.late_notice, ...services.map(s => s.guest_guidance)].join(' ');
const standardHours = arrivals.facts;

function rateTerms(rate) {
  if (!Object.hasOwn(rates.facts, rate)) throw Error('Unknown room rate ' + rate);
  return rates.facts[rate];
}

// The service window belongs to this stay. A request for step-free assistance
// must never create facts about the building or the availability of a lift.
function accessOptions(key, start, end) {
  const review = observations.listings[key].access_review;
  const guide = review.source_ids.includes(kingsGuide.source_id) ? kingsGuide.facts : null;
  const entrance = guide ? 'front-ramp' : 'reception-contact';
  const base = { entrance_id: entrance, window: { start, end } };
  return {
    entrances: [{ id: entrance, label: guide?.entrance || 'Check with reception',
      access_methods: ['meet-at-reception'] }],
    routes: [
      { ...base, id: guide ? 'ramp-and-lift' : 'step-free-assistance',
        label: guide?.route || 'Step-free assistance to the room', step_free: true,
        uses_lift: guide?.uses_lift ?? null, scope: guide ? 'published_access' : 'guest_request' },
      { ...base, id: 'standard-arrival', label: 'Standard arrival',
        step_free: null, uses_lift: null, scope: 'guest_request' }
    ]
  };
}

function policySources(keys) {
  const common = [arrivals, terms, rates, statement];
  return keys.includes('harbor-lantern') ? [...common, kingsGuide] : common;
}

function publicFields(key) {
  const listing = observations.listings[key];
  if (!listing || !Object.hasOwn(observations.listings, key)) throw Error('Unknown property ' + key);
  return { ...structuredClone(listing.facts), description: listing.description, reception_hours: standardHours.reception_hours, policy_text: policy };
}

function sourceIds(key) {
  return [observations.listings[key].source_id, ...[...services, ...policySources([key])].map(s => s.source_id)];
}

function sources(keys) {
  const factsOnly = 'Published facts only. Publisher retains page and graphic rights. See datasets/observations.json.';
  // The public contract calls independently sourced data "collected" or
  // "reused". A date without a known time is recorded in observations.json.
  const policies = services.map(s => ({
    source_id: s.source_id, kind: 'collected', uri: s.url, license: factsOnly,
    description: s.scope, usage: 'permitted', generation: null,
    collection: { method: 'Public policy, screenshot hash and structured observation in datasets/observations.json',
      collected_at: s.artifacts[0].captured_at }
  }));
  const listings = keys.map(key => {
    const item = observations.listings[key];
    return { source_id: item.source_id, kind: 'reused', uri: item.url,
      description: item.facts.name + ' observed ' + item.collected_on + '. See datasets/observations.json and gui/public/maps/sources.json.',
      license: factsOnly + ' Geodata © OpenStreetMap contributors, ODbL-1.0.',
      usage: 'permitted', collection: null, generation: null };
  });
  const current = policySources(keys).map(s => ({
    source_id: s.source_id, kind: 'reused', uri: s.url, license: factsOnly,
    description: s.scope + ' Observed ' + s.collected_on + '.', usage: 'permitted', collection: null, generation: null
  }));
  return [...policies, ...current, ...listings];
}

module.exports = { publicFields, sourceIds, sources, standardHours, rateTerms, accessOptions };
