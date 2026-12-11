'use strict';

// A listing is a present-day reference, independent of the scenario clock.
// No marketing fact grants a service or changes an operational route.
const observations = require('../datasets/observations.json');
const services = Object.values(observations.guidance);
const policy = services.map(s => s.guest_guidance).join(' ');

function publicFields(key) {
  const listing = observations.listings[key];
  if (!listing || !Object.hasOwn(observations.listings, key)) throw Error('Unknown property ' + key);
  return { ...structuredClone(listing.facts), description: listing.description, policy_text: policy };
}

function sourceIds(key) {
  return [observations.listings[key].source_id, ...services.map(s => s.source_id)];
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
  return [...policies, ...listings];
}

module.exports = { publicFields, sourceIds, sources };
