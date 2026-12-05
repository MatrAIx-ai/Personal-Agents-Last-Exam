'use strict';
// Turns what a record is about into Wikimedia Commons search phrases, best first. A file takes the first unused picture
// of the first phrase that still has one, so a narrow phrase comes before a wide one. Subjects are objects, places,
// buildings, vehicles and landscapes; a phrase whose natural results are people, brands or readable text is avoided.
const AVATAR = {
  'green-line-ops': ['light rail train', 'tram', 'light rail station platform', 'streetcar'],
  'corvale-scanner': ['radio scanner', 'shortwave radio receiver', 'radio antenna', 'vintage radio'],
  'pine-hollow-neighbors': ['pine trees', 'log cabin', 'pine forest road', 'mountain cabin'],
  'tamsen-oem': ['sandbags', 'flashlight', 'weather station', 'storm clouds'],
  'alder-glass': ['glass building facade', 'glass panes', 'alder leaf', 'glass bottle'],
  'brindlemark-desk': ['bull statue', 'bear statue', 'city skyline at night', 'office tower'],
  'corvale-transit': ['city bus', 'bus stop', 'bus depot', 'light rail'],
  'corvale-lantern': ['oil lantern', 'street lantern', 'candle lantern', 'lantern'],
  'tamsen-fire': ['fire hydrant', 'fire hose', 'firefighting helicopter', 'fire truck'],
  'quillfeather-hall': ['feather quill', 'empty concert hall', 'stage lighting', 'acoustic guitar'],
  'cinder-fork-recovery': ['house under construction', 'timber frame house', 'seedling', 'new house'],
};
const BANNER = {
  'green-line-ops': ['light rail line', 'tram tracks'], 'corvale-scanner': ['city street at night', 'radio tower'], 'mika-sorensen': ['city skyline at night', 'hospital building'],
  'devin-hart': ['empty concert stage', 'bicycle path'], 'june-okoro': ['empty classroom', 'school building'], 'tessa-lu': ['pine forest', 'mountain town'],
  'hal-reyes': ['machine shop lathe', 'lake shore'], 'quinn-maddox': ['financial district skyline', 'stock exchange building'], 'pine-hollow-neighbors': ['pine forest village', 'mountain neighborhood'],
  'tamsen-oem': ['mountain valley', 'storm clouds over valley'], 'alder-glass': ['glass factory', 'glass skyscraper'], 'odile-park': ['glass skyscraper facade', 'office building glass'],
  'ravi-castellano': ['lumber yard', 'building materials warehouse'], 'brindlemark-desk': ['city skyline night', 'financial district'], 'corvale-transit': ['light rail train', 'bus depot'],
  'corvale-lantern': ['small town main street', 'old street lamp'], 'tamsen-fire': ['wildfire smoke ridge', 'forest fire'], 'quillfeather-hall': ['empty concert hall', 'music hall stage'],
  'marisol-vega': ['bicycle lane', 'lake shore bicycle'], 'nadia-ferrante': ['city hall building', 'town hall'], 'beatrice-lam': ['tomato garden', 'library interior'],
  'omar-haddad': ['coffee cups', 'cafe interior'], 'cinder-fork-recovery': ['burned forest', 'house under construction'],
};
const BANNER_FALLBACK = ['mountain landscape', 'forest', 'city skyline', 'lake', 'valley', 'river', 'meadow', 'coast'];
// Link cards: first rule whose pattern matches the title; then the site's own fallback.
const LINK = [
  [/Cinder Fork Fire update/i, ['wildfire smoke', 'forest fire', 'burned forest', 'wildfire helicopter', 'smoke over ridge', 'burnt trees', 'wildfire night', 'fire line', 'ash', 'charred forest', 'wildfire hillside', 'smoky sky', 'firefighting aircraft']],
  [/^Board meeting/, ['empty conference room', 'meeting room table', 'conference table', 'boardroom', 'seminar room', 'lecture hall empty', 'auditorium empty', 'office meeting room', 'conference hall', 'meeting room chairs', 'empty classroom', 'empty auditorium seats']],
  [/^Track work/, ['railway maintenance', 'rail tracks', 'railway track', 'light rail track', 'railway switch', 'rail grinding', 'railroad crossing', 'overhead wire', 'track construction', 'railway yard', 'railway signal', 'rail replacement bus', 'tram track works', 'ballast', 'rail line winter', 'rail line night']],
  [/Alder Glass .*(results|shipments)|price notice|annual meeting|preliminary/i, ['glass factory', 'glass panes', 'float glass', 'window glass', 'glass facade', 'glass skyscraper', 'glassworks', 'glass manufacturing', 'stained glass', 'glass sheets', 'glass bricks', 'glass building', 'glass wall', 'glass roof', 'windows building', 'glass tower', 'curtain wall']],
  [/furnace/i, ['industrial furnace', 'glass furnace', 'foundry', 'factory chimney', 'kiln', 'steel mill', 'factory building']],
  [/jobs|hiring|hires|careers/i, ['factory floor', 'workshop', 'construction site', 'office building', 'hard hat', 'warehouse interior']],
  [/streetlight/i, ['street lamp', 'streetlights', 'street lighting night', 'lamp post']],
  [/bridge/i, ['bridge inspection', 'steel bridge', 'river bridge', 'concrete bridge', 'road bridge']],
  [/tax help|library/i, ['library interior', 'library bookshelves', 'reading room', 'library building', 'bookshelf']],
  [/home-hardening|hardening|defensible/i, ['house wildfire', 'house roof', 'wooden house', 'fire resistant house', 'house garden']],
  [/fare|ridership|late trains|Saturday .*trains|Green Line/i, ['light rail train', 'tram', 'train platform', 'train station', 'railway station night', 'subway train', 'commuter train', 'streetcar', 'train interior', 'train at night', 'metro station', 'ticket machine', 'rail car']],
  [/crosswalk|crashes|pedestrian/i, ['pedestrian crossing', 'zebra crossing', 'traffic light', 'intersection', 'crosswalk signal', 'road junction']],
  [/water rates|water/i, ['water tap', 'reservoir', 'water tower', 'water pipe', 'water treatment plant', 'dam', 'water drop']],
  [/marina|boat ramp/i, ['marina', 'boat ramp', 'harbor boats', 'lake pier', 'sailboats', 'jetty']],
  [/farmers market|food bank|pickup site/i, ['farmers market vegetables', 'vegetable stall', 'fresh produce', 'fruit stand', 'market stall', 'pantry shelves', 'canned food', 'apple crates']],
  [/evacuation|zones|LV-3|warning|order|Burn-area|flood watch|debris flows/i, ['road through forest', 'mountain road', 'hillside valley', 'burned hillside', 'flood', 'mudslide', 'storm clouds', 'warning light', 'stream flowing']],
  [/operators|bonuses|operator shortage|bus/i, ['city bus', 'bus stop', 'bus depot', 'bus interior', 'bus station', 'trolleybus']],
  [/fire station|firefighters|fire/i, ['fire station', 'fire engine', 'fire hose', 'fire hydrant', 'fire helmet', 'fire truck']],
  [/budget|bond|council|supervisor|candidates|voters|vote|Hernandez|scam/i, ['town hall building', 'courthouse', 'city hall', 'ballot box', 'county courthouse', 'government building', 'capitol building', 'telephone', 'mailbox']],
  [/leaf blowers/i, ['leaf blower', 'autumn leaves', 'garden leaves', 'lawn']],
  [/animal shelter|adoption/i, ['animal shelter', 'kennel', 'cat', 'dog', 'rabbit']],
  [/fair|livestock|cooling tent/i, ['ferris wheel', 'carousel', 'fairground rides', 'barn', 'hay bales', 'pumpkin patch']],
  [/elevator/i, ['elevator', 'elevator interior', 'escalator', 'station stairs']],
  [/heat|108|109|hottest/i, ['hot weather', 'thermometer', 'sun over desert', 'heat haze', 'dry grass', 'sunset heat']],
  [/school|bell times|classes|roof repairs/i, ['school building', 'school classroom empty', 'school bus', 'schoolyard', 'school hallway', 'roof repair']],
  [/fuel break|ridge|slide/i, ['forest road', 'ridge road', 'forest clearing', 'hillside trail', 'mountain ridge', 'landslide']],
  [/repaving|Lakeview Rd|closes lanes|repair/i, ['road works', 'asphalt road', 'road paving', 'road construction', 'roadworks night']],
  [/pool/i, ['swimming pool', 'outdoor pool', 'pool water']],
  [/flu shots|clinic/i, ['clinic building', 'syringe', 'medical clinic', 'hospital corridor']],
  [/warming center|cold snap/i, ['snow street', 'winter morning', 'frost', 'cold winter', 'snowy town']],
  [/parade|lights/i, ['holiday lights', 'christmas lights', 'string lights', 'street at night lights']],
  [/Quillfeather|coffee bar|Fennick|apartments|20 years/i, ['concert hall', 'coffee cup', 'apartment building', 'city street evening', 'music hall exterior', 'cafe']],
  [/phone tree|Pine Hollow neighbors|neighbors/i, ['telephone', 'village in pines', 'mountain village', 'mailbox', 'pine trees']],
];
const SITE = {
  'corvale-lantern': ['small town street', 'town square', 'city street', 'old town', 'courthouse', 'town park', 'lamp post'],
  'corvale-transit': ['light rail train', 'tram', 'bus', 'train station'],
  'investors': ['glass building', 'office tower', 'glass panes', 'factory'],
  'alerts': ['forest road', 'mountain valley', 'wildfire smoke', 'hillside'],
};
const GENERIC = ['landscape', 'building', 'street', 'mountain', 'river', 'forest', 'field', 'bridge'];
function avatarPhrases(id) { return [...(AVATAR[id] || []), 'lantern', 'building', 'tree']; }
function bannerPhrases(id) { return [...(BANNER[id] || []), ...BANNER_FALLBACK]; }
function linkPhrases(link) {
  const out = [];
  for (const [re, phrases] of LINK) if (re.test(link.title) || re.test(link.url)) out.push(...phrases);
  const host = link.url.replace(/^https:\/\//, '').split('/')[0];
  const site = host.startsWith('investors') ? 'investors' : host.startsWith('alerts') ? 'alerts' : host.split('.')[0];
  return [...out, ...(SITE[site] || []), ...GENERIC];
}
module.exports = {avatarPhrases, bannerPhrases, linkPhrases};
