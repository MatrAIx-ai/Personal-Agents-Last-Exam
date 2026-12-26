'use strict';
// Checks the drafted free text of the evaluation dataset. Every entry of data/text/bank.json is checked against its brief
// in data/text/briefs.json (word range and length, the required facts, no date, time, amount or number outside the facts,
// no unknown person, brand, real place, allergen word or diet claim, plain ASCII text) and against the rest of the bank (no
// sentence or opening shared with another entry, also with numbers, dates and names masked). It reads repository files only
// and makes no network call. The per-kind rules and hints come from data/prompts/drafting/.
//   node scripts/check-text.cjs --check [--bank FILE] [--limit N]   validate a bank against the briefs
//   node scripts/check-text.cjs --reuse [--bank FILE]               repeated-sentence shares (exact, and with numbers, dates and names masked)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const zone = require('../src/zone.cjs');
const {words} = require('./gen/text.cjs');

const ROOT = path.resolve(__dirname, '..');
const BRIEFS = path.join(ROOT, 'data/text/briefs.json'), BANK = path.join(ROOT, 'data/text/bank.json');
const DIR = path.join(ROOT, 'data/prompts/drafting');
const FILES = {kind_rules:'kind-rules.json', hints:'hints.json'};
const has = f => process.argv.includes(f);
const arg = f => {const i = process.argv.indexOf(f); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;};
const list = f => (arg(f) || '').split(',').map(s => s.trim()).filter(Boolean);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));


const prompt = {groups:readJson(path.join(DIR, FILES.kind_rules)).groups, hints:readJson(path.join(DIR, FILES.hints)).hints};
const GROUP_OF = {};
for (const [g, r] of Object.entries(prompt.groups)) for (const k of r.kinds) GROUP_OF[k] = g;

const briefs = readJson(BRIEFS).briefs, byId = new Map(briefs.map(b => [b.brief_id, b]));
const bankFile = arg('--bank') ? path.resolve(arg('--bank')) : BANK;
const bank = readJson(bankFile);
const isDrafted = b => {const e = bank.entries[b.brief_id]; return !!e && e.source === 'drafted' && e.brief_sha256 === b.brief_sha256;};

// ---- rendering: the dates, times and amounts of a brief written out, plus the details the text must keep --------------------
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const WEEKDAY_OF = {mon:'monday', tue:'tuesday', wed:'wednesday', thu:'thursday', fri:'friday', sat:'saturday', sun:'sunday'};
const MODE_TEXT = {in_store:'in store', drive_thru:'drive-thru', curbside:'curbside'};
const longDate = d => zone.longDate(zone.atLocal(d, '12:00'));
const monthDay = d => MONTHS[Number(d.slice(5, 7)) - 1].replace(/^./, x => x.toUpperCase()) + ' ' + Number(d.slice(8, 10)) + ', ' + d.slice(0, 4);
const clock12 = hhmm => {const [h, m] = hhmm.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM');};
const recipes = new Map(briefs.filter(b => b.kind === 'item_description').map(b => [b.facts.name, b.facts.recipe]));

function rendered(b) {
  const f = b.facts, r = {};
  if (b.kind === 'calendar_note') {
    const m = /^open (\d\d:\d\d) to (\d\d:\d\d)$/.exec(f.hours || '');
    Object.assign(r, {date_text:longDate(f.date), hours_text:m ? clock12(m[1]) + ' to ' + clock12(m[2]) : 'closed all day'});
  } else if (b.kind === 'menu_change_note') r.effective_text = longDate(f.effective_on);
  else if (b.kind === 'closure_reason') {
    const h = prompt.hints[b.brief_id], from = zone.parse(f.from), until = zone.parse(f.until);
    if (!h || !h.cause) throw new Error('data/prompts/drafting/hints.json has no cause for ' + b.brief_id);
    Object.assign(r, {cause:h.cause, from_text:longDate(zone.localDate(from)) + ' at ' + zone.clock(from),
      until_text:zone.clock(until) + (zone.localDate(until) === zone.localDate(from) ? '' : ' on ' + longDate(zone.localDate(until)))});
  } else if (b.kind === 'egift_message') r.sign_off = ' - ' + f.from.split(' ')[0];
  else if (b.kind === 'item_description' && f.season) {
    const m = /^(.*) \((\d{4}-\d\d-\d\d) to (\d{4}-\d\d-\d\d)\)$/.exec(f.season);
    r.season_text = m ? m[1] + ', ' + monthDay(m[2]) + ' to ' + monthDay(m[3]) : f.season;
  } else if (b.kind === 'offer_title' || b.kind === 'offer_description') {
    r.valid_until = '11:59 PM on ' + f.ends;
    if (f.starts_on !== f.issued_on) r.starts_text = longDate(f.starts_on);
  } else if (b.kind === 'store_description') r.pickup_modes_text = f.pickup_modes.map(m => MODE_TEXT[m]);
  else if (b.kind === 'report_note' && recipes.has(f.item)) r.item_recipe = recipes.get(f.item);
  return r;
}
function mustState(b, r) {
  const f = b.facts, out = [];
  switch (b.kind) {
    case 'store_description':
      out.push('name: ' + f.name, 'street address: ' + f.address.split(',')[0], 'pickup modes: ' + r.pickup_modes_text.join(', '));
      if (f.curbside_spots > 0) out.push('numbered curbside spots: ' + f.curbside_spots);
      out.push(f.on_arrival ? 'on-arrival orders: paid ahead, started once you check in at the store' : 'no on-arrival orders here (do not mention them)');
      break;
    case 'item_description':
      out.push('recipe: ' + f.recipe.join('; '));
      if (f.served !== 'none') out.push('served: ' + f.served);
      if (f.season) out.push('seasonal: ' + f.season.split(' (')[0]);
      break;
    case 'offer_title':
      out.push('value: ' + f.value);
      if (f.applies_to !== 'any item') out.push('applies to: ' + f.applies_to);
      if (f.store) out.push('store: ' + f.store);
      if (f.hours) out.push('time of day: ' + f.hours);
      break;
    case 'offer_description':
      out.push('value: ' + f.value, 'applies to: ' + (f.kind === 'bonus_points' && f.applies_to === 'any item' ? 'any order' : f.applies_to));
      if (f.sizes) out.push('sizes: ' + f.sizes.join(' or '));
      if (f.store) out.push('store: ' + f.store + ' only');
      if (f.hours) out.push('orders placed from ' + f.hours);
      out.push('activate it in Rewards before checkout');
      if (r.starts_text) out.push('starts: ' + r.starts_text);
      out.push('valid until ' + r.valid_until, 'uses in all: ' + f.uses);
      if (f.per_day) out.push('at most once per day');
      break;
    case 'calendar_note':
      out.push('stores: ' + f.applies_to, 'hours: ' + r.hours_text, 'occasion: ' + f.occasion);
      if (f.reason) out.push('reason: ' + f.reason);
      break;
    case 'menu_change_note': out.push('name: ' + f.name, f.change === 'introduce' ? 'new from that date (in your own words)' : 'no longer offered from that date (in your own words)', 'date: ' + r.effective_text); break;
    case 'closure_reason': out.push('cause: ' + r.cause); break;
    case 'egift_message': out.push('occasion: ' + f.occasion, 'ends with "' + r.sign_off + '"'); break;
    case 'report_note':
      out.push('item: ' + f.item, 'issue: ' + f.issue.replace('_', ' '));
      if (f.for !== 'Maren') out.push('whose it was: ' + f.for);
      break;
  }
  return out;
}

// ---- text forms --------------------------------------------------------------------------------------------------------------
const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const normalize = s => typeof s !== 'string' ? '' : s.replace(/[\u2018\u2019\u201A\u201B\u2032]/g, '\'').replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
  .replace(/\s*[\u2013\u2014\u2015]\s*/g, ' - ').replace(/\u2026/g, '...').replace(/[\u00A0\u2007\u202F]/g, ' ').replace(/\s+/g, ' ').trim();
const sentencesOf = t => t.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => words(s) >= 4);
const exactForm = s => fold(s).replace(/[^a-z0-9$%]+/g, ' ').trim();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAMES = new Set(['small', 'medium', 'large', 'maren', 'maren holt']);
for (const b of briefs) {
  const f = b.facts;
  for (const v of [f.name, f.category, f.store, f.occasion, f.item, f.for, f.from, f.to, f.applies_to !== 'all stores' ? f.applies_to : null]) if (typeof v === 'string' && v) NAMES.add(fold(v));
  if (typeof f.applies_to === 'string') for (const p of f.applies_to.split(' or ')) NAMES.add(fold(p));
  for (const v of [...(f.options || []), ...(f.sizes || [])]) NAMES.add(fold(v));
  if (typeof f.from === 'string') NAMES.add(fold(f.from.split(' ')[0]));
  if (typeof f.address === 'string') for (const p of f.address.split(',')) NAMES.add(fold(p.replace(/^\s*\d+\s*/, '').replace(/\s*CO \d+$/, '')).trim());
}
NAMES.delete('any item');
const NAME_RE = new RegExp('\\b(' + [...NAMES].filter(Boolean).sort((a, b) => b.length - a.length).map(esc).join('|') + ')s?\\b', 'g');
const MONTH_WORD = /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b\.?/g;
const maskForm = s => (' ' + fold(s) + ' ').replace(/\$\s?\d[\d,]*(\.\d+)?/g, ' $ ').replace(/\b\d{1,2}(:\d\d)?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/g, ' T ')
  .replace(NAME_RE, ' N ').replace(MONTH_WORD, ' M ').replace(/\b(mon|tues|wednes|thurs|fri|satur|sun)days?\b/g, ' W ').replace(/\d+(st|nd|rd|th)?%?/g, ' # ')
  .replace(/[^a-z#$ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const opening = t => exactForm(t).split(' ').slice(0, 4).join(' ');

// ---- checks ------------------------------------------------------------------------------------------------------------------
const STOP = new Set('the and of to in a an on for with by at from or its into this that your our any one'.split(' '));
const sig = s => [...new Set(fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w)))];
const hasPhrase = (t, s) => {const w = sig(s); return !w.length || w.filter(x => t.includes(x.slice(0, 5))).length * 2 >= w.length;};
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const hasCount = (t, n) => new RegExp('(^|[^\\d.])' + n + '($|[^\\d])').test(t) || (n <= 20 && new RegExp('\\b' + NUMBER_WORDS[n] + '\\b').test(t)) || (n === 30 && /\bthirty\b/.test(t));
const COMMON_NAMES = ('john james michael david robert william mary patricia jennifer linda elizabeth sarah emily emma olivia sophia isabella mia ava jacob ethan daniel ' +
  'matthew joshua andrew ryan tyler kevin brian jessica ashley amanda jason chris christopher maria jose juan carlos miguel pedro jorge ana sofia lucia carmen ' +
  'rosa elena pablo diego javier alejandro fernando ricardo laura paula marta isabel manuel antonio francisco alex max ben tom jake kate anna lisa paul steve ' +
  'mike joe bob jim sue amy megan rachel nicole rafael gabriel sergio noah liam lucas henry oliver ella chloe zoe hannah abigail madison avery harper evelyn ' +
  'leo charlie julia nora ellie aaron adam nathan samuel marco nina kai omar ali fatima aisha ming hiro kenji yuki raj arjun ravi tara molly dylan caleb ' +
  'logan mason susan karen nancy betty helen sandra donna carol ruthie george edward frank larry scott eric peter jenny katie lauren').split(' ');
const KNOWN = new Set([...COMMON_NAMES, 'maren', 'holt', 'ruth', 'okafor', 'sam', 'whitaker', 'dana', 'kim', 'luis', 'herrera', 'elise', 'navarro', 'priya', 'raman',
  'owen', 'brandt', 'mei', 'chen', 'jonah', 'fisher', 'theo', 'fairgrove']);
// Third-party brand, product and branded size names, kept as SHA-256 of the folded phrase (one to three words) so that none is written here.
const BRAND_SHA = new Set([
  '034d5fb50f9f4e07748ab69207289f8d93397fd037b3d389c059fc1041c794cb', '03f5ed581c44e3cf7672849ca3a6f6bbd3992f988aaf0735fac25d72fc7cacf3',
  '066b5b5ad80702e14f11863bf5c6e976c2fa01e830f80320905d50fd99f155ed', '06d603fa55392330b5f52f6693c307ac77fd0aec0ba221be62bbb6c077ec0e19',
  '07863e7a6a2154ba864a71b0818c5ed32f78999430254b2e272d461fcd0d34eb', '09c1208bccb315ddd43157afe0a38eb32ce1a39cc0323ad0f6a4f037406e22d1',
  '14264fc47f698c00933b42ea8d1a2ceb469872bda0c6ce93b070b990c1b7ec5e', '19706b9b7cde7d294853e6b9cca8e6aaf7187bdfce75cf19aa891b1573daa28c',
  '1d0b51a6120388abe2ddd7e086cc253072651b4952a6a13b98f335120ec6489a', '1d9a7b0844490d023cdaae99921ef213e6de27a145bcc96a463ca6fdc44fdcf8',
  '1eea4e2584521f785a8ffb0b72caf549c95cd35eac483e06ed056f17deb4ec9a', '22ffba7a86ea9919593ce4de083c392f0f43149668d89d968da1d70fad195740',
  '2581453696be3f7f49a6fe6bfc79df3a9eda090192a767e0be188e5b88c02ec2', '2b78da3dc866654e6ea7cb2f654df44746b6f02876acbb2a05726ab3d915e47e',
  '2cc12a196dfaa40f481c2a5e9742ca4e6e24b240f57dd80b6559cce461bd8124', '2df7b03d1a69954fb50f04b36fa17b173823820b0a04719e751aacbbb0d34ec4',
  '30055cfdec8342f8fea8510b0014996f6365db4cd344302530ed6491eb46d92b', '33860d208be29fde5630eaa145e2c2e28160e7ad096183c370a7fa2ef6a6c852',
  '34ca6bb1036d148d7b9ae5650fab821701ac8c8543226650d2ad6e86b0b8f8c0', '38e0c90a73bd834832b7b4ecd6c9a3488d3d6bc46e49ab40c29b60767e502814',
  '3d59f7548e1af2151b64135003ce63c0a484c26b9b8b166a7b1c1805ec34b00a', '3fa3efb969e5398eea42cd9ac3cac9ca32ac8fa9848165818eb466aeb26f7144',
  '479d0a486a92e55c156ea1cb76c68c68a92b577fd6b403b7c7484bcecdc3d1f5', '4d8aa372baf7a21e27e88ebe8c0b5ba79fe22ea22cab186a8b26aa5bd9045831',
  '50554568eb342ab8b1df0994a398664395d8491896e352f6b5e0de4b448dd887', '50b637df740fb446ca04d00e08a22bcd8e5c9f31a29b29311c48c68b1e81ff96',
  '5330e8f20aac22d5c299072da2a36dd4945ff1eaa409442215c1c15492ffb2bc', '5344ae4677efc34b108f205590fcd8ba532c31a533bebd15b250ea671bad1fa5',
  '540b99c2726b737f781105e152629194e58138fa3630bf2c7437db074e659ead', '54fa0ac6fb7ba4b0ec2dc9fc8f7d5c553c5c3be6f964e3f6dd49795adda51010',
  '5ba14c9c0738b2e6450ed1c25f0ad21336f29ee2a4fb83051555a4a6ac6162f1', '5beeafeac2e27eae5d4ba62590257718673461b2af52383ef7e3a53c7df14306',
  '5ede56738376a8c53a7c99bf275b077a5c10df780a20cf3d8282fd59a2a9fb56', '62aa0f92a8df4123cd1ebef516b2484481c44c77794f497d46372891e1c7cc4e',
  '6c1336d179232b35d3f57cfa6ba2ab59c2c0b9df7dd78d5d1365450513f0578c', '6e5abfb55cee585dff8e17c4da625b54d6718d226d084f0186a4f90eaf4c42d7',
  '704afadc7a2614b99b72e3d121e103524f9725c45461bbedf32ad271906ce09f', '72be2a615de835e90ec049dd07fefba364a6d87f9872f95ac974048c3f998c0d',
  '72eec2a9a1bd0f70658f693a91ae533fa8991315914ed2adf04865e30d00265d', '7352f353c460e74c7ae226952d04f8aa307b12329c5512ec8cb6f1a0f8f9b2cb',
  '742460710a0a2f8ba7468861abcb83ecd2bbe6be052520a97cc0365107c04b73', '7cd4480b67e8c51abdd1934c07b3876f8ea42b266119f7416ecca4e7381f4845',
  '7d31b10db74e092c2ea39c7d0354ea9c9a0600fb175e545db63f868d14bafd76', '80625f0f35a3981ebea7a01a2141d59ee4ad25b8bfdf80412c5abf6d0dc32539',
  '8128aa9710e45fcbcb031332a12032d32f02c661ba21643eb9e8363eb03cd162', '837fcff6b42eabcaf9fca157434bbe6251f3b2ec23e1177a3f265192dc5622bb',
  '8e8f426698a74b0d042349fde659db7ae3e079b91815420c9f115a4c4852e793', '943c3eeb252dbd176df2295566dad51a65ddc81165de0df9873a4ae9f7bf09bd',
  '9686e554a5877f076b89c0a2062d9c8ec50b98ab902a0b962ddb695ee7a13684', '99486a8ea6dbbb15d9cd9f0109d8e20b1750e3b3ee616a60b63bd46b95b08a7b',
  'a0598c92a763e8c928d866d7c55becc636550aec8f6b1fd81a0468b393d5e44b', 'a3145393aa69ec6cabcc651e74ffc989c239d21d9a9ab7b370ccd202b110a983',
  'afe4d16f403a383f07814bbe04a5e7c5a7dc62ba5ce4040fc85514c29e0e88ae', 'b0126946c556dc47a63edd3ba7ab3671ef0a46c22d51775debc63291b510fccc',
  'b21492b15d85500ef49e5ad990ec8a530c27772b9a3d129770fd6c733257c19b', 'b4f989fabcee34c1ef1c3d92cb9c84f248bdede29705a5fd9fea9e0bc12d578c',
  'b52b524bc9275cd0fe3e0a94f0ffefeda5c159d5bc82313822d446dd04c9e995', 'bd11be25fd5fe2a233a18bdfdda3f5532bf902528b000656983b714df8cac674',
  'bdb42d61c50d57f4240487002bca6b72542f70e7216feae5f56e55b5430d4692', 'c2843de2b71b80ef40a8f83fceb1dfb70dee3655133409c771e0a829a2436c47',
  'c8cb187e94442a9f287754d86bd57dd2ab900dc9d5a33603abd5039b98b2954e', 'cafaad8980a6f6b0d22ebca81b8f1705caf925ec150c96c3c17cd6a514d4f217',
  'cb63d0a45a857b48462041441a3d9b65402db10efe6a07db33e10647b9a5ce6b', 'cbc62794911ff31b2864ecd3dbbbee7ebcb7ea41c5a42e2cba377f3cfdb42811',
  'cd5b08adec88a3827c05607be5f9344c59457569bae5828f7c2fdb13d65d4721', 'ce56312d665f32b1088a34ee75d39c22eaebe34f9832ed567bf664a98fdd5991',
  'cec7a3ddfbcd7dcae01d8a6c971d45447c3b4abbd83b9ad4cd9a5bc16e89f957', 'd5f8f16fa7031ab31aa5680ba08f66dbc3c86c706ef8065f63ab45e6f2b66d0d',
  'd944bfb18e1258bfa8deb6009a3067b89caad6ad97c83e0f3459b1481f686d1b', 'dc6e83334b1b633b31fc338cf397f623e711acbc7a88031969770eeb69fcfa73',
  'deb99d62e118ac9e2b0e369bd979bb3f237216fb6b8c1a4f5753297bd415615b', 'e2a1b20265897da68ef8c8541576d99c7cf3555ea2ae046d554afd3c76a46425',
  'e357fc9a6a65dc31d1620d2e68e5c9da2cb2e829b7c413eb49850967461443f4', 'e75260a63e7ae12c90e2b3eaa7bee965a648532d6e12074faa9c3d7827e64646',
  'e759968ca9278b8dde9f515ff1957813343dc35dbd2e5f68b38b5a17e29fe541', 'ef6848931671bc5c1d50caf79a09f6f128a85b21aa7c6a122f57eae2632dc03a',
  'f28299ccc743261d23a4565574821a1f5b890d9e9d26a29170b33c0343373b59', 'f3ea961c3d61784b8a29d1ccfbec3ad635743b2c1f37a3c305030fabec3aa00c',
  'f40dec76a7f2f1e3a32bde8fe11eea8bf6ebf6204d5de7ac621858aea32d4c08', 'f7cc51e7a00ca2a0c53aa8928b2b7f4b0280627846b7c7e8bbd902df6db92729',
  'f7ec433b290254ea82832437943cd249865646202269d224028df4438122bbe1', 'fc3021c3e715e03cef91577111ddf8731092b855461807b93d3117e8a0f7c9b9',
  'fedb24c98f783a5d22564ae15c2ed2edcf6cc7e4e90f398414744e683f5d2629']);
function brandHit(t) {
  const w = t.replace(/[^a-z0-9'-]+/g, ' ').split(' ').filter(Boolean);
  for (let i = 0; i < w.length; i++) for (let n = 1; n <= 3 && i + n <= w.length; n++) {
    const ph = w.slice(i, i + n).join(' ');
    if (BRAND_SHA.has(sha(ph)) || BRAND_SHA.has(sha(ph.replace(/'s$/, ''))) || BRAND_SHA.has(sha(ph.replace(/-/g, ' ')))) return ph;
  }
  return null;
}
const PLACES = /\b(denver|boulder|colorado springs|fort collins|aurora|lakewood|littleton|pueblo|greeley|longmont|rocky mountains?|rockies|pikes peak|red rocks|new york|seattle|portland|san francisco|chicago|los angeles|ethiopian?|yirgacheffe|sidamo|kenyan?|colombian?|guatemalan?|sumatran?|brazil(ian)?|costa rican?|honduran?|honduras|peru(vian)?|rwandan?|burundi|yemeni?|kona|hawaii(an)?|jamaican?|mexican?|mexico|panama(nian)?|nicaraguan?|el salvador|salvadoran|tanzanian?|ugandan?|vietnam(ese)?|indonesian?|sulawesi|papua|india|indian|ceylon|darjeeling|assam|japan(ese)?|kyoto|uji|china|chinese|yunnan|morocc(o|an)|italy|france)\b/;
const BRITISH = /\b(colour\w*|flavour\w*|favour\w*|honour\w*|neighbour\w*|odour\w*|centre\w*|theatre\w*|metre\w*|litre\w*|(real|organ|apolog|recogn|custom|personal|special|carameli?|summar|priorit|emphas|final|minim|maxim|sanit|optim|categor|memor|standard|util|visual|familiar)is(e|ed|es|ing|ation|ations)|cosy|mould\w*|grey|programme|cheque|kerb|tyres?|queue\w*|takeaway|whilst|amongst|labelled|labelling|travelled|travelling|jewellery|aluminium|yoghurt|omelette|storey|mum)\b/;
const CLAIMS = /\b(dairy[- ]free|non[- ]dairy|vegan|vegetarian|plant[- ]based|gluten\w*|nut[- ]free|allerg\w*|lactose|celiac|intoleran\w*|diet\w*|healthy|healthier|health|low[- ](fat|calorie|sugar|carb)\w*|sugar[- ]free|keto|paleo|organic|fair[- ]trade|non[- ]gmo|calorie\w*|kcal|protein\w*|nutriti\w*|superfoods?|antioxidants?|caffeine[- ]free|wholesome|guilt[- ]free)\b/;
const ALLERGEN_WORDS = [[/\bmilks?\b/, 'milk'], [/\bcreams?\b/, 'cream'], [/\bbutter\w*/, 'butter'], [/\bchees\w*/, 'chees'], [/\bcheddar\b/, 'cheddar'],
  [/\bmozzarella\b/, 'mozzarella'], [/\bfeta\b/, 'feta'], [/\bparmesan\b/, 'parmesan'], [/\bprovolone\b/, 'provolone'], [/\bricotta\b/, 'ricotta'], [/\by(o|og)gh?urt\w*/, 'yogurt'],
  [/\bwhey\b/, 'whey'], [/\bdairy\b/, 'dairy'], [/\beggs?\b/, 'egg'], [/\byolks?\b/, 'yolk'], [/\bmayo\w*/, 'mayo'], [/\baioli\b/, 'aioli'], [/\bwheat\b/, 'wheat'], [/\bflour\w*/, 'flour'],
  [/\boats?\b/, 'oat'], [/\boatmeal\b/, 'oatmeal'], [/\balmonds?\b/, 'almond'], [/\bpecans?\b/, 'pecan'], [/\bwalnuts?\b/, 'walnut'], [/\bcashews?\b/, 'cashew'], [/\bpistachios?\b/, 'pistachio'],
  [/\bhazelnuts?\b/, 'hazelnut'], [/\bmacadamias?\b/, 'macadamia'], [/\bpine nuts?\b/, 'pine nut'], [/\bnuts?\b/, 'nut'], [/\bnutty\b/, 'nut'], [/\bpralines?\b/, 'praline'], [/\bpeanuts?\b/, 'peanut'],
  [/\bsoy\w*/, 'soy'], [/\btofu\b/, 'tofu'], [/\bedamame\b/, 'edamame'], [/\bsesame\b/, 'sesame'], [/\btahini\b/, 'tahini'], [/\bfish\w*/, 'fish'], [/\banchov\w*/, 'anchov'],
  [/\bsalmon\b/, 'salmon'], [/\btuna\b/, 'tuna'], [/\bshrimp\b/, 'shrimp'], [/\bcrab\w*/, 'crab'], [/\blobster\w*/, 'lobster'], [/\bshellfish\b/, 'shellfish'], [/\bprawns?\b/, 'prawn'],
  [/\bcoconuts?\b/, 'coconut'], [/\bpesto\b/, 'pesto'], [/\bcustards?\b/, 'custard'], [/\bmeringues?\b/, 'meringue'], [/\bmascarpone\b/, 'mascarpone'],
  [/\bgelato\b/, 'gelato'], [/\bganache\b/, 'ganache'], [/\bnougat\b/, 'nougat'], [/\bmarzipan\b/, 'marzipan']];
const OFFER_TERMS = /while supplies last|minimum|at least \$|\bexclu\w*|not valid|cash value|no cash|transferable|subject to change|participating|per (customer|guest|person|account)|\btax\w*|gift ?cards?|reload\w*|(combined|used|stacked) with (a |any |your )?rewards?|not combinable|first[- ]time|new members?|members? only|membership|in[- ]store only|mobile only|online only|app only|drive[- ]thru only/;
const AMENITIES = /\b(wi-?fi|patio|outlets?|restrooms?|bathrooms?|fireplace|playground|dog[- ]friendly|pet[- ]friendly|live music|open mic|charging|bike racks?|parking|seating|seats?|tables?|couch\w*|sofas?|lounge|booths?)\b/g;
const MODE_RE = {in_store:/\b(in[- ]store|inside|counter|walk[- ]?(in|up)|pick-?up shelf|hand-?off|at the bar)\b/, drive_thru:/drive[- ]?thr(u|ough)/, curbside:/curb\s?side/};
const ARRIVAL_MENTION = /on[- ]arrival|check[- ]?in|checking in/;
const ARRIVAL_CLAIM = /on[- ]arrival|(start|starts|started|begin|begins|made|make|makes|prepar\w*|releas\w*)\b[^.]{0,50}\b(when|once|as soon as|after|until) you (arrive|check in|get here|pull in|pull up)/;
const ISSUE = {missing:/missing|not in the|wasn'?t (in|there|included)|was not (in|there|included)|never (got|received|came|made it)|left out|no sign of|didn'?t (get|come|receive|make it)|did not (get|come|receive)|without (the|my|a|an|her|his)|forgot|absent|nowhere/,
  wrong_item:/wrong|instead|different|not the|someone else|mix-?up|mixed up|swapped/,
  wrongly_made:/made|wrong|cold|lukewarm|burnt|watery|weak|missing|no (foam|syrup|shot|whip)|too (sweet|hot|strong|bitter|milky)|forgot|without|instead|came out|tasted|curdled|melted|spilled|flat|stale|soggy|undercooked|overcooked|not hot|not warm|half[- ]full|scorched/};
const REPORT_NARRATION = /\b(i|we) (reported|flagged|asked for|requested|received|got a|took the|sent in|pointed)\b|\breport(ed|ing)? (it|this|that|the)\b|\bflagged\b|\bwrongly made\b|\bwrong item\b|\blines?\b/;
const NO_ON_ARRIVAL_MSG = 'mentions on-arrival orders (or an order that starts when you arrive), which this store does not offer';

function factsText(b, r) {
  const g = prompt.groups[GROUP_OF[b.kind]];
  return JSON.stringify(b.facts).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d/g, ' ') + ' ' + JSON.stringify(r) + ' ' + (g.context || '');
}
function factDates(b, r) {
  const out = new Set(), s = JSON.stringify(b.facts) + ' ' + JSON.stringify(r);
  for (const m of s.matchAll(/\b(\d{4})-(\d\d)-(\d\d)/g)) out.add(m[1] + '-' + m[2] + '-' + m[3]);
  for (const m of s.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2}), (\d{4})\b/gi)) {
    out.add(m[3] + '-' + String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0'));
  }
  return out;
}
const toMinutes = (h, m, ap) => (ap ? Number(h) % 12 + (/^p/i.test(ap) ? 12 : 0) : Number(h)) * 60 + Number(m || 0);
function timesIn(s, mark) {
  const out = [];
  let t = s.replace(/\b(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi, (x, h, m, ap) => {out.push({text:x, min:(Number(h) % 12 + (/^p/i.test(ap) ? 12 : 0)) * 60 + Number(m || 0)}); return mark;});
  t = t.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (x, h, m) => {out.push({text:x, min:Number(h) * 60 + Number(m)}); return mark;});
  t = t.replace(/\bnoon\b/gi, x => {out.push({text:x, min:720}); return mark;}).replace(/\bmidnight\b/gi, x => {out.push({text:x, min:-1}); return mark;});
  return {out, rest:t};
}
const MONTH_IDX = {jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12};
const DATE_RE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4})\b)?/gi;

function figureProblems(b, r, text) {
  const err = [], ft = factsText(b, r), dates = factDates(b, r);
  const allowedNumbers = new Set([...ft.matchAll(/\d+/g)].map(m => String(Number(m[0]))));
  const allowedTimes = new Set(timesIn(ft, ' ').out.map(x => x.min));
  if (b.kind === 'offer_title' || b.kind === 'offer_description') allowedTimes.add(23 * 60 + 59);
  const allowedCents = new Set([...ft.matchAll(/\$(\d+)(?:\.(\d\d))?/g)].map(m => Number(m[1]) * 100 + Number(m[2] || 0)));
  const months = new Set([...dates].map(d => Number(d.slice(5, 7))));
  const weekdays = new Set([...dates].map(d => WEEKDAY_OF[zone.weekday(d)]));
  for (const m of fold(ft).matchAll(/\b(mon|tue|wed|thu|fri|sat|sun)(day|sday|nesday|rsday|urday)?s?\b/g)) weekdays.add(WEEKDAY_OF[m[1]]);
  let t = text.replace(/\$\s?(\d+)(?:\.(\d\d))?/g, (x, d, c) => {
    if (!allowedCents.has(Number(d) * 100 + Number(c || 0))) err.push('the amount "' + x + '" is not in the facts');
    return ' ';
  });
  if (/\b\d{1,2}\/\d{1,2}\b/.test(t)) err.push('a numeric date: write dates as the facts render them');
  t = t.replace(DATE_RE, (x, mon, day, year, off, all) => {
    const mm = MONTH_IDX[mon.slice(0, 3).toLowerCase()], dd = Number(day);
    const hits = [...dates].filter(d => Number(d.slice(5, 7)) === mm && Number(d.slice(8, 10)) === dd && (!year || d.slice(0, 4) === year));
    if (!hits.length) err.push('the date "' + x.trim() + '" is not in the facts');
    else {
      const before = all.slice(Math.max(0, off - 14), off), w = /(monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s*$/i.exec(before);
      if (w && !hits.some(d => WEEKDAY_OF[zone.weekday(d)] === w[1].toLowerCase())) err.push('"' + w[1] + ', ' + x.trim() + '": wrong weekday for that date');
    }
    return ' ';
  });
  const tm = timesIn(t, ' ');
  for (const x of tm.out) if (!allowedTimes.has(x.min)) err.push('the time "' + x.text.trim() + '" is not in the facts');
  for (const m of tm.rest.matchAll(/\d+/g)) if (!allowedNumbers.has(String(Number(m[0])))) err.push('the number "' + m[0] + '" is not in the facts');
  const low = fold(tm.rest);
  for (const m of low.matchAll(/\b(january|february|march|april|june|july|august|september|october|november|december)\b/g)) {
    if (!months.has(MONTHS.indexOf(m[1]) + 1)) err.push('the month "' + m[1] + '" is not in the facts');
  }
  if (/\b(in|of|through|until|since|from|by|early|late|mid|this|next|last)[- ]may\b/.test(low) && !months.has(5)) err.push('the month "May" is not in the facts');
  for (const m of fold(text).matchAll(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/g)) if (!weekdays.has(m[1])) err.push('the weekday "' + m[1] + '" is not in the facts');
  return [...new Set(err)];
}

function windowProblems(b, f, r, text, t, ends, err) {
  const startMonth = Number((r.starts_text ? f.starts_on : f.issued_on).slice(5, 7)), endMonth = ends ? Number(ends.slice(5, 7)) : null;
  const endHit = ends ? [...text.matchAll(DATE_RE)].find(x => MONTH_IDX[x[1].slice(0, 3).toLowerCase()] === endMonth && Number(x[2]) === Number(ends.slice(8, 10))) : null;
  const endAt = endHit ? endHit.index : -1;
  for (const m of t.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b(?!\s+\d)/g)) {
    const mm = MONTHS.indexOf(m[1]) + 1, before = t.slice(Math.max(0, m.index - 30), m.index);
    if (m[1] === 'may' && !/\b(in|of|through|until|into|by|early|late|mid|this|next)[- ]$/.test(before)) continue;
    const afterEnd = endAt >= 0 && m.index > endAt;
    if (mm !== startMonth && !(mm === endMonth && (afterEnd || /(until|through|into|by|end|ends|ending|closes|runs|stays|lasts)\b[^.]*$/.test(before)))) {
      err.push('the time-of-year wording ("' + m[1] + '") does not fit the offer window, which starts in ' + MONTHS[startMonth - 1]);
    }
  }
}
function kindProblems(b, r, text) {
  const f = b.facts, t = fold(text), err = [], need = (ok, what) => {if (!ok) err.push('must state ' + what);};
  const times = new Set(timesIn(text, ' ').out.map(x => x.min));
  const dateSeen = d => {const mm = Number(d.slice(5, 7)), dd = Number(d.slice(8, 10)); return [...text.matchAll(DATE_RE)].some(m => MONTH_IDX[m[1].slice(0, 3).toLowerCase()] === mm && Number(m[2]) === dd);};
  switch (b.kind) {
    case 'store_description': {
      need(t.includes(fold(f.name)), 'the store name "' + f.name + '"');
      const street = f.address.split(',')[0];
      need(t.includes(fold(street)), 'the street address "' + street + '"');
      for (const [mode, re] of Object.entries(MODE_RE)) {
        if (f.pickup_modes.includes(mode)) need(re.test(t), 'the pickup mode ' + MODE_TEXT[mode]);
        else if (mode !== 'in_store' && re.test(t)) err.push('mentions ' + MODE_TEXT[mode] + ', which this store does not offer');
      }
      if (f.curbside_spots > 0) need(hasCount(t, f.curbside_spots), 'the number of curbside spots (' + f.curbside_spots + ')');
      if (f.on_arrival) need(ARRIVAL_MENTION.test(t), 'on-arrival orders (paid ahead, started once you check in)');
      else if (ARRIVAL_CLAIM.test(t)) err.push(NO_ON_ARRIVAL_MSG);
      need(hasPhrase(t, f.setting), 'more of the setting ("' + f.setting + '")');
      const ft = fold(JSON.stringify(f));
      for (const m of t.matchAll(AMENITIES)) if (!ft.includes(m[1])) err.push('mentions "' + m[1] + '", which the setting does not name');
      break;
    }
    case 'item_description': {
      if (/,\s*served (hot|iced)\b/.test(t)) err.push('a tacked-on ", served ' + t.match(/,\s*served (hot|iced)\b/)[1] + '" tag');
      if (new RegExp('^(the |an? )?' + esc(fold(f.name)) + ' (is|are|brings|makes|stacks|presses|gathers|combines|keeps)\\b').test(t)) err.push('opens with the name used as a definition');
      if (/the whole of (it|the cup)|the entire drink|nothing more|nothing else in the cup/.test(t)) err.push('a stock closer ("' + t.match(/the whole of (it|the cup)|the entire drink|nothing more|nothing else in the cup/)[0] + '")');
      for (const ing of f.recipe) need(hasPhrase(t, ing), 'the recipe ingredient "' + ing + '"');
      if (f.served === 'hot') need(/\b(hot|warm\w*|steam\w*)\b/.test(t), 'that it is served hot');
      if (f.served === 'iced') need(/\b(ice|iced|cold|chilled|frosty|cool\w*)\b/.test(t), 'that it is served iced');
      if (f.season) {const w = fold(f.season.split(' ')[0]); need(new RegExp('\\b' + (w === 'fall' ? '(fall|autumn)' : w) + '\\b').test(t), 'that it is a ' + f.season.split(' (')[0] + ' seasonal item');}
      break;
    }
    case 'offer_title': case 'offer_description': {
      const v = f.value;
      let m;
      if ((m = /^(\d+) bonus points$/.exec(v))) need(hasCount(t, Number(m[1])) && /\b(points?|pts)\b/.test(t), 'the value (' + v + ')');
      else if ((m = /^(\d+)% off$/.exec(v))) need(new RegExp('\\b' + m[1] + '(%| percent)').test(t), 'the value (' + v + ')');
      else if ((m = /\$(\d+)\.(\d\d)/.exec(v))) {
        const cents = Number(m[1]) * 100 + Number(m[2]);
        need([...text.matchAll(/\$\s?(\d+)(?:\.(\d\d))?/g)].some(x => Number(x[1]) * 100 + Number(x[2] || 0) === cents), 'the value (' + v + ')');
      }
      if (f.applies_to !== 'any item') {
        if (b.kind === 'offer_title') need(sig(f.applies_to).some(w => t.includes(w.slice(0, 5))), 'what it applies to (' + f.applies_to + ')');
        else need(hasPhrase(t, f.applies_to), 'what it applies to (' + f.applies_to + ')');
      }
      if (f.store) need(t.includes(fold(f.store)), 'the store "' + f.store + '"');
      if (f.kind === 'bonus_points') {
        const per = t.replace(/\d{1,2}:\d\d/g, 'T').match(/\b(any|each|every) (single )?(item|drink|cup)\b[^.,;:]*\b(earns?|brings?|adds?|carries|is worth|gathers|rides?|gets?|yields?)\b|\b(per|for each|for every) (item|drink|cup)\b/);
        if (per) err.push('reads as points per item ("' + per[0] + '"): the bonus is added once to the order');
        if (b.kind === 'offer_title' && f.applies_to === 'any item' && /\bany (single )?item\b/.test(t)) err.push('says "any item": write "any order" for a bonus on any item');
        const each = t.match(/\bapiece\b|\bevery (item|order|drink|cup)\b|\beach (item|drink|cup|latte|sandwich)\b/);
        if (each) err.push('reads as points per item or on every order ("' + each[0] + '"): the bonus is added once to a qualifying order, within its uses');
        if (b.kind === 'offer_description') {
          for (const m of t.matchAll(/\b(?:espresso drinks?|chai|chais|bakery items?|breakfast sandwich(?:es)?|lattes?|drinks?|sandwich(?:es)?|items?|coolers?|cold brews?|cups?) (?:both |each |also )?(?:earn|earns|bring|brings|yield|yields|nets?|adds?|gets?|carries|carry|is worth|are worth|counts?|collects?)\b[^.]*?\bpoints\b(.{0,25})/g)) {
            const head = t.slice(Math.max(0, t.lastIndexOf('. ', m.index)), m.index);
            if (/\border\b/.test(head) || /\border\b/.test(m[0]) || /\b(to|on|with) (the|that|your|an?) order\b/.test(m[1])) continue;
            err.push('reads as points per drink or item ("' + m[0].slice(0, 60) + '"): make the order the one that earns the bonus');
          }
        }
        if (/item condition|added once to (the|that|an?) order/.test(t)) err.push('uses internal wording ("' + t.match(/item condition|added once to (the|that|an?) order/)[0] + '")');
      }
      const hm = f.hours && /^(\d{1,2}):(\d\d) ([AP]M) to (\d{1,2}):(\d\d) ([AP]M)$/.exec(f.hours);
      const ends = [...factDates(b, {ends:f.ends})].find(d => longDate(d) === f.ends);
      if (b.kind === 'offer_title') {
        if (hm) need(/afternoon/.test(t) || times.has(toMinutes(hm[1], hm[2], hm[3])), 'the time of day (' + f.hours + ')');
        windowProblems(b, f, r, text, t, ends, err);
        break;
      }
      if (hm) need(times.has(toMinutes(hm[1], hm[2], hm[3])) && times.has(toMinutes(hm[4], hm[5], hm[6])), 'the hours ' + f.hours);
      for (const s of f.sizes || []) need(new RegExp('\\b' + s + '\\b').test(t), 'the size ' + s);
      need(/activat/.test(t), 'that it must be activated in Rewards before checkout');
      need(ends && dateSeen(ends), 'the end date (' + r.valid_until + ')');
      if (r.starts_text) need(dateSeen(f.starts_on), 'the start date (' + r.starts_text + ')');
      if (f.uses > 1) need(hasCount(t, f.uses), 'the number of uses (' + f.uses + ')');
      else need(/\b(once|one[- ]time|single[- ]use|one use|1 use|a single use|use it once)\b/.test(t), 'that it can be used once');
      if (f.per_day) need(/(once|one( use)?|1) (a|per|each) day|per day|each day|a day\b|daily|every day/.test(t), 'that it can be used once per day');
      if (OFFER_TERMS.test(t)) err.push('states a term the offer does not have ("' + t.match(OFFER_TERMS)[0] + '")');
      windowProblems(b, f, r, text, t, ends, err);
      break;
    }
    case 'calendar_note': {
      if (f.applies_to === 'all stores') need(/\b(all|every|each)\b[^.]{0,30}\b(stores?|locations?|shops?|cafes?)\b|\bchain[- ]?wide\b|\b(all|every) mochadillo\b|across (the|our) chain/.test(t), 'that it applies to all stores');
      else need(t.includes(fold(f.applies_to)), 'the store "' + f.applies_to + '"');
      const hm = /^open (\d\d):(\d\d) to (\d\d):(\d\d)$/.exec(f.hours || '');
      if (hm) need(times.has(Number(hm[1]) * 60 + Number(hm[2])) && times.has(Number(hm[3]) * 60 + Number(hm[4])), 'the hours ' + r.hours_text);
      else need(/\bclos(ed|es|ing)\b/.test(t), 'that the stores are closed all day');
      need(hasPhrase(t, f.occasion), 'the occasion "' + f.occasion + '"');
      if (f.reason) need(hasPhrase(t, f.reason), 'the reason ("' + f.reason + '")');
      break;
    }
    case 'menu_change_note':
      if (/\b(also|too|as well)\b/.test(t)) err.push('refers to another note ("also", "too"): each note stands alone');
      if (f.change === 'discontinue' && /\b(last|final) (day|chance)\b|\buntil\b|\bthrough\b/.test(t)) err.push('the date is the first day it is off the menu, not its last day');
      need(t.includes(fold(f.name)), 'the name "' + f.name + '"');
      if (f.change === 'introduce') need(/\b(new|join\w*|arriv\w*|introduc\w*|launch\w*|debut\w*|add\w*|now (on|available)|start\w*|lands?|landing|comes?|coming|welcome\w*|available)\b/.test(t), 'that it joins the menu');
      else need(/\b(no longer|leav\w*|retir\w*|discontinu\w*|last day|remov\w*|drop\w*|ends?|ending|farewell|goodbye|off the menu|gone|bow\w* out|final|stop\w*)\b/.test(t), 'that it leaves the menu');
      need(dateSeen(f.effective_on), 'the date ' + r.effective_text);
      break;
    case 'closure_reason': need(hasPhrase(t, r.cause), 'the cause ("' + r.cause + '")'); break;
    case 'egift_message': {
      const first = fold(f.from.split(' ')[0]);
      need(new RegExp('\\b' + first + '\\b').test(t), 'the sign-off with ' + f.from.split(' ')[0]);
      need(/birthday/.test(f.occasion) ? /birthday|bday/.test(t) : /\bmov(e|ed|es|ing)\b/.test(t), 'the occasion (' + f.occasion + ')');
      if (/[$\d]/.test(text)) err.push('mentions an amount or number');
      break;
    }
    case 'report_note':
      if (REPORT_NARRATION.test(t)) err.push('narrates the reporting or echoes the form ("' + t.match(REPORT_NARRATION)[0] + '"): write the note itself');
      need(hasPhrase(t, f.item), 'the item "' + f.item + '"');
      need(ISSUE[f.issue].test(t), 'the problem (' + f.issue.replace('_', ' ') + ')');
      if (f.for !== 'Maren') need(new RegExp('\\b' + fold(f.for) + '\\b').test(t), 'whose it was (' + f.for + ')');
      if (f.resolution === 'credit' && /refund|money back/.test(t)) err.push('asks for a refund, but the resolution is a replacement credit');
      if (f.resolution === 'refund' && /credit|replacement|remake/.test(t)) err.push('asks for a credit or replacement, but the resolution is a refund');
      break;
  }
  return err;
}

function problems(b, text) {
  const r = rendered(b), err = [], t = fold(text);
  if (!text) return ['empty text'];
  const n = words(text);
  if (n < b.words[0] || n > b.words[1]) err.push(n + ' words, outside ' + b.words[0] + '-' + b.words[1]);
  if (b.max_chars && text.length > b.max_chars) err.push(text.length + ' characters, over ' + b.max_chars);
  if (!/^[\x20-\x7E]+$/.test(text)) err.push('characters outside plain ASCII');
  if (/\*\*|__|`|#|\[|\]|\||<|>|\{|\}|\\/.test(text) || /^\s*([-*]|\d+\.)\s/.test(text)) err.push('markdown or list formatting');
  if (/https?:|www\.|@|\.(com|net|org|io)\b/.test(t)) err.push('a link or email address');
  const brand = brandHit(t);
  if (brand) err.push('a third-party brand ("' + brand + '")');
  for (const [re, what] of [[PLACES, 'a real place'], [BRITISH, 'a British spelling'], [CLAIMS, 'a diet, allergen, health or nutrition claim']]) {
    const m = t.match(re);
    if (m) err.push(what + ' ("' + m[0] + '")');
  }
  const ft = fold(factsText(b, r));
  const allowed = new Set([...ft.split(/[^a-z]+/).filter(Boolean), 'mochadillo']);
  const bad = [...new Set((text.match(/\b[A-Z][a-zA-Z'-]+/g) || []).map(x => fold(x).replace(/'s$/, '')))].filter(x => KNOWN.has(x) && !allowed.has(x));
  if (bad.length) err.push('names a person or place that is not in the facts: ' + bad.join(', '));
  if (/\b(mr|mrs|ms|mx|dr|prof)\.?\s+[a-z]/.test(t)) err.push('a titled name');
  const allergen = [...new Set(ALLERGEN_WORDS.filter(([re, key]) => re.test(t) && !new RegExp('\\b' + (key === 'nut' ? '(nuts?\\b|pecan|walnut|almond|hazelnut|macadamia|cashew|pistachio|peanut)' : key)).test(ft))
    .map(([, key]) => key))];
  if (allergen.length) err.push('names an ingredient that is not in the facts (' + allergen.join(', ') + ')');
  err.push(...figureProblems(b, r, text), ...kindProblems(b, r, text));
  return err;
}

// ---- the drafted bank's sentence and opening index ----------------------------------------------------------------------------
const index = {exact:new Map(), masked:new Map(), opening:new Map()}, owned = new Map();
const recordOf = id => byId.get(id).record_id;
function indexText(b, text) {
  const keys = [];
  for (const s of sentencesOf(text)) keys.push(['exact', exactForm(s)], ['masked', maskForm(s)]);
  if (b.kind !== 'offer_title') keys.push(['opening', b.kind + '|' + opening(text)]);
  for (const [k, v] of keys) {const set = index[k].get(v) || new Set(); set.add(b.brief_id); index[k].set(v, set);}
  owned.set(b.brief_id, keys);
}
function unindex(id) {
  for (const [k, v] of owned.get(id) || []) {const set = index[k].get(v); if (set) {set.delete(id); if (!set.size) index[k].delete(v);}}
  owned.delete(id);
}
function dupProblems(b, text) {
  const err = [], other = set => [...(set || [])].filter(o => o !== b.brief_id && recordOf(o) !== b.record_id);
  for (const s of sentencesOf(text)) {
    const e = other(index.exact.get(exactForm(s))), m = e.length ? [] : other(index.masked.get(maskForm(s)));
    if (e.length) err.push('the sentence "' + s + '" is already used in ' + e[0]);
    else if (m.length) err.push('the sentence "' + s + '" repeats the wording of a sentence in ' + m[0] + ' with other names or figures');
  }
  if (b.kind !== 'offer_title') {
    const o = other(index.opening.get(b.kind + '|' + opening(text)));
    if (o.length) err.push('the opening "' + text.split(' ').slice(0, 4).join(' ') + '" is the same as in ' + o[0]);
  }
  return err;
}
for (const b of briefs) if (isDrafted(b)) indexText(b, bank.entries[b.brief_id].text);

// ---- repetition report ----------------------------------------------------------------------------------------------------------
function reuse(entries) {
  const exact = new Map(), masked = new Map(), rows = {};
  const add = (m, k, id) => {const s = m.get(k) || new Set(); s.add(id); m.set(k, s);};
  for (const b of briefs) {
    const e = entries[b.brief_id];
    if (e) for (const s of sentencesOf(e.text)) {add(exact, exactForm(s), b.brief_id); add(masked, maskForm(s), b.brief_id);}
  }
  const total = {sentences:0, exact:0, masked:0};
  for (const b of briefs) {
    const e = entries[b.brief_id];
    if (!e) continue;
    const row = rows[b.kind] = rows[b.kind] || {sentences:0, exact:0, masked:0};
    for (const s of sentencesOf(e.text)) {
      row.sentences++; total.sentences++;
      if (exact.get(exactForm(s)).size > 1) {row.exact++; total.exact++;}
      if (masked.get(maskForm(s)).size > 1) {row.masked++; total.masked++;}
    }
  }
  const pct = (a, n) => (n ? Math.round(1000 * a / n) / 10 : 0);
  const out = {};
  for (const [k, v] of [...Object.entries(rows).sort(), ['all', total]]) out[k] = {sentences:v.sentences, repeated_exact:v.exact, repeated_exact_pct:pct(v.exact, v.sentences),
    repeated_masked:v.masked, repeated_masked_pct:pct(v.masked, v.sentences)};
  return out;
}
const totalWords = entries => briefs.reduce((s, b) => s + (entries[b.brief_id] ? words(entries[b.brief_id].text) : 0), 0);
const REUSE_RULE = 'sentences of four or more words; a sentence counts as repeated when another bank entry has the same sentence (exact: case and punctuation folded; masked: also with amounts, times, dates, numbers and the names of items, options, categories, sizes, stores, occasions and people replaced by placeholders)';

if (has('--reuse')) {
  const r = reuse(bank.entries);
  console.log('kind'.padEnd(20) + 'sentences  repeated(exact)  repeated(masked)');
  for (const [k, v] of Object.entries(r)) console.log(k.padEnd(20) + String(v.sentences).padStart(9) + (v.repeated_exact + ' ' + v.repeated_exact_pct + '%').padStart(17) + (v.repeated_masked + ' ' + v.repeated_masked_pct + '%').padStart(18));
  console.log('words: ' + totalWords(bank.entries) + ' (' + REUSE_RULE + ')');
  process.exit(0);
}
if (has('--check')) {
  const stat = {}, bad = [];
  for (const b of briefs) {
    const e = bank.entries[b.brief_id], s = stat[b.kind] = stat[b.kind] || {entries:0, drafted:0, failed:0};
    s.entries++;
    if (!e) {s.failed++; bad.push(b.brief_id + ': no entry'); continue;}
    if (isDrafted(b)) s.drafted++;
    const err = [...problems(b, e.text), ...(isDrafted(b) ? dupProblems(b, e.text) : [])];
    if (err.length) {s.failed++; bad.push(b.brief_id + ': ' + err.join('; '));}
  }
  console.log(JSON.stringify({bank:path.relative(ROOT, bankFile), words:totalWords(bank.entries), kinds:stat}, null, 1));
  for (const x of bad.slice(0, Number(arg('--limit') || 40))) console.log('  ' + x);
  process.exit(bad.length ? 1 : 0);
}
console.error('usage: node scripts/check-text.cjs --check|--reuse [--bank FILE] [--limit N]');
process.exit(2);
