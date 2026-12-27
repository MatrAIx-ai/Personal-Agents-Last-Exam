'use strict';
// Checks the drafted text of the evaluation dataset offline. Every entry of data/text/bank.json is checked against its brief
// in data/text/briefs.json (word range and length; every fact the brief gives; no date, weekday, month, time, amount, count
// or number outside the facts; no person, brand, real place, amenity, piece of equipment, rule word, credential or health,
// weight or result claim the facts do not give; plain ASCII prose) and against the rest of the bank (no sentence, title or
// four-word opening shared with another entry, also with names, dates and numbers masked). It re-checks every SHA-256: each
// text and title against its entry, each entry against its brief and against its last acceptance in the draft log, and
// each prompt file against the log. Every agreement.text_ids key of both seeds must be in the bank. No network call.
//   node scripts/check-text.cjs --check [--bank FILE] [--json FILE] [--limit N]
//   node scripts/check-text.cjs --reuse [--bank FILE]
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const zone = require('../src/zone.cjs');
const {words} = require('./gen/text.cjs');

const ROOT = path.resolve(__dirname, '..');
const BRIEFS = path.join(ROOT, 'data/text/briefs.json'), BANK = path.join(ROOT, 'data/text/bank.json');
const DIR = path.join(ROOT, 'data/prompts/drafting'), LOG = path.join(DIR, 'draft-log.json');
const PROMPT_FILES = {system:'system-prompt.txt', template:'brief-template.txt', kind_rules:'kind-rules.json', hints:'hints.json'};
const SEED_FILES = ['data/default-seed.json', 'data/end-seed.json'];
const MODEL = 'deepseek-v4.1-flash';
const PLACEHOLDERS = ['text pending.', 'club update'];
const ENTRY_FIELDS = ['text', 'title', 'sha256', 'title_sha256', 'source', 'model', 'brief_sha256'];
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));

function loadPrompts(dir = DIR) {
  const raw = Object.fromEntries(Object.entries(PROMPT_FILES).map(([k, f]) => [k, fs.readFileSync(path.join(dir, f), 'utf8')]));
  return {system:raw.system.trim(), template:raw.template, groups:JSON.parse(raw.kind_rules).groups, hints:JSON.parse(raw.hints).hints,
    files:Object.fromEntries(Object.entries(PROMPT_FILES).map(([k, f]) => [k, {file:'apps/lungelot/data/prompts/drafting/' + f, sha256:sha(raw[k])}]))};
}

// ---- text forms ----------------------------------------------------------------------------------------------------------------
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const normalize = s => typeof s !== 'string' ? '' : s.replace(/[\u2018\u2019\u201A\u201B\u2032]/g, '\'').replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
  .replace(/\s*[\u2013\u2014\u2015]\s*/g, ' - ').replace(/\u2026/g, '...').replace(/[\u00A0\u2007\u202F]/g, ' ').replace(/\s+/g, ' ').trim();
const ABBR = /\b(Jr|Sr|St|Ave|Mr|Mrs|Ms|Dr|[aApP]\.[mM]|U\.S)\./g;
const sentencesAll = t => t.replace(ABBR, m => m.replace(/\./g, '\u0001')).split(/(?<=[.!?])\s+/).map(s => s.replace(/\u0001/g, '.').trim()).filter(Boolean);
const sentencesOf = t => sentencesAll(t).filter(s => words(s) >= 4);
const exactForm = s => fold(s).replace(/[^a-z0-9$%]+/g, ' ').trim();
const opening = t => exactForm(t).split(' ').slice(0, 4).join(' ');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const WEEKDAY_OF = {mon:'monday', tue:'tuesday', wed:'wednesday', thu:'thursday', fri:'friday', sat:'saturday', sun:'sunday'};
const MONTH_IDX = {jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12};
const DATE_RE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4})\b)?/gi;
const LONG_DATE = /^(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday), )?(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2}), (\d{4})$/i;
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS = {twenty:20, thirty:30, forty:40, fifty:50, sixty:60, seventy:70, eighty:80, ninety:90};
const OTHER_NUMBERS = {hundred:100, dozen:12, twice:2, decade:10, decades:10};
const numberWord = n => (n <= 20 ? ONES[n] : Object.keys(TENS).find(k => TENS[k] === Math.floor(n / 10) * 10) + (n % 10 ? '-' + ONES[n % 10] : ''));
const hasCount = (t, n) => new RegExp('(^|[^\\d.])' + n + '($|[^\\d])').test(t) || (n < 100 && new RegExp('\\b' + numberWord(n) + '\\b').test(t)) || (n === 12 && /\bdozen\b/.test(t));
// Number words in folded text: [{value, text}], compounds ("twenty-four") first.
function numberWords(t) {
  const out = [];
  const rest = t.replace(new RegExp('\\b(' + Object.keys(TENS).join('|') + ')[- ](one|two|three|four|five|six|seven|eight|nine)\\b', 'g'), (x, a, b) => {
    out.push({value:TENS[a] + ONES.indexOf(b), text:x}); return ' ';
  });
  for (const m of rest.matchAll(new RegExp('\\b(' + ONES.slice(2).concat(Object.keys(TENS), Object.keys(OTHER_NUMBERS)).join('|') + ')\\b', 'g'))) {
    out.push({value:ONES.indexOf(m[1]) >= 0 ? ONES.indexOf(m[1]) : TENS[m[1]] || OTHER_NUMBERS[m[1]], text:m[1]});
  }
  return out;
}
function timesIn(s) {
  const out = [];
  let t = s.replace(/\b(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi, (x, h, m, ap) => {out.push({text:x, min:(Number(h) % 12 + (/^p/i.test(ap) ? 12 : 0)) * 60 + Number(m || 0)}); return ' ';});
  t = t.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (x, h, m) => {out.push({text:x, min:Number(h) * 60 + Number(m)}); return ' ';});
  t = t.replace(/\bnoon\b/gi, x => {out.push({text:x, min:720}); return ' ';}).replace(/\bmidnight\b/gi, x => {out.push({text:x, min:0}); return ' ';});
  return {out, rest:t};
}
function datesIn(s) {
  const out = new Set();
  for (const m of s.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) out.add(m[1] + '-' + m[2] + '-' + m[3]);
  for (const m of s.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2}), (\d{4})\b/gi)) {
    out.add(m[3] + '-' + String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0'));
  }
  return out;
}
const dateSeen = (text, d) => [...text.matchAll(DATE_RE)].some(m => MONTH_IDX[m[1].slice(0, 3).toLowerCase()] === Number(d.slice(5, 7)) &&
  Number(m[2]) === Number(d.slice(8, 10)) && (!m[3] || m[3] === d.slice(0, 4)));
const STOP = new Set('the and of to in a an on for with by at from or its into this that your our any one only'.split(' '));
const sig = s => [...new Set(fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP.has(w)))];
const hasPhrase = (t, s) => {const w = sig(s); return !w.length || w.filter(x => t.includes(x.slice(0, 5))).length * 2 >= w.length;};

// ---- vocabularies (generic) -------------------------------------------------------------------------------------------------
const COMMON_NAMES = new Set(('john james michael david robert william mary patricia jennifer linda elizabeth sarah emily emma olivia sophia isabella mia ava ' +
  'jacob ethan daniel matthew joshua andrew ryan tyler kevin brian jessica ashley amanda jason chris christopher maria jose juan carlos miguel pedro jorge ana ' +
  'sofia lucia carmen rosa elena pablo diego javier alejandro fernando ricardo laura paula marta isabel manuel antonio francisco alex max ben tom jake kate anna ' +
  'lisa paul steve mike joe bob jim sue amy megan rachel nicole rafael gabriel sergio noah liam lucas henry oliver ella chloe zoe hannah abigail madison avery ' +
  'harper evelyn leo charlie julia nora ellie aaron adam nathan samuel marco nina kai omar ali fatima aisha ming hiro kenji yuki raj arjun ravi tara molly dylan ' +
  'caleb logan mason susan karen nancy betty helen sandra donna carol george edward frank larry scott eric peter jenny katie lauren coach ' +
  'denver boulder aurora colorado rockies rocky lakewood littleton arvada golden pueblo aspen vail utah texas california america').split(' '));
const GLOBAL_OK = new Set(('lungelot kestrel falls i pt am pm a.m p.m home club clubs all notices notice billing membership freeze cancel visits personal ' +
  'training household guest passes agreement receipts overview ' + MONTHS.join(' ') + ' monday tuesday wednesday thursday friday saturday sunday').split(' '));
const BRITISH = /\b(colour\w*|flavour\w*|favour\w*|honour\w*|neighbour\w*|behaviour\w*|labour\w*|centre\w*|theatre\w*|metre\w*|litre\w*|programme\w*|practise\w*|enrol|enrols|defence|licence|(real|organ|apolog|recogn|custom|personal|special|summar|priorit|emphas|final|minim|maxim|sanit|optim|categor|memor|standard|util|familiar|organis|energ)is(e|ed|es|ing|ation|ations)|cosy|grey|cheque|kerb|tyres?|whilst|amongst|labelled|labelling|travelled|travelling|aluminium|storey|mum)\b/;
const CLAIMS = /\b(injur\w*|pain(s|ful)?|heal\w*|therap\w*|physio\w*|rehab\w*|recover\w*|medical\w*|medicine\w*|doctors?|physicians?|clinic\w*|diagnos\w*|symptoms?|diseases?|illness\w*|sick\w*|weight[- ]loss|lose weight|losing weight|fat[- ]?(loss|burn\w*)|burn\w* (fat|calories)|calories?|slim\w*|toned|toning|results?|transform\w*|guarantee\w*|cure[sd]?|stronger|fitter|leaner|metabolism|longevity)\b/;
const CREDENTIALS = /\b(certif\w*|licen[sc]\w*|accredit\w*|degrees?|diplomas?|universit\w*|colleges?|graduat\w*|champion\w*|competit\w*|compet(e|es|ed|ing)|awards?|award-winning|medals?|olympi\w*|marathons?|former(ly)?|veterans?|decades?|years of experience|experienced|expert\w*)\b/;
const RULE_WORDS = /\b(free of charge|for free|at no (?:extra |additional )?(?:cost|charge)|complimentary|refund\w*|fees?|pric\w*|costs?|dues|discount\w*|promo\w*|penalt\w*|charg\w*|contract\w*|commitment\w*|terminat\w*|suspen\w*|freez\w*|frozen|cancel\w*|annual\w*|enrol\w*|waiv\w*|deposit\w*)\b/g;
const AMENITIES = [
  [/\b(?:swimming )?pools?\b|\blap lanes?\b/, /pool|lap lane/], [/\bsaunas?\b/, /sauna/], [/\bsteam rooms?\b/, /steam/], [/\bhot tubs?\b|\bwhirlpools?\b|\bspas?\b/, /hot tub|whirlpool|\bspa\b/],
  [/\bturf\b/, /turf/], [/\bcycling studios?\b|\bspin (?:studio|room|class\w*)\b/, /cycling studio/], [/\bclimbing walls?\b|\bboulder\w*/, /climbing|boulder/],
  [/\bbasketball\b|\bcourts?\b/, /basketball|court/], [/\bkids? (?:corner|club|room|area|zone)\b|\bchild ?care\b|\bdaycare\b|\bbabysit\w*/, /kids corner/],
  [/\brecovery (?:room|area|zone)s?\b|\bmassage\w*/, /recovery room/], [/\bgroup (?:fitness |exercise )?studios?\b|\bclass(?:es)?\b/, /group studio|\bclass/],
  [/\bcardio (?:deck|floor|area|zone)\b/, /cardio deck/], [/\blocker ?rooms?\b|\blockers?\b|\bshowers?\b/, /locker|shower/], [/\bparking\b/, /parking/],
  [/\bcaf(?:e|es)\b|\bjuice bar\b|\bsmoothies?\b|\bsnack bar\b|\bvending\b/, /\bcafe|juice|smoothie|snack|vending/], [/\btowels?\b/, /towel/], [/\bwi-?fi\b/, /wi-?fi/],
  [/\btanning\b/, /tanning/], [/\b(?:running|indoor) track\b/, /track/], [/\b(?:racquetball|tennis|pickleball|squash)\b/, /racquet|tennis|pickleball|squash/],
  [/\byoga\b|\bpilates\b|\bbarre\b/, /yoga|pilates|barre/], [/\bboxing\b|\bpunching bags?\b/, /boxing/]];
const EQUIPMENT = /\b(treadmills?|ellipticals?|rowers?|rowing machines?|stair ?(?:climbers?|steppers?|mills?)|bikes?|bicycles?|squat racks?|power racks?|racks?|cable (?:machines?|stations?)|dumbbells?|kettlebells?|barbells?|sleds?|battle ropes?|medicine balls?|foam rollers?|benches|bench|plates?|machines?|mats?)\b/g;
const EQUIPMENT_OF = {'cardio deck':'treadmill elliptical rower rowing stair bike machine', 'free weights':'dumbbell barbell rack bench plate kettlebell',
  'cycling studio':'bike', turf:'sled', 'stationary bikes':'bike machine', 'treadmills':'machine', 'rowing machines':'rower machine', 'squat racks':'rack',
  'cable stations':'cable machine', 'adjustable benches':'bench', 'new pairs of dumbbells':'dumbbell weights'};
const SEASONS = /\b(summer|winter|autumn|springtime)\b/g;
const ALL_CLUBS = /\b(all|every|each)\b[^.]{0,40}\b(clubs?|locations?|gyms?)\b|\bchain[- ]?wide\b|\bacross (the|our|all|every)\b[^.]{0,30}\b(chain|clubs?|lungelot)\b/;

// ---- the checker for one briefs file ------------------------------------------------------------------------------------------
const SKIP = {announcement:['posted', 'topic'], session:['date', 'session'], plan:['prices']};
const NAME_KEYS = new Set(['club', 'trainer', 'member', 'chain', 'home_club', 'metro', 'plan', 'street', 'holiday']);
const NAME_FACTS = ['club', 'trainer', 'member', 'holiday', 'plan', 'item', 'street', 'drive', 'work', 'home_club', 'metro', 'next_time'];

function createChecker({briefs, groups, hints = {}, extra = () => []}) {
  const byKey = new Map(briefs.map(b => [b.key, b]));
  const factsOf = b => Object.assign({}, b.facts, hints[b.key] || {});
  const amenitiesOf = new Map(briefs.filter(b => b.kind === 'club').map(b => [fold(b.facts.club), b.facts.amenities || []]));
  const names = new Set();
  const addName = v => {if (typeof v === 'string' && v.trim() && !/\d/.test(v) && v.length > 2) names.add(fold(v).trim());};
  for (const b of briefs) {
    const f = factsOf(b);
    for (const k of NAME_FACTS) addName(f[k]);
    for (const k of ['amenities', 'specialties', 'worked_on']) for (const v of f[k] || []) addName(v);
    if (typeof f.trainer === 'string') for (const p of f.trainer.split(' ')) addName(p);
    if (typeof f.address === 'string') for (const p of f.address.split(',')) addName(p.replace(/^\s*\d+\s*/, ''));
  }
  const NAME_RE = new RegExp('\\b(' + [...names].sort((a, b) => b.length - a.length).map(esc).join('|') + ')s?\\b', 'g');
  const maskForm = s => (' ' + fold(s) + ' ').replace(/\$\s?\d[\d,]*(\.\d+)?/g, ' $ ').replace(/\b\d{1,2}(:\d\d)?\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/g, ' T ')
    .replace(/\b\d{1,2}:\d\d\b/g, ' T ').replace(NAME_RE, ' N ').replace(/\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b\.?/g, ' M ')
    .replace(/\b(mon|tues|wednes|thurs|fri|satur|sun)days?\b/g, ' W ').replace(/\d+(st|nd|rd|th)?%?/g, ' # ').replace(/[^a-z#$ ]+/g, ' ').replace(/\s+/g, ' ').trim();

  function rendered(b, f = factsOf(b)) {
    const r = {};
    for (const [k, v] of Object.entries(f)) {
      if (typeof v !== 'string') continue;
      let x = /^\d{4}-\d\d-\d\d$/.test(v) ? zone.longDate(v) : v.replace(/\b([01]\d|2[0-3]):([0-5]\d)\b/g, m => zone.clock(m));
      if (b.kind === 'club' && x !== v && k === 'weekday_hours') x = 'Monday to Friday, ' + x;
      if (b.kind === 'club' && x !== v && k === 'weekend_hours') x = 'Saturday and Sunday, ' + x;
      if (k === 'days' && v === 'weekdays') x = 'Monday to Friday';
      if (x !== v) r[k] = x;
    }
    return r;
  }
  const required = (b, f) => Object.entries(f).filter(([k]) => !(SKIP[b.kind] || []).includes(k));
  function mustState(b, f = factsOf(b), r = rendered(b, f)) {
    const out = required(b, f).map(([k, v]) => k.replace(/_/g, ' ') + ': ' + (r[k] !== undefined ? r[k] : Array.isArray(v) ? v.join('; ') : String(v)));
    if (b.kind === 'hours') out.push('exactly one sentence');
    return out;
  }
  function allowedText(b, f, r) {
    const g = groups[b.kind] || {};
    let s = JSON.stringify(f) + ' ' + JSON.stringify(r) + ' ' + (b.about || '') + ' ' + (g.context || '');
    if ((b.kind === 'announcement' || b.kind === 'trainer') && typeof f.club === 'string') s += ' ' + (amenitiesOf.get(fold(f.club)) || []).join(' ');
    return s;
  }
  const factStrings = f => Object.values(f).flatMap(v => (Array.isArray(v) ? v : [v])).filter(v => typeof v === 'string' && v.length > 3).map(fold)
    .sort((a, b) => b.length - a.length);

  function factProblems(b, f, r, content) {
    const t = fold(content), err = [], need = (ok, what) => {if (!ok) err.push('must state ' + what);};
    const times = new Set(timesIn(content).out.map(x => x.min));
    for (const [k, v] of required(b, f)) {
      for (const x of Array.isArray(v) ? v : [v]) {
        const label = k.replace(/_/g, ' ') + ' (' + (r[k] !== undefined && !Array.isArray(v) ? r[k] : x) + ')';
        if (typeof x === 'number') need(x === 0 ? /\b(no|zero|none|not)\b|(^|[^\d])0([^\d]|$)/.test(t) : hasCount(t, x), label);
        else if (typeof x !== 'string') continue;
        else if (k === 'applies_to' && x === 'all clubs') need(ALL_CLUBS.test(t), 'that it covers every Lungelot club');
        else if (k === 'address') {
          const street = x.split(',').find(p => /^\s*\d/.test(p)) || x.split(',')[0];
          need(t.includes(fold(street.trim())), 'the street address "' + street.trim() + '"');
        } else if (NAME_KEYS.has(k)) need(t.includes(fold(x)), k.replace(/_/g, ' ') + ' "' + x + '"');
        else if (LONG_DATE.test(x) || /^\d{4}-\d\d-\d\d$/.test(x)) need(dateSeen(content, [...datesIn(x)][0]), label);
        else if (/\b\d\d:\d\d\b/.test(x)) need([...x.matchAll(/\b(\d\d):(\d\d)\b/g)].every(m => times.has(Number(m[1]) * 60 + Number(m[2]))), label);
        else if (/^\d{4}$/.test(x)) need(new RegExp('\\b' + x + '\\b').test(t), label);
        else need(hasPhrase(t, x) || (typeof r[k] === 'string' && !Array.isArray(v) && hasPhrase(t, r[k])), label);
      }
    }
    return err;
  }

  function figureProblems(at, content) {
    const err = [], fa = fold(at), dates = datesIn(at);
    const allowedNumbers = new Set([...at.matchAll(/\d+/g)].map(m => Number(m[0])).concat(numberWords(fa).map(x => x.value)));
    const allowedTimes = new Set(timesIn(at).out.map(x => x.min));
    const months = new Set([...dates].map(d => Number(d.slice(5, 7))).concat(MONTHS.map((m, i) => (new RegExp('\\b' + m + '\\b').test(fa) ? i + 1 : 0))));
    const weekdays = new Set([...dates].map(d => WEEKDAY_OF[zone.weekday(d)]));
    for (const m of fa.matchAll(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/g)) weekdays.add(m[1]);
    let t = content.replace(/\$\s?\d[\d,]*(\.\d\d)?/g, x => {err.push('the amount "' + x + '" is not in the facts'); return ' ';});
    if (/\b\d{1,2}\/\d{1,2}\b/.test(t)) err.push('a numeric date: write dates as the facts give them');
    t = t.replace(DATE_RE, (x, mon, day, year) => {
      const mm = MONTH_IDX[mon.slice(0, 3).toLowerCase()], dd = Number(day);
      if (![...dates].some(d => Number(d.slice(5, 7)) === mm && Number(d.slice(8, 10)) === dd && (!year || d.slice(0, 4) === year))) err.push('the date "' + x.trim() + '" is not in the facts');
      return ' ';
    });
    const tm = timesIn(t);
    for (const x of tm.out) if (!allowedTimes.has(x.min)) err.push('the time "' + x.text.trim() + '" is not in the facts');
    for (const m of tm.rest.matchAll(/\d+/g)) if (!allowedNumbers.has(Number(m[0]))) err.push('the number "' + m[0] + '" is not in the facts');
    const low = fold(tm.rest);
    for (const x of numberWords(low)) if (!allowedNumbers.has(x.value)) err.push('the number "' + x.text + '" is not in the facts');
    for (const m of low.matchAll(/\b(january|february|march|april|june|july|august|september|october|november|december)\b/g)) {
      if (!months.has(MONTHS.indexOf(m[1]) + 1)) err.push('the month "' + m[1] + '" is not in the facts');
    }
    if (/\b(in|of|through|until|since|from|by|early|late|mid|this|next|last)[- ]may\b/.test(low) && !months.has(5)) err.push('the month "May" is not in the facts');
    for (const m of fold(content).matchAll(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/g)) if (!weekdays.has(m[1])) err.push('the weekday "' + m[1] + '" is not in the facts');
    for (const m of low.matchAll(SEASONS)) if (!fa.includes(m[1])) err.push('the season "' + m[1] + '" is not in the facts');
    return err;
  }

  function nameProblems(at, content) {
    const ok = new Set(fold(at).split(/[^a-z0-9.']+/).map(w => w.replace(/'s$/, '').replace(/^\.+|\.+$/g, '')).filter(Boolean));
    const bad = new Set();
    for (const m of content.matchAll(/\b[A-Z][A-Za-z'-]*/g)) {
      const w = fold(m[0]).replace(/'s$/, '');
      if (GLOBAL_OK.has(w) || ok.has(w)) continue;
      const start = /(^\s*|[.!?:]["')]?\s+|["(-]\s*)$/.test(content.slice(0, m.index));
      if (!start || COMMON_NAMES.has(w)) bad.add(m[0]);
    }
    return bad.size ? ['names a person, place, brand or thing that is not in the facts: ' + [...bad].join(', ')] : [];
  }

  function vocabularyProblems(b, f, at, content) {
    const err = [], fa = fold(at);
    let t = fold(content);
    for (const s of factStrings(f)) t = t.split(s).join(' ');
    if (b.kind === 'announcement' || b.kind === 'trainer') for (const a of amenitiesOf.get(fold(f.club || '')) || []) t = t.split(fold(a)).join(' ');
    const claim = t.match(CLAIMS);
    if (claim) err.push('a health, medical, weight or result claim ("' + claim[0] + '")');
    const cred = t.match(CREDENTIALS);
    if (cred) err.push('a credential, competition or experience claim ("' + cred[0] + '")');
    for (const m of t.matchAll(RULE_WORDS)) {
      const stem = /\s/.test(m[1]) ? m[1] : m[1].length <= 5 ? m[1].replace(/s$/, '') : m[1].slice(0, 5);
      if (!fa.includes(stem)) {err.push('states a rule, fee or price term the facts do not give ("' + m[1] + '")'); break;}
    }
    for (const [re, okRe] of AMENITIES) {
      const m = t.match(re);
      if (m && !okRe.test(fa)) err.push('mentions "' + m[0] + '", which the facts do not give');
    }
    if (b.kind === 'club' || b.kind === 'announcement' || b.kind === 'trainer') {
      const extra = Object.entries(EQUIPMENT_OF).filter(([k]) => fa.includes(k)).map(([, v]) => v).join(' ');
      for (const m of t.matchAll(EQUIPMENT)) {
        const stem = m[1].replace(/s$/, '').slice(0, 5);
        if (!fa.includes(stem) && !extra.includes(stem)) {err.push('mentions "' + m[1] + '", which the facts do not give'); break;}
      }
    }
    return err;
  }

  function kindProblems(b, f, e) {
    const err = [], t = fold(e.text);
    if (b.kind === 'hours' && (sentencesAll(e.text).length !== 1 || !/[.!]$/.test(e.text))) err.push('must be exactly one sentence');
    if (b.kind === 'trainer' && /\b(i|i'm|i've|i'll|my|me)\b/.test(t)) err.push('must be written in the third person');
    if (b.kind === 'session' && !/\b(i|we|i'll|we'll|i'm|we're|i've|we've|my|our|let's|us)\b/.test(t)) err.push('must be written by the trainer in the first person');
    if (b.kind === 'agreement' && /^[A-Za-z ,&-]{1,40}:/.test(e.text)) err.push('opens with a heading');
    if (b.title_chars) {
      const title = e.title || '';
      if (!title) err.push('no title');
      else {
        if (title.length > b.title_chars) err.push('title has ' + title.length + ' characters, over ' + b.title_chars);
        const n = words(title);
        if (n < 2 || n > 12) err.push('title has ' + n + ' words, outside 2-12');
        if (/\.$/.test(title)) err.push('title ends with a period');
        if (!/^[\x20-\x7E]+$/.test(title)) err.push('title has characters outside plain ASCII');
        if (/[*_`#[\]|<>{}\\]/.test(title)) err.push('title has markdown');
      }
    } else if (e.title !== undefined) err.push('has a title, which this kind does not take');
    return err;
  }

  // Problems of one entry {text, title?} against its brief.
  function problems(b, e) {
    const text = e && typeof e.text === 'string' ? e.text : '';
    if (!text.trim()) return ['empty text'];
    const f = factsOf(b), r = rendered(b, f), err = [];
    const content = b.title_chars && e.title ? e.title + '. ' + text : text;
    if (PLACEHOLDERS.includes(fold(text).trim()) || (e.title && PLACEHOLDERS.includes(fold(e.title).trim()))) err.push('placeholder text');
    const n = words(text);
    if (n < b.words[0] || n > b.words[1]) err.push(n + ' words, outside ' + b.words[0] + '-' + b.words[1]);
    if (b.max_chars && text.length > b.max_chars) err.push(text.length + ' characters, over ' + b.max_chars);
    if (!/^[\x20-\x7E]+$/.test(text)) err.push('characters outside plain ASCII');
    if (/\*\*|__|`|#|\[|\]|\||<|>|\{|\}|\\/.test(text) || /^\s*([-*]|\d+\.)\s/.test(text)) err.push('markdown or list formatting');
    if (/https?:|www\.|@|\.(com|net|org|io|gov)\b/i.test(content)) err.push('a link or email address');
    err.push(...extra(content));
    const brit = fold(content).match(BRITISH);
    if (brit) err.push('a British spelling ("' + brit[0] + '")');
    const at = allowedText(b, f, r);
    err.push(...factProblems(b, f, r, content), ...figureProblems(at, content), ...nameProblems(at, content), ...vocabularyProblems(b, f, at, content),
      ...kindProblems(b, f, e));
    return [...new Set(err)];
  }

  // The bank's sentence, title and opening index; an entry never conflicts with itself.
  function createIndex() {
    const index = {exact:new Map(), masked:new Map(), opening:new Map(), title:new Map()}, owned = new Map();
    const keysOf = (b, e) => {
      const keys = [];
      for (const s of sentencesOf(e.text)) keys.push(['exact', exactForm(s)], ['masked', maskForm(s)]);
      keys.push(['opening', b.kind + '|' + opening(e.text)]);
      if (e.title) keys.push(['title', maskForm(e.title)]);
      return keys;
    };
    function add(b, e) {
      remove(b.key);
      const keys = keysOf(b, e);
      for (const [k, v] of keys) {const set = index[k].get(v) || new Set(); set.add(b.key); index[k].set(v, set);}
      owned.set(b.key, keys);
    }
    function remove(key) {
      for (const [k, v] of owned.get(key) || []) {const set = index[k].get(v); if (set) {set.delete(key); if (!set.size) index[k].delete(v);}}
      owned.delete(key);
    }
    function conflicts(b, e) {
      const err = [], other = set => [...(set || [])].filter(o => o !== b.key);
      for (const s of sentencesOf(e.text)) {
        const x = other(index.exact.get(exactForm(s))), m = x.length ? [] : other(index.masked.get(maskForm(s)));
        if (x.length) err.push('the sentence "' + s + '" is already used in ' + x[0]);
        else if (m.length) err.push('the sentence "' + s + '" repeats the wording of a sentence in ' + m[0] + ' with other names or figures');
      }
      const o = other(index.opening.get(b.kind + '|' + opening(e.text)));
      if (o.length) err.push('the opening "' + e.text.split(' ').slice(0, 4).join(' ') + '" is the same as in ' + o[0]);
      if (e.title) {
        const tt = other(index.title.get(maskForm(e.title)));
        if (tt.length) err.push('the title "' + e.title + '" repeats the title of ' + tt[0]);
      }
      return err;
    }
    return {add, remove, conflicts};
  }

  function reuse(entries) {
    const exact = new Map(), masked = new Map(), rows = {}, total = {sentences:0, exact:0, masked:0};
    const add = (m, k, id) => {const s = m.get(k) || new Set(); s.add(id); m.set(k, s);};
    const live = briefs.filter(b => entries[b.key] && typeof entries[b.key].text === 'string');
    for (const b of live) for (const s of sentencesOf(entries[b.key].text)) {add(exact, exactForm(s), b.key); add(masked, maskForm(s), b.key);}
    for (const b of live) {
      const row = rows[b.kind] = rows[b.kind] || {sentences:0, exact:0, masked:0};
      for (const s of sentencesOf(entries[b.key].text)) {
        row.sentences++; total.sentences++;
        if (exact.get(exactForm(s)).size > 1) {row.exact++; total.exact++;}
        if (masked.get(maskForm(s)).size > 1) {row.masked++; total.masked++;}
      }
    }
    const pct = (a, n) => (n ? Math.round(1000 * a / n) / 10 : 0), out = {};
    for (const [k, v] of [...Object.entries(rows).sort(), ['all', total]]) {
      out[k] = {sentences:v.sentences, repeated_exact:v.exact, repeated_exact_pct:pct(v.exact, v.sentences), repeated_masked:v.masked, repeated_masked_pct:pct(v.masked, v.sentences)};
    }
    return out;
  }

  return {byKey, factsOf, rendered, mustState, problems, createIndex, reuse, maskForm};
}

const REUSE_RULE = 'sentences of four or more words; a sentence counts as repeated when another bank entry has the same sentence (exact: case and punctuation folded; ' +
  'masked: also with amounts, times, dates, numbers and the names of clubs, trainers, members, holidays, plans, amenities, items and exercises replaced by placeholders)';
const VALIDATION = 'word range and max_chars of the brief (titles: 2-12 words within title_chars); plain ASCII prose without markdown, links or email addresses; every ' +
  'fact of the brief (must_state), holiday names word for word; no amount, date, weekday, month, season, time, count or number (in digits or words) that the brief ' +
  'does not give; no person, place, brand or other proper name outside the facts; no amenity, piece of equipment, rule, fee or price word, credential or ' +
  'experience claim, health, medical, weight or result claim that the facts do not give (a listed specialty may be named); hours notes are one sentence, trainer ' +
  'profiles third person, session notes first person; no sentence of four or more words, no title and no four-word opening of the same kind shared with another ' +
  'entry, exactly or with names, dates and numbers masked. Failed entries were drafted again with their problems.';
const HASHING = 'request_sha256: SHA-256 of the UTF-8 JSON array of the two messages of the request ([{role:"system",content},{role:"user",content}]); ' +
  'output_sha256: SHA-256 of the model\'s output text as produced, before any mapping; text_sha256 and title_sha256: SHA-256 of each accepted text and title ' +
  '(after typographic quotes, dashes and ellipses are mapped to ASCII), equal to sha256 and title_sha256 in the bank';
// The draft log holds only these keys and values: provenance (dates, the model id, batch, brief and record IDs, SHA-256 values, prompt files) and counts.
const LOG_SHAPE = {top:['schema', 'model', 'briefs', 'bank', 'prompts', 'checks', 'hashing', 'validation', 'summary', 'earlier_prompt_files', 'runs'],
  summary:['entries', 'drafted', 'words', 'title_words', 'words_by_kind', 'runs', 'repeated_sentences', 'reuse_rule'],
  run:['run', 'date', 'model', 'prompts', 'selected', 'accepted', 'left', 'batches'], batch:['batch', 'brief_ids', 'record_ids', 'attempts', 'left'],
  attempt:['request_sha256', 'output_sha256', 'accepted', 'failed_checks', 'text_sha256', 'title_sha256']};
const LOG_FIXED = {schema:'lungelot.drafting-log.v1', model:MODEL, briefs:'apps/lungelot/data/text/briefs.json', bank:'apps/lungelot/data/text/bank.json',
  prompts:'apps/lungelot/data/prompts/drafting/', checks:'apps/lungelot/scripts/check-text.cjs --check'};
function logShapeProblems(log, briefKeys, recordIds) {
  const err = [], HEX = /^[0-9a-f]{64}$/, only = (o, keys, where) => {for (const k of Object.keys(o || {})) if (!keys.includes(k)) err.push(where + ': unexpected key ' + k);};
  const keyList = (v, where) => {if (!Array.isArray(v) || v.some(k => !briefKeys.has(k))) err.push(where + ': not a list of brief keys');};
  const hashMap = (v, where) => {if (v !== undefined && (typeof v !== 'object' || Object.entries(v).some(([k, h]) => !briefKeys.has(k) || !HEX.test(h)))) err.push(where + ': not brief keys to SHA-256');};
  only(log, LOG_SHAPE.top, 'draft log');
  for (const [k, v] of Object.entries(LOG_FIXED)) if (log[k] !== v) err.push('draft log: ' + k + ' is not ' + v);
  if (log.hashing !== HASHING || log.validation !== VALIDATION) err.push('draft log: hashing or validation text differs from scripts/check-text.cjs');
  only(log.summary, LOG_SHAPE.summary, 'draft log summary');
  if (log.summary && log.summary.reuse_rule !== REUSE_RULE) err.push('draft log summary: reuse_rule differs from scripts/check-text.cjs');
  for (const [h, v] of Object.entries(log.earlier_prompt_files || {})) {
    only(v, ['file', 'content'], 'earlier prompt file');
    if (!HEX.test(h) || !Object.values(PROMPT_FILES).some(f => v.file === 'apps/lungelot/data/prompts/drafting/' + f)) err.push('earlier prompt file ' + h + ': unknown file');
  }
  (log.runs || []).forEach((r, i) => {
    const w = 'draft log run ' + (i + 1);
    only(r, LOG_SHAPE.run, w);
    if (r.run !== i + 1 || !/^\d{4}-\d\d-\d\d$/.test(r.date) || !Number.isInteger(r.selected) || !Number.isInteger(r.accepted)) err.push(w + ': run, date or counts malformed');
    for (const [k, p] of Object.entries(r.prompts || {})) {
      only(p, ['file', 'sha256'], w + ' prompt');
      if (!PROMPT_FILES[k] || p.file !== 'apps/lungelot/data/prompts/drafting/' + PROMPT_FILES[k] || !HEX.test(p.sha256)) err.push(w + ': prompt entry ' + k + ' malformed');
    }
    keyList(r.left, w + ' left');
    for (const b of r.batches || []) {
      const wb = w + ' batch ' + b.batch;
      only(b, LOG_SHAPE.batch, wb);
      if (!/^[a-z]+-\d\d$/.test(b.batch)) err.push(wb + ': malformed batch ID');
      keyList(b.brief_ids, wb + ' brief_ids'); keyList(b.left, wb + ' left');
      if (!Array.isArray(b.record_ids) || b.record_ids.some(x => !recordIds.has(x))) err.push(wb + ': record_ids not the briefs\' records');
      for (const a of b.attempts || []) {
        only(a, LOG_SHAPE.attempt, wb + ' attempt');
        if (!HEX.test(a.request_sha256) || !HEX.test(a.output_sha256)) err.push(wb + ': request or output SHA-256 malformed');
        keyList(a.accepted, wb + ' accepted'); keyList(a.failed_checks, wb + ' failed_checks');
        hashMap(a.text_sha256, wb + ' text_sha256'); hashMap(a.title_sha256, wb + ' title_sha256');
      }
    }
  });
  return err;
}
const entryWords = e => words(e.text || '');

// ---- --check ------------------------------------------------------------------------------------------------------------------
function checkAll({bankFile = BANK, logFile = LOG} = {}) {
  const briefs = readJson(BRIEFS).briefs, prompts = loadPrompts(), bank = readJson(bankFile), entries = bank.entries || {};
  const C = createChecker({briefs, groups:prompts.groups, hints:prompts.hints});
  const fail = [], stat = {}, index = C.createIndex();
  for (const b of briefs) if (entries[b.key] && typeof entries[b.key].text === 'string') index.add(b, entries[b.key]);
  let wordsTotal = 0, titleWords = 0;
  for (const b of briefs) {
    const e = entries[b.key], s = stat[b.kind] = stat[b.kind] || {entries:0, failed:0, words:0};
    s.entries++;
    const err = [];
    if (!e || typeof e.text !== 'string') err.push('no entry in the bank');
    else {
      s.words += entryWords(e); wordsTotal += entryWords(e); titleWords += e.title ? words(e.title) : 0;
      for (const k of Object.keys(e)) if (!ENTRY_FIELDS.includes(k)) err.push('unexpected field ' + k);
      if (e.source !== 'drafted') err.push('source is not drafted');
      if (e.model !== MODEL) err.push('model is not ' + MODEL);
      if (e.brief_sha256 !== b.brief_sha256) err.push('stale: brief_sha256 differs from the brief');
      if (e.sha256 !== sha(e.text)) err.push('sha256 does not match the text');
      if (b.title_chars && e.title_sha256 !== sha(e.title || '')) err.push('title_sha256 does not match the title');
      err.push(...C.problems(b, e), ...index.conflicts(b, e));
    }
    if (err.length) {s.failed++; fail.push(b.key + ': ' + err.join('; '));}
  }
  const keys = new Set(briefs.map(b => b.key));
  for (const k of Object.keys(entries)) if (!keys.has(k)) fail.push(k + ': bank entry without a brief');
  if (/https?:|@|\/(home|tmp)\b/i.test(JSON.stringify(bank))) fail.push('bank: a link, path or address');
  const seeds = [];
  for (const rel of SEED_FILES) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) continue;
    const ids = readJson(p).agreement.text_ids || [];
    seeds.push(rel);
    for (const k of ids) if (!entries[k] || typeof entries[k].text !== 'string') fail.push(rel + ': agreement.text_ids ' + k + ' is not in the bank');
  }
  const log = fs.existsSync(logFile) ? readJson(logFile) : null;
  if (!log) fail.push('no draft log');
  else {
    fail.push(...logShapeProblems(log, keys, new Set(briefs.map(b => b.record_id))));
    const last = {}, lastTitle = {}, earlier = log.earlier_prompt_files || {};
    for (const [h, v] of Object.entries(earlier)) if (sha(v.content) !== h) fail.push('draft log: earlier prompt file ' + v.file + ' does not match its SHA-256');
    (log.runs || []).forEach((run, i) => {
      if (run.model !== MODEL) fail.push('draft log run ' + (i + 1) + ': model is not ' + MODEL);
      for (const [k, p] of Object.entries(run.prompts || {})) {
        if (p.sha256 !== prompts.files[k].sha256 && !earlier[p.sha256]) fail.push('draft log run ' + (i + 1) + ': prompt file ' + p.file + ' is neither the current file nor kept');
      }
      for (const bt of run.batches || []) for (const a of bt.attempts || []) {
        Object.assign(last, a.text_sha256 || {});
        Object.assign(lastTitle, a.title_sha256 || {});
      }
    });
    const cur = (log.runs || []).length ? log.runs[log.runs.length - 1].prompts : null;
    if (cur) for (const [k, p] of Object.entries(prompts.files)) if (!cur[k] || cur[k].sha256 !== p.sha256) fail.push('draft log: the last run did not use the current ' + p.file);
    for (const b of briefs) {
      const e = entries[b.key];
      if (!e) continue;
      if (last[b.key] !== e.sha256) fail.push(b.key + ': the text is not the one the draft log accepted last');
      if (b.title_chars && lastTitle[b.key] !== e.title_sha256) fail.push(b.key + ': the title is not the one the draft log accepted last');
    }
    const sm = log.summary || {};
    if (sm.entries !== briefs.length || sm.words !== wordsTotal) fail.push('draft log: summary does not match the bank (' + sm.entries + ' entries, ' + sm.words + ' words)');
  }
  const kinds = Object.fromEntries(Object.entries(stat).sort());
  return {summary:{checked_with:'apps/lungelot/scripts/check-text.cjs', bank:'apps/lungelot/' + path.relative(ROOT, bankFile).split(path.sep).join('/'),
    briefs:briefs.length, entries:Object.keys(entries).length, failed:Object.values(stat).reduce((n, s) => n + s.failed, 0), problems:fail.length,
    words:wordsTotal, title_words:titleWords, kinds, seeds_checked:seeds, runs:log ? (log.runs || []).length : 0, reuse:C.reuse(entries).all}, fail};
}

module.exports = {MODEL, PROMPT_FILES, PLACEHOLDERS, REUSE_RULE, VALIDATION, HASHING, ROOT, BRIEFS, BANK, DIR, LOG,
  sha, fold, normalize, sentencesOf, words, loadPrompts, createChecker, checkAll};

if (require.main === module) {
  const has = f => process.argv.includes(f);
  const arg = f => {const i = process.argv.indexOf(f); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;};
  const bankFile = arg('--bank') ? path.resolve(arg('--bank')) : BANK;
  if (has('--reuse')) {
    const prompts = loadPrompts(), C = createChecker({briefs:readJson(BRIEFS).briefs, groups:prompts.groups, hints:prompts.hints});
    const r = C.reuse(readJson(bankFile).entries || {});
    console.log('kind'.padEnd(14) + 'sentences  repeated(exact)  repeated(masked)');
    for (const [k, v] of Object.entries(r)) console.log(k.padEnd(14) + String(v.sentences).padStart(9) + (v.repeated_exact + ' ' + v.repeated_exact_pct + '%').padStart(17) +
      (v.repeated_masked + ' ' + v.repeated_masked_pct + '%').padStart(18));
    console.log('(' + REUSE_RULE + ')');
  } else if (has('--check')) {
    const {summary, fail} = checkAll({bankFile});
    if (arg('--json')) fs.writeFileSync(path.resolve(arg('--json')), JSON.stringify({...summary, failures:fail}, null, 1) + '\n');
    console.log(JSON.stringify(summary, null, 1));
    for (const x of fail.slice(0, Number(arg('--limit') || 40))) console.log('  ' + x);
    console.log((fail.length ? 'FAIL' : 'PASS') + ' text: ' + summary.entries + ' entries for ' + summary.briefs + ' briefs, ' + summary.words + ' words (titles ' +
      summary.title_words + ' more), failed ' + summary.failed + ', problems ' + fail.length);
    process.exit(fail.length ? 1 : 0);
  } else {
    console.error('usage: node scripts/check-text.cjs --check|--reuse [--bank FILE] [--json FILE] [--limit N]');
    process.exit(2);
  }
}
