'use strict';
// Workflow 1: search. Reads only.
const { find, byId } = require('./util.cjs');
const { listingView } = require('./views.cjs');

const PET_MATCH = { cats: ['cats', 'cats_and_dogs'], dogs: ['cats_and_dogs'] };

// A value the listing does not publish (null) never matches a filter on it.
function matches(listing, c) {
  if (c.min_rent !== undefined && listing.rent < c.min_rent) return false;
  if (c.max_rent !== undefined && listing.rent > c.max_rent) return false;
  if (c.bedrooms !== undefined && listing.bedrooms !== c.bedrooms) return false;
  if (c.min_bedrooms !== undefined && listing.bedrooms < c.min_bedrooms) return false;
  if (c.min_bathrooms !== undefined && (listing.bathrooms === null || listing.bathrooms < c.min_bathrooms)) return false;
  if (c.home_type !== undefined && listing.home_type !== c.home_type) return false;
  if (c.pets !== undefined && !PET_MATCH[c.pets].includes(listing.pets)) return false;
  if (c.move_in_by !== undefined && (listing.available_from === null || listing.available_from > c.move_in_by)) return false;
  if (c.lease_months !== undefined && !(listing.lease_months || []).includes(c.lease_months)) return false;
  if (c.amenities !== undefined && !c.amenities.every(a => (listing.amenities || []).includes(a))) return false;
  if (c.neighborhood !== undefined && listing.neighborhood.toLowerCase() !== c.neighborhood.trim().toLowerCase()) return false;
  return true;
}

function search(ctx, data, args) {
  const { limit = 50, offset = 0, ...criteria } = args;
  const found = data.listings.filter(l => l.status === 'listed' && matches(l, criteria)).sort((a, b) => a.rent - b.rent || byId(a, b));
  return { items: found.slice(offset, offset + limit).map(l => listingView(ctx, data, l)), total: found.length };
}
function get(ctx, data, args) {
  const listing = find(data.listings, args.id, 'Listing');
  return { listing: listingView(ctx, data, listing), building_facts: data.buildings.find(b => b.id === listing.building_id) || null };
}
const policies = (ctx, data) => ({ policies: data.rules });

module.exports = { matches, tools: { 'lintel.listings.search': search, 'lintel.listings.get': get, 'lintel.policies.get': policies } };
