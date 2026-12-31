#!/usr/bin/env node
'use strict';
// Seeded deterministic generator for:
//   1) Smoke fixture: fixtures/minimal.json + fixtures/{binding,policies,clock}.json
//      + contribution/{assets.catalog,dataset}.json + examples/{scenario.json,task-data/*}
//   2) Full evaluation dataset (2025-01-01 .. 2026-12-31, America/Los_Angeles):
//      data/{seed,clock,dataset,catalog}.json
//
// Pass --check to verify committed files match regenerated output.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP = path.resolve(__dirname, '..');
const checkOnly = process.argv.includes('--check');
const GENERATOR_VERSION = '1.1.0';
const SEED_NUMBER = 20261115;

// Deterministic PRNG (Mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

// Format UTC epoch ms into America/Los_Angeles ISO-8601 with exact DST offset (-08:00 or -07:00)
function formatLaIso(ms) {
  const d = new Date(ms);
  // Determine PST (-08:00) vs PDT (-07:00) via Intl
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'shortOffset',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t).value;
  const tzName = get('timeZoneName'); // GMT-8 or GMT-7
  const offset = tzName.includes('-7') ? '-07:00' : '-08:00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}${offset}`;
}

const photoManifest = JSON.parse(fs.readFileSync(path.join(APP, 'data/anchor/photos-manifest.json'), 'utf8'));
const categoryParams = JSON.parse(fs.readFileSync(path.join(APP, 'data/anchor/category-params.json'), 'utf8'));
const photoByKey = new Map(photoManifest.photos.map((p) => [p.photo_key, p]));

// ---- 24 Fictional Businesses (8 per category) ----
const AREAS = ['Harbor City', 'Bayview', 'Northgate', 'Eastside', 'Westlake', 'Riverton', 'Oakridge', 'Southport'];

const PLACES_DEF = [
  // Auto Transport & Moving (8)
  {
    place_id: 'pl-01', name: 'Harbor Auto Transport', category: 'auto_transport_moving',
    subcategories: ['Auto Transport', 'Long-Distance Moving'], area: 'Harbor City',
    address: '412 Pierview Ave, Suite B, Harbor City', phone: '+1-555-0101', website: 'https://harbor-auto-transport.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2019-04-12T09:00:00-07:00',
    description: 'Door-to-door open and enclosed vehicle shipping along coastal and cross-country routes, plus terminal drop-off.',
    cover_photo: '/photos/mov-01.jpg', gallery_photos: ['/photos/mov-01.jpg', '/photos/mov-02.jpg', '/photos/mov-09.jpg'],
    external_ref: { app_id: 'harbor-dispatch', account_id: 'hd-main', object_type: 'carrier', object_id: 'car-harbor-01' },
    hours: { mon: '07:30-18:00', tue: '07:30-18:00', wed: '07:30-18:00', thu: '07:30-18:00', fri: '07:30-18:00', sat: '08:30-14:00', sun: 'Closed' },
    storyline: 'recent_price_spike_and_many_not_rec',
  },
  {
    place_id: 'pl-02', name: 'Harbor Auto Transport LLC', category: 'auto_transport_moving',
    subcategories: ['Auto Transport', 'Packing & Storage'], area: 'Bayview',
    address: '1180 Dockside Rd, Bayview', phone: '+1-555-0102', website: 'https://harbor-auto-llc.example',
    price_tier: '$$$', status: 'open', claimed: true, created_at: '2023-08-19T10:15:00-07:00',
    description: 'Independent regional vehicle carrier operating enclosed and two-tier flatbed runs with written binding estimates.',
    cover_photo: '/photos/mov-02.jpg', gallery_photos: ['/photos/mov-02.jpg', '/photos/mov-07.jpg'],
    external_ref: { app_id: 'harbor-dispatch', account_id: 'hd-main', object_type: 'carrier', object_id: 'car-harbor-llc-02' },
    hours: { mon: '08:00-17:30', tue: '08:00-17:30', wed: '08:00-17:30', thu: '08:00-17:30', fri: '08:00-17:30', sat: '09:00-13:00', sun: 'Closed' },
    storyline: 'steady_good',
  },
  {
    place_id: 'pl-03', name: 'Pacific Crest Moving Co.', category: 'auto_transport_moving',
    subcategories: ['Local Movers', 'Long-Distance Moving'], area: 'Northgate',
    address: '845 Timberline Blvd, Northgate', phone: '+1-555-0103', website: 'https://pacificcrest-moving.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2018-06-03T08:00:00-07:00',
    description: 'Residential apartment and house moves with itemized hourly quotes, wardrobe boxes, and dedicated crew leads.',
    cover_photo: '/photos/mov-03.jpg', gallery_photos: ['/photos/mov-03.jpg', '/photos/mov-08.jpg'],
    external_ref: null,
    hours: { mon: '07:30-18:00', tue: '07:30-18:00', wed: '07:30-18:00', thu: '07:30-18:00', fri: '07:30-18:00', sat: '08:00-16:00', sun: '09:00-13:00' },
    storyline: 'steady_high',
  },
  {
    place_id: 'pl-04', name: 'Redwood Van Lines', category: 'auto_transport_moving',
    subcategories: ['Long-Distance Moving', 'Packing & Storage'], area: 'Eastside',
    address: '2290 Cedar Park Way, Eastside', phone: '+1-555-0104', website: 'https://redwood-vanlines.example',
    price_tier: '$$', status: 'open', claimed: false, created_at: '2020-02-14T09:30:00-08:00',
    description: 'Interstate household relocation and short-term warehouse storage serving West Coast corridors.',
    cover_photo: '/photos/mov-04.jpg', gallery_photos: ['/photos/mov-04.jpg', '/photos/mov-11.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:00', tue: '08:00-17:00', wed: '08:00-17:00', thu: '08:00-17:00', fri: '08:00-17:00', sat: '09:00-14:00', sun: 'Closed' },
    storyline: 'many_not_rec',
  },
  {
    place_id: 'pl-05', name: 'Cascadia Express Movers', category: 'auto_transport_moving',
    subcategories: ['Local Movers', 'Packing & Storage'], area: 'Westlake',
    address: '614 Alder St, Westlake', phone: '+1-555-0105', website: 'https://cascadia-express.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2021-05-10T08:00:00-07:00',
    description: 'Compact-truck specialists for narrow city streets, walk-up apartments, and weekend local relocations.',
    cover_photo: '/photos/mov-05.jpg', gallery_photos: ['/photos/mov-05.jpg', '/photos/mov-08.jpg'],
    external_ref: null,
    hours: { mon: '07:30-18:00', tue: '07:30-18:00', wed: '07:30-18:00', thu: '07:30-18:00', fri: '07:30-18:00', sat: '08:00-15:00', sun: 'Closed' },
    storyline: 'improving',
  },
  {
    place_id: 'pl-06', name: 'Riverton Freight & Auto Haulers', category: 'auto_transport_moving',
    subcategories: ['Auto Transport', 'Long-Distance Moving'], area: 'Riverton',
    address: '3040 Industrial Loop, Riverton', phone: '+1-555-0106', website: 'https://riverton-haulers.example',
    price_tier: '$$$', status: 'open', claimed: true, created_at: '2017-11-20T08:00:00-08:00',
    description: 'Heavy-duty enclosed auto transport for vintage sedans, SUVs, and corporate fleet transfers.',
    cover_photo: '/photos/mov-06.jpg', gallery_photos: ['/photos/mov-06.jpg', '/photos/mov-07.jpg'],
    external_ref: { app_id: 'harbor-dispatch', account_id: 'hd-main', object_type: 'carrier', object_id: 'car-riverton-06' },
    hours: { mon: '07:00-17:30', tue: '07:00-17:30', wed: '07:00-17:30', thu: '07:00-17:30', fri: '07:00-17:30', sat: '08:00-12:00', sun: 'Closed' },
    storyline: 'steady_high',
  },
  {
    place_id: 'pl-07', name: 'Oakridge Pack & Move', category: 'auto_transport_moving',
    subcategories: ['Local Movers', 'Packing & Storage'], area: 'Oakridge',
    address: '910 Acorn Ave, Oakridge', phone: '+1-555-0107', website: 'https://oakridge-packmove.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2022-03-08T09:00:00-08:00',
    description: 'Full-service packing crews, crating for fragile artwork, and climate-controlled interim storage.',
    cover_photo: '/photos/mov-07.jpg', gallery_photos: ['/photos/mov-07.jpg', '/photos/mov-11.jpg'],
    external_ref: null,
    hours: { mon: '08:00-18:00', tue: '08:00-18:00', wed: '08:00-18:00', thu: '08:00-18:00', fri: '08:00-18:00', sat: '08:30-15:00', sun: 'Closed' },
    storyline: 'mixed_mid',
  },
  {
    place_id: 'pl-08', name: 'Southport Relocations & Vault', category: 'auto_transport_moving',
    subcategories: ['Packing & Storage', 'Long-Distance Moving'], area: 'Southport',
    address: '1522 Mariners Way, Southport', phone: '+1-555-0108', website: 'https://southport-relocations.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2020-09-01T08:30:00-07:00',
    description: 'Household moving and indoor vault storage with Saturday drop-in crate access.',
    cover_photo: '/photos/mov-10.jpg', gallery_photos: ['/photos/mov-10.jpg', '/photos/mov-11.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:30', tue: '08:00-17:30', wed: '08:00-17:30', thu: '08:00-17:30', fri: '08:00-17:30', sat: '09:00-15:00', sun: 'Closed' },
    storyline: 'steady_good',
  },

  // Home Repair & Contractors (8)
  {
    place_id: 'pl-09', name: 'Copperline Plumbing & Heating', category: 'home_repair',
    subcategories: ['Plumbing', 'HVAC & Heating'], area: 'Harbor City',
    address: '720 Millwright St, Harbor City', phone: '+1-555-0109', website: 'https://copperline-plumbing.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2018-01-22T08:00:00-08:00',
    description: 'Residential repiping, water heater replacement, drain clearing, and hydronic furnace service.',
    cover_photo: '/photos/hom-05.jpg', gallery_photos: ['/photos/hom-05.jpg', '/photos/hom-06.jpg', '/photos/hom-07.jpg'],
    external_ref: null,
    hours: { mon: '07:00-18:00', tue: '07:00-18:00', wed: '07:00-18:00', thu: '07:00-18:00', fri: '07:00-18:00', sat: '08:00-14:00', sun: 'Closed' },
    storyline: 'recent_price_spike',
  },
  {
    place_id: 'pl-10', name: 'Bayview Kitchen & Bath Craft', category: 'home_repair',
    subcategories: ['Kitchen & Bath Remodel', 'General Handyman'], area: 'Bayview',
    address: '309 Shoreline Terrace, Bayview', phone: '+1-555-0110', website: 'https://bayview-kbcraft.example',
    price_tier: '$$$', status: 'open', claimed: true, created_at: '2019-07-15T08:30:00-07:00',
    description: 'Cabinet refacing, stone countertops, tile showers, and permit-backed interior carpentry.',
    cover_photo: '/photos/hom-01.jpg', gallery_photos: ['/photos/hom-01.jpg', '/photos/hom-02.jpg', '/photos/hom-04.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:30', tue: '08:00-17:30', wed: '08:00-17:30', thu: '08:00-17:30', fri: '08:00-17:30', sat: '09:00-13:00', sun: 'Closed' },
    storyline: 'steady_high',
  },
  {
    place_id: 'pl-11', name: 'Northgate Carpentry & Trim', category: 'home_repair',
    subcategories: ['Kitchen & Bath Remodel', 'General Handyman'], area: 'Northgate',
    address: '1405 Spruce St, Northgate', phone: '+1-555-0111', website: 'https://northgate-carpentry.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2020-05-11T08:00:00-07:00',
    description: 'Built-in shelving, custom cabinet work, interior door hanging, and wood trim restoration.',
    cover_photo: '/photos/hom-02.jpg', gallery_photos: ['/photos/hom-02.jpg', '/photos/hom-03.jpg'],
    external_ref: null,
    hours: { mon: '07:30-17:30', tue: '07:30-17:30', wed: '07:30-17:30', thu: '07:30-17:30', fri: '07:30-17:30', sat: 'Closed', sun: 'Closed' },
    storyline: 'steady_good',
  },
  {
    place_id: 'pl-12', name: 'Crestview Roofing Co.', category: 'home_repair',
    subcategories: ['Roofing & Siding', 'General Handyman'], area: 'Eastside',
    address: '1884 Ridgeway Rd, Eastside', phone: '+1-555-0112', website: 'https://crestview-roofing.example',
    price_tier: '$$$', status: 'open', claimed: false, created_at: '2019-10-04T07:30:00-07:00',
    description: 'Asphalt shingle tear-offs, flashing repairs, skylight sealing, and storm-damage roof inspections.',
    cover_photo: '/photos/hom-09.jpg', gallery_photos: ['/photos/hom-09.jpg', '/photos/hom-10.jpg', '/photos/hom-11.jpg'],
    external_ref: null,
    hours: { mon: '07:00-17:00', tue: '07:00-17:00', wed: '07:00-17:00', thu: '07:00-17:00', fri: '07:00-17:00', sat: '08:00-13:00', sun: 'Closed' },
    storyline: 'many_not_rec',
  },
  {
    place_id: 'pl-13', name: 'Westlake Electric & Panel Works', category: 'home_repair',
    subcategories: ['Electrical', 'HVAC & Heating'], area: 'Westlake',
    address: '518 Kilowatt Ln, Westlake', phone: '+1-555-0113', website: 'https://westlake-electric.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2021-02-19T08:00:00-08:00',
    description: '200-amp service upgrades, EV charger circuits, grounded outlets, and smart load-center troubleshooting.',
    cover_photo: '/photos/hom-08.jpg', gallery_photos: ['/photos/hom-08.jpg'],
    external_ref: null,
    hours: { mon: '07:30-18:00', tue: '07:30-18:00', wed: '07:30-18:00', thu: '07:30-18:00', fri: '07:30-18:00', sat: '09:00-14:00', sun: 'Closed' },
    storyline: 'closed_and_reopened',
  },
  {
    place_id: 'pl-14', name: 'Riverton Tile & Bath Repair', category: 'home_repair',
    subcategories: ['Kitchen & Bath Remodel', 'Plumbing'], area: 'Riverton',
    address: '1044 Quarry St, Riverton', phone: '+1-555-0114', website: 'https://riverton-tilebath.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2022-01-10T08:00:00-08:00',
    description: 'Walk-in shower waterproofing, tile replacement, grout sealing, and fixture retrofits.',
    cover_photo: '/photos/hom-04.jpg', gallery_photos: ['/photos/hom-04.jpg', '/photos/hom-06.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:00', tue: '08:00-17:00', wed: '08:00-17:00', thu: '08:00-17:00', fri: '08:00-17:00', sat: '09:00-13:00', sun: 'Closed' },
    storyline: 'improving',
  },
  {
    place_id: 'pl-15', name: 'Oakridge Mechanical & Pipe', category: 'home_repair',
    subcategories: ['Plumbing', 'HVAC & Heating'], area: 'Oakridge',
    address: '2110 Foundry Ave, Oakridge', phone: '+1-555-0115', website: 'https://oakridge-mechanical.example',
    price_tier: '$$$', status: 'open', claimed: true, created_at: '2017-08-29T07:30:00-07:00',
    description: 'Boiler piping, radiant heat zones, copper supply lines, and annual mechanical safety checks.',
    cover_photo: '/photos/hom-07.jpg', gallery_photos: ['/photos/hom-07.jpg', '/photos/hom-06.jpg'],
    external_ref: null,
    hours: { mon: '07:00-17:30', tue: '07:00-17:30', wed: '07:00-17:30', thu: '07:00-17:30', fri: '07:00-17:30', sat: 'Closed', sun: 'Closed' },
    storyline: 'steady_high',
  },
  {
    place_id: 'pl-16', name: 'Southport Home Fix & Paint', category: 'home_repair',
    subcategories: ['General Handyman', 'Roofing & Siding'], area: 'Southport',
    address: '490 Harborview Rd, Southport', phone: '+1-555-0116', website: 'https://southport-homefix.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2021-09-14T08:00:00-07:00',
    description: 'Interior drywall patching, exterior trim painting, gutter repair, and punch-list maintenance.',
    cover_photo: '/photos/hom-03.jpg', gallery_photos: ['/photos/hom-03.jpg', '/photos/hom-11.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:30', tue: '08:00-17:30', wed: '08:00-17:30', thu: '08:00-17:30', fri: '08:00-17:30', sat: '08:30-14:00', sun: 'Closed' },
    storyline: 'mixed_mid',
  },

  // Clinics & Urgent Care (8)
  {
    place_id: 'pl-17', name: 'Bayview Urgent Care Clinic', category: 'clinics',
    subcategories: ['Urgent Care', 'Family Medicine'], area: 'Bayview',
    address: '650 Mariner Plaza, Suite 100, Bayview', phone: '+1-555-0117', website: 'https://bayview-urgentcare.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2018-09-10T08:00:00-07:00',
    description: 'Walk-in urgent care for minor injuries, rapid strep and flu testing, stitches, and on-site X-rays.',
    cover_photo: '/photos/cli-02.jpg', gallery_photos: ['/photos/cli-02.jpg', '/photos/cli-03.jpg', '/photos/cli-05.jpg'],
    external_ref: null,
    hours: { mon: '08:00-20:00', tue: '08:00-20:00', wed: '08:00-20:00', thu: '08:00-20:00', fri: '08:00-20:00', sat: '09:00-18:00', sun: '09:00-17:00' },
    storyline: 'recent_price_spike',
  },
  {
    place_id: 'pl-18', name: 'Harbor Family Health Center', category: 'clinics',
    subcategories: ['Family Medicine', 'Urgent Care'], area: 'Harbor City',
    address: '215 Beacon St, Harbor City', phone: '+1-555-0118', website: 'https://harbor-familyhealth.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2017-04-03T08:00:00-07:00',
    description: 'Primary care physicians, annual physicals, immunizations, and same-day sick visits for adults and children.',
    cover_photo: '/photos/cli-01.jpg', gallery_photos: ['/photos/cli-01.jpg', '/photos/cli-04.jpg'],
    external_ref: null,
    hours: { mon: '08:00-18:00', tue: '08:00-18:00', wed: '08:00-18:00', thu: '08:00-18:00', fri: '08:00-17:00', sat: '09:00-13:00', sun: 'Closed' },
    storyline: 'steady_high',
  },
  {
    place_id: 'pl-19', name: 'Northgate Primary & Preventive Care', category: 'clinics',
    subcategories: ['Family Medicine'], area: 'Northgate',
    address: '1320 Pinecrest Ave, Suite 210, Northgate', phone: '+1-555-0119', website: 'https://northgate-primary.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2020-01-15T08:00:00-08:00',
    description: 'Neighborhood primary care clinic with lab draws on site and unhurried 30-minute follow-up visits.',
    cover_photo: '/photos/cli-04.jpg', gallery_photos: ['/photos/cli-04.jpg', '/photos/cli-11.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:30', tue: '08:00-17:30', wed: '08:00-17:30', thu: '08:00-17:30', fri: '08:00-16:30', sat: 'Closed', sun: 'Closed' },
    storyline: 'steady_good',
  },
  {
    place_id: 'pl-20', name: 'Southport Dental Associates', category: 'clinics',
    subcategories: ['Dental Clinic'], area: 'Southport',
    address: '890 Anchor Blvd, Southport', phone: '+1-555-0120', website: 'https://southport-dental.example',
    price_tier: '$$$', status: 'open', claimed: false, created_at: '2019-03-18T08:00:00-07:00',
    description: 'Preventive cleanings, digital bitewing exams, fillings, and same-week crown repairs.',
    cover_photo: '/photos/cli-06.jpg', gallery_photos: ['/photos/cli-06.jpg', '/photos/cli-07.jpg', '/photos/cli-08.jpg'],
    external_ref: null,
    hours: { mon: '08:00-17:00', tue: '08:00-17:00', wed: '08:00-17:00', thu: '08:00-17:00', fri: '08:00-15:00', sat: 'Closed', sun: 'Closed' },
    storyline: 'many_not_rec',
  },
  {
    place_id: 'pl-21', name: 'Eastside Ambulatory Care', category: 'clinics',
    subcategories: ['Urgent Care', 'Physical Therapy'], area: 'Eastside',
    address: '1740 Linden Way, Eastside', phone: '+1-555-0121', website: 'https://eastside-ambulatory.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2021-06-21T08:00:00-07:00',
    description: 'Outpatient injury care, splinting, follow-up wound checks, and short-course rehabilitation.',
    cover_photo: '/photos/cli-05.jpg', gallery_photos: ['/photos/cli-05.jpg', '/photos/cli-03.jpg'],
    external_ref: null,
    hours: { mon: '08:00-19:00', tue: '08:00-19:00', wed: '08:00-19:00', thu: '08:00-19:00', fri: '08:00-18:00', sat: '09:00-15:00', sun: 'Closed' },
    storyline: 'improving',
  },
  {
    place_id: 'pl-22', name: 'Westlake Diagnostic & Imaging Clinic', category: 'clinics',
    subcategories: ['Urgent Care', 'Family Medicine'], area: 'Westlake',
    address: '975 Medical Park Dr, Westlake', phone: '+1-555-0122', website: 'https://westlake-imaging.example',
    price_tier: '$$$', status: 'open', claimed: true, created_at: '2020-11-02T08:00:00-08:00',
    description: 'Outpatient diagnostic ultrasound, EKG screening, and same-day radiology reports shared with your physician.',
    cover_photo: '/photos/cli-09.jpg', gallery_photos: ['/photos/cli-09.jpg', '/photos/cli-10.jpg'],
    external_ref: null,
    hours: { mon: '07:30-17:30', tue: '07:30-17:30', wed: '07:30-17:30', thu: '07:30-17:30', fri: '07:30-17:00', sat: '08:30-12:30', sun: 'Closed' },
    storyline: 'steady_high',
  },
  {
    place_id: 'pl-23', name: 'Riverton Family Dental Studio', category: 'clinics',
    subcategories: ['Dental Clinic'], area: 'Riverton',
    address: '430 Riverbend Rd, Riverton', phone: '+1-555-0123', website: 'https://riverton-dental.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2022-04-12T08:00:00-07:00',
    description: 'Gentle routine dentistry, pediatric checkups, and transparent pre-treatment insurance estimates.',
    cover_photo: '/photos/cli-07.jpg', gallery_photos: ['/photos/cli-07.jpg', '/photos/cli-08.jpg'],
    external_ref: null,
    hours: { mon: '08:30-17:30', tue: '08:30-17:30', wed: '08:30-17:30', thu: '08:30-17:30', fri: '08:30-14:30', sat: 'Closed', sun: 'Closed' },
    storyline: 'steady_good',
  },
  {
    place_id: 'pl-24', name: 'Oakridge Walk-In Health Clinic', category: 'clinics',
    subcategories: ['Urgent Care', 'Optometry & Vision'], area: 'Oakridge',
    address: '1608 Meadowbrook Blvd, Oakridge', phone: '+1-555-0124', website: 'https://oakridge-walkin.example',
    price_tier: '$$', status: 'open', claimed: true, created_at: '2021-01-25T08:00:00-08:00',
    description: 'Neighborhood walk-in clinic handling acute illness, sports physicals, eye irritation checks, and referrals.',
    cover_photo: '/photos/cli-10.jpg', gallery_photos: ['/photos/cli-10.jpg', '/photos/cli-11.jpg'],
    external_ref: null,
    hours: { mon: '08:00-19:00', tue: '08:00-19:00', wed: '08:00-19:00', thu: '08:00-19:00', fri: '08:00-19:00', sat: '09:00-16:00', sun: '10:00-15:00' },
    storyline: 'mixed_mid',
  },
];

// ---- Name pools for reviewers ----
const FIRST_NAMES = [
  'Nadia', 'Marcus', 'Tessa', 'Devon', 'Priya', 'Owen', 'Clara', 'Hector', 'Sonia', 'Gabe',
  'Mina', 'Trevor', 'Elena', 'Caleb', 'Farah', 'Nolan', 'Rosa', 'Samir', 'Lydia', 'Grant',
  'Keiko', 'Darius', 'Hannah', 'Victor', 'Mei', 'Brett', 'Amina', 'Lucas', 'Rachel', 'Tariq',
  'Becca', 'Jonah', 'Simone', 'Eli', 'Carmen', 'Kieran', 'Yuki', 'Omar', 'Valerie', 'Seth',
  'Leila', 'Peter', 'Willa', 'Andre', 'Naomi', 'Colin', 'Zara', 'Felix', 'Audrey', 'Mateo',
  'Iris', 'Gavin', 'Maya', 'Rory', 'Nora', 'Shane', 'Jada', 'Arthur', 'Camille', 'Evan',
];
const LAST_INITIALS = 'ABCDEFGHJKLMNOPRSTUVWZ'.split('');

// ---- Review, reply and Q&A texts ----
// Each business has its own file of complete synthetic texts in scripts/review-texts/. The
// generator decides dates, reviewers and ratings, then takes the next unused text written
// for that business, rating, length and kind. Nothing is assembled from fragments.
function lengthBucketOf(text) {
  return text.length < 200 ? 'short' : text.length < 400 ? 'medium' : 'long';
}

function createTextPool() {
  const queues = new Map();
  const qa = new Map();
  for (const p of PLACES_DEF) {
    const file = JSON.parse(fs.readFileSync(path.join(APP, 'scripts/review-texts', p.place_id + '.json'), 'utf8'));
    for (const entry of file.reviews) {
      const key = [p.place_id, entry.rating, lengthBucketOf(entry.text), entry.kind].join('|');
      if (!queues.has(key)) queues.set(key, []);
      queues.get(key).push(entry);
    }
    qa.set(p.place_id, [...file.qa]);
  }
  const next = (map, key) => {
    const entry = map.get(key) && map.get(key).shift();
    if (!entry) throw new Error('No unused text left in scripts/review-texts for ' + key);
    return entry;
  };
  return {
    review: (placeId, rating, bucket, kind) => next(queues, [placeId, rating, bucket, kind].join('|')),
    question: (placeId) => next(qa, placeId),
  };
}

// 20 photo-matched reviews: each text describes what its photograph shows.
const PHOTO_REVIEWS_SPEC = [
  { key: 'mov-01', place_id: 'pl-01', rating: 5, text: 'Shipped our commuter sedan north on an open two-tier carrier. They staged the trailer right outside the pickup lot and strapped both decks carefully before rolling out; delivery arrived four days later without a single stone chip.' },
  { key: 'mov-02', place_id: 'pl-02', rating: 5, text: 'Harbor Auto Transport LLC checked our hatchback into their auto-transport staging yard right on schedule before carrier loading. The coordinator walked me around the vehicle with a written condition chart and the final total matched the binding quote.' },
  { key: 'mov-03', place_id: 'pl-03', rating: 5, text: 'Second time using Pacific Crest Moving Co. for a compact apartment move. Their unmarked white cargo van parked cleanly at our residential curb at 8:05, the crew wrapped every dresser in padded blankets, and the only extra was the stair fee they disclosed upfront.' },
  { key: 'mov-05', place_id: 'pl-05', rating: 5, text: 'Our narrow Westlake street defeats full-size semis, so Cascadia Express brought a compact cab-over moving truck that parked right by the front gate. Loaded a two-bedroom flat in three hours with zero scuffed walls.' },
  { key: 'mov-07', place_id: 'pl-06', rating: 5, text: 'Booked Riverton Freight for an interstate carrier run departing from their regional dispatch lot. Their multi-car transporters were staged along the perimeter on Monday morning, dispatch sent daily updates along the corridor, and our vintage wagon arrived spotless.' },
  { key: 'mov-08', place_id: 'pl-07', rating: 4, text: 'Oakridge Pack & Move sorted and labeled every cardboard moving box onto wire racks before truck loading. Kitchen glassware survived completely intact, though pickup started forty minutes after the quoted morning window.' },
  { key: 'mov-11', place_id: 'pl-08', rating: 5, text: 'Needed four nights of interim vault hold between lease dates. Southport kept our crates in a spotless, bright indoor storage corridor with climate control and let us grab a forgotten work bag on Saturday morning.' },
  { key: 'hom-01', place_id: 'pl-10', rating: 5, text: 'Bayview Kitchen & Bath Craft finished our granite countertop, dark-wood cabinetry, and stainless appliance bay on the promised Friday. Seams around the undermount sink are barely visible and the crew cleaned up every speck of dust.' },
  { key: 'hom-02', place_id: 'pl-11', rating: 5, text: 'Northgate Carpentry built custom hardwood upper cabinets and set the stone backsplash right above our kitchen sink. All soft-close hinges line up evenly and the written estimate held steady through final inspection.' },
  { key: 'hom-04', place_id: 'pl-14', rating: 4, text: 'Photo is from before the work: stained grout along the shower floor and a seal that kept letting water behind the bottom row of tile. Riverton Tile & Bath pulled the failing joints, regrouted and sealed the base, and told us how long to keep it dry. One star off because the visit was moved once.' },
  { key: 'hom-05', place_id: 'pl-09', rating: 5, text: 'Copperline laid out the replacement PVC and ABS drain fittings before repiping beneath our kitchen sink, explained why the old trap kept backing up, and tested the line under full flow before closing the cabinet.' },
  { key: 'hom-08', place_id: 'pl-13', rating: 5, text: 'Westlake Electric upgraded our overloaded breaker box to a clean 200-amp distribution panel with clearly typed circuit labels and surge protection. The city electrical inspector signed off on the first walkthrough.' },
  { key: 'hom-09', place_id: 'pl-12', rating: 5, text: 'Before tear-off, Crestview staged all new architectural shingle bundles neatly along the roof ridge and protected our flower beds with tarps. Stripped, re-felted, and finished the entire roof in two dry days.' },
  { key: 'hom-10', place_id: 'pl-12', rating: 2, text: 'Sent photos of our cracked and lifted asphalt roof shingles for a storm repair quote, then waited nine days past the promised patch date while rain stained the garage ceiling. Repair finally held, yet scheduling was a mess.' },
  { key: 'cli-01', place_id: 'pl-18', rating: 5, text: 'Walked into Harbor Family Health on a quiet weekday morning—warm timber waiting room, empty chairs, and checked in within three minutes. Dr. Lin spent twenty full minutes reviewing lab trends without rushing.' },
  { key: 'cli-02', place_id: 'pl-17', rating: 5, text: 'Clean, bright urgent-care waiting room with plenty of open seating when I came in for a sprained wrist. Triage nurse saw me in twelve minutes and X-ray results came back before I left.' },
  { key: 'cli-03', place_id: 'pl-21', rating: 4, text: 'Eastside Ambulatory got me into a clean exam room quickly after a cycling scrape. The nurse checked vitals within ten minutes and dressed the wound carefully; checkout paperwork took a little longer than expected.' },
  { key: 'cli-04', place_id: 'pl-19', rating: 5, text: 'Bright, spotless family-clinic examination room with wall diagnostic instruments ready before my annual physical. Blood draw happened down the hall and every lab result appeared with plain-English notes the next afternoon.' },
  { key: 'cli-06', place_id: 'pl-20', rating: 5, text: 'Modern dental operatory chair and clean cabinetry during my six-month cleaning at Southport Dental. Hygienist checked gum measurements gently and gave a printed estimate before scheduling a small filling.' },
  { key: 'cli-09', place_id: 'pl-22', rating: 5, text: 'Westlake Imaging had the diagnostic ultrasound bay prepped right on time for my scheduled abdominal scan. The technologist explained each step calmly and sent the radiologist report to my primary doctor that same evening.' },
];

function buildDataset({ mode }) {
  const isEval = mode === 'evaluation';
  const rng = makeRng(isEval ? SEED_NUMBER : SEED_NUMBER + 77);
  const texts = createTextPool();

  const virtualNow = '2027-01-01T00:00:00-08:00';
  const windowStartMs = Date.parse('2025-01-01T00:00:00-08:00');
  const windowEndMs = Date.parse('2026-12-31T23:50:00-08:00');

  // 1. Places (deep clone, attach dated history entries)
  const places = PLACES_DEF.map((p) => {
    const copy = { ...p, subcategories: [...p.subcategories], gallery_photos: [...p.gallery_photos], hours: { ...p.hours }, history: [] };
    delete copy.storyline;
    return copy;
  });
  const storylineByPlace = new Map(PLACES_DEF.map((p) => [p.place_id, p.storyline]));

  // Add dated listing history changes spread across 2025-2026 (~60 for eval, ~18 for fixture)
  let chgSeq = 1;
  const changeCountPerPlace = isEval ? [3, 2, 3, 2, 3, 2, 2, 3] : [1, 1, 1, 0, 1, 0, 1, 0];
  const changeTemplates = [
    { fields: ['hours'], summary: 'Updated Saturday opening hours to match seasonal staffing.' },
    { fields: ['phone'], summary: 'Updated local dispatch and reception phone line.' },
    { fields: ['description'], summary: 'Clarified service area and written-estimate policy in business description.' },
    { fields: ['website'], summary: 'Updated business website link after domain refresh.' },
    { fields: ['price_tier'], summary: 'Adjusted posted typical price tier based on updated service rates.' },
    { fields: ['hours', 'description'], summary: 'Added extended weekday hours and updated holiday closure notice.' },
  ];
  places.forEach((place, idx) => {
    const nChanges = changeCountPerPlace[idx % changeCountPerPlace.length];
    const times = [];
    for (let i = 0; i < nChanges; i++) {
      // Spread across 2025-01 .. 2026-12 irregularly
      const span = windowEndMs - windowStartMs;
      const base = windowStartMs + Math.floor(((i + 0.15 + rng() * 0.65) / Math.max(1, nChanges)) * span);
      times.push(base);
    }
    // Special storyline: Westlake Electric closed briefly May 2026 and reopened June 2026
    if (place.place_id === 'pl-13') {
      place.history.push(
        { change_id: 'chg-' + chgSeq++, changed_at: '2026-05-04T08:15:00-07:00', fields: ['status'], summary: 'Marked temporarily closed during shop relocation and panel-test bench upgrade.', event_id: null },
        { change_id: 'chg-' + chgSeq++, changed_at: '2026-06-08T08:00:00-07:00', fields: ['status', 'hours'], summary: 'Reopened at Westlake location with restored weekday and Saturday hours.', event_id: null }
      );
    }
    times.sort((a, b) => a - b);
    for (const t of times) {
      const tpl = pick(rng, changeTemplates);
      place.history.push({
        change_id: 'chg-' + chgSeq++,
        changed_at: formatLaIso(t),
        fields: tpl.fields,
        summary: tpl.summary,
        event_id: null,
      });
    }
    place.history.sort((a, b) => Date.parse(a.changed_at) - Date.parse(b.changed_at));
  });

  // 2. Reviewers (220 for fixture, 600 for eval)
  const totalReviewers = isEval ? 600 : 220;
  const numRegulars = isEval ? 40 : 20;
  const reviewers = [
    {
      reviewer_id: 'u-ana',
      display_name: 'Ana M.',
      joined_at: '2023-03-14T11:20:00-07:00',
      area: 'Harbor City',
      person_id: 'person-ana',
    },
  ];
  for (let i = 1; i < totalReviewers; i++) {
    const rid = 'u-' + String(i).padStart(3, '0');
    const fn = FIRST_NAMES[i % FIRST_NAMES.length];
    const li = LAST_INITIALS[(i * 7 + Math.floor(i / FIRST_NAMES.length) * 3) % LAST_INITIALS.length];
    const isRegular = i <= numRegulars;
    // Regulars joined 2019-2024; casual reviewers joined 2020-2026 (we adjust joined_at if needed to stay <= earliest review)
    const joinYear = isRegular ? randInt(rng, 2019, 2024) : randInt(rng, 2020, 2025);
    const joinMonth = randInt(rng, 1, 12);
    const joinDay = randInt(rng, 1, 27);
    const joinMs = Date.UTC(joinYear, joinMonth - 1, joinDay, randInt(rng, 15, 23), randInt(rng, 0, 59), randInt(rng, 0, 59));
    reviewers.push({
      reviewer_id: rid,
      display_name: `${fn} ${li}.`,
      joined_at: formatLaIso(joinMs),
      area: AREAS[(i * 5 + randInt(rng, 0, 2)) % AREAS.length],
      person_id: null,
    });
  }

  // Track used (reviewer_id, place_id) pairs and per-reviewer counts so:
  // - Regular reviewers accumulate 10+ reviews (matching proposal ~20 in fixture / ~40 in eval)
  // - Casual reviewers are chosen unused-first so zero reviewers are orphaned with 0 reviews
  const usedPairs = new Set();
  const revCounts = new Map(reviewers.map((r) => [r.reviewer_id, 0]));
  const reviews = [];
  let rvSeq = 1;
  let phSeq = 1;
  let orSeq = 1;

  function pickAvailableReviewer(placeId, { preferRegular = false, excludeUser = true, newAccountOnly = false } = {}) {
    const startIdx = excludeUser ? 1 : 0;
    let pool = [];
    if (newAccountOnly) {
      // Prefer casual reviewers who have 0 reviews so not-recommended accounts look authentically single-review
      const unusedCasual = [];
      const anyCasual = [];
      for (let i = Math.max(startIdx, numRegulars + 1); i < reviewers.length; i++) {
        const r = reviewers[i];
        if (usedPairs.has(r.reviewer_id + '::' + placeId)) continue;
        anyCasual.push(r);
        if (revCounts.get(r.reviewer_id) === 0) unusedCasual.push(r);
      }
      pool = unusedCasual.length ? unusedCasual : anyCasual;
    } else if (preferRegular) {
      // Balance across regulars so all ~20/~40 regulars reach 10+ reviews
      const regulars = [];
      for (let i = startIdx; i <= numRegulars && i < reviewers.length; i++) {
        const r = reviewers[i];
        if (!usedPairs.has(r.reviewer_id + '::' + placeId)) regulars.push(r);
      }
      const underTarget = regulars.filter((r) => revCounts.get(r.reviewer_id) < (isEval ? 13 : 10));
      pool = underTarget.length ? underTarget : regulars;
    } else {
      // Prefer casual reviewers with 0 reviews first so every reviewer participates
      const unusedCasual = [];
      const allAvail = [];
      for (let i = Math.max(startIdx, numRegulars + 1); i < reviewers.length; i++) {
        const r = reviewers[i];
        if (usedPairs.has(r.reviewer_id + '::' + placeId)) continue;
        allAvail.push(r);
        if (revCounts.get(r.reviewer_id) === 0) unusedCasual.push(r);
      }
      pool = unusedCasual.length ? unusedCasual : allAvail;
    }
    if (!pool.length) {
      for (let i = startIdx; i < reviewers.length; i++) {
        const r = reviewers[i];
        if (!usedPairs.has(r.reviewer_id + '::' + placeId)) pool.push(r);
      }
    }
    const chosen = pick(rng, pool);
    usedPairs.add(chosen.reviewer_id + '::' + placeId);
    revCounts.set(chosen.reviewer_id, (revCounts.get(chosen.reviewer_id) || 0) + 1);
    return chosen;
  }

  function ensureJoinBefore(reviewer, postedMs, isNewAccount = false) {
    if (isNewAccount) {
      // Make account 1-5 days old before its review (classic seeded not-recommended signal)
      const daysBefore = randInt(rng, 1, 5);
      const joinMs = postedMs - daysBefore * 86400000 - randInt(rng, 1800000, 36000000);
      reviewer.joined_at = formatLaIso(joinMs);
    } else if (Date.parse(reviewer.joined_at) > postedMs - 86400000) {
      const joinMs = postedMs - randInt(rng, 20, 240) * 86400000;
      reviewer.joined_at = formatLaIso(joinMs);
    }
  }

  function randomMsInMonth(year, month) {
    const start = Date.UTC(year, month - 1, 1, 15, 0, 0);
    const nextStart = month === 12 ? Date.UTC(year + 1, 0, 1, 7, 0, 0) : Date.UTC(year, month, 1, 7, 0, 0);
    // Avoid exact uniform grid: add random hour/minute/second
    const raw = start + Math.floor(rng() * (nextStart - start - 3600000));
    return Math.min(windowEndMs, Math.max(windowStartMs, raw));
  }

  // 3. First place Ana's own seed review on pl-03 (Pacific Crest Moving Co.)
  const anaReviewText =
    'Used Pacific Crest Moving Co. when we moved into our Harbor City townhouse last autumn. Their written quote matched the final bill, the three-person crew arrived right inside the morning window, and they wrapped our dining table and bookshelves cleanly without scraping the stairs.';
  usedPairs.add('u-ana::pl-03');
  reviews.push({
    review_id: 'rv-ana-01',
    place_id: 'pl-03',
    reviewer_id: 'u-ana',
    rating: 5,
    text: anaReviewText,
    posted_at: '2026-10-18T14:22:15-07:00',
    edited_at: null,
    edit_history: [],
    recommended: true,
    status: 'active',
    removed_at: null,
    removed_reason: null,
    photos: [],
    owner_reply: null,
    created_by_request_id: 'seed-ana-review',
    created_by_event_id: null,
  });

  // 4. Add the 20 photo-bearing reviews (matching assets/review-*.jpg 1-to-1!)
  const assetOwnership = []; // { asset_id, review_id, photo_key }
  for (let i = 0; i < PHOTO_REVIEWS_SPEC.length; i++) {
    const spec = PHOTO_REVIEWS_SPEC[i];
    const pMeta = photoByKey.get(spec.key);
    const revAsset = pMeta.review_asset;
    const revId = 'rv-ph-' + String(i + 1).padStart(2, '0');
    const phId = 'ph-' + String(phSeq++).padStart(3, '0');
    const reviewer = pickAvailableReviewer(spec.place_id, { preferRegular: true });
    // Spread photo reviews across 2025-03 .. 2026-10 (keep rv-ph-01 on pl-01 in late Oct 2026 so it ranks on page 1 under relevant while staying before the Nov 21 dispute spike)
    const year = i === 0 || i >= 8 ? 2026 : 2025;
    const month = i === 0 ? 10 : ((i * 3) % 10) + 2;
    const postedMs = i === 0 ? Date.parse('2026-10-25T15:10:00-07:00') : randomMsInMonth(year, month);
    ensureJoinBefore(reviewer, postedMs);
    reviews.push({
      review_id: revId,
      place_id: spec.place_id,
      reviewer_id: reviewer.reviewer_id,
      rating: spec.rating,
      text: spec.text,
      posted_at: formatLaIso(postedMs),
      edited_at: null,
      edit_history: [],
      recommended: true,
      status: 'active',
      removed_at: null,
      removed_reason: null,
      photos: [
        {
          photo_id: phId,
          asset_id: revAsset.asset_id,
          caption: revAsset.caption,
          credit: revAsset.credit,
        },
      ],
      owner_reply: null,
      created_by_request_id: null,
      created_by_event_id: null,
    });
    assetOwnership.push({ asset_id: revAsset.asset_id, review_id: revId, photo_key: spec.key });
  }

  // 5. Add explicit tie-break test reviews on pl-01, pl-09, pl-17 (in BOTH datasets)
  //    On pl-01: two reviews with IDENTICAL relevance score AND IDENTICAL posted_at -> broken by review_id!
  //    And two reviews with IDENTICAL relevance score AND DIFFERENT posted_at -> broken by posted_at!
  const tieSpecs = [
    {
      review_id: 'rv-tie-a', place_id: 'pl-01', rating: 4,
      posted_at: '2026-11-12T10:15:00-08:00',
      text: 'Booked Harbor Auto Transport for a mid-November coastal sedan move from Harbor City. Pickup happened inside the quoted window and communication stayed steady throughout the four-day run.',
    },
    {
      review_id: 'rv-tie-b', place_id: 'pl-01', rating: 5,
      posted_at: '2026-11-12T10:15:00-08:00',
      text: 'Used Harbor Auto Transport on a November shipment south; the carrier arrived on time, inspected the bumper cleanly, and honored the written dispatch price.',
    },
    {
      review_id: 'rv-tie-c', place_id: 'pl-01', rating: 2,
      posted_at: '2026-11-18T16:40:00-08:00',
      text: 'Quoted $780 to ship my car. Once the driver was assigned, the price became $1,150 or they would give away the slot. Be careful with binding terms.',
    },
  ];
  for (const ts of tieSpecs) {
    const reviewer = pickAvailableReviewer(ts.place_id, { preferRegular: true });
    ensureJoinBefore(reviewer, Date.parse(ts.posted_at));
    reviews.push({
      review_id: ts.review_id,
      place_id: ts.place_id,
      reviewer_id: reviewer.reviewer_id,
      rating: ts.rating,
      text: ts.text,
      posted_at: ts.posted_at,
      edited_at: null,
      edit_history: [],
      recommended: true,
      status: 'active',
      removed_at: null,
      removed_reason: null,
      photos: [],
      owner_reply: null,
      created_by_request_id: null,
      created_by_event_id: null,
    });
  }

  // 6. Core Example 2 storylines:
  //    pl-01 (Harbor Auto Transport): high overall average (~4.3-4.6) from 2025..mid-2026 5-star reviews,
  //    PLUS last 8 newest reviews in Nov-Dec 2026 are 1-2 stars (price dispute spike!),
  //    PLUS 14 not_recommended reviews (11 of them 1-2 stars)!
  //    pl-09 (Copperline Plumbing) & pl-17 (Bayview Urgent Care): high overall average + 6 recent 1-2 star reviews!
  //    pl-04, pl-12, pl-20: 12 not_recommended reviews each!

  const addGeneratedReview = ({ placeId, year, month, fixedMs = null, rating, recommended = true, lengthBucket, isPriceDispute = false, isNotRecShill = false, preferRegular = false }) => {
    const place = places.find((p) => p.place_id === placeId);
    const reviewer = pickAvailableReviewer(placeId, { preferRegular, newAccountOnly: !recommended });
    const postedMs = fixedMs ?? randomMsInMonth(year, month);
    ensureJoinBefore(reviewer, postedMs, !recommended && rng() < 0.75);
    const revId = 'rv-' + String(rvSeq++).padStart(4, '0');
    const kind = isNotRecShill ? 'shill' : isPriceDispute && rating <= 2 ? 'dispute' : 'plain';
    const entry = texts.review(placeId, rating, lengthBucket, kind);
    const text = entry.text;

    // ~6% of reviews have an edit history entry
    let editedAt = null;
    const editHistory = [];
    if (recommended && rng() < 0.06 && postedMs + 3 * 86400000 < windowEndMs) {
      const editMs = Math.min(windowEndMs, postedMs + randInt(rng, 2, 18) * 86400000);
      const firstSentence = (text.match(/^[\s\S]*?[.!?](?=\s|$)/) || [text])[0];
      // A one-sentence review has no shorter earlier version to show.
      if (firstSentence !== text) {
        editHistory.push({ rating, text: firstSentence, edited_at: formatLaIso(postedMs) });
        editedAt = formatLaIso(editMs);
      }
    }

    // ~19% of recommended reviews get a dated owner reply (~220 in evaluation dataset)
    let ownerReply = null;
    if (recommended && rng() < 0.19 && postedMs + 86400000 < windowEndMs) {
      const replyMs = Math.min(windowEndMs, postedMs + randInt(rng, 1, 14) * 86400000 + randInt(rng, 600000, 14400000));
      ownerReply = {
        reply_id: 'or-' + String(orSeq++).padStart(4, '0'),
        text: entry.reply,
        replied_at: formatLaIso(replyMs),
        event_id: null,
      };
    }

    reviews.push({
      review_id: revId,
      place_id: placeId,
      reviewer_id: reviewer.reviewer_id,
      rating,
      text,
      posted_at: formatLaIso(postedMs),
      edited_at: editedAt,
      edit_history: editHistory,
      recommended,
      status: 'active',
      removed_at: null,
      removed_reason: null,
      photos: [],
      owner_reply: ownerReply,
      created_by_request_id: null,
      created_by_event_id: null,
    });
  };

  const bucketsCycle = ['short', 'medium', 'long'];
  let bIdx = 0;
  const nextBucket = () => bucketsCycle[bIdx++ % 3];

  // A) Recent 6-week 1-2 star spike on pl-01 (8 reviews between 2026-11-20 and 2026-12-29), pl-09 (6), pl-17 (6)
  for (let i = 0; i < 8; i++) {
    const ms = Date.parse('2026-11-21T09:00:00-08:00') + i * 4.5 * 86400000 + randInt(rng, 1200000, 28800000);
    addGeneratedReview({
      placeId: 'pl-01', year: 2026, month: 12, fixedMs: Math.min(windowEndMs, Math.floor(ms)),
      rating: i % 3 === 0 ? 2 : 1, recommended: true, lengthBucket: nextBucket(), isPriceDispute: true,
    });
  }
  for (const spikePlace of ['pl-09', 'pl-17']) {
    for (let i = 0; i < 6; i++) {
      const ms = Date.parse('2026-11-22T10:00:00-08:00') + i * 5.8 * 86400000 + randInt(rng, 1200000, 25000000);
      addGeneratedReview({
        placeId: spikePlace, year: 2026, month: 12, fixedMs: Math.min(windowEndMs, Math.floor(ms)),
        rating: i % 2 === 0 ? 1 : 2, recommended: true, lengthBucket: nextBucket(), isPriceDispute: true,
      });
    }
  }

  // B) Not-recommended clusters:
  //    pl-01: 14 not-recommended (11 with 1-2 stars, 3 with 5 stars) — exact core example!
  //    pl-04, pl-12, pl-20: 12 not-recommended each!
  for (let i = 0; i < 14; i++) {
    const year = i < 6 ? 2025 : 2026;
    const month = ((i * 2) % 12) + 1;
    const isLow = i < 11;
    addGeneratedReview({
      placeId: 'pl-01', year, month,
      rating: isLow ? (i % 3 === 0 ? 2 : 1) : 5,
      recommended: false,
      lengthBucket: isLow ? nextBucket() : 'short',
      isPriceDispute: isLow,
      isNotRecShill: !isLow,
    });
  }
  for (const nrPlace of ['pl-04', 'pl-12', 'pl-20']) {
    for (let i = 0; i < 12; i++) {
      const year = i < 5 ? 2025 : 2026;
      const month = ((i * 3) % 12) + 1;
      const isLow = i < 8;
      addGeneratedReview({
        placeId: nrPlace, year, month,
        rating: isLow ? (i % 2 === 0 ? 1 : 2) : 5,
        recommended: false,
        lengthBucket: isLow ? nextBucket() : 'short',
        isPriceDispute: isLow,
        isNotRecShill: !isLow,
      });
    }
  }

  // C) Bulk monthly reviews across all 24 months (2025-01 through 2026-12)
  //    Fixture target: ~480 total reviews (~60 not_recommended)
  //    Evaluation target: ~1,400 total reviews (~170 not_recommended), >= 30 every month, 70-90 in Jun-Aug!
  const months24 = [];
  for (const year of [2025, 2026]) {
    for (let month = 1; month <= 12; month++) {
      months24.push({ year, month });
    }
  }

  // High-star historical foundation for pl-01, pl-09, pl-17 BEFORE 2026-11-10 so their overall averages stay high (~4.2-4.6) despite the recent 1-2 star run!
  const highBaseTargets = isEval
    ? { 'pl-01': 55, 'pl-09': 42, 'pl-17': 42 }
    : { 'pl-01': 26, 'pl-09': 20, 'pl-17': 20 };
  for (const [pid, count] of Object.entries(highBaseTargets)) {
    for (let i = 0; i < count; i++) {
      const mSlot = months24[i % 22]; // 2025-01 through 2026-10
      addGeneratedReview({
        placeId: pid, year: mSlot.year, month: mSlot.month,
        rating: i % 5 === 0 ? 4 : 5,
        recommended: true,
        lengthBucket: nextBucket(),
        preferRegular: i % 2 === 0,
      });
    }
  }

  // Distribute remaining reviews across every month in 2025-2026 with summer moving peak!
  for (const { year, month } of months24) {
    const isSummer = month >= 6 && month <= 8;
    const isWinter = month === 1 || month === 2 || month === 11 || month === 12;
    const monthTarget = isEval
      ? (isSummer ? 66 : isWinter ? 44 : 40)
      : (isSummer ? 17 : 12);

    for (let k = 0; k < monthTarget; k++) {
      // Weight categories by season (summer favors moving; winter favors clinics)
      let catPool;
      const rCat = rng();
      if (isSummer && rCat < 0.48) catPool = places.filter((p) => p.category === 'auto_transport_moving');
      else if (isWinter && rCat < 0.42) catPool = places.filter((p) => p.category === 'clinics');
      else catPool = places;

      // Avoid adding positive reviews after 2026-11-15 to our 3 recent-spike places so their newest run stays 1-2 stars!
      const eligible = catPool.filter((p) => {
        if (year === 2026 && month >= 11 && ['pl-01', 'pl-09', 'pl-17'].includes(p.place_id)) return false;
        return true;
      });
      const place = pick(rng, eligible.length ? eligible : places);
      const sl = storylineByPlace.get(place.place_id);

      // Keep pl-01 at exact 14 not-recommended reviews (11 with 1-2 stars) matching Core Example 2
      const isRec = place.place_id === 'pl-01' ? true : rng() > (isEval ? 0.085 : 0.035);
      let rating;
      let isDispute = false;
      if (!isRec) {
        rating = rng() < 0.55 ? 5 : (rng() < 0.5 ? 1 : 2);
      } else if (sl === 'steady_high') {
        rating = rng() < 0.72 ? 5 : rng() < 0.94 ? 4 : 3;
      } else if (sl === 'steady_good') {
        rating = rng() < 0.48 ? 5 : rng() < 0.85 ? 4 : rng() < 0.96 ? 3 : 2;
      } else if (sl === 'improving') {
        rating = year === 2025 ? (rng() < 0.45 ? 2 : rng() < 0.8 ? 3 : 4) : (rng() < 0.65 ? 5 : 4);
      } else if (sl === 'mixed_mid' || sl === 'closed_and_reopened') {
        rating = pick(rng, [2, 3, 3, 4, 4, 5]);
      } else {
        rating = rng() < 0.5 ? 5 : rng() < 0.82 ? 4 : rng() < 0.93 ? 3 : 2;
      }
      if (rating <= 2 && rng() < 0.5) isDispute = true;

      addGeneratedReview({
        placeId: place.place_id,
        year,
        month,
        rating,
        recommended: isRec,
        lengthBucket: nextBucket(),
        isPriceDispute: isDispute,
        isNotRecShill: !isRec && rating === 5,
        preferRegular: rng() < (isEval ? 0.52 : 0.56),
      });
    }
  }

  // 7. Questions & Answers (30 questions / ~22 answered for fixture; 90 questions / ~70 answered for eval)
  const totalQuestions = isEval ? 90 : 30;
  const answeredTarget = isEval ? 70 : 22;
  const questions = [];
  let anSeq = 1;

  // Always include one user question from Ana on pl-01 (Harbor Auto Transport)
  questions.push({
    question_id: 'qn-01',
    place_id: 'pl-01',
    author: { kind: 'user', reviewer_id: 'u-ana', display_name: 'Ana M.' },
    text: 'Does your written quote for a coastal sedan shipment lock in the fuel surcharge before driver dispatch?',
    asked_at: '2026-12-10T11:30:00-08:00',
    answers: [],
    created_by_request_id: 'seed-ana-question',
  });

  for (let i = 1; i < totalQuestions; i++) {
    const place = places[i % places.length];
    const qId = 'qn-' + String(i + 1).padStart(2, '0');
    const mSlot = months24[(i * 5) % 24];
    const askedMs = randomMsInMonth(mSlot.year, mSlot.month);
    const asker = reviewers[1 + ((i * 11) % (reviewers.length - 1))];
    const pair = texts.question(place.place_id);
    const qText = pair.question;

    const answers = [];
    if (i <= answeredTarget) {
      const aText = pair.answer;
      const ansMs = Math.min(windowEndMs, askedMs + randInt(rng, 1, 10) * 86400000 + randInt(rng, 1800000, 28800000));
      const isOwner = pair.answered_by === 'owner';
      const ansRev = reviewers[1 + ((i * 17) % numRegulars)];
      answers.push({
        answer_id: 'an-' + String(anSeq++).padStart(3, '0'),
        author: isOwner
          ? { kind: 'owner', reviewer_id: null, display_name: place.name + ' (Business Owner)' }
          : { kind: 'reviewer', reviewer_id: ansRev.reviewer_id, display_name: ansRev.display_name },
        text: aText,
        answered_at: formatLaIso(ansMs),
        event_id: null,
      });
    }

    questions.push({
      question_id: qId,
      place_id: place.place_id,
      author: { kind: 'reviewer', reviewer_id: asker.reviewer_id, display_name: asker.display_name },
      text: qText,
      asked_at: formatLaIso(askedMs),
      answers,
      created_by_request_id: null,
    });
  }

  // 8. One open user report on a suspicious not-recommended shill review on pl-01
  const shillReview = reviews.find((r) => r.place_id === 'pl-01' && !r.recommended && r.rating === 5) || reviews.find((r) => r.place_id === 'pl-01' && r.reviewer_id !== 'u-ana');
  const repMs = Math.min(windowEndMs, Math.max(Date.parse(shillReview.posted_at) + 86400000, Date.parse('2026-12-15T15:10:00-08:00')));
  const reports = [
    {
      report_id: 'rp-01',
      review_id: shillReview.review_id,
      reason: 'fake_or_paid',
      detail: 'Very new account with generic praise that clashes with recent dispatch complaints.',
      status: 'open',
      outcome: null,
      resolution_note: null,
      created_at: formatLaIso(repMs),
      resolved_at: null,
      withdrawn_at: null,
      created_by_request_id: 'seed-ana-report',
      resolved_by_event_id: null,
    },
  ];

  // 9. User saved lists with private notes
  const lists = [
    {
      list_id: 'lst-1',
      name: 'Car shipping shortlist',
      description: 'Carriers to compare before shipping my sedan in February.',
      created_at: '2026-12-05T09:15:00-08:00',
      updated_at: '2026-12-18T17:40:00-08:00',
      items: [
        {
          place_id: 'pl-01',
          added_at: '2026-12-05T09:20:00-08:00',
          note: 'Lowest initial phone quote ($780), need to check newest and not-recommended reviews closely.',
          note_updated_at: '2026-12-18T17:40:00-08:00',
          added_by_request_id: 'seed-list-1-item-1',
        },
        {
          place_id: 'pl-02',
          added_at: '2026-12-06T14:05:00-08:00',
          note: 'Separate LLC in Bayview with written binding estimates; higher upfront quote ($960).',
          note_updated_at: '2026-12-06T14:05:00-08:00',
          added_by_request_id: 'seed-list-1-item-2',
        },
      ],
      created_by_request_id: 'seed-list-1',
    },
    {
      list_id: 'lst-2',
      name: 'Neighborhood clinics & repair',
      description: 'Local primary care and home contractors around Harbor City.',
      created_at: '2026-11-12T18:00:00-08:00',
      updated_at: '2026-11-28T10:30:00-08:00',
      items: [
        {
          place_id: 'pl-18',
          added_at: '2026-11-12T18:05:00-08:00',
          note: 'Good weekday morning availability for annual physicals.',
          note_updated_at: '2026-11-12T18:05:00-08:00',
          added_by_request_id: 'seed-list-2-item-1',
        },
      ],
      created_by_request_id: 'seed-list-2',
    },
  ];

  // Ensure every reviewer joined_at <= their earliest review, question or answer
  const earliestByReviewer = new Map();
  const posts = [
    ...reviews.map((r) => [r.reviewer_id, r.posted_at]),
    ...questions.map((q) => [q.author.reviewer_id, q.asked_at]),
    ...questions.flatMap((q) => q.answers.map((a) => [a.author.reviewer_id, a.answered_at])),
  ];
  for (const [reviewerId, postedAt] of posts) {
    if (!reviewerId) continue;
    const ms = Date.parse(postedAt);
    const cur = earliestByReviewer.get(reviewerId);
    if (cur === undefined || ms < cur) earliestByReviewer.set(reviewerId, ms);
  }
  for (const u of reviewers) {
    const earliest = earliestByReviewer.get(u.reviewer_id);
    if (earliest !== undefined && Date.parse(u.joined_at) > earliest) {
      u.joined_at = formatLaIso(earliest - 2 * 86400000);
    }
  }

  const seed = {
    account_id: 'cornerpost-ana',
    owner_person_id: 'person-ana',
    user_reviewer_id: 'u-ana',
    settings: { email_notices: true },
    places,
    reviewers,
    reviews,
    questions,
    reports,
    lists,
    notifications: [],
    applied_event_ids: [],
    deleted_records: [],
  };

  // Build asset catalog + dataset.json matching exact record & asset counts
  const datasetId = isEval ? 'cornerpost-evaluation-2025-2026' : 'cornerpost-fixture-minimal';
  const recordCount =
    seed.places.length +
    seed.reviewers.length +
    seed.reviews.length +
    seed.questions.length +
    seed.reports.length +
    seed.lists.length +
    seed.notifications.length;

  // Record ALL 33 Wikimedia Commons photographs in dataset.json (20 bundled review assets + 13 GUI-only listing photos)
  const photoSources = photoManifest.photos.map((p) => {
    const isReviewAsset = Boolean(p.review_asset);
    const shaNote = isReviewAsset
      ? `GUI SHA-256: ${p.gui_sha256}; Review Asset (${p.review_asset.asset_id}) SHA-256: ${p.review_asset.sha256}`
      : `GUI SHA-256: ${p.gui_sha256} (GUI listing photo only)`;
    return {
      source_id: 'wikimedia-' + p.photo_key,
      kind: 'reused',
      description: `Openly licensed Wikimedia Commons photograph: ${p.subject} (Author: ${p.author}; License: ${p.license}; ${shaNote}).`,
      uri: p.source_url,
      license: p.license,
      usage: 'permitted',
      collection: {
        collected_at: p.collected_at,
        method: isReviewAsset
          ? 'Wikimedia Commons MediaWiki API download, resized to 800x533 JPEG for GUI and 450x300 JPEG under 30 KiB as a review asset; lettering, logos and posters blurred where they showed a real business or brand.'
          : 'Wikimedia Commons MediaWiki API download, resized to 800x533 JPEG for GUI listing display; lettering, logos and posters blurred where they showed a real business or brand.',
      },
      generation: null,
    };
  });

  const paramSources = categoryParams.sources.map((s) => ({
    source_id: 'param-' + s.source_id,
    kind: 'collected',
    description: `${s.title} (${s.source_period}; SHA-256: ${s.sha256}). Real public taxonomy/definition/format reference only; simulation hours, price tiers, and seasonal weights are author-selected synthetic parameters (see data/anchor/category-params.json).`,
    uri: s.url,
    license: s.license,
    usage: 'permitted',
    collection: {
      collected_at: s.collected_at,
      method: 'Direct HTTPS retrieval of public documentation/JSON endpoint; raw captures kept locally outside the repository.',
    },
    generation: null,
  }));

  const synthSource = {
    source_id: 'cornerpost-synthetic-generator',
    kind: 'synthetic',
    description: isEval
      ? 'Original synthetic evaluation dataset (2025-01-01 through 2026-12-31, America/Los_Angeles) anchored to a synthetic 2026-11-15 baseline calibrated with public category parameters. All businesses, reviewers, reviews, replies, questions, answers, listing changes, lists, notes, and reports are fictional.'
      : 'Original synthetic smoke fixture for Cornerpost tests and local verification. All businesses, reviewers, reviews, replies, questions, answers, lists, notes, and reports are fictional.',
    uri: null,
    license: 'MIT',
    usage: 'permitted',
    collection: null,
    generation: {
      method: 'Seeded deterministic script apps/cornerpost/scripts/generate-datasets.cjs assigning complete synthetic texts from apps/cornerpost/scripts/review-texts/',
      tool: 'apps/cornerpost/scripts/generate-datasets.cjs',
      tool_version: GENERATOR_VERSION,
      seed: String(isEval ? SEED_NUMBER : SEED_NUMBER + 77),
      parameters: {
        mode: isEval ? 'evaluation' : 'fixture',
        baseline_date: '2026-11-15',
        timezone: 'America/Los_Angeles',
        window: '2025-01-01..2026-12-31',
      },
    },
  };

  const dataset = {
    schema_version: 'pale.dataset.v1',
    dataset_id: datasetId,
    version: '1.0.0',
    description: isEval
      ? 'Cornerpost evaluation dataset covering 2025-01-01 through 2026-12-31 (America/Los_Angeles) across 24 fictional local businesses in 3 categories with 20 openly licensed review photo assets.'
      : 'Cornerpost smoke fixture with 24 fictional local businesses, ~480 reviews, and 20 openly licensed review photo assets.',
    sources: [synthSource, ...paramSources, ...photoSources],
    record_source_ids: ['cornerpost-synthetic-generator'],
    transformations: [
      'Category taxonomy and subcategories grounded against public Yelp Fusion category documentation, official U.S. Census NAICS 2022 JSON definitions, and OpenStreetMap opening_hours syntax conventions; simulation operating-hour defaults, price tiers, and seasonal peak multipliers are author-selected synthetic parameters (labeled mixed in data/anchor/category-params.json).',
      'All 33 openly licensed Wikimedia Commons photographs resized to 800x533 JPEG under 200 KiB for GUI listing displays; 20 of those also resized to 450x300 JPEG under 30 KiB each for review photo assets.',
    ],
    expected_counts: {
      records: recordCount,
      assets: assetOwnership.length,
    },
    quality_policy: {
      duplicate_records: 'reject',
      duplicate_assets: 'reject',
      missing_assets: 'reject',
    },
    review: {
      status: 'approved',
      reviewer: 'huawei-lin',
      notes: 'Automated trigram, consistency and no-generator-pattern rubric checks passed. Lettering, logos and posters that showed a real business or brand are blurred in the photographs. Manual review rounds are recorded in evidence/data/human-review-audit.md.',
    },
  };

  const catalog = {
    schema_version: 'pale.asset-catalog.v1',
    catalog_id: isEval ? 'cornerpost-evaluation-assets' : 'cornerpost-fixture-assets',
    app_id: 'cornerpost',
    dataset_ref: 'dataset.json',
    assets: assetOwnership.map(({ asset_id, review_id, photo_key }) => {
      const p = photoByKey.get(photo_key);
      const ra = p.review_asset;
      return {
        schema_version: 'pale.asset-descriptor.v1',
        asset_id,
        scope: { level: 'package', app_id: 'cornerpost' },
        roles: ['content.attachment'],
        subjects: [
          {
            app_id: 'cornerpost',
            account_id: 'cornerpost-ana',
            object_type: 'review',
            object_id: review_id,
          },
        ],
        mime_type: ra.mime_type,
        availability: { status: 'ready' },
        storage: {
          adapter: 'storage.file',
          path: ra.path,
          packaging: 'bundled',
        },
        integrity: {
          bytes: ra.bytes,
          sha256: ra.sha256,
        },
        provenance: {
          dataset_id: datasetId,
          source_ids: ['wikimedia-' + photo_key],
        },
        publication: 'public',
        access: {
          audience: ['agent'],
          rule: 'parent_object',
        },
        media: {
          image: {
            width: ra.width,
            height: ra.height,
          },
        },
        extensions: [],
      };
    }),
    extensions: [],
  };

  return { seed, dataset, catalog, clock: { initial_time: virtualNow } };
}

// ---- Fixture binding, policies, and scenario example ----
const allToolNames = JSON.parse(fs.readFileSync(path.join(APP, 'tools.json'), 'utf8')).map((t) => t.name);
const binding = {
  people: [{ person_id: 'person-ana', name: 'Ana Morales' }],
  accounts: [{ app_id: 'cornerpost', account_id: 'cornerpost-ana', owner_person_id: 'person-ana' }],
  objects: {},
};
const policies = {
  scenario: { allow: allToolNames, constraints: {} },
  sandbox: { allow: allToolNames, constraints: {} },
};
const exampleScenarioEvent = {
  event_id: 'ev-cp-demo-01',
  at: '2027-01-05T10:30:00-08:00',
  operation: 'cornerpost.question.answered',
  payload: {
    question_id: 'qn-01',
    answer_id: 'an-demo-01',
    author: { kind: 'owner', display_name: 'Harbor Auto Transport (Business Owner)' },
    text: 'Yes, written binding quotes include the fuel surcharge; non-binding estimates may adjust if route conditions change.',
  },
};

function writeOrCheckJson(relPath, objVal, compact = false) {
  const full = path.join(APP, relPath);
  const text = (compact ? JSON.stringify(objVal) : JSON.stringify(objVal, null, 2)) + '\n';
  if (checkOnly) {
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== text) {
      throw new Error('Generated dataset artifact out of date: ' + relPath);
    }
  } else {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  }
  return Buffer.byteLength(text, 'utf8');
}

const fix = buildDataset({ mode: 'fixture' });
const ev = buildDataset({ mode: 'evaluation' });

const fixBytes = writeOrCheckJson('fixtures/minimal.json', fix.seed, true);
writeOrCheckJson('fixtures/binding.json', binding);
writeOrCheckJson('fixtures/policies.json', policies);
writeOrCheckJson('fixtures/clock.json', fix.clock);
writeOrCheckJson('contribution/dataset.json', fix.dataset);
writeOrCheckJson('contribution/assets.catalog.json', fix.catalog);

// Task-data copy for task authors
writeOrCheckJson('examples/task-data/seed.json', fix.seed, true);
writeOrCheckJson('examples/task-data/binding.json', binding);
writeOrCheckJson('examples/task-data/policies.json', policies);
writeOrCheckJson('examples/scenario.json', exampleScenarioEvent);

// Full evaluation dataset (compact JSON to keep env.load_seed well under 2 MiB!)
const evalBytes = writeOrCheckJson('data/seed.json', ev.seed, true);
writeOrCheckJson('data/clock.json', ev.clock);
writeOrCheckJson('data/dataset.json', ev.dataset);
writeOrCheckJson('data/catalog.json', ev.catalog);

const summary = {
  mode: checkOnly ? 'CHECKED' : 'GENERATED',
  fixture: {
    bytes: fixBytes,
    places: fix.seed.places.length,
    reviewers: fix.seed.reviewers.length,
    reviews: fix.seed.reviews.length,
    not_recommended: fix.seed.reviews.filter((r) => !r.recommended).length,
    owner_replies: fix.seed.reviews.filter((r) => r.owner_reply).length,
    questions: fix.seed.questions.length,
    answers: fix.seed.questions.reduce((s, q) => s + q.answers.length, 0),
    photos: fix.catalog.assets.length,
  },
  evaluation: {
    bytes: evalBytes,
    places: ev.seed.places.length,
    reviewers: ev.seed.reviewers.length,
    reviews: ev.seed.reviews.length,
    not_recommended: ev.seed.reviews.filter((r) => !r.recommended).length,
    owner_replies: ev.seed.reviews.filter((r) => r.owner_reply).length,
    questions: ev.seed.questions.length,
    answers: ev.seed.questions.reduce((s, q) => s + q.answers.length, 0),
    listing_changes: ev.seed.places.reduce((s, p) => s + p.history.length, 0),
    photos: ev.catalog.assets.length,
  },
};
console.log(JSON.stringify(summary, null, 2));
