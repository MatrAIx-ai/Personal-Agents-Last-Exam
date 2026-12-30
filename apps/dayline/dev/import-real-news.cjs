#!/usr/bin/env node
'use strict';
// Adds the archive items a maintainer chose (dev/real-news-imports.json) to the committed real-news snapshot, from pages
// read earlier and kept outside the repository. It makes no request: every page comes from the raw folder's log
// (log.jsonl: url, time, status, sha256, file) and is refused if its bytes no longer match the logged hash.
// Sources: Wikinews, Global Voices, GOV.UK and Federal Reserve Board article pages (dev/real-news-sources.json, `archive`).
//
//   node dev/import-real-news.cjs --raw DIR [--now TIME] [--dry-run]     writes data/real-news/ and gui/public/real/
//   node dev/import-real-news.cjs --raw DIR --survey < urls              prints what each page would give, and why one is refused
//
// Text: the article's opening paragraphs, word for word, with markup removed (excerpt()). It stops before a block quote,
// a list, a heading or a table, and never skips a paragraph in between; a text shorter than its article says so in the
// edition's attribution. Nothing is summarised.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const R = require('./refresh-real-news.cjs');
const {CONFIG, IMPORTS, stripHtml, postAuthors, textProblem, itemRule, midnight, finish, importId} = R;
const PKG = path.resolve(__dirname, '..');
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const iso = ms => new Date(ms).toISOString().replace(/\.000Z$/, 'Z');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const EXCERPT_FROM = 350, EXCERPT_TO = 1100;   // characters: paragraphs are added until the first, never past the second (the first paragraph is always whole)
const EXCERPT_NOTE = '; excerpt: the opening of the article only', SUMMARY_NOTE = '; the summary points above the text left out';

// ---------- the raw folder ----------
function rawPages(dir) {
  const pages = new Map();
  for (const line of fs.readFileSync(path.join(dir, 'log.jsonl'), 'utf8').split('\n').filter(Boolean)) {
    const e = JSON.parse(line);
    if (e.status === 200) pages.set(e.url, e);
  }
  return url => {
    const e = pages.get(url);
    if (!e) throw Error('not in the raw folder: ' + url);
    const file = path.resolve(dir, e.file);
    if (!file.startsWith(path.resolve(dir) + path.sep)) throw Error('outside the raw folder: ' + e.file);
    const bytes = fs.readFileSync(file);
    if (sha256(bytes) !== e.sha256) throw Error('changed since it was read: ' + url);
    return {html: bytes.toString('utf8'), time: e.time, sha256: e.sha256, bytes: e.bytes, final_url: e.final_url};
  };
}

// ---------- HTML ----------
// An inline tag (a link, a span) ends inside a sentence, so it is removed without leaving a space (inline()).
const inline = html => html.replace(/<\/?(?:a|span|b|i|em|strong|link|u|small|cite|abbr|bdi|time|font|mark|q|s|wbr)\b[^>]*>/gi, '');
const clean = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, '');
// The inside of the element whose opening tag starts at `at`, and the index after its closing tag.
function element(html, at) {
  const open = html.slice(at).match(/^<([a-z0-9]+)\b[^>]*>/i);
  if (!open) return null;
  const re = new RegExp('<(/?)' + open[1] + '\\b[^>]*?(/?)>', 'gi');
  re.lastIndex = at; let depth = 0;
  for (let m; (m = re.exec(html));) {
    if (m[1]) depth--; else if (!m[2]) depth++;
    if (depth === 0) return {inner: html.slice(at + open[0].length, m.index), end: re.lastIndex, tag: open[1].toLowerCase()};
  }
  return null;
}
// A body without its picture captions, wherever they are set (Global Voices sets some inside a paragraph).
function dropCaptions(html) {
  for (let m; (m = html.match(/<div\b[^>]*class=["'][^"']*wp-caption[^>]*>/i));) {
    const el = element(html, m.index);
    html = html.slice(0, m.index) + ' ' + html.slice(el ? el.end : m.index + m[0].length);
  }
  return html;
}
// The top-level blocks of an article body, in order; `into` names wrappers to look inside.
function blocks(html, into = () => false) {
  const out = [];
  for (let i = 0; i < html.length;) {
    const at = html.indexOf('<', i);
    const loose = html.slice(i, at < 0 ? html.length : at);
    if (loose.trim()) out.push({tag: '#text', open: '', inner: loose});
    if (at < 0) break;
    const open = (html.slice(at).match(/^<[a-z][^>]*>/i) || [])[0];
    if (!open) { i = at + 1; continue; }
    const name = open.match(/^<([a-z0-9]+)/i)[1].toLowerCase();
    if (/\/>$/.test(open) || ['link', 'meta', 'br', 'hr', 'img', 'input'].includes(name)) { i = at + open.length; if (name === 'hr') out.push({tag: 'hr', open, inner: ''}); continue; }
    const el = element(html, at);
    if (!el) { i = at + open.length; continue; }
    if (into(name, open)) out.push(...blocks(el.inner, into)); else out.push({tag: name, open, inner: el.inner});
    i = el.end;
  }
  return out;
}
const REF = /<sup\b[^>]*class=["'][^"']*reference[\s\S]*?<\/sup>/gi;   // a footnote mark
const SKIP = /class=["'][^"']*(?:wp-caption|infobox|noprint|image|gallery|thumb|gem-c-|govuk-notification|promo|entry-lead)/i;
// A line above the article that is not its text: a picture's caption or credit, a guest author's name, a series note.
// The line that names the author above an article's text ("By Ada Example", "By Ada Example with support from …").
const BY_LINE = /^By ((?:[A-Z][\p{L}'’.-]+ ?){1,4}(?:(?:, | and |, and |& )(?:[A-Z][\p{L}'’.-]+ ?){1,4})*?)(?:,? with support from (.{1,80}?))?\.?$/u;
// Partner content: what a Global Voices page says about the article itself ("This series is produced in collaboration with …").
const PARTNER = /[^.]{0,80}\b(?:originally (?:published|appeared)|(?:first|was|also) published (?:by|on|in)|content[- ]sharing|media partner|reprinted|(?:published|shared|reproduced) (?:here )?(?:with|by) (?:the )?(?:permission|kind permission)|partnership with|courtesy of [A-Z])[^.]{0,80}/i;
const PARTNER_SERIES = /\bthis (?:article|story|series|post|piece|essay|interview|text|report|translation|project)\b[^.]{0,160}?\b(?:in (?:collaboration|partnership|cooperation|association|conjunction) with|collaboration (?:with|between)|(?:co-?)(?:produced|published|written)\b|(?:produced|published|created|developed|prepared|commissioned) (?:jointly |together )?(?:with|by)\b|cooperation agreement)[^.]{0,80}/i;
// A notice Wikinews sets on an article: a correction, a retraction or a note ("N.B."). One that says the article breaks a
// policy, copied its source, or had a statement withdrawn refuses the article; any other correction is named in the credit.
const NOTICE = /^(?:(?:Correction|Retraction|Clarification|Editor['’]?s['’]? note)\s*[:—–-]|N\.\s?B\.)/i;
const NOTICE_REFUSES = /\bpolic(?:y|ies)\b|copyright|plagiari|similarity to|retract|conflict of interest|not supported|no reliable source|\bincorrectly states\b|\b(?:has|have|was|were) (?:been )?removed\b/i;
const NOTE = /^(?:Featured image|Image|Images|Photo|Screenshot|All (?:images|photos|links)|(?:Editor|Author)['’]s note|Watch |Listen |Read more|See also)\b|\bScreenshot\b.{0,80}$|^This (?:article|story|post|piece) (?:is|was (?:submitted|written|produced)) (?:as )?(?:a )?part of\b/iu;
// A picture's credit set as a paragraph of its own, and a press office's contact line, where a release's text ends.
const CREDIT = /(?:Used with permission|Fair use|Public domain|CC[ -]BY[^.]*)\.?$/i, CONTACT = /^(?:For )?(?:media|press) (?:inquiries|enquiries|contact)/i;
// The opening paragraphs of a body: whole paragraphs only, in order, up to the first thing that is not a paragraph. A
// summary list above the first paragraph (GOV.UK's press releases have one) is left out, and `summary` says so.
function excerpt(list) {
  const paras = []; let more = false, summary = false;
  for (const b of list) {
    if (b.tag === 'figure' || (b.tag !== 'p' && SKIP.test(b.open)) || !stripHtml(b.inner)) continue;
    if (b.tag !== 'p') {
      if (paras.length) { more = true; break; }
      if (b.tag === 'ul') { summary = true; continue; }
      if (/^h[2-4]$/.test(b.tag) || b.box) continue;
      return {text: null, why: 'does not open with a paragraph (' + b.tag + ')'};
    }
    const t = stripHtml(inline(b.inner.replace(REF, '')));
    if (!t || /wp-caption-text/.test(b.open)) continue;
    if ((!paras.length && (NOTE.test(t) || BY_LINE.test(t))) || (t.length < 250 && CREDIT.test(t))) continue;
    if (CONTACT.test(t)) break;
    const length = paras.join(' ').length, open = paras.length && /:$/.test(paras.at(-1));
    if (paras.length && !open && (length >= EXCERPT_FROM || length + t.length > EXCERPT_TO)) { more = true; break; }
    paras.push(t);
  }
  // A last sentence that only introduces a quotation or a list (it ends with a colon) is left out with it.
  while (paras.length && /:$/.test(paras.at(-1))) {
    more = true;
    const cut = paras.pop().match(/^[\s\S]*[.!?]["”’)]?(?= [\p{Lu}"“‘][^.!?]*:$)/u);
    if (cut) paras.push(cut[0]);
  }
  return paras.length ? {text: paras.join(' '), more, summary, paragraphs: paras} : {text: null, why: 'no paragraph found'};
}
const attr = (html, name) => { const m = html.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + name + '["\'][^>]+content=(?:"([^"]*)"|\'([^\']*)\')', 'i')); return m ? stripHtml(m[1] ?? m[2]) : null; };
const dayMs = s => { const m = String(s).match(/^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/); return m ? Date.UTC(+m[3], MONTHS.indexOf(m[1]), +m[2]) : NaN; };

// ---------- one reader for each source ----------
const READERS = {
  wikinews(html) {
    const title = stripHtml((html.match(/<h1 id="firstHeading"[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
    const licence = /href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"[^>]*>Creative Commons Attribution 4\.0/.test(html);
    const at = html.search(/<div[^>]*class="[^"]*mw-parser-output/), body = at < 0 ? null : element(html, at);
    if (!body) return {why: 'no article body'};
    const date = (body.inner.match(/id="publishDate"[^>]*title="(\d{4}-\d{2}-\d{2})"/) || [])[1];
    const cats = [...html.slice(html.indexOf('id="catlinks"')).matchAll(/title="Category:([^"]+)"/g)].map(m => stripHtml(m[1]));
    if (!licence) return {why: 'the page does not state CC BY 4.0'};
    if (!date) return {why: 'no publication date'};
    if (!cats.includes('Published')) return {why: 'not in Wikinews\' Published category'};
    if (cats.some(c => /disputed$/i.test(c) && !/not disputed/i.test(c)) || cats.some(c => /retract/i.test(c))) return {why: 'disputed or retracted'};
    // The notice is a box of its own on the page; a page filed as corrected or noted whose notice cannot be read is refused.
    const notices = blocks(body.inner, tag => tag === 'section').filter(b => b.tag !== 'p' || NOTICE.test(stripHtml(b.inner))).map(b => {
      const t = stripHtml(b.inner), at = b.tag === 'p' ? 0 : t.search(/\b(?:Correction|Retraction|Clarification)\s*[—–]\s/);   // a box can open with leftovers of its template
      return at > 0 ? t.slice(at) : t;
    }).filter(t => NOTICE.test(t) && t.length < 2000);
    if (!notices.length && cats.some(c => /^(?:Corrected articles|Articles with notes)$/i.test(c))) return {why: 'filed as corrected or noted, but its notice was not found'};
    const refused = notices.find(t => NOTICE_REFUSES.test(t));
    if (refused) return {why: 'its own notice says: "' + refused.slice(0, 200) + '"'};
    const corrected = notices.find(t => /^Correction/i.test(t)) || null;
    const parts = [...body.inner.matchAll(/<h2\b[^>]*id="([^"]+)"/g)], cut = parts.find(m => /^(?:Sources?|Sister_links?|Related_(?:news|articles)|References|External_links|Notes)$/i.test(m[1]));
    const article = cut ? body.inner.slice(0, body.inner.lastIndexOf('<', cut.index)) : body.inner;
    const list = blocks(article, (tag, open) => tag === 'section' || (tag === 'div' && /mw-heading/.test(open))).filter(b => !/id="publishDate"/.test(b.inner)).map(b => ({...b, box: b.tag === 'div' || b.tag === 'table', inner: b.inner.replace(/<a\b[^>]*>\s*File:[^<]*<\/a>/g, '').replace(/>\s*File:[^<]*</g, '><')}));
    const src = body.inner.slice(body.inner.search(/<h2\b[^>]*id="Sources?"/));
    const listed = [...src.matchAll(/<span class="sourceTemplate"[^>]*>([\s\S]*?)<\/li>/g)], cited = listed.map(m => {
      const url = stripHtml((m[1].match(/<a [^>]*href="(https:\/\/[^"]+)"/) || [])[1] || ''), pub = stripHtml((m[1].match(/<i\b[^>]*>([\s\S]*?)<\/i>/) || [])[1] || '');
      return url ? {publisher: (pub && pub.length <= 100 && !/^\W*$/.test(pub) ? pub : new URL(url).hostname.replace(/^www\./, '')), url} : null;
    }).filter(Boolean).slice(0, 5);
    return {headline: title, byline: 'Wikinews contributors', published: Date.parse(date + 'T00:00:00Z'), precision: 'day', updated: null, tags: cats, cited, listed: listed.length, original: cats.some(c => /original report/i.test(c)), corrected, list};
  },
  'global-voices'(page, url, src) {
    // A translated post says "Written (Español) by" and "Translated (English) by"; an original one "Written by".
    const from = (page.slice(0, page.indexOf("class='post-date'")).match(/credit-label['"]>\s*Written \(([^)]+)\) by\s*</) || [])[1] || null;
    const html = page.replace(/(credit-label['"]>\s*(?:Written|Translated)) \([^)]+\) by/g, '$1 by');
    const who = postAuthors(src, {creator: attr(html, 'author'), content: ''}, html);
    if (who.drop) return {why: who.drop};
    const own = new Set([...src.own_bylines, 'GV Contributor']);
    const outside = (who.byline || '').split(/, | and /).find(n => !own.has(n) && /[.@\d]/.test(n.replace(/\b(?:[A-Z]|Jr|Sr|Dr)\./g, '')));
    const at = html.search(/<div class='entry'>/), body = at < 0 ? null : element(html, at);
    if (!body) return {why: 'no article body'};
    const list = blocks(dropCaptions(body.inner));
    // A "By …" line above the text names the author, whoever posted the article: a guest, an editor or a regional team.
    let named = null;
    for (const b of list) {
      const t = b.tag === 'p' ? stripHtml(inline(b.inner)) : '';
      if ((named = t.match(BY_LINE)) || (t.length >= 200 && !NOTE.test(t))) break;
    }
    if (named && named[1].trim() !== who.byline) { who.byline = named[1].trim(); who.from = 'the line above the post\'s text ("By …")'; }
    if (/^(?:Guest Contributor|GV Contributor|Global Voices)$/.test(who.byline || '')) return {why: 'it names no author to credit (' + who.byline + ')'};
    const translated = [...html.slice(0, html.indexOf("class='post-date'")).matchAll(/<span class=['"]credit-label['"]>\s*Translated by\s*<\/span>\s*<a [^>]*>([^<]+)<\/a>/g)].map(m => stripHtml(m[1]));
    if (!who.byline || outside) return {why: 'its byline is not a named person of Global Voices (' + who.byline + ')'};
    const whole = stripHtml(body.inner), partner = whole.match(PARTNER) || whole.match(PARTNER_SERIES);
    if (partner) return {why: 'the page names another publisher: "' + partner[0].trim() + '"'};
    const post = (html.match(/class='post post-\d+ ([^']*)'/) || [])[1] || '', tags = [...post.matchAll(/category-([a-z0-9-]+)/g)].map(m => m[1]);
    if (from && !translated.length) return {why: 'a translation from ' + from + ' whose page names no translator'};
    if (!/creativecommons\.org\/licenses\/by\/3\.0/.test(html)) return {why: 'the page does not state CC BY 3.0'};
    const t = Date.parse(attr(html, 'article:published_time') || '');
    return {headline: stripHtml((html.match(/<h2 class='screen-title post-title'>([\s\S]*?)<\/h2>/) || [])[1] || ''), byline: who.byline, byline_from: who.from, translator: translated.join(' and ') || null, published: t, precision: midnight(t) ? 'day' : 'minute', updated: null, tags, cited: [], support: named?.[2] || null, list};
  },
  'gov-uk'(html) {
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    if (!/All content is available under the[\s\S]{0,200}Open Government Licence v3\.0/.test(html)) return {why: 'the page does not state the Open Government Licence'};
    const at = main.search(/<div class="govspeak">/), body = at < 0 ? null : element(main, at);
    if (!body) return {why: 'no article body'};
    const from = [...(main.match(/From:<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/) || ['', ''])[1].matchAll(/<a href=['"]\/(?:government|world)\/(organisations|people)\/[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({kind: m[1], name: stripHtml(m[2])}));
    const orgs = from.filter(f => f.kind === 'organisations').map(f => f.name);
    if (!orgs.length) return {why: 'no publishing organisation'};
    const whole = stripHtml(body.inner);
    if (/©|\bcopyright (?!infringement|and AI|law|holders)|reproduced (?:with|by) permission/i.test(whole)) return {why: 'its text mentions a copyright'};
    const t = Date.parse(attr(html, 'govuk:first-published-at') || ''), u = Date.parse(attr(html, 'govuk:public-updated-at') || '');
    // A page dated by day only carries midnight in London, which in summer is 23:00 UTC of the day before.
    const shown = (main.match(/Published:<\/dt>\s*<dd[^>]*>\s*(\d{1,2}) ([A-Z][a-z]+) (\d{4})/) || []), day = shown[3] ? Date.UTC(+shown[3], MONTHS.indexOf(shown[2]), +shown[1]) : NaN;
    const byDay = midnight(t) || t + 3600000 === day;
    const kind = stripHtml((main.match(/gem-c-heading__context[^>]*>([\s\S]*?)<\/span>/) || [])[1] || '');
    return {headline: stripHtml((main.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || ''), byline: from.map(f => f.name).join(', '),   // the page's "From" line: its departments, then any minister it names
      published: byDay && Number.isFinite(day) ? day : Math.floor(t / 1000) * 1000, precision: byDay ? 'day' : 'minute',
      updated: Number.isFinite(u) && u > t + (byDay ? 86400000 : 60000) ? Math.floor(u / 1000) * 1000 : null, tags: [kind, ...orgs], cited: [], list: blocks(body.inner, tag => tag === 'blockquote')};
  },
  'federal-reserve'(html) {
    const article = html.slice(html.indexOf('id="article"')), title = stripHtml((article.match(/<h3 class="title">([\s\S]*?)<\/h3>/) || [])[1] || '');
    const day = dayMs(stripHtml((article.match(/<p class="article__time">([\s\S]*?)<\/p>/) || [])[1] || '')), release = (article.match(/<p class="releaseTime">([\s\S]{0,200}?)</) || [])[1] || '';
    const c = release.match(/(\d{1,2}):(\d{2})\s*([ap])\.m\.\s*E([DS])T/i);
    const at = article.search(/<div class="col-xs-12 col-sm-8 col-md-8">/), body = at < 0 ? null : element(article, at);
    if (!body) return {why: 'no article body'};
    const t = c ? day + ((+c[1] % 12) + (c[3].toLowerCase() === 'p' ? 12 : 0) + (c[4].toUpperCase() === 'D' ? 4 : 5)) * 3600000 + +c[2] * 60000 : day;
    return {headline: title, byline: 'Federal Reserve Board', published: t, precision: midnight(t) ? 'day' : 'minute', updated: null, tags: [], cited: [], list: blocks(body.inner)};
  },
};
const sourceOf = url => CONFIG.sources.find(s => s.archive && new RegExp(s.item_url).test(url));
// The section: the first rule of the source's `archive.sections` that one of the page's own categories matches.
const sectionOf = (src, tags) => { for (const [section, re] of src.archive.sections || []) if (tags.some(t => new RegExp(re, 'i').test(t))) return section; return src.section; };

function readPage(url, page) {
  const src = sourceOf(url);
  if (!src) return {why: 'not an article of a source with an archive'};
  const p = READERS[src.id](clean(page.html), url, src);
  if (p.why) return {src, why: p.why};
  const e = excerpt(p.list);
  if (!e.text) return {src, why: e.why};
  // A correction that quotes words the excerpt still shows refuses the article: the reader would see what was corrected.
  const quoted = [...(p.corrected || '').matchAll(/["“]([^"”]{4,}?)[.,]?["”]/g)].map(m => m[1]).find(q => (p.headline + ' ' + e.text).toLowerCase().includes(q.toLowerCase()));
  if (quoted) return {src, why: 'its opening still shows what its correction notice names: "' + quoted + '"'};
  const why = !p.headline || p.headline.length > 300 ? 'no headline of at most 300 characters' : !Number.isFinite(p.published) ? 'no publication date'
    : p.byline.length > 200 ? 'byline over 200 characters' : textProblem(p.headline) || textProblem(e.text) || (/\bFile:\S|\w\|\w/.test(e.text) ? 'wiki markup left in the text' : null) || (e.text.length < 80 ? 'its opening is under 80 characters' : null) || itemRule(src, url, p.published);
  return {src, why, headline: p.headline, text: e.text, payload: stripHtml(p.list.filter(b => b.tag === 'p' && !/wp-caption-text/.test(b.open)).map(b => stripHtml(inline(b.inner.replace(REF, '')))).join(' ')), more: e.more, summary: !!e.summary, translator: p.translator || null, byline: p.byline, byline_from: p.byline_from || null, published: p.published, precision: p.precision, updated: p.updated, tags: p.tags, cited: p.cited, listed: p.listed || 0, original: !!p.original, corrected: p.corrected || null, support: p.support || null,
    section: sectionOf(src, p.tags), time: page.time, sha256: page.sha256, bytes: page.bytes};
}
const attribution = (src, p) => {
  const cut = (p.summary ? SUMMARY_NOTE : '') + (p.more ? EXCERPT_NOTE : '');
  return src.id === 'global-voices' ? 'By ' + p.byline + (p.support ? ', with support from ' + p.support + ',' : '') + ' for Global Voices' + (p.translator ? ', translated by ' + p.translator : '') + ', under CC BY 3.0. Changes: HTML removed' + cut + '.'
    : src.id === 'federal-reserve' ? 'Text by Federal Reserve Board, a work of the U.S. government (public domain), from its press release page. Changes: HTML removed' + cut + '.'
    : src.id === 'gov-uk' ? 'Contains public sector information licensed under the Open Government Licence v3.0. By ' + p.byline + ', on GOV.UK. Changes: HTML removed; the summary line under the headline left out' + cut + '.'
    : 'By Wikinews contributors, under CC BY 4.0. Changes: wiki markup removed' + cut + '.' + (p.listed > p.cited.length ? ' The article lists ' + p.listed + ' sources; ' + p.cited.length + ' are linked here.' : '')
      + (p.corrected ? ' The source carries a correction notice' + ((p.corrected.match(/^Correction\s*[—–-]\s*([A-Z][a-z]+ \d{1,2}, \d{4})/) || [])[1] ? ' (' + p.corrected.match(/([A-Z][a-z]+ \d{1,2}, \d{4})/)[1] + ')' : '') + '.' : '');
};

// Adds the chosen pages to the snapshot in `out`. Nothing is fetched and no kept edition's text or date changes; a page
// that a reader above refuses stops the import, so the list and the snapshot always agree.
async function importPages({previous, out, page, now, dryRun = false, log = () => {}}) {
  const nowMs = Date.parse(now), have = new Set(previous.editions.map(e => e.edition_id)), editions = structuredClone(previous.editions), imported = [], problems = [], counts = new Map();
  for (const i of IMPORTS.items) {
    const id = importId(i);
    if (have.has(id)) continue;
    const raw = page(i.url), p = readPage(i.url, raw);
    if (p.why || p.src.id !== i.source) { problems.push(i.url + ': ' + (p.why || 'listed under another source')); continue; }
    if (previous.editions.some(e => e.source.url === i.url)) { problems.push(i.url + ': already in the snapshot'); continue; }
    if (Date.parse(raw.time) > nowMs || p.published > Date.parse(raw.time)) { problems.push(i.url + ': read after the import time, or published after it was read'); continue; }
    if (i.section && !CONFIG.fronts.some(f => f.front_page_id === i.section)) { problems.push(i.url + ': no front page ' + i.section); continue; }
    const {src} = p, day = new Date(p.published), material = p.original ? 'reporting' : src.material;
    editions.push({edition_id: id, story_id: id, outlet_id: src.id, section: i.section || p.section,   // a section set by hand after reading the headline comes first
      geography: src.geography, language: 'en',
      headline: p.headline, byline: p.byline, text: p.text, credits: [], published_at: iso(p.published), added_at: raw.time,
      source: {material, url: i.url, cited: p.cited, date_precision: p.precision, updated_at: p.updated ? iso(p.updated) : null, refreshed_at: raw.time, update_of: null,
        licence: src.licence, licence_url: src.licence_url, attribution: attribution(src, p), notice: src.notice, image: null},
      _payload: [p.headline, p.payload], _storyTitle: p.headline.length <= 200 ? p.headline : src.name + ', ' + MONTHS[day.getUTCMonth()] + ' ' + day.getUTCDate() + ', ' + day.getUTCFullYear()});
    imported.push({edition_id: id, url: i.url, read_at: raw.time, bytes: raw.bytes, sha256: raw.sha256, excerpt: p.more});
  }
  if (problems.length) throw Error('not imported:\n- ' + problems.join('\n- '));
  for (const e of editions) counts.set(e.outlet_id, (counts.get(e.outlet_id) || 0) + 1);
  const dayPages = [...fs.readFileSync(path.join(out.data, 'ATTRIBUTION.md'), 'utf8').matchAll(/^- (https:\/\/en\.wikipedia\.org\/wiki\/Portal:Current_events\/\S+) \(revision (\d+)\)$/gm)].map(m => ({url: m[1], revid: Number(m[2])}));
  const by = id => imported.filter(x => x.edition_id.startsWith(id + '-')).length;
  const review = {reviewed_at: now, checked_at: now.slice(0, 10), title: 'article pages added to the archive', changed: [], dropped: [], imported,
    summary: [imported.length + ' article pages added (' + CONFIG.sources.filter(s => by(s.id)).map(s => s.name + ' ' + by(s.id)).join(', ') + '), chosen in dev/real-news-imports.json; each page\'s address, reading time and SHA-256 are in refresh-report.json (reviews, imported)',
      imported.filter(x => x.excerpt).length + ' of them carry the opening of their article only, and say so in their attribution', 'no picture was downloaded for them: they are shown without one'],
    licence_checks: IMPORTS.licences};
  const report = {refreshed_at: now, requests: [], kept: {}, dropped: [], images: {accepted: [], rejected: []}};
  return finish({editions, prev: previous, prevPictures: out.pictures, report, now, nowMs, days: undefined, failed: new Set(), counts, dayPages, out, dryRun, log,
    fetchOnce: () => { throw Error('an import fetches nothing'); }, review, keepOutletRefresh: true, importedAt: now});
}

module.exports = {READERS, excerpt, blocks, readPage, rawPages, attribution, sourceOf, importPages, EXCERPT_NOTE};

if (require.main === module) {
  const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const raw = opt('--raw') && path.resolve(opt('--raw')), repo = path.resolve(PKG, '../..');
  if (!raw || (raw + path.sep).startsWith(repo + path.sep)) { console.error('--raw must name the raw folder, outside the repository.'); process.exit(2); }
  const page = rawPages(raw);
  if (args.includes('--survey')) {
    for (const url of fs.readFileSync(0, 'utf8').split('\n').map(s => s.trim()).filter(Boolean)) {
      let p; try { p = readPage(url, page(url)); } catch (e) { p = {why: e.message}; }
      console.log(JSON.stringify({url, source: p.src?.id, why: p.why || null, date: Number.isFinite(p.published) ? iso(p.published) : null, precision: p.precision, updated: p.updated ? iso(p.updated) : null, section: p.section, byline: p.byline, headline: p.headline, text: p.text, more: p.more, original: p.original, corrected: p.corrected, cited: p.cited, tags: p.tags}));
    }
  } else {
    const out = {data: path.join(PKG, 'data/real-news'), pictures: path.join(PKG, 'gui/public/real')}, now = opt('--now') || iso(Math.floor(Date.now() / 1000) * 1000);
    importPages({previous: JSON.parse(fs.readFileSync(path.join(out.data, 'seed.json'), 'utf8')), out, page, now, dryRun: args.includes('--dry-run'), log: x => console.log(JSON.stringify(x))})
      .catch(e => { console.error(e.message); process.exit(1); });
  }
}
