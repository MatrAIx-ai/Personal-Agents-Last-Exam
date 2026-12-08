'use strict';
// Provenance entries (pale.dataset.v1 sources) shared by data/dataset.json and
// contribution/dataset.json: the united.com anchor, the network calibrated to
// it, and the photographs the GUI shows.
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const anchor = require('../data/anchor/united-2026-12.json');
const calibration = require('../data/anchor/calibration.json');
const photos = require('../gui/public/photos/photos.json');
const { SEASON, VARIATION } = require('./fixture-data.cjs');

const times = [...anchor.pages.map((p) => p.collected_at), ...anchor.terms.map((t) => t.collected_at)].sort();
const read = anchor.pages.filter((p) => p.status === 'ok' && !p.superseded);
const dates = read.map((p) => p.date).sort();

function anchorSource() {
  return {
    source_id: 'united-anchor',
    kind: 'collected',
    description: 'The real anchor, labeled real: public united.com pages read on ' + anchor.source.collected_on + '. ' +
      read.length + ' flight results pages on ' + anchor.routes.length + ' routes for departures from ' + dates[0] + ' to ' + dates[dates.length - 1] +
      ' (one adult, one way, prices with taxes and fees), giving ' + read.reduce((n, p) => n + p.nonstops.length, 0) +
      ' nonstop flight observations, and ' + anchor.terms.length + ' pages of published fees, time limits and rules. ' +
      'Values only (departure and arrival times, block minutes, flight numbers, aircraft, operating carrier, fares, fees and limits), each with its page URL, read time and the SHA-256 of the page HTML, in data/anchor/united-2026-12.json; the values as written while each page was open are in data/anchor/united-fsr-2026-12-08.txt and united-terms-2026-12-08.json. ' +
      'No page text, image, branding or account data is stored. No seat counts appeared on the pages read, and united.com publishes no past schedules or fares.',
    uri: 'https://www.united.com',
    license: 'Factual values only (times, prices, fees and limits); no united.com text, images or branding is stored or redistributed.',
    usage: 'permitted',
    collection: {
      method: anchor.source.method + ' Pages were read from ' + times[0] + ' to ' + times[times.length - 1] + '.',
      collected_at: times[0],
    },
    generation: null,
  };
}

function calibratedSource() {
  return {
    source_id: 'calibrated-network',
    kind: 'synthetic',
    description: 'The invented PaleAir network fitted to the anchor; its flights and fares for November and December 2026 are labeled mixed (an invented airline and route with real frequencies and fare levels), earlier ones synthetic. ' +
      'Each PaleAir route is paired with the sampled United route closest in distance and kind: its daily frequency, departure times and block time follow that route, and its Basic, Standard and Flex base fares are the median fares observed 21 or more days out, net of the 7.5 % tax and the $12.80 segment fee, scaled by distance where the pair differs. ' +
      'Advance-purchase multipliers are the geometric mean over routes of the fare at each lead time against 21 days out; fares vary by weekday as observed on one route over seven days, and by flight and date within the spread observed among a page\'s flights. ' +
      'The fare brands take United\'s published bag fees, change fee and 24-hour rule. Before November 2026 fares are the calibrated fares times a stated monthly level, since no past fares are published. The aircraft stay PaleAir\'s own.',
    uri: null,
    license: 'MIT',
    usage: 'permitted',
    collection: null,
    generation: {
      method: 'fitted to the anchor by a script, then expanded into the schedule by the fixture generator',
      tool: 'scripts/calibrate.cjs',
      tool_version: '1.0.0',
      seed: VARIATION.key,
      parameters: {
        anchor: 'data/anchor/united-2026-12.json',
        output: 'data/anchor/calibration.json',
        route_pairs: calibration.routes.map((r) => r.route + ' ~ ' + r.anchor + (r.scaled ? ' (scaled by distance)' : '')),
        flights_per_day: calibration.routes.reduce((n, r) => n + r.outbound.length + r.inbound.length, 0),
        advance_percent_by_days_before: Object.fromEntries(calibration.advance.tiers.map((t) => [t.min_days + '+', t.percent])),
        distance_elasticity: calibration.distance_elasticity.used,
        weekday_percent_mon_to_sun: VARIATION.weekday_percent,
        fare_spread_percent: VARIATION.fare_spread_percent,
        seat_spread_percent: VARIATION.seat_spread_percent,
        seasonal_fare_percent_by_month_before: { before: SEASON.from, jan_to_dec: SEASON.percent_by_month },
        labels: { real: 'data/anchor observations', mixed: 'flights and fares dated 2026-11-01 to 2026-12-31', synthetic: 'everything earlier, and every person, booking and payment' },
      },
    },
  };
}

function photoSources() {
  return photos.photos.map((p) => ({
    source_id: 'photo-' + p.photo_id,
    kind: 'reused',
    description: (p.kind === 'aircraft' ? 'Photo of the ' + p.aircraft + ' shown by the GUI' : 'Destination photo for ' + p.airport + ' shown by the GUI') +
      ': "' + p.title + '" by ' + p.author + ', resized to ' + p.width + ' x ' + p.height + ' (' + p.bytes + ' bytes, SHA-256 ' + p.sha256 + '), gui/public/photos/' + p.file + '. ' +
      p.description + (p.credit_required ? ' Credited in the GUI.' : ''),
    uri: p.source_url,
    license: p.license + (p.license_url ? ' (' + p.license_url + ')' : ''),
    usage: 'permitted',
    collection: { method: 'Downloaded one at a time from Wikimedia Commons, checked at full size for landmarks, text and airline markings, and resized.', collected_at: p.collected_on + 'T12:00:00Z' },
    generation: null,
  }));
}

module.exports = { anchorSource, calibratedSource, photoSources, ROOT };
