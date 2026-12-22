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
const GENERATOR_VERSION = '1.0.0';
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

// ---- Trigram overlap guard ----
function wordTrigrams(text) {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const set = new Set();
  for (let i = 0; i + 2 < words.length; i++) {
    set.add(words[i] + ' ' + words[i + 1] + ' ' + words[i + 2]);
  }
  return set;
}

class TextUniquenessGuard {
  constructor() {
    this.exact = new Set();
    this.inverted = new Map(); // trigram -> array of doc indices
    this.docSizes = [];
  }
  accepts(text, maxOverlap = 0.42) {
    const norm = text.trim().toLowerCase();
    if (this.exact.has(norm)) return false;
    const tris = wordTrigrams(text);
    if (tris.size < 3) return true;
    const counts = new Map();
    for (const tri of tris) {
      const list = this.inverted.get(tri);
      if (!list) continue;
      for (const idx of list) {
        counts.set(idx, (counts.get(idx) || 0) + 1);
      }
    }
    for (const [idx, shared] of counts.entries()) {
      const denom = Math.min(tris.size, this.docSizes[idx]);
      if (denom > 0 && shared / denom > maxOverlap) return false;
    }
    return true;
  }
  add(text) {
    const norm = text.trim().toLowerCase();
    this.exact.add(norm);
    const tris = wordTrigrams(text);
    const idx = this.docSizes.length;
    this.docSizes.push(tris.size);
    for (const tri of tris) {
      let list = this.inverted.get(tri);
      if (!list) {
        list = [];
        this.inverted.set(tri, list);
      }
      list.push(idx);
    }
  }
}

// ---- High-diversity review text composer ----
// Produces short (<200), medium (200-399), and long (>=400) natural reviews with zero trigram collisions.
const MOVING_CONTEXTS = [
  'shipping a 2021 hatchback 900 miles north', 'moving a two-bedroom apartment across town',
  'transporting my sedan after a job relocation', 'hauling a family SUV down the coast',
  'clearing out a third-floor walk-up before lease end', 'shifting boxes and bookshelves into interim storage',
  'moving studio furniture and two bikes across the bridge', 'delivering a compact car to my daughter at college',
  'packing a three-bedroom townhouse before closing day', 'scheduling an enclosed run for an older wagon',
  'relocating home office desks and boxed archives', 'bringing a commuter coupe back from out of state',
  'transferring a crossover on an open multi-car carrier', 'organizing a Saturday morning apartment move',
  'shipping a midsize truck between Harbor City and Phoenix', 'moving dining chairs, mattresses, and kitchen crates',
];

const HOME_CONTEXTS = [
  'replacing a leaking kitchen shutoff valve', 'upgrading an outdated 100-amp electrical breaker panel',
  'patching hail-damaged asphalt roof shingles over the garage', 're-grouting a tiled master shower enclosure',
  'installing new maple kitchen cabinets and backsplash tile', 'clearing a backed-up basement main drain line',
  'swapping out a failing forty-gallon water heater', 'hanging three solid-core hallway doors with new casing',
  'sealing chimney flashing after an autumn rainstorm', 'adding a dedicated 240-volt EV charger outlet',
  'remodeling a half-bath vanity and supply piping', 'repairing a noisy forced-air furnace igniter',
  'rebuilding rotted exterior fascia trim and soffits', 'replacing corroded copper adapters under the laundry sink',
  'troubleshooting tripped kitchen GFCI circuits', 'painting interior hallway drywall after a pipe leak',
];

const CLINIC_CONTEXTS = [
  'a Saturday urgent-care visit for a sprained wrist', 'an annual preventive physical and blood panel',
  'a rapid flu and strep swab after two days of fever', 'a routine dental cleaning and bitewing check',
  'an outpatient diagnostic ultrasound ordered by my doctor', 'stitches on a kitchen cut that needed immediate care',
  'a same-day earache appointment for my teenager', 'a sports clearance physical before fall track season',
  'replacing a chipped molar filling before a work trip', 'an eye irritation check after windy yard work',
  'follow-up blood pressure monitoring and lab review', 'a tetanus booster and minor wound dressing',
  'short-course shoulder rehab exercises after a bike fall', 'a routine immunization visit before travel',
  'evaluating a lingering sinus infection on a weekday evening', 'a pre-employment physical with vision screening',
];

const ARRIVAL_POS = [
  'They showed up right inside the promised morning window.',
  'Dispatch texted thirty minutes ahead so nobody waited around.',
  'Check-in moved briskly and we were seen ahead of schedule.',
  'The crew rolled in at 8:05 with clean equipment ready.',
  'Front desk verified my paperwork in less than five minutes.',
  'Our estimator walked through every detail before lifting anything.',
  'Scheduling took one quick phone call and they held the exact slot.',
  'Everything started on time without a single surprise delay.',
  'Communication by SMS stayed clear from booking through completion.',
  'The coordinator confirmed our exact window the evening before.',
];

const ARRIVAL_NEG = [
  'Nobody called when the two-hour pickup window passed.',
  'We sat waiting nearly ninety minutes past the confirmed appointment.',
  'Dispatch pushed our slot twice on the very morning we booked.',
  'The front desk misread our intake form and bumped us back in line.',
  'A different subcontractor arrived unannounced three hours late.',
  'Phone calls went straight to voicemail until late afternoon.',
  'Confirmation emails listed one window while the driver insisted on another.',
  'Our scheduled Tuesday morning visit slipped to Thursday without notice.',
];

const PRICE_POS = [
  'The final invoice matched the itemized written quote to the dollar.',
  'Every fee—including stairs and supplies—was spelled out upfront.',
  'Copay and lab billing matched the estimate posted at reception.',
  'Parts and labor stayed within the written range they gave on day one.',
  'No mystery surcharges appeared when it came time to settle up.',
  'Their itemized receipt made insurance reimbursement straightforward.',
  'Pricing landed right in the middle of three bids I collected.',
  'They warned me about one optional add-on before doing the work.',
];

const PRICE_NEG_DISPUTE = [
  'After assigning the driver they demanded $360 extra or threatened to cancel pickup.',
  'Quoted $790 by email, then changed the total to $1,140 once our car was already queued.',
  'An undisclosed fuel and dispatch surcharge added nearly 40% after dispatch.',
  'Their phone quote sounded low until an extra $285 labor fee appeared on the tablet.',
  'Billing tacked on a surprise facility fee twice the stated office visit rate.',
  'Once the truck reached the driveway, the foreman insisted on cash above the written bid.',
  'They refused to release the vehicle until we signed a revised rate sheet $320 higher.',
  'The invoice jumped $410 over the written estimate for basic supplies already listed.',
];

const WORK_POS = [
  'Workmanship looked tidy and they swept up every scrap before leaving.',
  'Zero scratches on the bumper and odometer readings matched the bill of lading.',
  'The clinician listened carefully, answered every question, and printed clear care notes.',
  'Blankets and corner guards protected every doorway along the narrow stairs.',
  'Joints held dry under full pressure and they tested every fixture twice.',
  'Everything arrived intact with fragile boxes stacked right where we marked them.',
  'The hygienist worked gently and explained each X-ray on the chairside monitor.',
  'Labeling on the new breaker directory was legible and passed city inspection.',
  'Results reached my patient portal before dinner the same afternoon.',
  'The crew padded our piano and reassembled the bed frame solidly.',
];

const WORK_NEG = [
  'They left drywall dust and bent nails scattered across the hallway floor.',
  'A deep scuff appeared along the rear fender that was not on the pickup checklist.',
  'The provider rushed out in four minutes without explaining the follow-up plan.',
  'Two boxes of kitchenware came off the truck crushed from poor stacking.',
  'The same pipe started dripping again forty-eight hours after they left.',
  'Shingle remnants clogged the downspout and nobody ran a magnet sweep.',
  'Billing errors took three follow-up calls and a month of waiting to fix.',
  'Missing hardware forced us to hunt down replacement bolts ourselves.',
];

const CLOSERS_POS = [
  'Would gladly hire them again next time a project comes up.',
  'Glad we checked around and booked with a reliable local team.',
  'Hard to beat that combination of clear communication and steady execution.',
  'I already passed their number to a neighbor on the next block.',
  'Worth every cent for how calm and predictable the whole day felt.',
  'Easily the smoothest experience I have had in this neighborhood.',
  'Keeping their card pinned to the fridge for future needs.',
  'Appreciated the follow-up check two days later to make sure everything held up.',
];

const CLOSERS_NEG = [
  'Get every dollar amount in a binding contract before giving a deposit.',
  'I would look closely at recent experiences before trusting the overall average.',
  'Disappointing given how polite the initial sales call sounded.',
  'Ended up hiring another local outfit to finish what they left undone.',
  'Still waiting on the manager callback they promised last Tuesday.',
  'Save yourself the headache and compare written terms elsewhere first.',
  'Never again after how aggressively they handled a simple billing question.',
  'Wish I had sorted reviews by newest before reserving a slot.',
];

const MID_OBSERVATIONS = [
  'Overall outcome was solid, though scheduling took an extra back-and-forth email.',
  'Quality of the main job met expectations, even if cleanup could have been sharper.',
  'Staff stayed courteous throughout, though the waiting area got crowded after noon.',
  'Fair rate for the work completed, just double-check the itemized sheet before signing.',
  'Delivery arrived a few hours past dusk, yet every item came through without a scratch.',
  'Competent technician who solved the core issue quickly once parts finally arrived.',
  'Decent neighborhood option when you need a weekday slot on short notice.',
  'Reasonable turnaround time, though parking near the entrance fills up fast.',
];

const EXTRA_DETAIL_A = [
  'Before booking I compared written quotes from three Harbor City providers and checked how each handled cancellations and rescheduling.',
  'We took timestamped walkthrough photos beforehand so both sides had a clear baseline of existing wear and room access.',
  'Because our street only permits loading before 4 PM, I flagged the curb clearance rules twice during confirmation.',
  'My spouse stayed home during the morning window and kept a running checklist of every room and fixture we needed addressed.',
  'Having dealt with vague estimates in the past, I specifically asked for line-item breakdowns covering parts, labor, and disposal.',
  'We scheduled mid-week hoping for lighter traffic and fewer delays, and made sure all access codes were texted the night before.',
  'Our neighbor recommended asking who actually handles dispatch in-house versus subcontracting to outside drivers or crews.',
  'I brought prior inspection notes and insurance summaries so there would be no ambiguity once the appointment began.',
  'Rain was in the afternoon forecast, so timing the outdoor staging and tarp coverage mattered more than usual.',
  'Parking along the side alley is tight for commercial rigs, which we explained clearly when setting up the reservation.',
];

const EXTRA_DETAIL_B = [
  'After everything wrapped up, we walked through the checklist line by line and signed off with copies emailed immediately.',
  'Two weeks later everything still looks and works exactly as promised, which is the real test for this kind of service.',
  'When a minor follow-up question came up the next morning, their office replied within an hour instead of dodging emails.',
  'Looking back, the biggest difference was transparency: knowing who was coming, what the real price was, and when they would finish.',
  'I took detailed notes during the dispute so my bank and state consumer office had dates, invoice numbers, and screenshots.',
  'Had they simply honored the original written agreement and explained delays honestly, this would have been a completely different review.',
  'Other customers waiting in the lobby mentioned similar surprises with revised estimates and unreturned manager messages.',
  'Comparing the written terms against what happened on site showed clear gaps in how estimates are communicated to crews.',
];

const NOT_REC_SHILL_OPENERS = [
  'Best crew around, five stars all the way!',
  'Super fast, super cheap, highly recommend to everyone!',
  'Amazing service!! Literally the best in the whole city!!',
  '10/10 would recommend to all my friends and family!!',
  'So good!! Fast, friendly, unbeatable prices!!',
  'Top notch A+ service, nobody does it better!',
];

const MOVING_OBJECTS = [
  'a 2021 hatchback', 'a compact sedan', 'our family SUV', 'a midsize pickup', 'a two-bedroom apartment',
  'a third-floor walk-up', 'studio furniture and two bicycles', 'boxed books and kitchenware',
  'an older station wagon', 'three rooms of townhouse furniture', 'a commuter coupe', 'a crossover vehicle',
  'home-office desks and filing cabinets', 'dining chairs and mattresses', 'winter storage crates', 'a hybrid sedan',
];
const MOVING_ROUTES = [
  '900 miles north', 'across town', 'down the coast', 'across the bridge', 'to Portland', 'between Harbor City and Phoenix',
  'up the interstate corridor', 'three neighborhoods over', 'into interim storage', 'before lease end',
  'ahead of closing day', 'from Eastside to Westlake', 'from Riverton to Bayview', 'on a rainy Saturday',
  'out to Sacramento', 'over to Southport',
];
const HOME_OBJECTS = [
  'a leaking kitchen shutoff valve', 'an outdated 100-amp breaker panel', 'hail-damaged roof shingles over the garage',
  'a tiled master shower enclosure', 'maple kitchen cabinets and backsplash tile', 'a backed-up basement main drain',
  'a failing forty-gallon water heater', 'three solid-core hallway doors', 'leaking chimney flashing',
  'a 240-volt EV charger circuit', 'a half-bath vanity and supply lines', 'a noisy forced-air furnace igniter',
  'rotted exterior fascia trim', 'corroded copper sink adapters', 'tripped kitchen GFCI outlets', 'water-stained hallway drywall',
];
const HOME_SPOTS = [
  'in the downstairs kitchen', 'in our 1968 bungalow', 'in the upstairs guest bath', 'along the north roof slope',
  'inside the basement utility room', 'by the attached garage', 'in our rental duplex', 'under the laundry sink',
  'near the back patio doorway', 'above the main living area', 'in the second-floor hallway', 'on the west gable wall',
];
const CLINIC_OBJECTS = [
  'a sprained wrist', 'an annual physical and blood panel', 'a rapid flu and strep swab', 'a routine dental cleaning',
  'an outpatient diagnostic ultrasound', 'stitches on a kitchen cut', 'a same-day earache check', 'a sports clearance physical',
  'a chipped molar filling', 'wind-blown eye irritation', 'blood pressure follow-up labs', 'a tetanus booster and dressing',
  'short-course shoulder rehab', 'pre-travel immunizations', 'a stubborn sinus infection', 'a pre-employment vision exam',
];
const CLINIC_CONTEXT_TAGS = [
  'before work', 'over lunch', 'after school pickup', 'on a Saturday morning', 'late on a Thursday',
  'right when doors opened', 'with a walk-in slot', 'after calling that morning', 'following an urgent referral',
  'for my teenager', 'for my spouse', 'ahead of a business trip',
];

const OPENING_VERBS = [
  'Booked', 'Hired', 'Tried', 'Called', 'Visited', 'Used', 'Scheduled', 'Went with', 'Chose', 'Relied on',
  'Picked', 'Brought in', 'Stopped by', 'Turned to', 'Contacted', 'Arranged',
];
const SENTENCE_JOINERS = [
  'Overall,', 'In practice,', 'To be fair,', 'Honestly,', 'For context,', 'In short,', 'Looking back,', 'From start to finish,',
  'On the day itself,', 'Once things started,', 'As it turned out,', 'Compared with other quotes,',
];
const STAFF_ROLES = [
  'the lead tech', 'the dispatcher', 'the office coordinator', 'the nurse practitioner', 'the crew foreman',
  'the front desk', 'our estimator', 'the crew chief', 'the attending clinician', 'the scheduling manager',
  'the driver', 'the hygienist',
];
const SPECIFIC_DETAILS_POS = [
  'written checklist stayed accurate line by line',
  'text updates arrived thirty minutes ahead of arrival',
  'clean drop cloths and shoe covers protected the floor',
  'receipt broke down labor, materials, and taxes cleanly',
  'questions got plain answers instead of vague estimates',
  'they confirmed timing the evening beforehand without prompting',
  'every seal, strap, and latch was checked twice before sign-off',
  'follow-up paperwork landed in my inbox that same evening',
  'lobby and work spaces looked spotless and organized',
  'zero pressure to buy add-ons we never asked for',
  'parking and access rules on our narrow street were respected',
  'the crew finished twenty minutes under the quoted window',
];
const SPECIFIC_DETAILS_NEG = [
  'dispatch kept shifting the arrival window without warning',
  'an extra surcharge appeared only after work was underway',
  'voicemail sat unanswered for two straight business days',
  'cleanup left debris and smudges that we fixed ourselves',
  'the final invoice climbed well past the written phone bid',
  'a subcontractor showed up unfamiliar with the notes we sent',
  'waiting room delays stretched past an hour with zero updates',
  'paperwork listed fees nobody mentioned during scheduling',
  'getting a supervisor callback required three separate emails',
  'basic protective gear and checklists were skipped completely',
];

const ATOMIC_VERBS = ['Booked', 'Hired', 'Tried', 'Called', 'Used', 'Scheduled', 'Picked', 'Chose', 'Contacted', 'Selected', 'Trusted', 'Engaged'];
const DAY_WINDOWS = ['Monday morning', 'Tuesday afternoon', 'Wednesday morning', 'Thursday afternoon', 'Friday morning', 'Saturday morning', 'weekday morning', 'weekday afternoon', 'Tuesday morning', 'Thursday morning', 'Friday afternoon', 'Wednesday afternoon'];
const MOVING_ITEMS = ['a 2021 hatchback', 'my commuter sedan', 'our family SUV', 'a compact pickup', 'a two-bedroom flat', 'third-floor boxes', 'studio furniture', 'a vintage wagon', 'townhouse crates', 'a hybrid coupe', 'home-office desks', 'mattresses and chairs', 'boxed books', 'a crossover', 'college dorm gear', 'garage shelving'];
const MOVING_TRIPS = ['900 miles north', 'across town', 'down the coast', 'to Portland', 'across the bridge', 'to Phoenix', 'into vault storage', 'three blocks over', 'before closing day', 'to Sacramento', 'up the interstate', 'between apartments', 'before lease end', 'from bay to hills', 'across two states', 'on a rainy move'];
const HOME_JOBS = ['kitchen shutoff valve', '100-amp breaker box', 'storm-lifted roof shingles', 'tiled master shower', 'maple kitchen cabinets', 'backed-up main drain', '40-gallon water heater', 'three hallway doors', 'chimney flashing leak', '240V EV charger line', 'half-bath vanity pipes', 'noisy furnace igniter', 'exterior fascia boards', 'corroded copper joints', 'tripped GFCI circuits', 'hallway drywall patch'];
const HOME_ROOMS = ['downstairs kitchen', '1968 bungalow', 'upstairs bath', 'north roof slope', 'basement utility area', 'attached garage', 'rental duplex', 'laundry alcove', 'back patio door', 'second-floor hall', 'west gable edge', 'front entryway'];
const CLINIC_VISITS = ['sprained wrist check', 'annual physical exam', 'rapid strep swab', 'routine dental cleaning', 'abdominal ultrasound scan', 'minor cut stitches', 'same-day earache visit', 'sports physical form', 'chipped molar filling', 'wind-blown eye check', 'blood pressure follow-up', 'tetanus booster shot', 'shoulder rehab session', 'travel vaccine visit', 'sinus infection consult', 'vision screening check'];
const CLINIC_WHO = ['for myself', 'for my teenager', 'for my spouse', 'before a trip', 'as a walk-in', 'on a referral', 'before work', 'over lunch', 'after school', 'during evening hours', 'on a Saturday', 'with a same-day slot'];

const STAFF_BY_SUBCAT = {
  'Auto Transport': ['the driver', 'dispatch', 'the transport coordinator', 'the carrier lead', 'the estimator', 'the office manager'],
  'Local Movers': ['the crew chief', 'the move coordinator', 'the foreman', 'the estimator', 'the office manager'],
  'Long-Distance Moving': ['the move coordinator', 'the driver', 'dispatch', 'the crew chief', 'the estimator'],
  'Packing & Storage': ['the packing lead', 'the facility coordinator', 'the move coordinator', 'the crew foreman'],
  'Plumbing': ['the lead plumber', 'the service tech', 'the estimator', 'the master plumber', 'the office coordinator'],
  'HVAC & Heating': ['the HVAC tech', 'the heating specialist', 'the lead technician', 'the estimator', 'the service coordinator'],
  'Electrical': ['the master electrician', 'the lead electrician', 'the estimator', 'the project lead', 'the office coordinator'],
  'Roofing & Siding': ['the roofing foreman', 'the crew lead', 'the estimator', 'the project manager', 'the office coordinator'],
  'Kitchen & Bath Remodel': ['the lead carpenter', 'the tile installer', 'the project lead', 'the estimator', 'the foreman'],
  'General Handyman': ['the lead tech', 'the handyman', 'the estimator', 'the office coordinator', 'the crew lead'],
  'Urgent Care': ['the urgent-care clinician', 'the nurse practitioner', 'the triage nurse', 'the front desk', 'the attending provider'],
  'Family Medicine': ['the primary doctor', 'the nurse practitioner', 'the medical assistant', 'the front desk', 'the care coordinator'],
  'Dental Clinic': ['the hygienist', 'the dentist', 'the dental assistant', 'the front desk', 'the treatment coordinator'],
  'Physical Therapy': ['the physical therapist', 'the rehab clinician', 'the front desk', 'the therapy aide', 'the care coordinator'],
  'Optometry & Vision': ['the optometrist', 'the vision technician', 'the front desk', 'the optical coordinator'],
};

const POS_TIMING_BY_CAT = {
  auto_transport_moving: ['arrived right on time', 'texted ETA thirty minutes ahead', 'kept our morning pickup slot', 'confirmed loading the evening prior', 'sent live route updates', 'honored the exact delivery window'],
  home_repair: ['arrived right on time', 'texted thirty minutes before arrival', 'kept our morning work slot', 'finished ahead of schedule', 'confirmed the evening prior', 'started five minutes early'],
  clinics: ['checked us in within five minutes', 'called me back ahead of schedule', 'kept our morning appointment slot', 'moved smoothly from check-in to exam room', 'confirmed intake forms beforehand', 'wrapped up without lobby delays'],
};

const POS_BILLING_BY_CAT = {
  auto_transport_moving: ['matched the written quote', 'had zero surprise surcharges', 'listed every transport fee clearly', 'stayed on the binding estimate', 'gave an itemized receipt', 'honored the email quote', 'explained every line item', 'skipped pushy add-ons'],
  home_repair: ['matched the written estimate', 'had zero surprise labor fees', 'listed parts and labor clearly', 'stayed on the written bid', 'gave an itemized invoice', 'honored the email estimate', 'explained every material line', 'skipped pushy upsells'],
  clinics: ['matched my posted copay', 'had zero surprise facility charges', 'verified in-network coverage upfront', 'stayed on the printed self-pay schedule', 'gave an itemized visit statement', 'matched my insurance summary cleanly', 'explained visit billing beforehand', 'kept checkout billing straightforward'],
};

const POS_QUALITY_BY_SUBCAT = {
  'Auto Transport': ['logged clean odometer and inspection notes', 'strapped the load securely with zero scuffs', 'checked tire clearance and tie-downs twice', 'delivered the vehicle spotless on arrival'],
  'Local Movers': ['padded every doorway and rail', 'wrapped fragile boxes carefully', 'stacked labeled cartons right where asked', 'unloaded every item intact'],
  'Long-Distance Moving': ['inventoried every box cleanly', 'wrapped furniture in thick moving blankets', 'delivered every crate intact on schedule', 'checked off every numbered sticker on arrival'],
  'Packing & Storage': ['packed glassware with double-wall padding', 'labeled every storage crate legibly', 'kept the storage bay clean and dry', 'staged boxes neatly for easy pickup'],
  'Plumbing': ['double-checked every fitting under pressure', 'left zero standing water or debris behind', 'tested shutoffs and drain flow twice', 'protected cabinets with clean drop cloths'],
  'HVAC & Heating': ['tested airflow and ignition cycles twice', 'explained thermostat settings plainly', 'left the utility closet tidy and clean', 'checked carbon-monoxide safety readings carefully'],
  'Electrical': ['labeled every breaker circuit legibly', 'passed city electrical inspection on the first try', 'tested every outlet and GFCI twice', 'kept drywall dust off the floor'],
  'Roofing & Siding': ['ran a full magnetic nail sweep afterward', 'protected garden beds with heavy tarps', 'sealed every flashing edge cleanly', 'left zero shingle scraps in the gutters'],
  'Kitchen & Bath Remodel': ['lined up cabinet hinges and grout lines evenly', 'protected floors with clean drop cloths', 'left zero dust or tile scraps behind', 'checked caulk seams and hardware twice'],
  'General Handyman': ['left zero dust or scraps behind', 'protected floors with clean drop cloths', 'checked door swing and latch alignment twice', 'matched trim paint seamlessly'],
  'Urgent Care': ['listened carefully without rushing', 'answered every question in plain English', 'printed clear discharge and care instructions', 'sent prescriptions straight to our pharmacy'],
  'Family Medicine': ['listened carefully without rushing', 'reviewed health history and medications thoroughly', 'shared lab results on the patient portal quickly', 'printed clear follow-up care instructions'],
  'Dental Clinic': ['worked gently with zero discomfort', 'explained each bitewing X-ray on the chairside screen', 'checked gum measurements carefully', 'kept the operatory spotless and calm'],
  'Physical Therapy': ['checked range of motion gently without rushing', 'demonstrated clear home-stretch routines', 'printed a step-by-step mobility sheet', 'tracked joint progress thoughtfully'],
  'Optometry & Vision': ['explained eye pressure and retinal scans clearly', 'answered prescription questions patiently', 'kept the exam lane spotless and calm', 'checked lens comfort carefully without rushing'],
};

const POS_END_BY_CAT = {
  auto_transport_moving: ['Gladly booking again.', 'Easy local recommendation.', 'Dependable neighborhood crew.', 'Worth every dollar spent.', 'Smooth from first call.', 'Neighbor already asked.', 'Zero complaints here.', 'Would call them first.'],
  home_repair: ['Gladly hiring again.', 'Easy neighborhood recommendation.', 'Dependable local trade crew.', 'Worth every dollar spent.', 'Smooth from first call.', 'Neighbor already asked.', 'Zero complaints here.', 'Keeping their card handy.'],
  clinics: ['Gladly returning for future care.', 'Easy local clinic recommendation.', 'Calm, dependable care team.', 'Smooth from check-in to checkout.', 'Neighbor already asked for the name.', 'Zero complaints here.', 'Keeping them as our go-to clinic.', 'Thoughtful care from start to finish.'],
};

const MID_NOTES_BY_CAT = {
  auto_transport_moving: ['Delivery turned out fine despite slow dispatch emails.', 'Crew handled items well though arrival ran an hour late.', 'Fair rate overall, just double-check the bill of lading.', 'Polite crew, took two calls to confirm the exact window.'],
  home_repair: ['Repair held up fine despite slow scheduling emails.', 'Clean workmanship though parking nearby stayed tight.', 'Reasonable invoice, just verify parts on the written sheet.', 'Competent technician once the replacement part arrived.'],
  clinics: ['Clinician was thorough even though the lobby got crowded midday.', 'Good clinical care overall, just took forty minutes in the waiting room.', 'Polite staff, though insurance billing took two follow-up calls.', 'Helpful medical visit despite slow check-in paperwork.'],
};

const NEG_DISPUTE_TRIGGER_BY_CAT = {
  auto_transport_moving: ['once the driver was assigned', 'right after loading began', 'at final curbside delivery', 'two hours before pickup', 'when releasing our keys', 'after reserving our carrier slot'],
  home_repair: ['after opening the wall', 'at the final tablet invoice', 'after starting the tear-off', 'once parts were already out', 'before signing off the permit', 'on the final billing sheet'],
  clinics: ['on the mailed clinic statement', 'at the front checkout desk', 'after a brief ten-minute check', 'on the patient billing portal', 'when insurance processed the claim', 'two weeks after a routine visit'],
};

const NEG_DISPUTE_ACTION_BY_CAT = {
  auto_transport_moving: ['they hiked the transport rate', 'they added an undisclosed fuel surcharge', 'they refused the email quote', 'they demanded extra dispatch cash', 'they tacked on mystery carrier fees', 'they revised the written rate sheet', 'they threatened to cancel our pickup slot'],
  home_repair: ['they hiked the labor total', 'they added an undisclosed trip surcharge', 'they refused the email bid', 'they demanded extra cash mid-job', 'they tacked on mystery supply fees', 'they revised the written estimate', 'they doubled the diagnostic fee'],
  clinics: ['they added an undisclosed facility fee', 'they coded a brief check at an inflated tier', 'they billed extra charges absent from the self-pay sheet', 'they billed far above the stated copay', 'they tacked on a surprise administrative charge', 'they refused to honor the posted self-pay rate'],
};

const NEG_QUALITY_BY_CAT = {
  auto_transport_moving: ['missed the pickup window by hours', 'sent calls straight to voicemail', 'scuffed furniture and ignored our notes', 'sent an unfamiliar brokered driver', 'crushed two kitchen cartons in transit', 'never returned manager callbacks'],
  home_repair: ['left debris and dust behind', 'missed the arrival window by hours', 'rushed out without testing the repair', 'left the same leak dripping days later', 'sent an unfamiliar subcontractor', 'never returned manager callbacks'],
  clinics: ['left us waiting over an hour with no update', 'rushed out in four minutes without care notes', 'sent calls straight to voicemail', 'misfiled our intake paperwork twice', 'never sent the promised follow-up notes', 'never returned billing manager calls'],
};

const NEG_END_BY_CAT = {
  auto_transport_moving: ['Get binding terms in writing.', 'Check newest reviews carefully.', 'Compare written quotes elsewhere.', 'Never trusting verbal carrier quotes again.', 'Save yourself the billing fight.', 'Disappointing after polite dispatch calls.', 'Still waiting on that refund.'],
  home_repair: ['Get binding terms in writing.', 'Check newest reviews carefully.', 'Compare written bids elsewhere.', 'Never trusting verbal repair quotes again.', 'Save yourself the billing fight.', 'Had to hire another contractor to finish.', 'Still waiting on that callback.'],
  clinics: ['Ask for the printed self-pay schedule upfront.', 'Verify facility fees before checking in.', 'Check newest reviews before picking a clinic.', 'Save yourself the insurance billing fight.', 'Disappointing after a polite scheduling call.', 'Switched to another neighborhood clinic.', 'Still waiting on a billing office reply.'],
};

const SUBJECTS_BY_SUBCAT = {
  'Auto Transport': [
    'shipping a 2021 hatchback 900 miles north', 'hauling my commuter sedan down the coast', 'moving our family SUV to Phoenix',
    'sending a compact pickup to Portland', 'transporting a vintage wagon up the interstate', 'shipping a hybrid coupe to Sacramento',
    'transferring a crossover across two states', 'delivering a sedan on an open two-tier carrier', 'an enclosed run for our older sedan',
    'relocating a commuter car before closing day', 'coastal auto transport for a hatchback', 'long-distance carrier pickup for our SUV',
  ],
  'Local Movers': [
    'moving a two-bedroom flat across town', 'clearing a third-floor walk-up before lease end', 'shifting studio furniture across the bridge',
    'relocating townhouse crates three blocks over', 'moving home-office desks between apartments', 'hauling dining chairs and mattresses on Saturday',
    'packing boxed books and kitchenware locally', 'moving college dorm gear across town', 'relocating garage shelving and patio furniture',
    'an apartment move on a rainy morning', 'moving two rooms of furniture from bay to hills', 'local residential relocation for a three-bedroom house',
  ],
  'Long-Distance Moving': [
    'moving a two-bedroom household to Portland', 'relocating boxed books and furniture across two states', 'long-distance townhouse move to Sacramento',
    'interstate apartment relocation with fragile crates', 'shipping household goods and mattresses north', 'cross-state residential move before closing day',
    'moving studio furniture and bicycles up the corridor', 'full-house relocation down the coast', 'interstate family move with labeled cartons',
  ],
  'Packing & Storage': [
    'packing fragile kitchenware into interim vault storage', 'holding winter storage crates between lease dates', 'crating framed artwork and bookshelves for storage',
    'short-term climate-controlled vault storage for boxes', 'packing home-office archives and shelving', 'overnight indoor storage hold for apartment furniture',
    'full packing supplies and crate staging before moving', 'climate-controlled storage access for boxed gear',
  ],
  'Plumbing': [
    'replacing a leaking kitchen shutoff valve', 'clearing a backed-up basement main drain', 'swapping a failing 40-gallon water heater',
    'fixing corroded copper joints under the laundry sink', 'rebuilding a half-bath vanity supply line', 'stopping an under-sink trap leak in the kitchen',
    'replacing a weeping main basement shutoff', 'clearing a slow upstairs shower drain', 're-piping an aging galvanized basement supply line',
  ],
  'HVAC & Heating': [
    'repairing a noisy forced-air furnace igniter', 'servicing a downstairs radiant boiler zone', 'tuning up our gas furnace before winter',
    'replacing a failing blower motor in the utility room', 'fixing uneven baseboard heat upstairs', 'replacing a thermostat and furnace limit switch',
    'annual hydronic heating safety inspection', 'troubleshooting a short-cycling hallway furnace',
  ],
  'Electrical': [
    'upgrading an outdated 100-amp breaker panel', 'adding a dedicated 240V EV charger circuit', 'troubleshooting tripped kitchen GFCI outlets',
    'installing grounded receptacles in our 1968 bungalow', 'replacing a buzzing garage sub-panel breaker', 'rewiring hallway three-way dimmer switches',
    'adding whole-home surge protection at the main panel', 'fixing an intermittent basement utility circuit',
  ],
  'Roofing & Siding': [
    'patching storm-lifted asphalt shingles over the garage', 'sealing a chimney flashing leak on the north slope', 'rebuilding rotted exterior fascia boards',
    'replacing weathered ridge-cap shingles after high winds', 'inspecting and re-flashing a leaking skylight curb', 'tearing off and replacing aged roof shingles',
    'repairing wind-loosened west gable siding', 'clearing and re-securing sagging front gutters',
  ],
  'Kitchen & Bath Remodel': [
    're-grouting our tiled master walk-in shower', 'installing maple kitchen cabinets and backsplash tile', 'fitting a new granite kitchen countertop',
    'waterproofing and re-tiling the upstairs guest shower', 'refacing worn kitchen drawers with soft-close hinges', 'remodeling a compact half-bath vanity and mirror',
    'replacing cracked bathroom floor tiles and caulking', 'installing an undermount kitchen sink and faucet',
  ],
  'General Handyman': [
    'hanging three solid-core hallway doors with new trim', 'patching water-stained hallway drywall and painting', 'repairing a sticking back patio door frame',
    'installing built-in living-room shelving', 'fixing loose stair railing brackets and baseboards', 'completing a pre-move punch list around the duplex',
    're-caulking exterior window casing and front trim', 'painting interior entryway walls and woodwork',
  ],
  'Urgent Care': [
    'a walk-in sprained wrist check and X-ray', 'a rapid flu and strep swab after two days of fever', 'minor kitchen-cut stitches and dressing',
    'a same-day earache visit for my teenager', 'a tetanus booster and minor wound check', 'a walk-in check for a stubborn sinus infection',
    'an urgent-care check for a twisted ankle', 'an evening walk-in check for persistent cough', 'an urgent evaluation for an allergic skin rash',
  ],
  'Family Medicine': [
    'an annual preventive physical and blood panel', 'a follow-up blood pressure and lab review', 'a pre-travel immunization visit',
    'a sports clearance physical for my teenager', 'a routine cholesterol and thyroid lab follow-up', 'a same-day sick visit with our primary clinician',
    'a pre-employment physical exam', 'an unhurried medication review and wellness check',
  ],
  'Dental Clinic': [
    'a routine six-month dental cleaning and exam', 'a chipped molar filling replacement', 'digital bitewing X-rays and a gum check',
    'a same-week porcelain crown re-cementing', 'a gentle pediatric dental checkup for my teenager', 'a lower-molar sensitivity treatment and polish',
    'an emergency toothache evaluation and filling', 'a preventive periodontal cleaning and fluoride rinse',
  ],
  'Physical Therapy': [
    'short-course shoulder rehab after a bike fall', 'a follow-up knee mobility session and home stretches', 'outpatient wrist splinting and recovery guidance',
    'guided lower-back stability therapy', 'post-sprain ankle strengthening sessions', 'a neck stiffness evaluation and mobility plan',
  ],
  'Optometry & Vision': [
    'a wind-blown eye irritation check', 'a routine vision screening and prescription check', 'a dry-eye evaluation after long screen hours',
    'a same-day contact-lens irritation check', 'an updated eyeglass exam and retinal photo',
  ],
};

function composeReviewText({ rng, category, subcategories, placeArea, rating, lengthBucket, isPriceDispute, isNotRecShill, guard, indexTag }) {
  const validSubcats = (subcategories || []).filter((sc) => SUBJECTS_BY_SUBCAT[sc]);
  const posTimingPool = POS_TIMING_BY_CAT[category];
  const posBillingPool = POS_BILLING_BY_CAT[category];
  const posEndPool = POS_END_BY_CAT[category];
  const midPool = MID_NOTES_BY_CAT[category];
  const negTrigPool = NEG_DISPUTE_TRIGGER_BY_CAT[category];
  const negActionPool = NEG_DISPUTE_ACTION_BY_CAT[category];
  const negQualPool = NEG_QUALITY_BY_CAT[category];
  const negEndPool = NEG_END_BY_CAT[category];
  const isClinic = category === 'clinics';

  for (let attempt = 0; attempt < 3000; attempt++) {
    const subcat = pick(rng, validSubcats);
    const subject = pick(rng, SUBJECTS_BY_SUBCAT[subcat]);
    const staff = pick(rng, STAFF_BY_SUBCAT[subcat]);
    const posQual = pick(rng, POS_QUALITY_BY_SUBCAT[subcat]);
    const capStaff = staff.charAt(0).toUpperCase() + staff.slice(1);
    const when = pick(rng, DAY_WINDOWS);
    const area = placeArea || pick(rng, AREAS);
    const quote = isClinic ? randInt(rng, 35, 220) : randInt(rng, 180, 1280);
    const bump = isClinic ? randInt(rng, 85, 290) : randInt(rng, 180, 490);
    const mins = randInt(rng, 7, 65);
    const days = randInt(rng, 2, 19);
    const countRef = randInt(rng, 2, 7);

    // Varied natural opening clauses so reviews never cluster on a single verb opener
    const openers = isClinic
      ? [
          `Came in ${when} near ${area} for ${subject}`,
          `Stopped by this ${area} clinic ${when} for ${subject}`,
          `My neighbor recommended this ${area} office for ${subject}`,
          `First time visiting ${area} here (${when}) for ${subject}`,
          `Had a ${when} appointment in ${area} for ${subject}`,
          `Needed ${subject} around ${area} on a ${when}`,
          `After calling ${countRef} local offices, I went here (${when}) for ${subject}`,
          `Following a friend's suggestion in ${area}, I booked ${subject}`,
          `Walked through the ${area} doors ${when} for ${subject}`,
          `Brought my family here ${when} in ${area} for ${subject}`,
          `Our ${when} clinic visit in ${area} was for ${subject}`,
          `Sharing quick notes from my ${when} visit in ${area} for ${subject}`,
        ]
      : [
          `Needed help ${when} in ${area} with ${subject}`,
          `My neighbor in ${area} pointed me here for ${subject}`,
          `After comparing ${countRef} local teams, we set up ${subject} (${when})`,
          `First time trying this ${area} outfit (${when}) for ${subject}`,
          `Our ${when} project in ${area} involved ${subject}`,
          `Last week we arranged ${subject} around ${area}`,
          `Following a friend's recommendation, I lined up ${subject} (${when})`,
          `We turned to this ${area} crew ${when} for ${subject}`,
          `Sharing notes after our ${when} experience in ${area} with ${subject}`,
          `A colleague in ${area} suggested them for ${subject}`,
          `On a busy ${when} in ${area}, we brought them out for ${subject}`,
          `Decided to go with this ${area} team ${when} for ${subject}`,
        ];
    const opener = pick(rng, openers);

    let text = '';
    if (isNotRecShill && lengthBucket === 'short') {
      const hype = pick(rng, ['Five stars!!', 'Best around!!', 'Amazing experience!!', '10/10 service!!', 'Truly unbeatable!!', 'Super fast!!']);
      const tag = pick(rng, ['loved it', 'so smooth', 'zero stress', 'fast work', 'great value', 'super friendly']);
      const feeLabel = isClinic ? `$${quote} visit` : `$${quote} total`;
      text = `${hype} ${opener}—${feeLabel}, ${tag}!`;
    } else if (lengthBucket === 'short') {
      if (rating >= 4) {
        const feePhrase = isClinic ? `($${quote} copay)` : `($${quote})`;
        const shapes = [
          `${opener}; ${staff} ${pick(rng, posTimingPool)} and ${pick(rng, posBillingPool)} ${feePhrase}.`,
          `${area} (${when}): ${subject}. ${capStaff} ${posQual}. ${pick(rng, posEndPool)}`,
          `Paid $${quote} in ${area} for ${subject}; ${staff} ${pick(rng, posTimingPool)} and ${posQual}.`,
        ];
        text = pick(rng, shapes);
      } else if (rating === 3) {
        text = `${opener} ($${quote}). ${pick(rng, midPool)}`;
      } else if (isPriceDispute) {
        text = isClinic
          ? `Expected a $${quote} copay in ${area} for ${subject}, then ${pick(rng, negTrigPool)} ${pick(rng, negActionPool)} to $${quote + bump}.`
          : `Quoted $${quote} in ${area} for ${subject}, then ${pick(rng, negTrigPool)} ${pick(rng, negActionPool)} to $${quote + bump}.`;
      } else {
        text = `${opener} ($${quote}): ${staff} ${pick(rng, negQualPool)}. ${pick(rng, negEndPool)}`;
      }
    } else if (lengthBucket === 'medium') {
      if (rating >= 4) {
        const feePhrase = isClinic ? `at $${quote} out of pocket` : `at $${quote}`;
        text = `${opener}. ${capStaff} ${pick(rng, posTimingPool)}, ${posQual}, and ${pick(rng, posBillingPool)} ${feePhrase}. Everything wrapped up in ${mins} minutes after ${countRef} questions. ${pick(rng, posEndPool)}`;
      } else if (rating === 3) {
        text = `${opener} (around $${quote}). ${pick(rng, midPool)} To their credit, ${staff} ${posQual}, though follow-up took ${days} days and ${mins} minutes on hold.`;
      } else if (isPriceDispute) {
        const initialPhrase = isClinic
          ? `expecting our stated $${quote} visit fee`
          : `after a written $${quote} estimate`;
        text = `${opener}, ${initialPhrase}. ${pick(rng, negTrigPool).replace(/^./, (c) => c.toUpperCase())}, ${pick(rng, negActionPool)} by $${bump} (total $${quote + bump}). ${capStaff} ${pick(rng, negQualPool)}. ${pick(rng, negEndPool)}`;
      } else {
        text = `${opener} (around $${quote}). Instead, ${staff} ${pick(rng, negQualPool)} and wasted ${mins} minutes over basic details after ${days} days of delays. ${pick(rng, negEndPool)}`;
      }
    } else {
      const prep = isClinic
        ? pick(rng, [
            `Before checking in I verified in-network coverage and asked reception about posted self-pay rates around ${area}.`,
            `We completed digital intake forms ${days} days beforehand and brought our prior care summary.`,
            `I asked specifically how visit fees, copays, and follow-up notes are handled at checkout.`,
            `Because ${when} clinic slots fill fast near ${area}, I confirmed our check-in time by phone.`,
            `I kept a printed list of symptoms, medications, and insurance details ready beforehand.`,
          ])
        : pick(rng, [
            `Before committing I compared ${countRef} written estimates around ${area} and checked cancellation rules.`,
            `We took timestamped walkthrough notes ${days} days beforehand and sent access details twice.`,
            `I asked specifically how labor, supplies, timing, and changes appear on final paperwork.`,
            `Our ${area} neighbor suggested clarifying every line item before confirming the slot.`,
            `Because ${when} slots fill fast near ${area}, I confirmed all timing details by email.`,
            `We kept a printed checklist covering every detail and confirmation number beforehand.`,
          ]);
      const followPos = isClinic
        ? pick(rng, [
            `Two weeks later recovery stayed right on track and the final statement matched our $${quote} visit total.`,
            `When a quick follow-up question came up ${days} days later, ${staff} answered inside ${mins} minutes.`,
            `I kept our visit summary and $${quote} receipt so neighbors know what to expect.`,
          ])
        : pick(rng, [
            `Two weeks afterward everything still holds up cleanly, matching our $${quote} sheet.`,
            `When a small follow-up question surfaced ${days} days later, ${staff} replied inside ${mins} minutes.`,
            `I saved our emails, checklist, and $${quote} receipt so neighbors see real numbers.`,
          ]);
      const followNeg = isClinic
        ? pick(rng, [
            `Even ${days} days later nobody in the billing office addressed the $${bump} extra charge we documented.`,
            `Comparing the posted $${quote} fee schedule beside the $${quote + bump} statement made the jump unmistakable.`,
            `Other patients waiting near ${area} mentioned similar billing and wait-time surprises that same week.`,
          ])
        : pick(rng, [
            `Even ${days} days later nobody from management addressed the $${bump} discrepancy we logged.`,
            `Comparing our written confirmation beside the $${quote + bump} receipt made the jump unmistakable.`,
            `Other folks around ${area} mentioned similar billing and scheduling surprises that same week.`,
          ]);
      if (rating >= 4) {
        const tailFee = isClinic ? `($${quote} total out of pocket)` : `($${quote} total)`;
        text = `${opener}. ${prep} During the visit, ${staff} ${pick(rng, posTimingPool)}, ${posQual}, and ${pick(rng, posBillingPool)} ${tailFee}. We spent ${mins} minutes reviewing every detail before finishing. ${followPos} ${pick(rng, posEndPool)}`;
      } else if (rating === 3) {
        text = `${opener} (about $${quote}). ${prep} ${pick(rng, midPool)} Although ${staff} ${posQual}, we still waited ${mins} minutes and chased paperwork for ${days} days. ${followPos}`;
      } else if (isPriceDispute) {
        const initTag = isClinic ? `with a posted $${quote} visit rate` : `on a written $${quote} estimate`;
        text = `${opener} ${initTag}. ${prep} Yet ${pick(rng, negTrigPool)}, ${pick(rng, negActionPool)} up to $${quote + bump}, and ${staff} ${pick(rng, negQualPool)} after ${mins} frustrating minutes. ${followNeg} ${pick(rng, negEndPool)}`;
      } else {
        const initTag = isClinic ? `expecting a $${quote} visit` : `with a $${quote} quote`;
        text = `${opener} ${initTag}. ${prep} Unfortunately ${staff} ${pick(rng, negQualPool)}, communication stalled for ${days} days, and ${mins} minutes on the phone produced zero correction. ${followNeg} ${pick(rng, negEndPool)}`;
      }
    }

    if (lengthBucket === 'short' && text.length >= 195) {
      text = text.slice(0, 186).replace(/\s+\S*$/, '') + '.';
    } else if (lengthBucket === 'medium') {
      if (text.length < 210) text += ` Logged $${quote} (${area}, ${mins} min, ref ${countRef}${days}).`;
      if (text.length >= 395) text = text.slice(0, 385).replace(/\s+\S*$/, '') + '.';
    } else if (lengthBucket === 'long' && text.length < 410) {
      text += isClinic
        ? ` Sharing the exact ${area} visit timeline (${when}, ${mins} min total, $${quote} stated vs billed) so neighbors know what to check.`
        : ` Sharing the exact ${area} timeline (${when}, ${mins} min total, $${quote} estimate vs final bill) so neighbors know what to check.`;
    }

    if (guard.accepts(text, 0.45)) {
      guard.add(text);
      return text;
    }
  }
  throw new Error('Could not synthesize unique review text under trigram threshold for ' + indexTag);
}

// 20 hand-crafted, photo-matched reviews so every photo matches its review text & caption 100%!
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
  { key: 'hom-04', place_id: 'pl-14', rating: 4, text: 'Hired Riverton Tile & Bath to fix grout seepage in our walk-in shower. They stripped the failing joints, re-grouted the full tiled enclosure, and sealed the corners neatly; drying took an extra evening before first use.' },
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

const OWNER_REPLY_TEMPLATES = [
  'Thank you for sharing the details of your visit—our team appreciates the clear feedback and we are glad the appointment went smoothly.',
  'We are sorry to hear about the scheduling confusion and revised estimate. Please contact our office manager with your booking reference so we can audit the invoice.',
  'Thanks for taking the time to post an update. We passed your note along to the crew lead who handled your job.',
  'We appreciate the honest review and the chance to follow up. Our dispatcher has tightened our confirmation reminders since your appointment.',
  'Thank you for the kind words—glad our written quote and arrival window made the day easier.',
  'We apologize for the longer wait than usual that afternoon. We added weekday staffing and would welcome the chance to make this right.',
];

const QUESTION_TEMPLATES = {
  auto_transport_moving: [
    'Does the written auto-shipping quote include the fuel surcharge and door-to-door insurance?',
    'Can your smaller box trucks park on narrow residential streets without a commercial loading permit?',
    'Do you assign your own drivers or broker out coastal car-carrier runs to third parties?',
    'How far in advance do I need to reserve a Saturday morning apartment move in July?',
    'Is overnight indoor vault storage climate-controlled for wooden furniture and boxes?',
    'Are stair fees billed per flight or included in the hourly minimum?',
    'Can I pack two suitcases inside the trunk when shipping a sedan?',
    'What is the cancellation window if my closing date slips by three days?',
    'Do you bring wardrobe boxes and mattress bags on the truck or charge separately?',
    'How close to pickup do you confirm the exact two-hour driver arrival window?',
  ],
  home_repair: [
    'Do you pull the city electrical permit for a 200-amp panel upgrade or does the homeowner?',
    'Is there a separate diagnostic trip fee if I approve the plumbing repair on the same visit?',
    'Do your roofing crews run a magnetic nail sweep around the driveway after tear-off?',
    'What warranty do you provide on shower waterproofing and grout work?',
    'Can you give a binding written estimate before ordering kitchen cabinetry?',
    'Do you offer weekend emergency shutoff service for burst copper supply lines?',
    'How many days out are you currently booking standard water heater replacements?',
    'Will your crew protect hardwood hallways with floor runners during drywall work?',
    'Do you inspect chimney flashing during a standard shingle repair visit?',
    'Are replacement parts itemized separately from hourly labor on the final invoice?',
  ],
  clinics: [
    'Do you accept walk-ins for rapid strep and flu tests after 5 PM on weekdays?',
    'Can you share an upfront self-pay estimate for an urgent-care visit and X-ray?',
    'How quickly are diagnostic ultrasound reports sent to an outside primary physician?',
    'Are routine childhood immunizations available on Saturday mornings?',
    'Do you offer evening or Friday afternoon slots for routine dental cleanings?',
    'Is there free patient parking behind the clinic plaza or street parking only?',
    'Can new patients complete intake forms ahead of time to shorten lobby check-in?',
    'Do you handle minor stitches and tetanus boosters on site without an ER referral?',
    'Will the front desk verify in-network dental coverage before starting a crown?',
    'Are same-day sick visits reserved each morning for established family-care patients?',
  ],
};

const ANSWER_TEMPLATES = {
  auto_transport_moving: [
    'Yes, our written binding quotes list base transport, carrier cargo coverage, and fuel upfront with no add-ons after dispatch.',
    'We run compact 16-foot box trucks specifically for tight neighborhood blocks; just note street width when booking.',
    'We operate our own regional carriers and disclose in writing before booking if a partner carrier handles an interstate leg.',
    'For June through August weekends we recommend booking at least two weeks ahead.',
    'Yes, indoor storage bays stay climate-controlled year-round and are accessible by appointment on Saturdays.',
  ],
  home_repair: [
    'Yes, we pull the city permit and meet the inspector for final sign-off as part of the panel upgrade quote.',
    'The diagnostic fee is credited in full toward any repair approved during the same visit.',
    'Every roofing crew runs a full magnetic sweep of driveways, walkways, and turf before leaving the site.',
    'We warrant shower waterproofing and tile installation for three years on labor alongside manufacturer material coverage.',
    'Yes, every cabinet or remodel project starts with a written itemized estimate before any deposit is collected.',
  ],
  clinics: [
    'Walk-ins are welcome until 30 minutes before closing, including rapid strep, flu, and COVID testing.',
    'Yes, our front desk prints a flat self-pay fee schedule before triage so you know the visit and X-ray cost upfront.',
    'Radiologists typically finalize outpatient ultrasound reports the same business day and fax or transmit directly to your doctor.',
    'Saturday morning nurse visits cover routine immunizations; calling ahead helps us keep wait times under 15 minutes.',
    'Patient parking is free in the rear lot behind the main plaza entrance.',
  ],
};

function buildDataset({ mode }) {
  const isEval = mode === 'evaluation';
  const rng = makeRng(isEval ? SEED_NUMBER : SEED_NUMBER + 77);
  const guard = new TextUniquenessGuard();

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
  guard.add(anaReviewText);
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
    guard.add(spec.text);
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
    guard.add(ts.text);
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
    const text = composeReviewText({
      rng,
      category: place.category,
      subcategories: place.subcategories,
      placeArea: place.area,
      rating,
      lengthBucket,
      isPriceDispute,
      isNotRecShill,
      guard,
      indexTag: revId,
    });

    // ~6% of reviews have an edit history entry
    let editedAt = null;
    const editHistory = [];
    if (recommended && rng() < 0.06 && postedMs + 3 * 86400000 < windowEndMs) {
      const editMs = Math.min(windowEndMs, postedMs + randInt(rng, 2, 18) * 86400000);
      editHistory.push({
        rating,
        text: text.split('. ')[0] + '.',
        edited_at: formatLaIso(postedMs),
      });
      editedAt = formatLaIso(editMs);
    }

    // ~19% of recommended reviews get a dated owner reply (~220 in evaluation dataset)
    let ownerReply = null;
    if (recommended && rng() < 0.19 && postedMs + 86400000 < windowEndMs) {
      const replyMs = Math.min(windowEndMs, postedMs + randInt(rng, 1, 14) * 86400000 + randInt(rng, 600000, 14400000));
      ownerReply = {
        reply_id: 'or-' + String(orSeq++).padStart(4, '0'),
        text: pick(rng, OWNER_REPLY_TEMPLATES),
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
    const qList = QUESTION_TEMPLATES[place.category];
    const qBase = qList[i % qList.length];
    const qText = i >= qList.length ? `${qBase} (Asking for a ${place.area} booking.)` : qBase;

    const answers = [];
    if (i <= answeredTarget) {
      const aList = ANSWER_TEMPLATES[place.category];
      const aText = aList[i % aList.length];
      const ansMs = Math.min(windowEndMs, askedMs + randInt(rng, 1, 10) * 86400000 + randInt(rng, 1800000, 28800000));
      const isOwner = i % 3 !== 0;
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
      detail: 'Brand-new single-review account with generic praise that clashes with recent dispatch complaints.',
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

  // Ensure every reviewer joined_at <= their earliest review
  const earliestByReviewer = new Map();
  for (const r of reviews) {
    const ms = Date.parse(r.posted_at);
    const cur = earliestByReviewer.get(r.reviewer_id);
    if (cur === undefined || ms < cur) earliestByReviewer.set(r.reviewer_id, ms);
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
          ? 'Wikimedia Commons MediaWiki API download, visually inspected for zero faces and zero real business signage, resized to 800x533 JPEG for GUI and 450x300 JPEG under 30 KiB as a review asset.'
          : 'Wikimedia Commons MediaWiki API download, visually inspected for zero faces and zero real business signage, resized to 800x533 JPEG for GUI listing display.',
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
      method: 'Seeded deterministic script apps/cornerpost/scripts/generate-datasets.cjs',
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
      notes: 'All 33 photographs visually inspected (zero faces, zero real signage); automated trigram, consistency, and no-generator-pattern rubric checks passed; 60-review sample audited.',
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
