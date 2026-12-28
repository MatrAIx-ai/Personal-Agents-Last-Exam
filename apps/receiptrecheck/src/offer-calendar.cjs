'use strict';

// Generate the promotion calendar from the catalog alone, before reading any basket.
// The fixed December campaign has its own length. Regular cycles run either side of it.
const fortnightly = new Set(['coffee', 'pretzels', 'oatmeal', 'spaghetti', 'macaroni',
  'granola', 'pesto', 'honey', 'olive-oil', 'cashews', 'almonds', 'pistachio', 'hot-sauce']);
const shift = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);

function calendar({priorTerms = [], ...offer}) {
  const days = fortnightly.has(offer.skus[0]) ? 14 : 7;
  const intervals = [];
  for (let end = shift(offer.startsOn, -1); end >= '2025-01-01'; end = shift(end, -days)) {
    intervals.push({startsOn: shift(end, 1 - days), endsOn: end});
  }
  intervals.reverse();
  intervals.push({startsOn: offer.startsOn, endsOn: offer.endsOn});
  for (let start = shift(offer.endsOn, 1); start <= '2026-12-31'; start = shift(start, days)) {
    intervals.push({startsOn: start, endsOn: shift(start, days - 1)});
  }
  const last = priorTerms.at(-1)?.revision ?? 0;
  return intervals.map((range, index) => ({...offer, ...range, revision: last + index + 1}));
}

module.exports = {calendar};
