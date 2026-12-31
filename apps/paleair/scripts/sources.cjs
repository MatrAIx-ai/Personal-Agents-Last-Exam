'use strict';
// Provenance entries (pale.dataset.v1 sources) shared by data/dataset.json and
// contribution/dataset.json: the U.S. DOT BTS historical operated flights, the
// united.com anchor, the network calibrated to it, and the photographs the GUI
// shows.
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const anchor = require('../data/anchor/united-2026-12.json');
const bts = require('../data/anchor/bts-2025-2026.json');
const calibration = require('../data/anchor/calibration.json');
const photos = require('../gui/public/photos/photos.json');
const { SEASON, VARIATION } = require('./fixture-data.cjs');

const times = [...anchor.pages.map((p) => p.collected_at), ...anchor.terms.map((t) => t.collected_at)].sort();
const read = anchor.pages.filter((p) => p.status === 'ok' && !p.superseded);
const dates = read.map((p) => p.date).sort();

function sourceStats() {
  const btsDelayed = bts.flights.filter((f) => f.status === 'delayed').length;
  const btsCanceled = bts.flights.filter((f) => f.status === 'canceled').length;
  const btsDates = bts.flights.map((f) => f.date).sort();
  const seenListings = new Set();
  const ua = {
    total: 0,
    all_brand_fares_observed: 0,
    missing_basic_only: 0,
    flexible_only: 0,
    economy_lowest_only: 0,
    no_fare_shown: 0,
    skywest_codeshares: 0,
    lufthansa_codeshares: 0,
  };
  for (const p of read) {
    for (const f of p.nonstops) {
      const key = f.flight + '-' + p.date;
      if (seenListings.has(key)) continue;
      seenListings.add(key);
      ua.total++;
      const op = f.operated_by || '';
      if (op.startsWith('SkyWest')) ua.skywest_codeshares++;
      else if (op.startsWith('Lufthansa')) ua.lufthansa_codeshares++;
      const fc = f.fares_cents || {};
      const econ = typeof f.lowest_cents?.first_column === 'number' ? f.lowest_cents.first_column : null;
      if (fc.basic && fc.standard && fc.flexible) ua.all_brand_fares_observed++;
      else if (fc.standard && fc.flexible) ua.missing_basic_only++;
      else if (fc.flexible) ua.flexible_only++;
      else if (fc.standard) ua.missing_basic_only++;
      else if (econ) ua.economy_lowest_only++;
      else ua.no_fare_shown++;
    }
  }
  ua.missing_observed_basic_fare = ua.missing_basic_only + ua.flexible_only + ua.economy_lowest_only + ua.no_fare_shown;
  ua.with_observed_fare = ua.total - ua.no_fare_shown;
  ua.partner_codeshares = ua.skywest_codeshares + ua.lufthansa_codeshares;
  return {
    bts: {
      flights: bts.flights.length,
      delayed: btsDelayed,
      canceled: btsCanceled,
      status_updates: btsDelayed + btsCanceled,
      first_date: btsDates[0],
      last_date: btsDates[btsDates.length - 1],
    },
    anchor: ua,
  };
}

function btsSource() {
  const { bts: st } = sourceStats();
  return {
    source_id: 'bts-ontime',
    kind: 'reused',
    description: 'Historical operated flights loaded directly into data/seed.json (schedule.flights and flight_state, both labeled mixed): ' +
      st.flights + ' United Airlines (UA) and SkyWest Airlines (OO) nonstop flights across 2025-01 through 2026-08 (' +
      st.first_date + ' to ' + st.last_date + ', 70 per month) on the 11 U.S. domestic routes matched by the anchor, plus ' +
      st.status_updates + ' delay/cancellation flight_state records (' + st.delayed + ' delays >= 15 min and ' + st.canceled + ' cancellations) from ' + bts.source.agency + ' ' + bts.source.dataset + '. ' +
      'Retrieved from ' + bts.source.mirror_url + ' (' + bts.source.file + ', SHA-256 ' + bts.source.file_sha256 + ', originally ' + bts.source.upstream_url + '). ' +
      'Stored in data/anchor/bts-2025-2026.json. All ' + st.flights + ' schedule.flights records are labeled mixed: dates, carriers, flight numbers, routes, scheduled departure times and durations are observed BTS records, while fares, seat counts, aircraft placeholders ("Unspecified mainline aircraft" / "Unspecified regional aircraft") and runtime default gates (none published by BTS On-Time Performance) are filled in for schema and booking/status compatibility. All ' + st.status_updates + ' flight_state records are also labeled mixed: status, departs_at and arrives_at come from BTS scheduled times and observed delays, while updated_at is filled in with the scheduled departure time because BTS does not publish a status-update timestamp. BTS publishes with a 2-3 month lag, so 2026-09 through 2026-11 were not yet in the release.',
    uri: bts.source.mirror_url,
    license: bts.source.license,
    usage: 'permitted',
    collection: {
      method: bts.source.selection,
      collected_at: bts.source.retrieved_at,
    },
    generation: null,
  };
}

function anchorSource() {
  const { anchor: ua } = sourceStats();
  return {
    source_id: 'united-anchor',
    kind: 'collected',
    description: 'Observed flights loaded directly into data/seed.json (schedule.flights, labeled mixed) and used to calibrate the PaleAir network: public united.com pages read on ' + anchor.source.collected_on + '. ' +
      read.length + ' flight results pages on ' + anchor.routes.length + ' routes for departures from ' + dates[0] + ' to ' + dates[dates.length - 1] +
      ' (one adult, one way, prices with taxes and fees), giving ' + ua.total +
      ' nonstop flight observations, and ' + anchor.terms.length + ' pages of published fees, time limits and rules. ' +
      'Values only (departure and arrival times, block minutes, flight numbers, aircraft, operating carrier, fares, fees and limits), each with its page URL, read time and the SHA-256 of the page HTML, in data/anchor/united-2026-12.json; the values as written while each page was open are in data/anchor/united-fsr-2026-12-08.txt and united-terms-2026-12-08.json. ' +
      'No page text, image, branding or account data is stored. All ' + ua.total + ' loaded flight records are labeled mixed because: (1) united.com flight results pages do not publish remaining seat counts (generated on all ' + ua.total + ' flights) or gate numbers (runtime default); (2) observed tax-inclusive fares on ' + ua.with_observed_fare + ' flights are converted to pre-tax whole-dollar base fares via netBase() to fit PaleAir\'s tax model, and missing brand fares are filled in on ' + ua.missing_observed_basic_fare + ' flights (' + ua.missing_basic_only + ' missing basic only, ' + ua.flexible_only + ' flexible-only missing basic and standard, ' + ua.economy_lowest_only + ' economy-lowest-only missing standard and flex, and ' + ua.no_fare_shown + ' with no fare shown using calibrated route fares); (3) operating_number is synthesized from the marketing UA flight number on ' + ua.partner_codeshares + ' partner-operated codeshares (' + ua.skywest_codeshares + ' SkyWest OO*, ' + ua.lufthansa_codeshares + ' Lufthansa LH*) because united.com lists only the UA marketing number and operating carrier name. united.com publishes no past schedules or fares.',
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
    description: 'The invented PaleAir network fitted to the united.com anchor; all generated PaleAir flights are labeled synthetic. ' +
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
        labels: {
          real: 'none (every real-source record carries at least one schema-required filled-in or transformed field and is labeled mixed)',
          mixed: 'bts-ontime flights (filled-in fares, seats, aircraft placeholder, runtime gate), bts-ontime flight_state updates (filled-in updated_at), and united-anchor flights (filled-in seats, runtime gate, netBase-converted and missing brand fares, synthesized partner operating_number)',
          synthetic: 'generated PaleAir network flights and every person, booking and payment',
        },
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

// GUI-only sources. The imagery is the original GetMap response, not a
// generated drawing. The airport points never enter the evaluation seed.
function mapSources() {
  const service = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/jpeg&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&STYLES=&WIDTH=2400&HEIGHT=1200&BBOX=';
  const maps = [
    ['us', '20,-135,60,-55', '2026-12-27T08:03:27Z', '17290cb0022f10b7b212929d6aab04bdcf42c40d721e9b0146e1ccd84afbc385'],
    ['atlantic', '15,-130,90,20', '2026-12-27T08:03:50Z', 'f8a2bb8d2cd8e5c1f84532283e968b75d86d74579b95187bb3c44129381ec69b'],
  ];
  return [
    ...maps.map(([name, bounds, collected_at, hash]) => ({
      source_id: 'map-' + name, kind: 'reused',
      description: 'NASA Earth Observatory, Blue Marble via GIBS. Original JPEG (2400 x 1200), gui/public/maps/' + name + '.jpg, SHA-256 ' + hash + '. Credited on Flight status.',
      uri: service + bounds,
      license: 'NASA Images and Media Usage Guidelines, informational use with attribution (https://www.nasa.gov/nasa-brand-center/images-and-media/)',
      usage: 'permitted', collection: { method: 'NASA GIBS WMS GetMap in EPSG:4326.', collected_at }, generation: null,
    })),
    {
      source_id: 'map-airports', kind: 'reused',
      description: 'OurAirports latitude_deg and longitude_deg by iata_code for real airports in gui/route-map.mjs. The separate illustrative positions for fictional airports are chosen by region and time zone.',
      uri: 'https://ourairports.com/data/', license: 'Public domain', usage: 'permitted',
      collection: { method: 'Selected coordinates from airports.csv, SHA-256 ee6189b7f993f706271d5b12b9b8fd867c5676bb1d9d33b992a04985a71e909a.', collected_at: '2026-12-27T08:03:30Z' },
      generation: null,
    },
  ];
}

module.exports = { mapSources, btsSource, anchorSource, calibratedSource, photoSources, sourceStats, ROOT };
