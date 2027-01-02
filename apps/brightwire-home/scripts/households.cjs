'use strict';
// Builds the generated households and gives the hand-written ones their product models,
// accounts and home settings. Deterministic: the same catalogue gives the same files.
const fs = require('node:fs');
const path = require('node:path');
const time = require('../src/time.cjs');
const {project, COMMANDS} = require('../src/house.cjs');
const home = require('../src/home.cjs');
const catalog = require('../src/catalog.cjs');
const features = require('../src/features.cjs');
const accounts = require('./accounts.cjs');

const root = path.resolve(__dirname, '..');
const OFFSET = '-06:00';
const SEED = 20270102;
const COUNT = 100;
const PER_FILE = 10;
const CLOCK = '2026-12-31T21:30:00-06:00';

function rng(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = {
    next, int: (a, b) => a + Math.floor(next() * (b - a + 1)), chance: p => next() < p,
    pick: a => a[Math.floor(next() * a.length)],
    shuffle: a => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; },
    some: (a, n) => r.shuffle(a).slice(0, n)
  };
  return r;
}
const pad = n => String(n).padStart(2, '0');
const clock = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const at = (date, m) => date + 'T' + clock(Math.max(0, Math.min(1439, Math.round(m)))) + ':00' + OFFSET;
const day = i => new Date(Date.UTC(2025, 0, 1) + i * 86400000).toISOString().slice(0, 10);

// ---------- product pools: models sold in the US that fit each role
// Ids with ten digits in a row read as phone numbers to the data checker.
const products = catalog.load().products.filter(p => !/\d{10}/.test(p.id));
function pool(type, pattern, need = [], avoid = /$^/) {
  const list = products.filter(p => (p.device_type === type || p.category === type) && (pattern.test(p.title) || (type === 'tvs' && pattern.test(p.model_code)) || (type === 'kitchen' && pattern.test(p.model_code))) && !avoid.test(p.title) && need.every(c => p.capabilities.includes(c)) && !/[^\u0000-\u024f™®°–—’]/.test(p.title));
  if (!list.length) throw new Error('Empty product pool ' + type + ' ' + pattern);
  return list;
}
const byTitle = (title) => { const p = products.find(x => x.title === title); if (!p) throw new Error('No product ' + title); return p; };
let P;
function pools() {
  if (P) return P;
  const odd = /strip|BR\d0|PAR|E12|candle|filament|spiral|E27|E14|B22|GU10|discontinued|\bEU\b|\bUK\b|kit|starter|bundle|pack|\dP\b|\dset\b/i;
  P = {
    bulb: pool('light', /^(Hue White|Hue White and Color|Cync Full Color A19|Cync.*A19|LIFX (Everyday A19|Supercolor|Mini White)|Sengled Element (Classic|Plus)|Govee RGBWW Smart LED Bulb A19|Govee Smart Bulb|Kasa Smart Bulb|Tapo Smart Wi-Fi Light Bulb|Meross Smart Wi-Fi Light Bulb|Nanoleaf Essentials A19|WiZ.*(A19|A60)|SYLVANIA.*A19|ThirdReality.*Bulb)/i, ['switchLevel'], odd),
    can: pool('light', /BR30|downlight|wafer|recessed/i, ['switchLevel'], /E27|B22|EU|kit|pack|\dP\b|outdoor|Xamento|Centura/i).filter(p => /hue|cync|govee|nanoleaf|wiz|sengled|lifx|sylvania|feit|commercial electric|satco/i.test(p.brand)),
    strip: pool('light', /(Hue|Govee|Tapo|LIFX|Nanoleaf|Cync|Kasa|WiZ).*(strip)/i, ['switchLevel'], /ext|outdoor|permanent|EU|KR|EMEA|APR|10m|neon|rope|PC/i),
    lamp: pool('light', /(Hue (Go|Bloom|Iris)|(Govee|WiZ|LIFX|Cync|Nanoleaf).*(floor|table) lamp|LIFX Beam)/i, ['switchLevel'], /KR|EU|outdoor|solar|COL /i),
    plug: pool('switch', /(Kasa Smart (WiFi )?Plug|Tapo.*Plug|Enbrighten Plug-in Smart Switch|Leviton.*Plug-In (Switch|Outlet)|SmartThings Outlet|Aeotec Smart Switch|Eve Energy|Meross.*Plug|ThirdReality.*Plug|Sengled.*Plug|Zooz.*Plug|GE.*Plug-In|Wemo|Cync.*Plug|Innr.*Plug)/i, ['switch'], /outdoor|dimmer|strip|heavy|EU|UK|FR|discontinued/i),
    outdoorPlug: pool('switch', /(Kasa|Enbrighten|Leviton|Meross|Zooz|Tapo|Cync|GE|Wyze|Eve).*Outdoor.*(Plug|Switch|Energy)|Eve Energy Outdoor|Outdoor Smart Plug/i, ['switch']),
    wall: pool('switch', /(Enbrighten In-Wall|Kasa.*(Light Switch|Dimmer)|Leviton Decora Smart.*(Switch|Dimmer)|Zooz.*(Switch|Dimmer|ZEN7)|\bGE .*(In-Wall|Smart Switch|Dimmer)|Inovelli|Lutron|Cync.*(Switch|Dimmer|Paddle)|Tapo.*Switch)/i, ['switch'], /outlet|receptacle|scene|double|plug|outdoor|fan|remote|discontinued|add-on|companion|module/i),
    thermo: pool('thermostats', /ecobee|Honeywell|Sensi|American Standard|Trane|Zen Thermostat|GoControl|2Gig|Radio Thermostat|Alarm\.com|Vine/i, ['thermostatHeatingSetpoint', 'thermostatCoolingSetpoint'], /Si Thermostat|EB-STAT-02|RCH93|THR99|Y6R9|discontinued/i),
    lock: pool('locks', /(Yale|Schlage|Kwikset|Ultraloq|eufy Smart Lock|Aqara Smart Lock U[134]|Lockly|Alfred|Philips Home Access|Level)/i, ['lockCodes'], /cabinet|padlock|lever|gate|rim|K100|L100|J200|discontinued|module|garage|YDM|Linus|Doorman|Unity|Conexis|Keyless Connected|Assure 2 Plus/i),
    renterLock: pool('locks', /(August|Aqara Smart Lock U200|Kwikset Convert|SwitchBot|Level|Yale Approach)/i, ['lock']),
    garage: pool('garage', /Aladdin|Meross|Tailwind|Konnected|GoControl|Ecolink|OHD|Third Reality|Kwikset/i, [], /.{70}/),
    indoorCam: pool('cameras', /(Arlo (Essential Indoor|Essential Pan Tilt Indoor|Q)|Ring.*(Indoor Cam)|Tapo C(1[01]|2[0-2])|Aqara Camera (E1|Hub G[23])|eufy.*Indoor)/i, [], /bundle|pack/i),
    babyCam: pool('cameras', /Arlo Baby|Arlo Essential Indoor|Ring Indoor Cam|Tapo C2[01]0/i),
    outdoorCam: pool('cameras', /(Arlo (Pro|Ultra|Essential (Outdoor|Security|XL|Solar))|Ring (Spotlight|Floodlight|Stick Up|Outdoor)|Tapo C[345]|Aqara Camera (Hub )?G5)/i, [], /bundle|pack|mount/i),
    bell: pool('doorbells', /(Ring (Video|Battery|Wired|Doorbell)|Arlo.*(Doorbell)|Aqara.*Doorbell|Tapo D2)/i, ['videoStream']),
    peephole: pool('doorbells', /Peephole|Battery Doorbell|Wireless/i, ['videoStream']),
    speaker: pool('speaker', /^(Sonos (One|One SL|Play:1|Play:3|Play:5|Move|Five|Roam|Era.*)|Bose SoundTouch (10|20|30|Portable).*|JBL (Cove|Link|Authentics).*)$/i, ['audioVolume']),
    soundbar: pool('speaker', /^(Sonos (Beam|Arc|Ray|Playbar)|JBL Bar [35]00|Bose SoundTouch® 300 Soundbar)$/i, ['audioVolume']),
    blind: pool('blind', /(Eve MotionBlinds|SmartWings|Bali|Somfy Interior|Lutron Serena|IKEA (FYRTUR|KADRILJ|PRAKTLYSING|TREDANSEN)|Aqara (Roller Shade|Curtain Driver)|Yoolax|Graywind|SwitchBot)/i, ['windowShadeLevel']),
    contact: pool('contact', /(Aeotec (Door|Multipurpose|Recessed)|SmartThings Multipurpose|Eve Door|Ecolink.*Door|Centralite Micro Door|Aqara Door|SONOFF.*Door|ThirdReality.*Door|Meross Smart Contact|IKEA MYGGBETT|Sensative Strips Guard|Dome Door)/i, ['contactSensor'], /tilt|Others/i),
    motion: pool('motion', /(Aeotec (Motion|TriSensor|MultiSensor)|SmartThings.*Motion|Aqara Motion|Eve Motion|Ecolink.*(Motion|PIR)|Centralite Micro Motion|FIBARO Motion|ThirdReality.*Motion|SONOFF.*Motion|Hue.*Motion|IKEA MYGGSPRAY)/i, ['motionSensor'], /Others|outdoor/i),
    leak: pool('leak', /(Aeotec Water|SmartThings Water|Aqara Water|Ecolink.*Flood|FIBARO Flood|Dome Water|LeakSmart|ThirdReality|Govee|Sengled|Meross|IKEA)/i, ['waterSensor'], /Others|UK/i),
    smoke: pool('smoke', /(First Alert|Heiman Home (Photoelectric|Smoke)|Meross|Aqara Smoke|FIBARO Smoke)/i, ['smokeDetector']),
    temp: pool('temperature', /(Aqara|ThirdReality Smart Temperature|SONOFF|SmartSense|Centralite|IKEA)/i, ['temperatureMeasurement']),
    hub: pool('hub', /^(Aeotec Smart Home Hub|SmartThings V3 Hub|SmartThings Hub \(2018\))$/i),
    tv: pool('tvs', /(UN|QN)(4[3-9]|[5-7]\d)\w*XZA/i, ['switch'], /2026/),
    washer: pool('laundry', /cu\. ?ft|LG Washer/i, ['washerOperatingState']),
    dryer: pool('laundry', /cu\. ?ft|LG Dryer/i, ['dryerOperatingState']),
    fridge: pool('kitchen', /cu\. ?ft|LG (Refrigerator|Fridge)/i, ['refrigeration']),
    dish: pool('kitchen', /DW[89]0\w*AA|Smart Dishwasher|LG Dishwasher/i, ['dishwasherOperatingState']),
    robot: pool('cleaning', /./, ['robotCleanerMovement']),
    purifier: pool('climate', /(LG|Samsung).*Purifier/i, ['switch']),
    fan: pool('climate', /(Leviton|\bGE|Honeywell|Enbrighten|Inovelli).*Fan/i, ['switch'], /discontinued/i),
    siren: pool('sirens', /(Aeotec|Dome|Ecolink).*(Siren|Chime)/i, ['alarm']),
    valve: pool('water', /(Dome|EcoNet|FortrezZ|LeakSmart|Zooz|Leak Gopher)/i, ['valve']),
    button: pool('remotes', /(Aeotec Button|Aeotec Wallmote|SmartThings.*Button|Aqara Wireless Mini|IKEA|ThirdReality|SONOFF)/i, ['button']),
    meter: pool('energy', /Aeotec Home Energy Meter (8|Gen5 2P)/i, ['powerMeter']),
    feeder: pool('lifestyle', /feeder|YUMSHARE/i, ['feederPortion'])
  };
  return P;
}

// ---------- people and places
const FAMILIES = [
  ['Nguyen', ['Linh', 'Minh', 'Thao', 'Bao', 'An', 'Khoa']], ['Okafor', ['Adaeze', 'Chidi', 'Ngozi', 'Emeka', 'Ifeoma', 'Tobi']], ['Kowalski', ['Marta', 'Piotr', 'Zofia', 'Jakub', 'Ewa', 'Tomasz']],
  ['Ramirez', ['Lucia', 'Mateo', 'Camila', 'Diego', 'Valeria', 'Andres']], ['Haddad', ['Layla', 'Omar', 'Rania', 'Karim', 'Nour', 'Sami']], ['Johansson', ['Elsa', 'Nils', 'Freja', 'Oskar', 'Ingrid', 'Axel']],
  ['Iyer', ['Meera', 'Arjun', 'Kavya', 'Rohan', 'Divya', 'Vikram']], ['Brennan', ['Maeve', 'Declan', 'Nora', 'Sean', 'Fiona', 'Liam']], ['Tanaka', ['Yuki', 'Kenji', 'Aiko', 'Haruto', 'Emi', 'Sora']],
  ['Mensah', ['Ama', 'Kofi', 'Abena', 'Kwame', 'Esi', 'Yaw']], ['Rossi', ['Giulia', 'Marco', 'Chiara', 'Luca', 'Elena', 'Paolo']], ['Kim', ['Jisoo', 'Daniel', 'Haeun', 'Joon', 'Grace', 'Minjun']],
  ['Schmidt', ['Greta', 'Felix', 'Lena', 'Jonas', 'Clara', 'Paul']], ['Santos', ['Beatriz', 'Rafael', 'Mariana', 'Tiago', 'Ines', 'Bruno']], ['Washington', ['Imani', 'Marcus', 'Keisha', 'Andre', 'Jada', 'Darnell']],
  ['Petrov', ['Anya', 'Dmitri', 'Katya', 'Ivan', 'Mila', 'Lev']], ['Cohen', ['Talia', 'Ari', 'Noa', 'Eli', 'Shira', 'Jonah']], ['Reyes', ['Marisol', 'Paolo', 'Liza', 'Carlo', 'Bea', 'Miguel']],
  ['Papadopoulos', ['Eleni', 'Nikos', 'Daphne', 'Stavros', 'Irene', 'Theo']], ['Abara', ['Zainab', 'Musa', 'Halima', 'Idris', 'Aisha', 'Yusuf']], ['Dubois', ['Camille', 'Julien', 'Manon', 'Hugo', 'Chloe', 'Louis']],
  ['Novak', ['Tereza', 'Jakub', 'Klara', 'Ondrej', 'Lucie', 'Filip']], ['Castillo', ['Ximena', 'Javier', 'Renata', 'Emilio', 'Paloma', 'Tomas']], ['Whitfield', ['Hannah', 'Caleb', 'Audrey', 'Grant', 'Paige', 'Wesley']],
  ['Zhou', ['Mei', 'Wei', 'Lan', 'Jun', 'Xinyi', 'Hao']], ['Farahani', ['Shirin', 'Darius', 'Nasrin', 'Kian', 'Roya', 'Arman']], ['Osei', ['Akosua', 'Kojo', 'Adwoa', 'Kwesi', 'Afia', 'Nana']],
  ['Larsen', ['Sigrid', 'Henrik', 'Maja', 'Anders', 'Ida', 'Magnus']], ['Delgado', ['Pilar', 'Ruben', 'Ines', 'Alvaro', 'Carmen', 'Sergio']], ['Brooks', ['Tessa', 'Miles', 'June', 'Owen', 'Hazel', 'Reid']],
  ['Siddiqui', ['Farah', 'Imran', 'Sana', 'Bilal', 'Hira', 'Zain']], ['Moreau', ['Elodie', 'Bastien', 'Lucie', 'Antoine', 'Margaux', 'Remy']], ['Vargas', ['Daniela', 'Esteban', 'Gabriela', 'Nicolas', 'Abril', 'Joaquin']],
  ['Holloway', ['Ruthann', 'Dwight', 'Lorraine', 'Vernon', 'Marcy', 'Curtis']], ['Abebe', ['Selam', 'Dawit', 'Hiwot', 'Yonas', 'Meron', 'Abel']], ['Kaur', ['Simran', 'Harpreet', 'Jasleen', 'Gurdeep', 'Navneet', 'Aman']],
  ['Fitzgerald', ['Bridget', 'Cormac', 'Siobhan', 'Ronan', 'Erin', 'Padraig']], ['Tran', ['Mai', 'Duc', 'Vy', 'Long', 'Ngoc', 'Huy']], ['Bianchi', ['Alessia', 'Matteo', 'Sara', 'Davide', 'Viola', 'Enzo']],
  ['Mbeki', ['Thandi', 'Sipho', 'Lerato', 'Bongani', 'Naledi', 'Kagiso']], ['Lindqvist', ['Astrid', 'Erik', 'Saga', 'Viktor', 'Linnea', 'Gustav']], ['Herrera', ['Rocio', 'Ignacio', 'Fernanda', 'Matias', 'Antonia', 'Bruno']],
  ['Calloway', ['Willa', 'Everett', 'Sadie', 'Jonah', 'Pearl', 'Amos']], ['Yilmaz', ['Elif', 'Emre', 'Defne', 'Kerem', 'Zeynep', 'Can']], ['Park', ['Soojin', 'Hyun', 'Yuna', 'Taeyang', 'Bora', 'Jiho']],
  ['Adeyemi', ['Funke', 'Tunde', 'Bisi', 'Segun', 'Kemi', 'Femi']], ['Sorensen', ['Freya', 'Mads', 'Karla', 'Rasmus', 'Alma', 'Emil']], ['Guerrero', ['Itzel', 'Gael', 'Xochitl', 'Santiago', 'Citlali', 'Leonel']],
  ['Mercer', ['Delia', 'Vaughn', 'Opal', 'Sterling', 'Ivy', 'Brooks']], ['Hosseini', ['Parisa', 'Babak', 'Leila', 'Reza', 'Mina', 'Omid']]
];
const OLDER = ['Margaret', 'Walter', 'Dolores', 'Harold', 'Eleanor', 'Frank', 'Gloria', 'Raymond', 'Beatrice', 'Leonard', 'Joyce', 'Eugene', 'Rosalind', 'Clarence', 'Irene', 'Stanley', 'Loretta', 'Vernon', 'Constance', 'Arthur'];
const KIDS = ['Maya', 'Leo', 'Zoe', 'Eli', 'Ruby', 'Finn', 'Isla', 'Theo', 'Nora', 'Milo', 'Ava', 'Jude', 'Lila', 'Ezra', 'Cora', 'Silas', 'Iris', 'Otis', 'Wren', 'Kai', 'Esme', 'Bodhi', 'June', 'Arlo'];
const CITIES = [['Chicago', 41.88, -87.63], ['Milwaukee', 43.04, -87.91], ['Minneapolis', 44.98, -93.27], ['St. Louis', 38.63, -90.2], ['Kansas City', 39.1, -94.58], ['Nashville', 36.16, -86.78], ['Austin', 30.27, -97.74], ['Dallas', 32.78, -96.8], ['Houston', 29.76, -95.37], ['New Orleans', 29.95, -90.07], ['Madison', 43.07, -89.4], ['Des Moines', 41.59, -93.62], ['Omaha', 41.26, -95.93], ['Memphis', 35.15, -90.05], ['San Antonio', 29.42, -98.49], ['Birmingham', 33.52, -86.8], ['Oklahoma City', 35.47, -97.52], ['Naperville', 41.75, -88.15], ['Evanston', 42.05, -87.69], ['Duluth', 46.79, -92.1]];
const GETAWAYS = [['Lake house', 'Galena', 42.42, -90.43], ['Cabin', 'Eagle River', 45.92, -89.24], ['Beach condo', 'Galveston', 29.3, -94.8], ['Lake cabin', 'Brainerd', 46.36, -94.2], ['Rental cottage', 'Door County', 45.0, -87.3], ['Hill country place', 'Fredericksburg', 30.27, -98.87]];
const GUESTS = [['Dog walker', ['MO', 'TU', 'WE', 'TH', 'FR'], '11:30', '14:00'], ['House cleaner', ['TU'], '09:00', '13:00'], ['Babysitter', ['FR', 'SA'], '17:00', '23:00'], ['Home aide', ['MO', 'WE', 'FR'], '08:00', '12:00'], ['Nanny', ['MO', 'TU', 'WE', 'TH'], '07:30', '16:30'], ['Piano teacher', ['WE'], '15:30', '17:30'], ['Gardener', ['TH'], '08:00', '11:00'], ['Cat sitter', ['SA', 'SU'], '09:00', '18:00'], ['Neighbor', null], ['Grandma', null], ['Tutor', ['MO', 'WE'], '16:00', '18:00'], ['Physical therapist', ['TU', 'TH'], '10:00', '12:00']];

// Archetypes: count out of 100, people, tenure and dwelling.
const ARCHETYPES = [
  ['studio', 11, 1, 'renter', 'studio'], ['solo-apartment', 8, 1, 'renter', 'apartment'], ['solo-house', 5, 1, 'owner', 'house'], ['older-alone', 5, 1, 'owner', 'house'],
  ['couple-renting', 8, 2, 'renter', 'apartment'], ['couple-owners', 10, 2, 'owner', 'house'], ['retired-couple', 7, 2, 'owner', 'house'], ['roommates', 3, 2, 'renter', 'apartment'],
  ['two-homes', 4, 2, 'owner', 'house'], ['single-parent', 2, 2, 'renter', 'townhouse'],
  ['young-family', 7, 3, 'owner', 'house'], ['single-parent', 3, 3, 'owner', 'townhouse'], ['roommates', 2, 3, 'renter', 'house'], ['two-homes', 2, 3, 'owner', 'house'], ['older-parent-at-home', 1, 3, 'owner', 'house'],
  ['family', 9, 4, 'owner', 'house'], ['family-renting', 3, 4, 'renter', 'townhouse'], ['two-homes', 1, 4, 'owner', 'house'], ['older-parent-at-home', 1, 4, 'owner', 'house'],
  ['family', 4, 5, 'owner', 'house'], ['multigenerational', 1, 5, 'owner', 'house'], ['multigenerational', 2, 6, 'owner', 'house'], ['multigenerational', 1, 7, 'owner', 'house']
];
const DESCRIBE = {
  'studio': 'One person renting a studio apartment', 'solo-apartment': 'One person renting an apartment', 'solo-house': 'One person who owns a house',
  'older-alone': 'An older adult living alone, with an adult child who checks in', 'couple-renting': 'A couple renting an apartment', 'couple-owners': 'A couple who own a house',
  'retired-couple': 'A retired couple, with an adult child who helps out', 'roommates': 'Roommates sharing a rental', 'two-homes': 'A household with a main home and a second location',
  'single-parent': 'A single parent with children', 'young-family': 'A couple with a baby or toddler', 'family': 'A family with school-age children',
  'family-renting': 'A family renting a townhouse', 'older-parent-at-home': 'A household caring for an older parent who lives with them', 'multigenerational': 'Three generations under one roof'
};

// Share of households with each kind of device. See evidence/data/record-kinds.md.
const TARGETS = {thermostat: 0.42, lock: 0.30, camera: 0.48, doorbell: 0.44, speaker: 0.55, light: 0.50, plug: 0.36, tv: 0.40, garage: 0.20, contact: 0.30, motion: 0.22, leak: 0.18, smoke: 0.18, appliance: 0.24, robot: 0.16, blind: 0.08, temp: 0.10, small: 0.16, extras: 0.12};

function affinity(kind, h) {
  const owner = h.tenure === 'owner', house = h.dwelling === 'house', small = h.dwelling === 'studio';
  const old = /older|retired|multigen/.test(h.kind), kids = /family|parent/.test(h.kind);
  const a = {
    thermostat: owner ? 3 : small ? 0.1 : 0.6, lock: (owner ? 2.5 : 0.8) * (h.kind === 'two-homes' ? 3 : 1) * (kids ? 1.4 : 1),
    camera: (owner ? 1.6 : 0.8) * (h.kind === 'young-family' ? 3 : 1), doorbell: house ? 3 : small ? 0.1 : h.dwelling === 'townhouse' ? 1.5 : 0.3,
    speaker: old ? 0.8 : 1.2, light: small || !owner ? 1.6 : 1, plug: owner ? 0.9 : 1.4, tv: 1, garage: house && owner ? 3 : 0,
    contact: (owner ? 1.6 : 0.6) * (old ? 2.5 : 1), motion: old ? 3 : owner ? 1.3 : 0.6, leak: owner ? 2.5 : 0.2, smoke: owner ? 1.5 : 0.6,
    appliance: owner ? 2.5 : 0.3, robot: old ? 0.6 : 1.2, blind: owner ? 2 : 0.3, temp: 1, small: 1, extras: owner ? 1.5 : 0.7
  }[kind];
  return a * h.tech;
}

function plan() {
  const r = rng(SEED);
  const list = [];
  for (const [kind, n, size, tenure, dwelling] of ARCHETYPES) for (let i = 0; i < n; i++) list.push({kind, size, tenure, dwelling});
  if (list.length !== COUNT) throw new Error('archetypes ' + list.length);
  const order = r.shuffle(list);
  // Lead each file with a varied household.
  const lead = ['family', 'studio', 'two-homes', 'retired-couple', 'couple-renting', 'roommates', 'young-family', 'older-alone', 'multigenerational', 'single-parent'];
  const out = [];
  for (const k of lead) out.push(order.splice(order.findIndex(h => h.kind === k), 1)[0]);
  const arranged = [];
  for (let f = 0; f < COUNT / PER_FILE; f++) arranged.push(out[f], ...order.splice(0, PER_FILE - 1));
  arranged.forEach((h, i) => { h.index = i; h.tech = i % PER_FILE === 0 ? 1.8 : r.chance(0.12) ? 2.2 : 0.6 + r.next() * 0.8; h.has = new Set(); });
  for (const [kind, share] of Object.entries(TARGETS)) {
    const ranked = arranged.map(h => ({h, w: affinity(kind, h)})).filter(x => x.w > 0).map(x => ({h: x.h, k: Math.pow(r.next(), 1 / x.w)})).sort((a, b) => b.k - a.k);
    for (const x of ranked.slice(0, Math.round(share * COUNT))) x.h.has.add(kind);
  }
  for (const h of arranged) h.hub = h.tech > 1.7 || r.chance(h.tenure === 'owner' ? 0.22 : 0.08);
  for (const h of arranged) if (h.has.size < 2) { h.has.add('light'); h.has.add(h.has.size < 2 ? 'plug' : 'speaker'); }
  return arranged;
}

// ---------- building one home
function shell(name, owner, members, created, place, r) {
  const scopes = {};
  for (const c of ['light', 'blind', 'thermostat', 'switch', 'lock', 'garage', 'camera', 'speaker', 'automations', 'modes', 'access_codes']) scopes[c] = 'operate';
  return {
    household_name: name, owner_person_id: owner, timezone: 'America/Chicago', utc_offset: OFFSET, home_mode: 'home', assistant_carried_modes: [], approver_person_ids: [],
    committed_through: CLOCK, door_open_alert_minutes: r.pick([10, 15, 20, 30]), quiet_hours: {start: r.pick(['21:30', '22:00', '22:30', '23:00']), end: r.pick(['06:00', '06:30', '07:00'])},
    max_active_codes: 10, max_code_window_hours: r.pick([72, 168, 336]), allow_overlapping_codes: true, scopes, mode_rules: [], members,
    rooms: [], devices: [], scenes: [], routines: [], access_codes: [], confirmations: [], alerts: [], notices: [], sessions: [], announcements: [], activity: [], firings: [], code_uses: [],
    counters: {activity: 1, confirmation: 1, code: 1, session: 1, alert: 1, notice: 1, scene: 1, routine: 1, firing: 1, code_use: 1},
    location: {country: 'USA', locale: 'en', latitude: Math.round((place[1] + (r.next() - 0.5) * 0.08) * 1e4) / 1e4, longitude: Math.round((place[2] + (r.next() - 0.5) * 0.08) * 1e4) / 1e4, radius_m: r.pick([150, 200, 250, 250, 300, 500]), temperature_scale: r.chance(0.08) ? 'C' : 'F', created_at: created, modified_at: created},
    modes: [{mode_id: 'away', label: 'Away'}, {mode_id: 'home', label: 'Home'}, {mode_id: 'night', label: 'Night'}],
    favorites: [], groups: [], hubs: [], invitations: [],
    monitor: {state: 'disarmed', changed_at: null, history: [], settings: {away_sensors: null, stay_sensors: null, leak: true, smoke: true}}
  };
}

function layout(h, r, kids) {
  const rooms = [];
  const add = (name, kind, floor = 'main') => rooms.push({name, kind, floor});
  if (h.dwelling === 'studio') { add(r.pick(['Studio', 'Main room', 'Living area']), 'living'); if (r.chance(0.6)) add(r.pick(['Kitchenette', 'Kitchen']), 'kitchen'); if (r.chance(0.5)) add('Entry', 'entry'); return rooms; }
  add(r.pick(['Living room', 'Living room', 'Living Room', 'Family room', 'Lounge']), 'living');
  add('Kitchen', 'kitchen');
  add(r.pick(['Entryway', 'Front hall', 'Foyer', 'Hallway']), 'entry');
  const up = h.dwelling === 'studio' || h.dwelling === 'apartment' ? 'main' : 'upper';
  add(h.size === 1 ? 'Bedroom' : r.pick(['Primary bedroom', 'Main bedroom', 'Bedroom']), 'bed', up);
  if (h.kind === 'roommates') for (let i = 1; i < h.size; i++) add('Bedroom ' + (i + 1), 'bed', up);
  kids.forEach((k, i) => add(h.kind === 'young-family' ? 'Nursery' : k + "'s room", h.kind === 'young-family' ? 'nursery' : 'bed', up));
  if (/older-parent|multigen/.test(h.kind)) add(r.pick(['In-law suite', "Grandma's room", 'Guest suite']), 'bed');
  if (h.dwelling !== 'apartment' || r.chance(0.3)) if (r.chance(0.55)) add(r.pick(['Office', 'Home office', 'Study']), 'office');
  if (h.dwelling === 'house') {
    if (r.chance(0.4)) add('Dining room', 'dining');
    if (r.chance(0.5)) add(r.pick(['Basement', 'Laundry room', 'Utility room']), 'utility');
    if (h.has.has('garage') || r.chance(0.4)) add('Garage', 'garage');
    if (r.chance(0.6)) add(r.pick(['Backyard', 'Patio', 'Back deck']), 'yard');
  }
  return rooms;
}

function furnish(d, h, r, key, density = 1) {
  // Households without a hub buy Wi-Fi, Matter and bridged products where those exist.
  const all = pools();
  const p = h.hub ? all : Object.fromEntries(Object.entries(all).map(([k, list]) => { const free = list.filter(x => !home.hubBound(x.protocol)); return [k, free.length >= 2 ? free : list]; }));
  const roomOf = (...kinds) => { for (const k of kinds) { const m = d.rooms.filter(x => x.kind === k); if (m.length) return m[0]; } return d.rooms[0]; };
  const roomsOf = (...kinds) => d.rooms.filter(x => kinds.includes(x.kind));
  const used = new Set();
  let n = 0;
  const put = (product, where, name, extra = {}) => {
    let label = name, i = 2;
    while (used.has(label)) label = name + ' ' + i++;
    used.add(label);
    const dev = home.newDevice(key + '-d' + (++n), product, label, where, d.location.created_at);
    Object.assign(dev, extra);
    d.devices.push(dev);
    return dev;
  };
  const short = rm => rm.name.replace(/ room$/i, '').replace(/^Living$/i, 'Living room');
  const has = k => h.has.has(k);
  const big = Math.max(1, Math.round(h.tech * density));
  const brandPick = (list, brand) => { const same = list.filter(x => x.brand === brand); return r.pick(same.length ? same : list); };
  const owner = h.tenure === 'owner';

  if (has('light')) {
    const bulb = r.pick(p.bulb);
    const spots = r.shuffle(roomsOf('living', 'bed', 'office', 'nursery', 'kitchen', 'dining', 'entry'));
    const count = Math.min(spots.length + 1, r.int(1, 2) + (h.tech > 1.5 ? 2 : 0) + (h.tech > 2 ? 2 : 0));
    for (let i = 0; i < count; i++) {
      const rm = spots[i % spots.length];
      const roll = r.next();
      if (rm.kind === 'kitchen' || rm.kind === 'entry' || (rm.kind === 'dining')) put(roll < 0.7 || rm.kind !== 'kitchen' ? brandPick(p.can, bulb.brand) : brandPick(p.strip, bulb.brand), rm, rm.kind === 'kitchen' && roll >= 0.7 ? 'Under-cabinet lights' : short(rm) + ' ceiling light');
      else if (roll < 0.12 && rm.kind === 'living') put(brandPick(p.strip, bulb.brand), rm, 'TV backlight');
      else if (roll < 0.25) put(brandPick(p.lamp, bulb.brand), rm, short(rm) + ' accent lamp');
      else put(bulb, rm, rm.kind === 'bed' ? (i >= spots.length ? 'Second bedside lamp' : short(rm) + ' lamp') : rm.kind === 'office' ? 'Desk lamp' : rm.kind === 'nursery' ? 'Nursery lamp' : r.pick(['Floor lamp', 'Reading lamp', 'Sofa lamp', short(rm) + ' lamp']));
    }
  }
  if (has('plug')) {
    const plug = r.pick(p.plug);
    const opts = r.shuffle([['Coffee maker', 'kitchen', 900], ['Window fan', 'bed', 60], ['Bookshelf lamp', 'living', 15], ['Monitor', 'office', 45], ['Space heater', 'office', 1200], ['Humidifier', 'bed', 30], ['Kettle', 'kitchen', 1500], ['Air circulator', 'living', 50]]);
    for (const [name, k, w] of opts.slice(0, r.int(1, 1 + big))) put(plug, roomOf(k, 'living'), name, {rated_watts: w, high_load: w >= 1500});
    if (owner && h.dwelling === 'house' && r.chance(0.5)) put(r.pick(p.outdoorPlug), roomOf('yard', 'entry'), r.pick(['Patio string lights', 'Holiday lights', 'Garden lights']), {rated_watts: 40});
    if (owner && r.chance(0.4)) put(r.pick(p.wall), roomOf('entry'), 'Porch light', {rated_watts: 20});
  }
  if (has('thermostat')) {
    const t = r.pick(p.thermo);
    const sp = r.int(66, 71);
    put(t, roomOf('entry', 'living'), h.dwelling === 'house' && r.chance(0.5) ? 'Downstairs thermostat' : 'Thermostat', {thermo_mode: 'heat', setpoint: sp, current_temperature: sp + r.int(-1, 1), owner_min: 60, owner_max: 80});
    if (h.dwelling === 'house' && h.size >= 4 && r.chance(0.4)) put(t, roomOf('bed'), 'Upstairs thermostat', {thermo_mode: 'heat', setpoint: sp - 1, current_temperature: sp - 1, owner_min: 60, owner_max: 80});
  }
  if (has('lock')) {
    const l = r.pick(owner ? p.lock : p.renterLock);
    put(l, roomOf('entry', 'living'), 'Front door', {auto_relock_minutes: r.pick([null, 5, 10, 15, 30])});
    if (owner && h.tech > 1.3 && r.chance(0.5)) put(l, roomOf('kitchen'), 'Back door', {auto_relock_minutes: r.pick([null, 10, 30])});
  }
  let camBrand = null;
  if (has('doorbell')) { const b = r.pick(owner ? p.bell : p.peephole); camBrand = b.brand; put(b, roomOf('entry', 'living'), 'Video doorbell', {camera_view: r.pick(['frontyard', 'driveway'])}); }
  if (has('camera')) {
    const indoor = !owner || h.kind === 'young-family' || r.chance(0.4);
    if (h.kind === 'young-family') put(r.pick(p.babyCam), roomOf('nursery'), 'Nursery camera', {camera_view: 'nursery'});
    else if (indoor) { const rm = r.pick(roomsOf('living', 'kitchen', 'entry', 'office', 'dining')); const c = brandPick(p.indoorCam, camBrand); camBrand = c.brand; put(c, rm, short(rm) + ' camera', {camera_view: {living: r.pick(['living', 'lounge', 'den']), kitchen: 'kitchen', entry: r.pick(['entry', 'hallway']), office: 'office', dining: 'dining'}[rm.kind], privacy: r.chance(0.3) ? 'privacy_on' : 'privacy_off'}); }
    if (owner && h.dwelling !== 'apartment' && (!indoor || r.chance(0.5))) {
      const c = brandPick(p.outdoorCam, camBrand);
      const yard = roomsOf('yard')[0];
      if (yard && r.chance(0.6)) put(c, yard, yard.name + ' camera', {camera_view: yard.name === 'Backyard' ? 'backyard' : 'deck'});
      else put(c, roomOf('garage', 'entry'), 'Driveway camera', {camera_view: 'driveway'});
    }
  }
  if (has('speaker')) {
    const s = r.pick(p.speaker);
    const rm = r.pick(roomsOf('kitchen', 'living', 'office', 'bed'));
    put(s, rm, short(rm) + ' speaker', {volume: r.int(15, 40)});
    if (has('tv') && r.chance(0.4)) put(brandPick(p.soundbar, s.brand), roomOf('living'), 'Soundbar', {volume: r.int(15, 35)});
    else if (h.tech > 1.5 && r.chance(0.6)) { const o = roomsOf('bed', 'office', 'living').find(x => x !== rm) || rm; put(s, o, short(o) + ' speaker', {volume: r.int(10, 30)}); }
  }
  if (has('tv')) put(r.pick(p.tv), roomOf('living'), r.pick(['Living room TV', 'TV', 'Main TV']));
  if (has('garage')) put(r.pick(p.garage), roomOf('garage'), 'Garage door');
  if (has('contact')) {
    const c = r.pick(p.contact);
    put(c, roomOf('entry', 'living'), 'Front door sensor');
    if (h.dwelling !== 'studio' && r.chance(0.6)) put(c, roomOf('kitchen'), owner ? 'Back door sensor' : 'Balcony door sensor');
    if (h.tech > 1.5) put(c, roomOf('bed', 'living'), 'Bedroom window');
  }
  if (has('motion')) { const m = r.pick(p.motion); put(m, roomOf('entry', 'living'), short(roomOf('entry', 'living')) + ' motion'); if (r.chance(0.4)) put(m, roomOf('utility', 'living'), short(roomOf('utility', 'living')) + ' motion'); }
  if (has('leak')) { const l = r.pick(p.leak); put(l, roomOf('kitchen'), 'Under-sink leak sensor'); if (roomsOf('utility').length) put(l, roomOf('utility'), 'Water heater leak sensor'); }
  if (has('smoke')) put(r.pick(p.smoke), roomOf('entry', 'living'), 'Smoke alarm');
  if (has('temp')) { const rm = r.pick(roomsOf('bed', 'nursery', 'utility', 'living', 'garage')); put(r.pick(p.temp), rm, short(rm) + ' temperature', {sensor_value: rm.kind === 'garage' ? r.int(4, 10) : r.int(19, 23)}); }
  if (has('blind')) { const b = r.pick(p.blind); for (const rm of r.some(roomsOf('living', 'bed', 'office', 'nursery'), r.int(1, 2))) put(b, rm, short(rm) + ' shade', {position: r.pick([0, 0, 30, 50])}); }
  if (has('appliance')) {
    const opts = r.shuffle([['washer', 'Washer', 'utility'], ['fridge', 'Refrigerator', 'kitchen'], ['dish', 'Dishwasher', 'kitchen']]).slice(0, r.int(1, 2));
    for (const [k, name, where] of opts) { put(r.pick(p[k]), roomOf(where, 'kitchen'), name); if (k === 'washer') put(r.pick(p.dryer), roomOf(where, 'kitchen'), 'Dryer'); }
  }
  if (has('robot')) put(r.pick(p.robot), roomOf('living'), r.pick(['Robot vacuum', 'Vacuum', 'Dusty']));
  if (has('small')) { if (owner && r.chance(0.5)) { const rm = r.pick(roomsOf('bed', 'living')); put(r.pick(p.fan), rm, short(rm) + ' ceiling fan'); } else put(r.pick(p.purifier), roomOf('bed', 'living'), 'Air purifier'); }
  if (has('extras')) {
    const opts = [['feeder', 'Pet feeder', 'kitchen'], ['button', 'Bedside button', 'bed']];
    if (owner) opts.push(['meter', 'Energy meter', 'utility']);
    if (has('leak')) opts.push(['valve', 'Main water valve', 'utility']);
    if (has('contact')) opts.push(['siren', 'Siren', 'entry']);
    const [k, name, where] = r.pick(opts);
    const dev = put(r.pick(p[k]), roomOf(where, 'kitchen', 'living'), name);
    if (k === 'meter') dev.features.powerMeter = r.int(400, 2400);
  }
  if (!d.devices.length) put(r.pick(p.bulb), d.rooms[0], 'Lamp');
  if (d.devices.some(x => home.hubBound(x.protocol))) {
    const hub = home.newHub(key + '-hub', r.pick(p.hub), r.pick(['Home hub', 'Hub', short(roomOf('office', 'living')) + ' hub']), roomOf('office', 'living'), d.location.created_at);
    d.hubs.push(hub);
    for (const x of d.devices) if (home.hubBound(x.protocol)) x.hub_id = hub.hub_id;
  }
}

// ---------- automations
function automate(d, h, r, key) {
  const of = t => d.devices.filter(x => x.type === t);
  const lights = of('light'), locks = of('lock'), th = of('thermostat')[0], plugs = of('switch').filter(x => !x.high_load), contact = of('contact')[0], motion = of('motion')[0], leak = of('leak')[0];
  const garage = of('garage')[0], blinds = of('blind'), speaker = of('speaker').find(x => x.capabilities.includes('audioNotification')), cams = of('camera').filter(x => !/doorbell|driveway|yard|patio|deck/i.test(x.name));
  const tv = d.devices.find(x => x.product_category === 'tvs'), robot = d.devices.find(x => x.product_category === 'cleaning');
  const act = (x, command, args = {}) => ({kind: 'device', device_id: x.device_id, command, args});
  const feat = (x, feature, value) => act(x, 'set_feature', {feature, value});
  const base = () => ({created_by: 'owner', created_by_person_id: d.owner_person_id, last_edited_by: 'owner', run_as: 'owner', deleted: false});
  const scene = (name, icon, actions) => { if (!actions.length) return null; const s = {scene_id: key + '-s' + (d.scenes.length + 1), name, ...base(), actions, icon}; d.scenes.push(s); return s; };
  const routine = (name, trigger, actions, conditions = [], icon = 'home') => { if (!actions.length) return; d.routines.push({routine_id: key + '-r' + (d.routines.length + 1), name, enabled: !r.chance(0.08), ...base(), trigger, conditions, actions, catch_up_minutes: 15, icon}); };
  const budget = h.tech > 1.5 ? 5 : h.tech > 1 ? 3 : r.int(1, 2);
  const off = [...lights, ...plugs].map(x => act(x, 'turn_off'));
  const secure = [...locks.map(x => act(x, 'lock')), ...(garage ? [act(garage, 'close')] : [])];
  const night = scene(r.pick(['Good night', 'Goodnight', 'Bedtime']), 'moon', [...off, ...secure, ...blinds.map(x => act(x, 'close')), ...(tv ? [feat(tv, 'switch', 'off')] : [])]);
  const away = r.chance(0.7) ? scene(r.pick(['Goodbye', 'Leaving home', "I'm leaving"]), 'away', [...off, ...secure, ...cams.map(x => act(x, 'set_privacy', {privacy: 'privacy_off'})), {kind: 'set_mode', mode: 'away'}]) : null;
  if (lights.length && r.chance(0.6)) scene(r.pick(['Good morning', 'Wake up']), 'sun', [act(lights[0], 'set_brightness', {brightness: r.pick([40, 60, 80])}), ...blinds.map(x => act(x, 'open'))]);
  if (lights.length && tv && r.chance(0.6)) scene('Movie night', 'movie', [...lights.slice(0, 3).map(x => act(x, 'set_brightness', {brightness: r.pick([10, 15, 20])})), feat(tv, 'switch', 'on'), ...blinds.map(x => act(x, 'close'))]);
  if (away && r.chance(0.5)) scene(r.pick(["I'm back", 'Welcome home']), 'home', [{kind: 'set_mode', mode: 'home'}, ...(lights[0] ? [act(lights[0], 'turn_on')] : [])]);

  const wake = /older|retired/.test(h.kind) ? r.int(360, 420) : /studio|roommates/.test(h.kind) ? r.int(450, 540) : r.int(375, 450);
  const bed = /older|retired/.test(h.kind) ? r.int(1260, 1320) : r.int(1320, 1410);
  const q = m => clock(Math.round(m / 15) * 15 % 1440);
  const weekdays = {kind: 'days', days: ['MO', 'TU', 'WE', 'TH', 'FR']};
  const ideas = [];
  if (lights.length) ideas.push(() => routine('Lights on at sunset', {kind: 'sunset', ...(r.chance(0.5) ? {offset_minutes: r.pick([-30, -15, 15])} : {})}, lights.slice(0, 2).map(x => act(x, 'turn_on')), r.chance(0.4) ? [{kind: 'home_mode', mode: 'home'}] : [], 'sun'));
  if (night) ideas.push(() => routine('Nightly shutdown', {kind: 'clock', time: q(bed)}, [{kind: 'run_scene', scene_id: night.scene_id}, {kind: 'set_mode', mode: 'night'}], [], 'moon'));
  if (th) ideas.push(() => routine('Morning warm-up', {kind: 'clock', time: q(wake - 30)}, [act(th, 'set_setpoint', {setpoint: r.int(68, 71)})], [weekdays], 'thermo'));
  if (th && !/older|retired/.test(h.kind)) ideas.push(() => routine('Save energy while out', {kind: 'mode_changed', mode: 'away'}, [act(th, 'set_setpoint', {setpoint: 64})], [], 'leaf'));
  if (locks.length) ideas.push(() => routine('Lock up at night', {kind: 'clock', time: q(bed - 30)}, locks.map(x => act(x, 'lock')), [], 'lock'));
  if (motion && lights.length) ideas.push(() => routine('Night path light', {kind: 'sensor', device_id: motion.device_id, state: 'detected'}, [act(lights[0], 'set_brightness', {brightness: 20})], [{kind: 'time_window', start: '23:00', end: '06:00'}], 'light'));
  if (contact) ideas.push(() => routine(contact.name.replace(/ sensor$/, '') + ' opened while away', {kind: 'sensor', device_id: contact.device_id, state: 'open'}, [{kind: 'notify', text: contact.name.replace(/ sensor$/, '') + ' was opened while nobody is home.'}], [{kind: 'home_mode', mode: 'away'}], 'shield'));
  if ((contact || motion) && r.chance(0.7)) ideas.push(() => routine('Arm when leaving', {kind: 'mode_changed', mode: 'away'}, [{kind: 'set_security', security: 'away'}], [], 'shield'));
  if (leak) { const v = d.devices.find(x => x.capabilities.includes('valve')); ideas.push(() => routine('Leak response', {kind: 'sensor', device_id: leak.device_id, state: 'wet'}, [...(v ? [feat(v, 'valve', 'closed')] : []), {kind: 'notify', text: 'Water detected near the ' + leak.name.toLowerCase() + '.'}], [], 'drop')); }
  if (garage) ideas.push(() => routine('Close garage at night', {kind: 'clock', time: '22:00'}, [act(garage, 'close')], [], 'garage'));
  if (blinds.length) ideas.push(() => routine('Open shades in the morning', {kind: 'sunrise', offset_minutes: 30}, blinds.map(x => act(x, 'open')), [], 'blind'));
  if (plugs.length) { const c = plugs.find(x => /Coffee|Kettle/.test(x.name)); if (c) ideas.push(() => routine(c.name + ' on weekdays', {kind: 'clock', time: q(wake - 15)}, [act(c, 'turn_on')], [weekdays], 'coffee')); const o = plugs.find(x => /Porch|Patio|Garden|Holiday/.test(x.name)); if (o) ideas.push(() => routine(o.name + ' at dusk', {kind: 'sunset'}, [act(o, 'turn_on')], [], 'light')); }
  if (speaker && /family|parent/.test(h.kind)) ideas.push(() => routine('School reminder', {kind: 'clock', time: '07:40'}, [act(speaker, 'announce', {text: 'Ten minutes until we leave for school.'})], [weekdays], 'bell'));
  if (speaker && /older|retired/.test(h.kind)) ideas.push(() => routine('Medication reminder', {kind: 'clock', time: '09:00'}, [act(speaker, 'announce', {text: 'Time for your morning medication.'})], [], 'bell'));
  if (robot) ideas.push(() => routine('Vacuum on weekdays', {kind: 'clock', time: '10:30'}, [feat(robot, 'robotCleanerMovement', 'cleaning')], [weekdays], 'home'));
  if (lights.length || locks.length) ideas.push(() => routine('Welcome ' + d.members[0].name.split(' ')[0], {kind: 'member_arrives', person_id: d.owner_person_id}, [{kind: 'set_mode', mode: 'home'}, ...(lights[0] ? [act(lights[0], 'turn_on')] : [])], [{kind: 'time_window', start: '16:00', end: '23:30'}], 'home'));
  if (cams.length) ideas.push(() => routine('Cameras on when away', {kind: 'mode_changed', mode: 'away'}, cams.map(x => act(x, 'set_privacy', {privacy: 'privacy_off'})), [], 'camera'));
  if (away && !/older|retired/.test(h.kind)) ideas.push(() => routine('Weekday departure', {kind: 'member_leaves', person_id: d.owner_person_id}, [{kind: 'run_scene', scene_id: away.scene_id}], [weekdays], 'away'));
  for (const idea of r.some(ideas, budget)) idea();
  return {wake, bed};
}

// ---------- history
function history(d, h, r, key, rhythm, perMonth) {
  const people = d.members.filter(m => ['owner', 'adult', 'child'].includes(m.role));
  const of = t => d.devices.filter(x => x.type === t);
  let n = 0;
  const row = (when, actor, dev, command, summary, before, after, cause) => {
    d.activity.push({activity_id: key + '-a' + (++n), at: when, actor_kind: actor[0], actor_id: actor[1], caller_role: null, cause: cause || {manual: 'event', assistant: 'direct_command', routine: 'routine', guest_code: 'guest_code', member: 'event'}[actor[0]], request_id: null, event_id: null, device_id: dev ? dev.device_id : null, command, summary, before: before || null, after: after || null});
  };
  const who = () => r.chance(0.2) ? ['assistant', 'assistant'] : ['manual', r.pick(people).person_id];
  const cmd = (dev, when, command, args = {}, actor = who()) => { const b = project(dev); COMMANDS[dev.type][command](dev, args, when, d); row(when, actor, dev, command, dev.name + ' ' + command.replace(/_/g, ' '), b, project(dev)); };
  const sense = (dev, when, state) => { const b = project(dev); if (dev.type === 'temperature') dev.sensor_value = state; else dev.sensor = state; row(when, ['manual', 'sensor'], dev, 'sensor_change', dev.name + ' ' + dev.sensor, b, project(dev)); };
  const feat = (dev, when, f, v) => { if (!dev.capabilities.includes(f)) return; dev.features[f] = v; row(when, who(), dev, 'set_feature', dev.name + ': ' + features.spec(f).label + ' ' + v); };
  const setMode = (when, mode) => { if (d.home_mode === mode) return; const b = d.home_mode; d.home_mode = mode; row(when, ['member', d.owner_person_id], null, 'set_mode', 'Mode ' + b + ' to ' + mode, {home_mode: b, assistant_carried_modes: []}, {home_mode: mode, assistant_carried_modes: []}); };
  let mon = 0, al = 0, use = 0;
  const sec = (when, state) => { if (d.monitor.state === state) return; d.monitor.state = state; d.monitor.changed_at = when; d.monitor.history.push({entry_id: key + '-m' + (++mon), at: when, kind: 'state', state, summary: {disarmed: 'Disarmed', stay: 'Armed (stay)', away: 'Armed (away)'}[state], device_id: null, alert_id: null}); };
  const alert = (when, kind, dev, summary, monKind) => {
    const id = key + '-al' + (++al);
    d.alerts.push({alert_id: id, kind, device_id: dev.device_id, created_at: when, source_key: null, acknowledged_at: time.formatInstant(OFFSET, Date.parse(when) + r.int(3, 40) * 60000), snooze_until: null, summary});
    if (monKind) { d.monitor.history.push({entry_id: key + '-m' + (++mon), at: when, kind: monKind, state: d.monitor.state, summary, device_id: dev.device_id, alert_id: id}); d.monitor.history.push({entry_id: key + '-m' + (++mon), at: d.alerts[d.alerts.length - 1].acknowledged_at, kind: 'dismissed', state: d.monitor.state, summary: 'Alarm dismissed', device_id: null, alert_id: null}); }
  };
  const guards = of('contact').concat(of('motion'));
  const usesMonitor = guards.length && r.chance(0.75);
  const final = new Map(d.devices.map(x => [x.device_id, {...x}]));

  const events = [];
  const add = (list, w, fn) => { if (list.length) for (let i = 0; i < w; i++) events.push(ctx => fn(r.pick(list), ctx)); };
  add(of('light'), 5, (x, c) => { const on = c.evening; cmd(x, at(c.date, on), 'set_brightness', {brightness: r.pick([30, 45, 60, 75, 80, 100])}); cmd(x, at(c.date, Math.max(on + 30, rhythm.bed + r.int(-40, 20))), 'turn_off'); });
  add(of('switch'), 3, (x, c) => { const morning = /Coffee|Kettle/.test(x.name); const on = morning ? rhythm.wake + r.int(-10, 30) : c.evening; cmd(x, at(c.date, on), 'turn_on'); cmd(x, at(c.date, on + (morning ? r.int(8, 25) : r.int(60, 240))), 'turn_off'); });
  add(of('thermostat'), 3, (x, c) => { const mode = c.month >= 5 && c.month <= 9 ? 'cool' : 'heat'; const w = rhythm.wake + r.int(0, 60); if (x.thermo_mode !== mode) cmd(x, at(c.date, w), 'set_mode', {mode}); cmd(x, at(c.date, w + 1), 'set_setpoint', {setpoint: mode === 'cool' ? r.int(72, 77) : r.int(65, 71)}); });
  add(of('lock'), 4, (x, c) => {
    const codes = d.access_codes.filter(k => k.locks.includes(x.device_id) && k.created_at < c.date && k.schedule.kind !== 'window' && (k.schedule.kind === 'always' || k.schedule.days.includes(c.wd)));
    if (codes.length && r.chance(0.5)) {
      const k = r.pick(codes); const m = k.schedule.kind === 'always' ? r.int(600, 1100) : time.clockMinutes(k.schedule.start_time) + r.int(5, 60);
      d.code_uses.push({use_id: key + '-u' + (++use), at: at(c.date, m), lock_device_id: x.device_id, code_id: k.code_id, holder_name: k.holder_name, outcome: 'unlocked', reason: null});
      const b = project(x); COMMANDS.lock.unlock(x, {}, at(c.date, m)); row(at(c.date, m), ['guest_code', k.code_id], x, 'unlock', 'Code for ' + k.holder_name + ' unlocked ' + x.name, b, project(x));
      cmd(x, at(c.date, m + (x.auto_relock_minutes || 3)), 'lock', {}, x.auto_relock_minutes ? ['routine', 'auto-relock'] : who());
      return;
    }
    const m = r.chance(0.5) ? rhythm.wake + r.int(40, 120) : r.int(960, 1140);
    cmd(x, at(c.date, m), 'unlock'); cmd(x, at(c.date, m + (x.auto_relock_minutes || r.int(1, 8))), 'lock', {}, x.auto_relock_minutes ? ['routine', 'auto-relock'] : who());
  });
  add(of('garage'), 3, (x, c) => { const m = r.chance(0.5) ? rhythm.wake + r.int(45, 100) : r.int(1000, 1120); cmd(x, at(c.date, m), 'open'); cmd(x, at(c.date, m + r.int(2, 12)), 'close'); });
  add(of('blind'), 2, (x, c) => { cmd(x, at(c.date, rhythm.wake + r.int(0, 40)), 'set_position', {position: r.pick([60, 80, 100])}); cmd(x, at(c.date, c.evening), 'close'); });
  add(of('speaker'), 2, (x, c) => cmd(x, at(c.date, r.int(rhythm.wake, 1250)), 'set_volume', {volume: r.int(12, 45)}));
  add(of('contact'), 3, (x, c) => { const m = r.int(rhythm.wake + 20, 1200); sense(x, at(c.date, m), 'open'); sense(x, at(c.date, m + r.int(1, 6)), 'closed'); });
  add(of('motion'), 2, (x, c) => { const m = r.int(rhythm.wake, 1300); sense(x, at(c.date, m), 'detected'); sense(x, at(c.date, m + r.int(1, 5)), 'clear'); });
  add(of('temperature'), 2, (x, c) => { const f = final.get(x.device_id).sensor_value; sense(x, at(c.date, r.int(400, 1200)), f + (c.month >= 6 && c.month <= 8 ? 2 : 0) + r.int(-2, 2) / 2); });
  add(of('camera').filter(x => !/doorbell|driveway|yard|patio|deck/i.test(x.name)), 1, (x, c) => { const m = r.int(480, 600); const was = x.privacy; cmd(x, at(c.date, m), 'set_privacy', {privacy: was === 'privacy_on' ? 'privacy_off' : 'privacy_on'}); cmd(x, at(c.date, m + r.int(300, 540)), 'set_privacy', {privacy: was}); });
  add(of('camera').filter(x => /doorbell|driveway|yard|patio|deck/i.test(x.name)), 2, (x, c) => row(at(c.date, r.int(540, 1200)), ['manual', 'sensor'], x, 'motion_detected', x.name + ' detected motion'));
  add(of('appliance'), 3, (x, c) => {
    const m = r.int(600, 1200), cat = x.product_category;
    if (cat === 'tvs') { feat(x, at(c.date, c.evening + 30), 'switch', 'on'); feat(x, at(c.date, c.evening + 30 + r.int(60, 150)), 'switch', 'off'); }
    else if (cat === 'laundry') { const f = x.capabilities.find(k => /OperatingState/.test(k)); feat(x, at(c.date, m), f, 'run'); feat(x, at(c.date, m + 55), f, 'stop'); }
    else if (x.capabilities.includes('dishwasherOperatingState')) { feat(x, at(c.date, 1200), 'dishwasherOperatingState', 'run'); feat(x, at(c.date, 1320), 'dishwasherOperatingState', 'stop'); }
    else if (cat === 'cleaning') { feat(x, at(c.date, 630), 'robotCleanerMovement', 'cleaning'); feat(x, at(c.date, 700), 'robotCleanerMovement', 'homing'); }
    else if (x.capabilities.includes('switch') && !x.capabilities.includes('refrigeration')) { feat(x, at(c.date, m), 'switch', 'on'); feat(x, at(c.date, m + 120), 'switch', 'off'); }
    else if (x.capabilities.includes('feederOperatingState')) { feat(x, at(c.date, 450), 'feederOperatingState', 'feeding'); feat(x, at(c.date, 451), 'feederOperatingState', 'idle'); }
    else if (x.capabilities.includes('refrigeration')) feat(x, at(c.date, m), 'refrigeration', x.features.refrigeration === 'on' ? 'off' : 'on');
    else row(at(c.date, m), ['manual', 'sensor'], x, 'status_check', x.name + ' checked in');
  });
  if (!events.length) add(d.devices, 1, (x, c) => row(at(c.date, r.int(500, 1200)), ['manual', 'sensor'], x, 'status_check', x.name + ' checked in'));

  const tripStart = r.int(150, 230), tripLen = r.int(4, 10);
  const leakDay = of('leak').length && r.chance(0.5) ? r.int(60, 700) : -1;
  const falseAlarm = usesMonitor && r.chance(0.4) ? r.int(60, 700) : -1;
  const days = new Set([0, 729]);
  for (let m = 0; m < 24; m++) { const first = Math.round((Date.UTC(2025, m, 1) - Date.UTC(2025, 0, 1)) / 86400000); for (let i = 0; i < perMonth; i++) days.add(first + Math.floor((i + r.next()) * (28 / perMonth))); }
  for (const t of [tripStart, tripStart + 365]) { days.add(t); days.add(t + tripLen); }
  if (leakDay > 0) days.add(leakDay);
  if (falseAlarm > 0) days.add(falseAlarm);
  for (const i of [...days].sort((a, b) => a - b)) {
    if (i > 729) continue;
    const date = day(i), month = Number(date.slice(5, 7));
    const sunset = Math.round(1080 + 120 * Math.sin(((i % 365) - 80) / 365 * 2 * Math.PI));
    const c = {date, month, wd: time.weekday(OFFSET, Date.parse(at(date, 720))), evening: Math.min(1260, Math.max(sunset, 1020) + r.int(-20, 60))};
    const t = i >= 365 ? tripStart + 365 : tripStart;
    const custom = d.modes.find(m => m.mode_id === 'vacation');
    if (i === t) { setMode(at(date, 540), custom ? 'vacation' : 'away'); if (usesMonitor) sec(at(date, 541), 'away'); if (i !== 0) continue; }
    if (i === t + tripLen) { if (usesMonitor) sec(at(date, 1000), 'disarmed'); setMode(at(date, 1001), 'home'); continue; }
    if (i === leakDay) { const x = of('leak')[0]; sense(x, at(date, 610), 'wet'); alert(at(date, 610), 'leak', x, 'Moisture detected: ' + x.name, 'leak'); sense(x, at(date, 655), 'dry'); continue; }
    if (i === falseAlarm) { const x = guards[0]; sec(at(date, 560), 'away'); sense(x, at(date, 700), x.type === 'contact' ? 'open' : 'detected'); alert(at(date, 700), 'intrusion', x, 'Intrusion detected: ' + x.name + (x.type === 'contact' ? ' opened' : ' detected motion'), 'intrusion'); sense(x, at(date, 703), x.type === 'contact' ? 'closed' : 'clear'); sec(at(date, 760), 'disarmed'); continue; }
    if (i > t && i < t + tripLen) continue;
    if (usesMonitor && i < 729 && r.chance(0.15)) { sec(at(date, 500), 'away'); sec(at(date, 1010), 'disarmed'); }
    if (i === 729) {
      // The current evening.
      const x = of('light')[0];
      if (x && r.chance(0.7)) cmd(x, at(date, r.int(1000, 1100)), 'set_brightness', {brightness: r.pick([50, 70, 80, 100])});
      const y = of('contact')[0] || of('lock')[0] || of('thermostat')[0] || of('speaker')[0];
      if (y && y.type === 'contact') { sense(y, at(date, 1050), 'open'); sense(y, at(date, 1052), 'closed'); }
      else if (y && y.type === 'lock') { cmd(y, at(date, 1040), 'unlock'); cmd(y, at(date, 1045), 'lock'); }
      else if (y && y.type === 'thermostat') { if (y.thermo_mode !== 'heat') cmd(y, at(date, 420), 'set_mode', {mode: 'heat'}); cmd(y, at(date, 421), 'set_setpoint', {setpoint: r.int(67, 71)}); }
      else if (y) cmd(y, at(date, 1100), 'set_volume', {volume: r.int(15, 35)});
      else if (!x) row(at(date, 1080), ['manual', 'sensor'], d.devices[0], 'status_check', d.devices[0].name + ' checked in');
      continue;
    }
    r.pick(events)(c);
    if (r.chance(0.12)) { setMode(at(date, 505), 'away'); setMode(at(date, 1030), 'home'); }
  }
  for (const x of of('thermostat')) { if (x.thermo_mode !== 'heat') { cmd(x, at('2026-12-31', 1250), 'set_mode', {mode: 'heat'}); cmd(x, at('2026-12-31', 1251), 'set_setpoint', {setpoint: 68}); } x.current_temperature = x.setpoint + r.int(-1, 0); }
  if (d.home_mode !== 'home') setMode(at('2026-12-31', 1260), 'home');
  d.activity.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  d.monitor.history.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (const x of of('switch')) { let wh = 0; for (const e of x.energy) wh += x.rated_watts * ((Date.parse(e.to) - Date.parse(e.from)) / 3600000); x.energy_kwh_closed = Math.round(wh) / 1000; }
  d.counters.activity = n + 1; d.counters.alert = al + 1; d.counters.code_use = use + 1;
  if (d.activity.length) d.location.modified_at = d.activity[d.activity.length - 1].at;
}

function household(h) {
  const r = rng(SEED + h.index * 7919);
  const key = 'h' + String(h.index + 1).padStart(3, '0');
  const [last, names] = FAMILIES[h.index % FAMILIES.length];
  const shift = h.index >= FAMILIES.length ? 2 : 0;
  const flip = r.chance(0.5) ? 1 : 0;
  const firsts = [0, 1, 2, 3, 4, 5].map(i => names[((shift + i) % 6) ^ flip]);
  const old = /older-alone|retired/.test(h.kind);
  const older = i => OLDER[((h.index * 2 + i) % OLDER.length & ~1) + ((i + flip) % 2)];
  const people = [];
  const person = (first, role, surname = last) => { const m = {person_id: key + '-p' + (people.length + 1), name: first + ' ' + surname, role, presence: r.chance(0.85) ? 'home' : 'away', quiet_hours: null}; people.push(m); return m; };
  const other = () => FAMILIES[(h.index * 13 + people.length * 7 + 5) % FAMILIES.length];
  const kids = [];
  const kid = () => { let k; do k = r.pick(KIDS); while (kids.includes(k) || people.some(p => p.name.startsWith(k + ' '))); kids.push(k); person(k, 'child'); };
  person(old ? older(0) : firsts[0], 'owner');
  const partner = () => person(old ? older(1) : firsts[1], 'adult', r.chance(0.25) && !old ? other()[0] : last);
  switch (h.kind) {
    case 'roommates': while (people.length < h.size) { const o = other(); person(r.pick(o[1]), 'adult', o[0]); } break;
    case 'single-parent': while (people.length < h.size) kid(); break;
    case 'older-parent-at-home': if (h.size === 4) partner(); person(older(0) === firsts[0] ? 'Edith' : older(0), 'adult'); while (people.length < h.size) kid(); break;
    case 'multigenerational': partner(); person(older(0), 'adult'); if (h.size >= 6) person(older(1), 'adult'); while (people.length < h.size) kid(); break;
    default: if (h.size >= 2) partner(); while (people.length < h.size) kid();
  }
  const owner = people[0];
  const creds = accounts.credentials(key, owner.name);
  owner.email = creds.email;
  for (const p of people) if (p.role === 'adult') p.email = p.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com';
  const members = people.slice();
  if (old) members.push({person_id: key + '-g1', name: firsts[2] + ' ' + last, role: 'guest', presence: 'away', quiet_hours: null, email: (firsts[2] + '.' + last).toLowerCase() + '@example.net'});
  members.push({person_id: 'assistant', name: 'Household assistant', role: 'assistant', presence: 'home', quiet_hours: null});
  const city = r.pick(CITIES);
  const created = at('2025-01-01', r.int(0, 300));
  const homeName = h.kind === 'two-homes' ? r.pick(['Home', city[0] + ' house', 'Main house']) : r.pick(['My home', last + ' home', last + ' residence', 'Home', owner.name.split(' ')[0] + "'s place", last + (h.dwelling === 'house' ? ' house' : ' apartment')]);
  const d = shell(h.kind === 'studio' && /residence|house/.test(homeName) ? 'My place' : homeName, owner.person_id, members, created, city, r);
  d.profile = DESCRIBE[h.kind] + ' in ' + city[0] + '.';
  if (old) d.quiet_hours = {start: '21:00', end: '06:30'};
  d.rooms = layout(h, r, kids).map((x, i) => ({room_id: key + '-rm' + (i + 1), ...x, created_at: created, modified_at: created}));
  furnish(d, h, r, key);
  const custom = [];
  if (r.chance(0.35) || h.kind === 'two-homes') custom.push(['vacation', 'Vacation']);
  if (/couple|solo/.test(h.kind) && r.chance(0.35)) custom.push(['work', 'Working from home']);
  if (/family|parent/.test(h.kind) && r.chance(0.3)) custom.push(h.kind === 'young-family' ? ['nap', 'Nap time'] : ['guests', 'Guests']);
  if (/studio|roommates/.test(h.kind) && r.chance(0.3)) custom.push(r.pick([['focus', 'Focus'], ['party', 'Party'], ['gaming', 'Gaming']]));
  for (const [mode_id, label] of custom) d.modes.push({mode_id, label});

  const lock = d.devices.find(x => x.type === 'lock' && x.capabilities.includes('lockCodes'));
  if (lock) {
    const fitting = GUESTS.filter(g => (/Nanny|Babysitter|Piano|Tutor/.test(g[0]) ? kids.length > 0 : /aide|therapist/.test(g[0]) ? /older|retired|multigen/.test(h.kind) : /Gardener/.test(g[0]) ? h.dwelling === 'house' : true));
    r.some(fitting, r.int(1, 3)).forEach(([label, days, s, e], i) => {
      const o = FAMILIES[(h.index + 17 + i * 11) % FAMILIES.length];
      const holder = label === 'Grandma' ? older(0) + ' ' + last : r.pick(o[1]) + ' ' + o[0];
      d.access_codes.push({code_id: key + '-c' + (i + 1), name: label, holder_name: holder, holder_person_id: null, digits: String(r.int(100000, 999999)), schedule: days ? {kind: 'recurring', days, start_time: s, end_time: e} : {kind: 'always'}, locks: [lock.device_id], revoked: false, approval: 'approved', pending_confirmation_id: null, created_at: at(day(r.int(2, 300)), 600)});
    });
    if (r.chance(0.4)) {
      const o = other(); const start = r.chance(0.5) ? day(r.int(400, 700)) : '2027-01-0' + r.int(2, 8);
      d.access_codes.push({code_id: key + '-c9', name: r.pick(['Plumber visit', 'Weekend guest', 'Electrician', 'House sitter']), holder_name: r.pick(o[1]) + ' ' + o[0], holder_person_id: null, digits: String(r.int(100000, 999999)), schedule: {kind: 'window', start: at(start, 540), end: at(start, 1020)}, locks: [lock.device_id], revoked: false, approval: 'approved', pending_confirmation_id: null, created_at: start > '2027' ? at('2026-12-28', 700) : at(start, 480)});
    }
  }
  const rhythm = automate(d, h, r, key);
  const lights = d.devices.filter(x => x.type === 'light');
  if (lights.length >= 3 && r.chance(0.6)) d.groups.push({group_id: key + '-grp1', name: r.pick(['All lights', 'Evening lights', 'Main lights']), room_id: null, device_ids: lights.map(x => x.device_id), created_at: at(day(r.int(5, 200)), 800)});
  const rank = {lock: 0, thermostat: 1, light: 2, garage: 3, camera: 4, switch: 5, speaker: 6};
  d.favorites = d.devices.slice().sort((a, b) => (rank[a.type] ?? 9) - (rank[b.type] ?? 9)).slice(0, Math.min(d.devices.length, r.int(2, 5))).map(x => x.device_id);
  if (r.chance(0.15)) { const o = other(); const nm = r.pick(o[1]) + ' ' + o[0]; d.invitations.push({invitation_id: key + '-inv1', email: nm.toLowerCase().replace(' ', '.') + '@example.org', name: nm, role: r.pick(['adult', 'guest']), status: 'pending', created_at: at(day(r.int(700, 728)), 900), resolved_at: null}); }
  history(d, h, r, key, rhythm, 3);
  for (const rm of d.rooms) delete rm.kind;
  // Drop rooms nothing was put in, keeping at least the main ones.
  d.rooms = d.rooms.filter((rm, i) => i < 2 || d.devices.some(x => x.room_id === rm.room_id) || d.hubs.some(x => x.room_id === rm.room_id) || r.chance(0.3));

  const homes = [{home_id: key, ...d}];
  if (h.kind === 'two-homes') {
    const g = r.pick(GETAWAYS); const k2 = key + 'b';
    const second = shell(g[0], owner.person_id, members.filter(m => m.role !== 'child').map(m => ({...m, presence: m.role === 'assistant' ? 'home' : 'away'})), created, g.slice(1), r);
    second.profile = 'Second location in ' + g[1] + '.';
    second.rooms = [['Great room', 'living'], ['Kitchen', 'kitchen'], ['Entry', 'entry'], ['Bedroom', 'bed'], ['Utility room', 'utility']].map(([name, kind], i) => ({room_id: k2 + '-rm' + (i + 1), name, kind, floor: 'main', created_at: created, modified_at: created}));
    const h2 = {...h, kind: 'two-homes', dwelling: 'house', tech: 1, has: new Set(['thermostat', 'lock', 'leak', r.pick(['camera', 'doorbell']), 'contact', ...(r.chance(0.5) ? ['light'] : [])])};
    furnish(second, h2, r, k2);
    const l2 = second.devices.find(x => x.type === 'lock');
    const o = other();
    second.access_codes.push({code_id: k2 + '-c1', name: /Rental/.test(g[0]) ? 'Turnover cleaner' : 'Caretaker', holder_name: r.pick(o[1]) + ' ' + o[0], holder_person_id: null, digits: String(r.int(100000, 999999)), schedule: {kind: 'recurring', days: ['FR', 'SU'], start_time: '10:00', end_time: '15:00'}, locks: [l2.device_id], revoked: false, approval: 'approved', pending_confirmation_id: null, created_at: at(day(10), 600)});
    second.modes.push({mode_id: 'vacation', label: 'Occupied'});
    const rh = automate(second, h2, r, k2);
    second.favorites = second.devices.slice(0, 3).map(x => x.device_id);
    history(second, h2, r, k2, rh, 1);
    for (const rm of second.rooms) delete rm.kind;
    second.rooms = second.rooms.filter(rm => second.devices.some(x => x.room_id === rm.room_id) || second.hubs.some(x => x.room_id === rm.room_id));
    // A second home sits empty most of the year.
    const lastAt = at('2026-12-31', 1270);
    second.activity.push({activity_id: k2 + '-a999', at: lastAt, actor_kind: 'member', actor_id: owner.person_id, caller_role: null, cause: 'event', request_id: null, event_id: null, device_id: null, command: 'set_mode', summary: 'Mode home to away', before: {home_mode: 'home', assistant_carried_modes: []}, after: {home_mode: 'away', assistant_carried_modes: []}});
    second.home_mode = 'away';
    Object.assign(second.monitor, {state: 'away', changed_at: lastAt});
    second.monitor.history.push({entry_id: k2 + '-m999', at: lastAt, kind: 'state', state: 'away', summary: 'Armed (away)', device_id: null, alert_id: null});
    homes.push({home_id: k2, ...second});
  }
  return {key, h, city: city[0], homes, user: accounts.user(key, owner.name, homes.map(x => x.home_id), 'owner', created), creds};
}

function binding(accountId, ownerId, people) {
  const seen = new Map();
  for (const p of people) if (p.role !== 'assistant') seen.set(p.person_id, {person_id: p.person_id, name: p.name});
  return {people: [...seen.values()], accounts: [{app_id: 'brightwire-home', account_id: accountId, owner_person_id: ownerId}], objects: {'brightwire-home': [accountId]}};
}

function generate(sunTable, snapshots) {
  const all = plan().map(household);
  const dir = path.join(root, 'fixtures/households');
  fs.mkdirSync(dir, {recursive: true});
  const index = [];
  for (let f = 0; f * PER_FILE < all.length; f++) {
    const group = all.slice(f * PER_FILE, (f + 1) * PER_FILE);
    const name = 'households-' + pad(f + 1);
    const [first, ...rest] = group.flatMap(g => g.homes);
    // The model code is read back from the catalog.
    for (const h of [first, ...rest]) { for (const x of h.devices) delete x.model_code; for (const x of h.hubs) x.hardware = x.model; }
    const {home_id, ...top} = first;
    const accountId = 'bw-' + name;
    const seed = {account_id: accountId, ...top, catalog_devices: [], product_functions: [], product_pictures: [], sun_table: sunTable, available_snapshots: snapshots,
      workspace: {primary_home_id: home_id, active_home_id: home_id, session: null, counter: 1, users: group.map(g => g.user), homes: rest}};
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(seed) + '\n');
    fs.writeFileSync(path.join(dir, 'binding-' + name + '.json'), JSON.stringify(binding(accountId, top.owner_person_id, group.flatMap(g => g.homes.flatMap(x => x.members)))) + '\n');
    for (const g of group) index.push({household: g.key, seed: 'fixtures/households/' + name + '.json', kind: g.h.kind, tenure: g.h.tenure, dwelling: g.h.dwelling, residents: g.h.size, city: g.city, description: g.homes[0].profile, owner: g.user.name, email: g.user.email, locations: g.homes.map(x => x.home_id)});
  }
  fs.writeFileSync(path.join(root, 'contribution/households.json'), '[\n' + index.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
  return index;
}

// ---------- the four hand-written fixtures
const LEGACY = {
  'light-living': 'Hue White and Color Ambiance Bulb A19 E26', 'light-hallway': 'Hue White Ambiance Bulb BR30 E26', 'light-primary': 'Hue White Ambiance A19 E26',
  'blind-nursery': 'Eve MotionBlinds for Honeycomb Blinds', 'blind-living': 'SmartWings Motorized Roller Shade',
  'thermo-main': 'ecobee Smart Thermostat Premium', 'thermo-nursery': 'ecobee Smart Thermostat Enhanced',
  'switch-water-heater': 'Aeotec Heavy Duty Smart Switch Gen5', 'lock-front': 'Yale 2nd Generation Assure Keyless Touch Screen Deadbolt',
  'garage-main': 'Meross Smart Garage Door Opener', 'camera-nursery': 'Arlo Essential Indoor Camera 2K Plug-in (3rd Gen)', 'speaker-kitchen': 'Sonos One',
  'contact-front': 'Samsung SmartThings Multipurpose Sensor',
  'light-mom-living': 'Cync Full Color A19', 'light-mom-hall': 'Cync Full Color BR30', 'thermo-mom': 'Honeywell Home T6 Pro Z-Wave', 'lock-mom-front': 'Kwikset SmartCode 914 Deadbolt Door Lock (Z-Wave)',
  'contact-mom-front': 'Aeotec Door/Window Sensor 7 Pro', 'motion-mom-hall': 'Aeotec MultiSensor 7', 'leak-mom-kitchen': 'Aeotec Water Sensor 7 Pro', 'smoke-mom-hall': 'First Alert Smoke Detector and Carbon Monoxide Alarm', 'temp-mom-living': 'Aqara Temperature and Humidity Sensor T1',
  'c-light-kitchen': 'Hue White and Color Ambiance Bulb BR30 E26', 'c-light-living': 'Hue White and Color Ambiance Bulb A19 E26', 'c-light-hall': 'Hue White Ambiance Bulb BR30 E26',
  'c-light-bed-1': 'Hue White Ambiance A19 E26', 'c-light-bed-2': 'Hue White and Color Ambiance Bulb A19 E26', 'c-light-office': 'Hue White Ambiance A19 E26',
  'c-blind-living': 'Lutron Serena Roller Shade', 'c-blind-bed-1': 'Lutron Serena Cellular Shade', 'c-thermo-main': 'Sensi Touch 2', 'c-thermo-bed': 'Sensi Touch 2',
  'c-switch-porch': 'Enbrighten In-Wall Smart Switch With Energy Monitoring 43078', 'c-switch-pump': 'Aeotec Heavy Duty Smart Switch',
  'c-lock-front': 'Schlage Connect, Z-wave Plus Deadbolt with Alarm', 'c-lock-office': 'Schlage Keypad Lever, Z-wave', 'c-garage': 'Tailwind IQ3 2.0 Garage Door Controller',
  'c-camera-porch': 'Ring Video Doorbell Pro 2', 'c-camera-hall': 'Ring Indoor Cam (2nd Gen)', 'c-speaker': 'Bose SoundTouch 10 Wireless Music System',
  'c-contact-front': 'Ecolink Z-Wave Plus Door & Window Sensor', 'c-motion-hall': 'Ecolink Z-Wave Plus Motion Detector', 'c-leak-kitchen': 'Ecolink Z-Wave Plus Flood & Freeze Sensor', 'c-smoke-hall': 'First Alert SMCO410'
};
const CHEN = {'c-light-kitchen': 'Kitchen lights', 'c-light-living': 'Living room lamp', 'c-light-hall': 'Hallway light', 'c-light-bed-1': 'Bedroom 1 lamp', 'c-light-bed-2': 'Bedroom 2 lamp', 'c-light-office': 'Desk lamp', 'c-blind-living': 'Living room shade', 'c-blind-bed-1': 'Bedroom shade', 'c-thermo-main': 'Main thermostat', 'c-thermo-bed': 'Upstairs thermostat', 'c-switch-porch': 'Porch light', 'c-switch-pump': 'Sump pump', 'c-lock-front': 'Front door', 'c-lock-office': 'Office door', 'c-garage': 'Garage door', 'c-camera-porch': 'Porch doorbell', 'c-camera-hall': 'Hallway camera', 'c-speaker': 'Kitchen speaker', 'c-contact-front': 'Front door sensor', 'c-motion-hall': 'Hallway motion', 'c-leak-kitchen': 'Kitchen leak sensor', 'c-smoke-hall': 'Hallway smoke alarm'};
const CHEN_ROOMS = {kitchen: 'Kitchen', living: 'Living room', hall: 'Hallway', 'bed-1': 'Bedroom 1', 'bed-2': 'Bedroom 2', office: 'Office', garage: 'Garage'};

function rename(d) {
  const map = Object.entries(CHEN).sort((a, b) => b[0].length - a[0].length);
  const fix = s => { for (const [a, b] of map) s = s.split(a).join(b); return s; };
  for (const rm of d.rooms) if (CHEN_ROOMS[rm.name]) rm.name = CHEN_ROOMS[rm.name];
  for (const x of d.devices) if (CHEN[x.name]) x.name = CHEN[x.name];
  for (const e of d.activity) e.summary = fix(e.summary);
  for (const n of d.notices) { n.title = fix(n.title); n.body = fix(n.body); }
  for (const a of d.alerts) a.summary = fix(a.summary);
}

const LEGACY_HOMES = {
  'bw-household-morales': {key: 'morales', name: 'Morales home', hub: 'Aeotec Smart Home Hub', favorites: ['thermo-main', 'light-living', 'blind-living', 'lock-front'], place: [41.9214, -87.6513], profile: 'A couple with a child and a baby in a Chicago house.'},
  'bw-household-ruth': {key: 'adler', name: "Ruth's home", hub: 'SmartThings V3 Hub', favorites: ['lock-mom-front', 'thermo-mom', 'light-mom-living'], place: [42.0464, -87.6947], profile: 'An older adult living alone; her two adult children live elsewhere and check in.'},
  'bw-household-chen': {key: 'chen', name: 'Chen house', hub: 'SmartThings Hub (2018)', favorites: ['c-lock-front', 'c-thermo-main', 'c-light-living', 'c-garage'], place: [41.7508, -88.1535], profile: 'Four adults sharing a house in Naperville.'}
};

function enrich(d, fixture) {
  const cfg = LEGACY_HOMES[d.account_id];
  rename(d);
  d.household_name = cfg.name;
  const created = '2025-01-01T08:00:00-06:00';
  const owner = d.members.find(m => m.role === 'owner');
  const user = accounts.user(cfg.key, owner.name, [d.account_id], fixture === 'task-73' || fixture === 'household-b' ? 'assistant' : 'owner', created);
  owner.email = user.email;
  for (const m of d.members) if (m.role === 'adult') m.email = m.name.toLowerCase().replace(/ /g, '.') + '@example.com';
  for (const rm of d.rooms) Object.assign(rm, {created_at: created, modified_at: created});
  const hub = home.newHub('hub-main', byTitle(cfg.hub), 'Home hub', d.rooms[0], created);
  for (const x of d.devices) {
    const p = byTitle(LEGACY[x.device_id]);
    if (p.device_type !== x.type) throw new Error(x.device_id + ' does not fit ' + p.title);
    home.describeProduct(x, p);
    x.added_at = created;
    if (x.device_id === 'c-camera-porch') x.camera_view = 'frontyard';
    if (home.hubBound(p.protocol)) x.hub_id = hub.hub_id;
  }
  const icons = {'sc-goodnight': 'moon', 'rt-front-0700': 'lock', 'rt-lamps-1900': 'light', 'rt-nursery-blinds': 'blind', 'rt-hana-home': 'home', 'rt-ruth-lights': 'light'};
  for (const a of [...d.scenes, ...d.routines]) if (icons[a.scene_id || a.routine_id]) a.icon = icons[a.scene_id || a.routine_id];
  const hist = [['2026-07-10T09:12:00-06:00', 'away', 'Armed (away)'], ['2026-07-18T17:40:00-06:00', 'disarmed', 'Disarmed'], ['2026-11-14T23:05:00-06:00', 'stay', 'Armed (stay)'], ['2026-11-15T06:50:00-06:00', 'disarmed', 'Disarmed']];
  Object.assign(d, {
    profile: cfg.profile,
    location: {country: 'USA', locale: 'en', latitude: cfg.place[0], longitude: cfg.place[1], radius_m: 250, temperature_scale: 'F', created_at: created, modified_at: d.committed_through},
    modes: [{mode_id: 'away', label: 'Away'}, {mode_id: 'home', label: 'Home'}, {mode_id: 'night', label: 'Night'}],
    favorites: cfg.favorites.slice(), groups: [], hubs: [hub], invitations: [],
    monitor: {state: 'disarmed', changed_at: hist[3][0], history: hist.map(([t, state, summary], i) => ({entry_id: 'mon-h' + (i + 1), at: t, kind: 'state', state, summary, device_id: null, alert_id: null})), settings: {away_sensors: null, stay_sensors: null, leak: true, smoke: true}},
    catalog_devices: [], product_functions: [], product_pictures: [], workspace: {primary_home_id: d.account_id, active_home_id: d.account_id, session: null, counter: 1, users: [user], homes: []}
  });
  return d;
}

module.exports = {generate, enrich, pools, LEGACY, TARGETS, DESCRIBE, LEGACY_HOMES, COUNT, PER_FILE, SEED, CLOCK};
