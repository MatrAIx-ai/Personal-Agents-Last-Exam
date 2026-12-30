'use strict';
// Brand-name mapping (approved proposal, section 2). The loyalty program becomes "Hyott Rewards"; brand
// names become fictional Hyott tiers; a property name keeps its place part and takes the mapped tier
// prefix. Real city names, distances, award categories and room descriptions stay. The table below is
// also written into contribution/dataset.json by scripts/build-contracts.cjs.

// [brand as the crawl names it, Hyott tier, name prefix pattern]
const TIERS = [
  ['Park Hyatt', 'Hyott Crown', /^Park Hyatt\b/],
  ['Grand Hyatt', 'Hyott Grand', /^Grand Hyatt\b/],
  ['Hyatt Regency', 'Hyott Regency', /^Hyatt Regency\b/],
  ['Andaz', 'Hyott Lifestyle', /^Andaz\b/],
  ['Thompson', 'Hyott Lifestyle', /^Thompson\b/],
  ['Hyatt Centric', 'Hyott Centric', /^Hyatt Centric\b/],
  ['Hyatt Place', 'Hyott Place', /^Hyatt Place\b/],
  ['Hyatt House', 'Hyott House', /^Hyatt House\b/],
  ['Hyatt Select', 'Hyott Select', /^Hyatt Select\b/],
  ['Hyatt Studios', 'Hyott Studios', /^Hyatt Studios\b/],
  ['Hyatt Vacation Club', 'Hyott Vacation Club', /^Hyatt Vacation Club\b/],
  ['Destination by Hyatt', 'Hyott Destinations', null],
  ['JdV by Hyatt', 'Hyott Independent', null],
  ['Miraval', 'Hyott Wellness', /^Miraval\b/],
  ['Alila', 'Hyott Retreats', /^Alila\b/],
  ['Caption by Hyatt', 'Hyott Caption', /^Caption by Hyatt\b/],
  ['Mr & Mrs Smith', 'Hyott Partner Collection', null],
  // Brands in the crawl that the proposal table does not list; same rule, recorded in dataset.json.
  ['The Unbound Collection by Hyatt', 'Hyott Unbound', null],
  ['Dream', 'Hyott Dream', /^Dream\b/],
  ['The Standard', 'Hyott Standard', null],
  ['Bunkhouse', 'Hyott Bunkhouse', null],
  ['Under Canvas', 'Hyott Outdoor', /^Under Canvas\b/],
  ['Hyatt Ziva', 'Hyott Ziva', /^Hyatt Ziva\b/],
  ['Hyatt Zilara', 'Hyott Zilara', /^Hyatt Zilara\b/],
  ['UrCove', 'Hyott UrCove', /^UrCove\b/],
  ['Hyatt', 'Hyott', /^Hyatt\b/]
];
const BRAND_ALIASES = { 'Mr and Mrs Smith': 'Mr & Mrs Smith', Smith: 'Mr & Mrs Smith', JdV: 'JdV by Hyatt', 'The Unbound Collection': 'The Unbound Collection by Hyatt',
  'Unbound Collection by Hyatt': 'The Unbound Collection by Hyatt', 'Destination': 'Destination by Hyatt', 'Thompson Hotels': 'Thompson', 'Dream Hotels': 'Dream' };

// Free text from the crawl (plan names, notes, room names): program and brand words only.
function debrand(text) {
  if (text == null) return text;
  return String(text)
    .replace(/World of Hyatt/g, 'Hyott Rewards').replace(/WORLD OF HYATT/g, 'HYOTT REWARDS').replace(/\bWoH\b/g, 'Hyott Rewards')
    .replace(/Park Hyatt/g, 'Hyott Crown').replace(/Grand Hyatt/g, 'Hyott Grand')
    .replace(/Caption by Hyatt/g, 'Hyott Caption').replace(/JdV by Hyatt/g, 'Hyott Independent').replace(/Destination by Hyatt/g, 'Hyott Destinations')
    .replace(/(?:The )?Unbound Collection by Hyatt/g, 'Hyott Unbound').replace(/Mr & Mrs Smith/g, 'Hyott Partner Collection')
    .replace(/\bMiraval\b/g, 'Hyott Wellness').replace(/\bAndaz\b/g, 'Hyott Lifestyle').replace(/\bAlila\b/g, 'Hyott Retreats')
    .replace(/hyatt\.com/gi, 'the reference site').replace(/Hyatt/g, 'Hyott').replace(/HYATT/g, 'HYOTT').replace(/hyatt/g, 'hyott');
}

function tierOf(brand, name) {
  const b = BRAND_ALIASES[brand] || brand;
  for (const [crawl, tier, re] of TIERS) if (crawl === b || (re && re.test(name))) return { crawl, tier };
  if (/JdV by Hyatt/.test(name)) return { crawl: 'JdV by Hyatt', tier: 'Hyott Independent' };
  if (/Destination by Hyatt/.test(name)) return { crawl: 'Destination by Hyatt', tier: 'Hyott Destinations' };
  if (/Unbound Collection/.test(name)) return { crawl: 'The Unbound Collection by Hyatt', tier: 'Hyott Unbound' };
  return { crawl: null, tier: 'Hyott Partner Collection' };
}

// "Hyatt Regency Seattle" -> "Hyott Regency Seattle"; "The Lowline Hotel, JdV by Hyatt" -> "The Lowline Hotel";
// "Thompson Savannah" -> "Hyott Lifestyle Savannah".
function mapName(name, brand) {
  const { crawl, tier } = tierOf(brand, name);
  let n = name.replace(/,\s*an? (?:Thompson|Destination by Hyatt|JdV by Hyatt) Hotel$/i, '').replace(/,?\s*(?:a |part of )?(?:JdV by Hyatt|Destination by Hyatt|The Unbound Collection by Hyatt|Unbound Collection by Hyatt)(?: Hotel)?\b/g, '').trim();
  const row = TIERS.find(t => t[0] === crawl);
  if (row && row[2] && row[2].test(n)) n = n.replace(row[2], row[1]);
  else if (crawl === 'The Standard') n = n.replace(/^The Standard\b/, 'Hyott Standard');
  else if (crawl === 'Bunkhouse') n = n.replace(/^Bunkhouse\b/, 'Hyott Bunkhouse');
  n = debrand(n).replace(/\s+/g, ' ').trim();
  return { name: n, tier };
}

function mapRules(rules) {
  const r = JSON.parse(JSON.stringify(rules));
  r.program = 'Hyott Rewards';
  // Elite tier names are program trademarks: mapped to plain metal names, thresholds and bonuses unchanged.
  const TIER_NAMES = { member: ['member', 'Member'], discoverist: ['silver', 'Silver'], explorist: ['gold', 'Gold'], globalist: ['platinum', 'Platinum'] };
  r.tiers = r.tiers.map(t => ({ ...t, id: TIER_NAMES[t.id][0], name: TIER_NAMES[t.id][1], reference_tier: t.id === 'member' ? null : `level ${Object.keys(TIER_NAMES).indexOf(t.id)}` }));
  r.rulesVersion = 'Hyott Rewards terms, mapped from the reference program terms effective Dec 2, 2026 (captured Dec 4, 2026)';
  return r;
}

// Two crawl properties whose mapped names would be equal (both brands map to Hyott Lifestyle). Each takes a
// place word from its own recorded room names: Andaz Savannah lists "Ellis Square King" rooms, Thompson
// Savannah lists "Riverfront" rooms (crawl files savannah-*.md).
const DISAMBIGUATE = {
  'Andaz Savannah': 'Hyott Lifestyle Savannah Ellis Square',
  'Thompson Savannah': 'Hyott Lifestyle Savannah Riverfront'
};

module.exports = { DISAMBIGUATE, TIERS, debrand, mapName, mapRules, tierOf };
