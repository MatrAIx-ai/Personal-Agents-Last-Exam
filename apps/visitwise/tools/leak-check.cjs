#!/usr/bin/env node
'use strict';
// Leak check, v3. Clinicians' names, practices, street addresses, map points and practice phones are public
// business facts and are kept as published (env-real-data rule 7), so they are not searched for. What must not reach
// the package is what is private now:
//
//   household   the household is invented (people_fields: people invented). Its people must not be real people:
//               no household full name may be a clinician's name (the package catalog of all ten cities, CMS Los
//               Angeles County rows, Zocdoc listings),
//               and no household "First L." may be a reviewer label shown on a saved page. Household names must
//               not appear in public records (data/catalog: providers, practices, locations, reviews, carriers,
//               plans). Every phone number in a private record or in a binding (fixtures/ and seeds/binding.json) is
//               a reserved 555-0100..0199 number (or repeats a published phone of the catalog, a public reference),
//               every email address is on a reserved domain (example.com/.net/.org, .example, .test, .invalid), and
//               no public record carries a 555-01xx number (tests/fixtures/catalog is wholly fictional and is not
//               read as public records).
//   raw-text    review text and the About text are rewritten (text_policy rewritten, rule 10). No run of 8 words of
//               a saved review, About text, card bio or card review snippet may appear in the package when most of
//               the run is ordinary prose (at least 4 of its words written in lower case on the page; a run that
//               is mostly a name, such as "the Tufts University School of Medicine PA Program", is a published
//               fact). A saved text of 4 to 7 words may not appear whole.
//   session     the pages were saved from the author's own browser session. No session or page-instance value from
//               the saved pages may appear: query values of key, apikey, *token, session*, sid, visitor*, anon*,
//               uid, user*, client_id and device* parameters in the pages' URLs (8+ characters), Google API keys
//               (AIza...), JSON web tokens and cookie headers. Nor may the local machine: the account name, the home
//               folder, the raw folder or the checkout path. <raw>/visitwise-work/session-terms.json
//               ({"terms": [...]}, local only) adds terms, e.g. the author's own name and email.
//
//   node tools/leak-check.cjs [--raw <raw>] [--report <file>] [--show] [<file or folder>...]
//
// Defaults: the raw folder next to the checkout (tools/cms-index.cjs DEFAULT_RAW), and the whole package as the
// target (node_modules and .git skipped; text files only). Parsed records come from <raw>/visitwise-work/zocdoc
// (npm run zocdoc:parse) and <raw>/visitwise-work/cms-index.json; the saved pages are the files pages.jsonl names.
// JSON files are walked value by value (keys are not data), other text files line by line. A hit prints the file,
// the JSON path or line, the rule and a masked term (--show prints the term itself on stdout; the report never
// does, and never paste --show output anywhere public). Exit 1 if anything is found. Exit 2 if the check could not
// do its work: an unknown option, a target that does not exist, no file to scan, or no saved text, page or name to
// look for. Node built-ins only.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const APP_DIR = path.join(__dirname, '..');
const CMS = require('./cms-index.cjs');

const TEXT_EXT = new Set(['.json', '.jsonl', '.js', '.cjs', '.mjs', '.md', '.txt', '.html', '.htm', '.csv', '.svg', '.css', '.xml', '.yml', '.yaml', '.sh', '.py']);
const SKIP_DIRS = new Set(['node_modules', '.git']);
const RUN = 8, MIN_PROSE = 4, SHORT_MIN = 4;
const PUBLIC_KINDS = ['carriers', 'plans', 'practices', 'locations', 'providers', 'reviews'];
// Everything in a v3 seed is private: it holds one account and no catalog. Its `reviews` are the household's own.
const PRIVATE_KINDS = ['account', 'household', 'appointments', 'fees', 'notices', 'holds', 'slot_overrides', 'saved', 'reviews', 'provider_changes', 'simulated_reviews', 'password_resets'];
const isSeed = f => /^seeds\/(?:default|users\/.+)\.json$/.test(f) || f === 'fixtures/minimal.json';
const isCatalog = f => /^data\/catalog\/[^/]+\.json$/.test(f);
const BINDINGS = ['fixtures/binding.json', 'seeds/binding.json'];
const SESSION_PARAM = /^(key|apikey|api_key|access_token|token|[a-z_]*_token|session[a-z_]*|sid|visitor[a-z_]*|anon[a-z_]*|uid|user[a-z_]*|client_id|device[a-z_]*)$/i;
const RESERVED_MAIL = /@(?:[a-z0-9-]+\.)*(?:example\.(?:com|net|org)|[a-z0-9-]+\.(?:example|test|invalid|localhost))$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
// US phone numbers written in the usual ways: (310) 555-0123, 310-555-0123, 310.555.0123, +1 310 555 0123.
const PHONE = /(?:\+?1[\s.-]?)?\(?\b(\d{3})\)?[\s.-]?(\d{3})[\s.-](\d{4})\b/g;
const reserved = (exch, line) => exch === '555' && Number(line) >= 100 && Number(line) <= 199;

// Words with their case kept; folded words for matching.
function caseWords(s) {
  const f = String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019`]/g, '').replace(/[^A-Za-z0-9]+/g, ' ').trim();
  return f ? f.split(' ') : [];
}
const fold = s => caseWords(s).join(' ').toLowerCase();
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const readJsonl = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)) : []);

// ---- terms -----------------------------------------------------------------------------------------------

// Raw expression: every saved review, About text, card bio and card review snippet.
function rawTexts(zocdocDir) {
  const out = [];
  const clean = t => String(t || '').replace(/\s*show (?:more|less)\s*$/i, '').replace(/\.\.\.$|\u2026$/, '').trim();
  for (const p of readJsonl(path.join(zocdocDir, 'profiles.jsonl'))) {
    if (p.about) out.push({kind: 'about', text: clean(p.about)});
    for (const r of p.reviews || []) if (r.text) out.push({kind: 'review', text: clean(r.text)});
  }
  for (const l of readJsonl(path.join(zocdocDir, 'listings.jsonl'))) {
    if (l.bio_snippet) out.push({kind: 'card bio', text: clean(l.bio_snippet)});
    if (l.review_snippet) out.push({kind: 'card review', text: clean(typeof l.review_snippet === 'string' ? l.review_snippet : l.review_snippet.text)});
  }
  const seen = new Set();
  return out.filter(t => t.text && !seen.has(t.text) && seen.add(t.text));
}
function textTerms(texts) {
  const runs = new Map(), whole = new Map();
  for (const t of texts) {
    const cw = caseWords(t.text), lw = cw.map(w => w.toLowerCase());
    if (lw.length >= SHORT_MIN && lw.length < RUN) { whole.set(lw.join(' '), t.kind); continue; }
    for (let i = 0; i + RUN <= lw.length; i++) {
      const prose = cw.slice(i, i + RUN).filter(w => /^[a-z]/.test(w)).length;
      if (prose >= MIN_PROSE) runs.set(lw.slice(i, i + RUN).join(' '), t.kind);
    }
  }
  return {runs, whole};
}

// Session and page-instance values in the saved pages' URLs.
function sessionTerms(raw, pages) {
  const {readMhtml} = require('./zocdoc-mhtml.cjs');
  const terms = new Map();
  const add = (v, kind) => { if (v && v.length >= 8 && !terms.has(v)) terms.set(v, kind); };
  const fromUrl = u => {
    let x;
    try { x = new URL(u.replace(/&amp;/g, '&')); } catch { return; }
    for (const [k, v] of x.searchParams) if (SESSION_PARAM.test(k)) add(v, 'session parameter ' + k);
  };
  let files = 0;
  for (const p of pages) {
    const file = path.join(raw, p.file);
    if (!fs.existsSync(file)) continue;
    const m = readMhtml(file);
    files++;
    fromUrl(m.snapshotLocation || '');
    for (const part of m.parts) if (part.location) fromUrl(part.location);
    const html = m.html();
    for (const u of html.match(/https?:\/\/[^"'\s<>()]+/g) || []) fromUrl(u);
    for (const k of html.match(/AIza[0-9A-Za-z_-]{35}/g) || []) add(k, 'API key');
  }
  // The local machine.
  // A container may run under a number that has no account; then there is no account name to find, and a home folder only if HOME names one.
  const local = get => { try { return get(); } catch (e) { if (e.code === 'ERR_SYSTEM_ERROR') return ''; throw e; } };
  const me = local(() => os.userInfo().username) || process.env.USER || '';
  if (me.length >= 3) terms.set(me, 'local account name');
  for (const d of [local(() => os.homedir()), path.resolve(raw), path.resolve(APP_DIR, '..', '..')]) if (d && d.length > 1) terms.set(d, 'local path');
  const extra = path.join(raw, 'visitwise-work', 'session-terms.json');
  if (fs.existsSync(extra)) for (const t of JSON.parse(fs.readFileSync(extra, 'utf8')).terms || []) if (String(t).length >= 3) terms.set(String(t), 'local session term');
  return {terms, files};
}

// Real people: clinicians (CMS rows and Zocdoc cards) and reviewer labels.
function realPeople(raw, zocdocDir, catalogs) {
  const names = new Set(), reviewers = new Set();
  for (const {data} of catalogs) for (const p of data.providers || []) {
    const first = fold(p.first_name || ''), last = fold(p.last_name || '');
    if (first && last) { names.add(first + ' ' + last); if (p.middle_name) names.add(first + ' ' + fold(p.middle_name) + ' ' + last); }
  }
  let cms = 0;
  const idx = path.join(raw, 'visitwise-work', 'cms-index.json');
  if (fs.existsSync(idx)) for (const c of CMS.load(raw).byNpi.values()) {
    cms++;
    const first = fold(c.first_name), last = fold(c.last_name);
    if (first && last) { names.add(first + ' ' + last); if (c.middle_name) names.add(first + ' ' + fold(c.middle_name) + ' ' + last); }
  }
  for (const l of readJsonl(path.join(zocdocDir, 'listings.jsonl'))) {
    const n = l.name || {};
    if (n.person && n.first && n.last) names.add(fold(n.first) + ' ' + fold(n.last));
  }
  for (const p of readJsonl(path.join(zocdocDir, 'profiles.jsonl'))) for (const r of p.reviews || []) if (r.author_label) reviewers.add(fold(r.author_label));
  return {names, reviewers, cms};
}

// The household's people, from every seed and binding.
function householdPeople(seeds, bindings) {
  const people = new Map();
  for (const {data} of seeds) for (const p of (data.household && data.household.patients) || []) {
    if (p.first_name && p.last_name) people.set(fold(p.first_name + ' ' + p.last_name), {first: p.first_name, last: p.last_name});
  }
  for (const {data} of bindings) for (const p of data.people || []) {
    const ws = String(p.name || '').trim().split(/\s+/);
    if (ws.length >= 2) people.set(fold(p.name), {first: ws[0], last: ws[ws.length - 1]});
  }
  return people;
}

// ---- checks ----------------------------------------------------------------------------------------------

function walkJson(v, at, visit) {
  if (typeof v === 'string' || typeof v === 'number') visit(String(v), at);
  else if (Array.isArray(v)) v.forEach((x, i) => walkJson(x, `${at}[${i}]`, visit));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walkJson(v[k], /^[A-Za-z_$][\w$]*$/.test(k) ? `${at}.${k}` : `${at}[${JSON.stringify(k)}]`, visit);
}
function listFiles(p, out) {
  if (!fs.existsSync(p)) return out;
  const st = fs.statSync(p);
  if (st.isDirectory()) { for (const e of fs.readdirSync(p).sort()) if (!SKIP_DIRS.has(e)) listFiles(path.join(p, e), out); }
  else if (st.isFile() && TEXT_EXT.has(path.extname(p).toLowerCase())) out.push(p);
  return out;
}

function scanText(s, T, onHit) {
  const lw = caseWords(s).map(w => w.toLowerCase());
  if (lw.length >= RUN) for (let i = 0; i + RUN <= lw.length; i++) {
    const k = lw.slice(i, i + RUN).join(' ');
    if (T.text.runs.has(k)) { onHit('raw-text', k, T.text.runs.get(k)); i += RUN - 1; }
  }
  if (lw.length >= SHORT_MIN) {
    const all = ' ' + lw.join(' ') + ' ';
    for (const [k, kind] of T.text.whole) if (all.includes(' ' + k + ' ')) onHit('raw-text', k, kind);
  }
  for (const [t, kind] of T.session.terms) if (s.includes(t)) onHit('session', t, kind);
  for (const k of s.match(/AIza[0-9A-Za-z_-]{35}/g) || []) onHit('session', k, 'API key');
  for (const k of s.match(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/g) || []) onHit('session', k, 'JSON web token');
  if (/^\s*(?:set-)?cookie\s*:/im.test(s)) onHit('session', 'cookie header', 'cookie header');
}

// Contacts in private records: reserved numbers and domains only. Public records: no reserved number.
// A private record may repeat a practice's or location's published phone of the same seed (public_references).
function scanContacts(s, isPrivate, onHit, publicPhones = new Set()) {
  for (const m of s.matchAll(PHONE)) {
    const ok = reserved(m[2], m[3]) || (isPrivate && publicPhones.has(m[1] + m[2] + m[3]));
    if (isPrivate && !ok) onHit('household', m[0], 'private phone not 555-0100..0199');
    if (!isPrivate && ok) onHit('household', m[0], 'reserved 555 number in a public record');
  }
  if (isPrivate) for (const e of s.match(EMAIL) || []) if (!RESERVED_MAIL.test(e)) onHit('household', e, 'private email not on a reserved domain');
}

function checkSeeds(seeds, catalogs, bindings, T, push) {
  const people = householdPeople(seeds, bindings);
  // The household's people are not real people.
  for (const [k, p] of people) {
    if (T.real.names.has(k)) push('(household)', k, 'household', k, 'household name is a real clinician\'s name');
    const label = fold(p.first + ' ' + p.last[0]);
    if (T.real.reviewers.has(label)) push('(household)', k, 'household', label, 'household "First L." is a reviewer label on a saved page');
  }
  const names = [...people.keys()], byWord = new Map();
  for (const n of names) { const w = n.split(' ')[0]; if (!byWord.has(w)) byWord.set(w, []); byWord.get(w).push(n); }
  const phones = new Set();
  for (const {file, data} of catalogs) {
    for (const r of [...(data.practices || []), ...(data.locations || [])]) { const d = String(r.phone || '').replace(/\D/g, '').slice(-10); if (d.length === 10) phones.add(d); }
    for (const kind of PUBLIC_KINDS) walkJson(data[kind] || [], '$.' + kind, (s, at) => {
      const f = fold(s);
      for (const w of new Set(f.split(' '))) for (const n of byWord.get(w) || []) if ((' ' + f + ' ').includes(' ' + n + ' ')) push(file, at, 'household', n, 'household name in a public record');
      scanContacts(s, false, (rule, term, why) => push(file, at, rule, term, why));
    });
  }
  for (const {file, data} of seeds) for (const kind of PRIVATE_KINDS) walkJson(data[kind] ?? [], '$.' + kind, (s, at) =>
    scanContacts(s, true, (rule, term, why) => push(file, at, rule, term, why), phones));
  for (const {file, data} of bindings) walkJson(data, '$', (s, at) => scanContacts(s, true, (rule, term, why) => push(file, at, rule, term, why)));
  return people.size;
}

function loadTerms(raw, catalogs = []) {
  const zocdocDir = path.join(raw, 'visitwise-work', 'zocdoc');
  const pages = readJsonl(path.join(zocdocDir, 'pages.jsonl'));
  const texts = rawTexts(zocdocDir);
  const text = textTerms(texts);
  const session = sessionTerms(raw, pages);
  const real = realPeople(raw, zocdocDir, catalogs);
  return {text, session, real, counts: {saved_pages: session.files, raw_texts: texts.length, text_runs: text.runs.size, short_texts: text.whole.size,
    session_terms: session.terms.size, real_clinician_names: real.names.size, reviewer_labels: real.reviewers.size}};
}

function run({raw = CMS.DEFAULT_RAW, targets = [APP_DIR]} = {}) {
  const cannot = why => { throw Object.assign(new Error(why), {code: 'cannot_check'}); };
  for (const t of targets) if (!fs.existsSync(t)) cannot('No such file or folder to scan: ' + t);
  const files = targets.flatMap(t => listFiles(path.resolve(t), []));
  if (!files.length) cannot('There is no text file to scan.');
  const rel = f => path.relative(APP_DIR, f) || f, read = f => ({file: rel(f), data: JSON.parse(fs.readFileSync(f, 'utf8'))});
  // People, contacts and names are always compared over the whole package, whatever the targets are.
  const own = listFiles(path.join(APP_DIR, 'data', 'catalog'), []).filter(f => isCatalog(rel(f))).map(read);
  const catalogs = own.filter(c => c.file !== 'data/catalog/index.json'), index = own.filter(c => c.file === 'data/catalog/index.json');
  const seeds = [...listFiles(path.join(APP_DIR, 'seeds'), []), ...listFiles(path.join(APP_DIR, 'fixtures'), [])].filter(f => isSeed(rel(f))).map(read);
  const bindings = BINDINGS.map(f => path.join(APP_DIR, f)).filter(f => fs.existsSync(f)).map(read);
  const T = loadTerms(raw, catalogs);
  for (const k of ['saved_pages', 'raw_texts', 'real_clinician_names', 'reviewer_labels']) if (!T.counts[k]) cannot('There is nothing to look for: ' + k.replace(/_/g, ' ') + ' is 0. Is ' + '--raw' + ' the local raw folder?');
  const hits = [];
  const push = (file, where, rule, term, why) => hits.push({file, where, rule, term, why});
  for (const file of files) {
    const textIn = fs.readFileSync(file, 'utf8');
    const on = where => (rule, term, why) => push(rel(file), where, rule, term, why);
    let json = null;
    if (file.endsWith('.json')) { try { json = JSON.parse(textIn); } catch { json = null; } }
    if (json !== null) walkJson(json, '$', (s, at) => scanText(s, T, on(at)));
    else textIn.split('\n').forEach((l, i) => scanText(l, T, on('line ' + (i + 1))));
  }
  T.counts.household_people = checkSeeds(seeds, [...catalogs, ...index], bindings, T, push);
  Object.assign(T.counts, {accounts: seeds.length, catalog_files: catalogs.length});
  return {terms: T, files: files.map(rel), hits};
}

// A masked term shows no character of the term: its length and a hash prefix only.
const mask = t => '*'.repeat(Math.min(t.length, 8)) + ' (' + t.length + ' chars, sha256 ' + sha(t).slice(0, 8) + ')';

function main() {
  const args = process.argv.slice(2);
  const take = name => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
  const raw = path.resolve(take('--raw') || CMS.DEFAULT_RAW), report = take('--report');
  const show = args.includes('--show');
  const targets = args.filter(a => a !== '--show'), unknown = targets.find(a => a.startsWith('-'));
  if (unknown) { console.error('Unknown option: ' + unknown); process.exit(2); }
  let r;
  try { r = run({raw, targets: targets.length ? targets : [APP_DIR]}); }
  catch (e) { if (e.code !== 'cannot_check') throw e; console.error('The check could not run. ' + e.message); process.exit(2); }
  const byRule = {};
  for (const h of r.hits) byRule[h.rule] = (byRule[h.rule] || 0) + 1;
  const out = masked => [
    'Visitwise leak check v3 (tools/leak-check.cjs): household, raw-text, session',
    'terms: ' + Object.entries(r.terms.counts).map(([k, v]) => k.replace(/_/g, ' ') + ' ' + v).join(', '),
    'files scanned: ' + r.files.length,
    'hits: ' + r.hits.length + (r.hits.length ? ' (' + Object.entries(byRule).map(([k, v]) => k + ' ' + v).join(', ') + ')' : ''),
    ...r.hits.slice(0, 200).map(h => `  ${h.file} ${h.where}: ${h.rule} (${h.why}) "${masked ? mask(h.term) : h.term}"`),
    ...(r.hits.length > 200 ? [`  ... ${r.hits.length - 200} more`] : [])
  ];
  process.stdout.write(out(!show).join('\n') + '\n');
  if (report) fs.writeFileSync(report, out(true).join('\n') + '\n'); // the report never shows a term
  process.exit(r.hits.length ? 1 : 0);
}

if (require.main === module) main();
module.exports = {run, loadTerms, scanText, checkSeeds, fold, caseWords, rawTexts, textTerms};
