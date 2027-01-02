'use strict';
// The rules Tidepool's portraits are screened by, shared by dev/collect-pictures.cjs (which refuses a file that breaks one)
// and dev/check-pictures.cjs (which screens the shipped files again, from dev/pictures/screened.json). A file is described by
// {title, description, credit, artist (the author field as Commons gives it), author (tidied), uploader, permission,
// allCategories (every category, hidden ones too)}.
// The strict screen for frames of videos and screenshots, over the full category list, the credit (the file's source),
// author and description, the title, and the author's kind: a channel or broadcaster account is not a photographer.
const FRAME_CATEGORY = /youtube|vimeo|video|screenshot|screen ?cap|stills?\b|frames? from/i;
const FRAME_TEXT = /youtube\.com|youtu\.be|vimeo\.com|YouTube|screenshot|screen capture|from the video|video still/i;
const FRAME_TITLE = /vlog|screenshot|screencap|video|\bstill\b|livestream|stream/i;
const CHANNEL = /vlog|\bchannel\b|\bTV\b|television|broadcast|\bradio\b|\bFM\b|\bnetwork\b|\bstreaming\b/i;
function frame(i) {
  const category = (i.allCategories || []).find(c => FRAME_CATEGORY.test(c));
  if (category) return 'its category "' + category.replace(/^Category:/, '') + '"';
  for (const [what, value] of [['credit (source)', i.credit], ['author', i.artist], ['description', i.description]]) {
    const m = FRAME_TEXT.exec(value); if (m) return 'its ' + what + ' mentions "' + m[0] + '"';
  }
  const t = FRAME_TITLE.exec(i.title.replace(/^File:/, '')); if (t) return 'its title contains "' + t[0] + '"';
  const a = CHANNEL.exec(i.author); if (a) return 'its author is a channel or broadcaster account ("' + i.author + '")';
  return null;
}
// Words that refuse a file wherever they occur in its description, credit, author, permission or categories.
// Several languages: Divulgação and divulgación (Portuguese and Spanish publicity), Pressefoto and presse, conferenza stampa,
// and "shot for" a client; Hebrew public relations; and Japanese, Chinese and Korean public relations, publicity, press and
// official photographs (CJK_WORDS). Those stand outside the \b group: \b never matches beside a CJK character.
const CJK_WORDS = [
  // Japanese: public relations (広報, as in 内閣広報室), publicity and advertising, publicity material, official photograph,
  // press, press photograph, press conference, promotion.
  '広報', '宣伝', '宣材', '公式写真', 'オフィシャル写真', 'プレス', '報道', '記者会見', 'プロモーション', '広告',
  // Chinese (simplified and traditional): publicity, press office, news office or bureau, press release, public relations,
  // official photograph, publicity photograph, press conference.
  '宣传', '宣傳', '新闻处', '新聞處', '新闻办', '新聞辦', '新闻局', '新聞局', '新闻稿', '新聞稿', '公关', '公關', '官方照片', '官方相片', '官方写真', '记者会', '記者會',
  // Korean: public relations (홍보), press release, press photograph, official photograph, press, the press, press conference.
  '홍보', '보도자료', '보도사진', '보도 사진', '공식사진', '공식 사진', '프레스', '언론', '기자회견'];
const WORDS = new RegExp('\\b(press|press ?kits?|presse|pressefoto\\w*|stampa|management|agency|promo\\w*|publicity|labels?|unidentified|unknown|anonymous|public relations|communications|divulga[cç][aã]o|divulgaci[oó]n|shot for)\\b|יח["״]?צ|יחסי ציבור|' + CJK_WORDS.join('|'), 'i'), PR = /\bPR\b/;
// "Photo by" or "Foto:" followed by an agency or company.
const BY_COMPANY = /\b(photo(graph)?s?\s+by|foto\s*:|photo\s*:|ph\s*:)\s*[^|;\n]{0,60}?\b(agency|ag[eê]ncia|agencia|agentur|records|recordings|ltd|inc|llc|gmbh|entertainment|management|media|press|studios?|productions?|communications|PR)\b/i;
// A picture made by a generator, not a camera.
const AI = /\bAI[- ]generated\b|\bAI[- ]created\b|\bgenerated (by|with|using) (an? )?(AI|artificial intelligence)\b|AIにて生成|AI生成|\bKI[- ]generiert\b/i;
function words(i) {
  for (const [what, value] of [['description', i.description], ['credit', i.credit], ['author', i.artist], ['permission', i.permission || ''], ...(i.allCategories || []).map(c => ['category', c])]) {
    const m = PR.exec(value) || WORDS.exec(value) || BY_COMPANY.exec(value) || AI.exec(value);
    if (m) return 'its ' + what + ' says "' + m[0] + '"';
  }
  return null;
}
// Maintenance categories (hidden ones included): a deletion request, a copyright violation, a missing licence, permission,
// author or source, or an unidentified subject.
const MAINTENANCE = /deletion requests?|requests? for deletion|broken file links|speedy deletion|copyright violations?|copyvio|no machine-readable|unidentified|missing permission|permission (pending|missing)|no permission|lacking (author|source|permission|licen[cs]e)|without (source|author|licen[cs]e|permission)|questionable copyright|license review needed|disputed/i;
const maintenance = i => (i.allCategories || []).find(c => MAINTENANCE.test(c)) || null;
// The artist's names: its seed name, its name in data/real/music.json, and every Wikidata label and alias of its item.
const spaced = s => ' ' + (s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
const cjk = s => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(s);
// The first of `names` a text names: as whole words, or within the text for a name in Chinese, Japanese or Korean script.
const named = (value, names) => names.find(n => { const x = spaced(n).trim(); return cjk(n) ? x.length >= 2 && spaced(value).includes(x) : x.replace(/ /g, '').length >= 3 && spaced(value).includes(' ' + x + ' '); });
// Which field of the file names the artist: its title, a category or its description.
function confirmation(i, names) {
  let n = named(i.title.replace(/^File:/, '').replace(/\.\w+$/, ''), names);
  if (n) return 'title: ' + n;
  const c = (i.allCategories || []).find(x => named(x.replace(/^Category:/, ''), names));
  if (c) return 'category: ' + c.replace(/^Category:/, '');
  n = named(i.description, names);
  return n ? 'description: ' + n : null;
}
// The artist's own upload: its uploader or author is the artist or an account named after it (or an official account), or
// it is a self-portrait or selfie.
const SELF = /self[- ]?portrait|selfie|auto-?portrait|self[- ]?timer|автопортрет|автосъ[её]мк|selbstportr|selbstbildnis/i;
function own(i, names) {
  for (const [what, who] of [['uploader', i.uploader], ['author', i.author]]) {
    if (who && (names.some(n => selfUpload(who, n)) || /official/i.test(who))) return 'its ' + what + ' is the artist or its account (' + who + ')';
  }
  for (const [what, value] of [['title', i.title], ['description', i.description], ['credit', i.credit], ...(i.allCategories || []).map(c => ['category', c])]) {
    const m = SELF.exec(value); if (m) return 'its ' + what + ' says "' + m[0] + '"';
  }
  return null;
}
const MASCOT = /\bmascots?\b|\blogo characters?\b|\bbrand characters?\b/i;
const ALLOWED = /^(cc0\b|cc[- ]zero|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]\d)/i, FORBIDDEN = /\b(nc|nd|gfdl|fair use|non-?commercial|no derivatives)\b/i;
const UNCLEAR = /^(es )?https?:|no machine-readable|unknown author|author unknown|assumed|see file history|see below/i;
const unnamed = (author, license) => !/^(cc0|public domain|pd)/i.test(license) && (author === 'Unknown' || UNCLEAR.test(author));
// Not a photograph of the artist, by the file's title or the start of its description: a logo, drawing, poster, cover,
// screenshot or other artwork.
const NOT_PHOTO = /\b(logo|logos|logotype|wordmark|poster|flyer|screenshot|screen ?shot|screen ?cap\w*|drawing|drawn|illustration|cartoon|caricature|painting|sketch|statue|sculpture|mural|graffiti|draw|signature|autograph|montage|album cover|cover art|single cover|record sleeve|ticket|banner|collage|render(ing)?)\b/i;
// A publicity, promotional, press or official photograph, a trade advertisement, or a still of a film or video, by the
// title, the start of the description or the credit (a press conference is an event: its photographs are not refused).
const PROMO = /\b(publicity|promotional|promo|promokuva\w*|promofoto\w*|photo ?press|pressbild\w*|pressefoto\w*|pressfoto\w*|press (photo|photograph|picture|image|shot|kit|copy)|press-?kit|courtesy of|official (artist )?(portrait|photo|photograph|picture)|artist (photo|portrait)|trade ad|advertisement|film still|video still|still from|music video|trailer)\b/i;
const PRESS_TITLE = /\bpress\b(?! conference)/i, AGENCY_CREDIT = /\bagency\b/i;
// A file whose author is a record label, management, an agency, a broadcaster, a company or an official account.
const LABEL = /\b(records|recordings|music group|entertainment|management|mgmt|agency|publicist|press office|television|studios|universal music|sony music|warner|atlantic records|columbia records|capitol records|interscope|def jam|republic records|rca records|island records|epic records|polydor|parlophone|virgin records|geffen|motown|sub pop|domino recording|matador records|rough trade|beggars|big machine|inc|llc|ltd|gmbh)\b|official/i;
const opening = i => i.description.slice(0, 200);
const plain = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// An artist's own upload (its name, or its account named after it, as the author) is its publicity too.
const selfUpload = (author, name) => { const a = plain(author), n = plain(name); return a === n || n.length >= 5 && a.includes(n) || a.length >= 8 && n.includes(a); };
// A self-published portrait: an "Own work" upload by the account that is also its author, with no separate photographer
// named. A posed studio or plain-backdrop portrait of that kind cannot be told from a publicity shot, so it is refused
// unless the review recorded that it is not a studio portrait (descriptions.json `studio_portrait: false`).
const OWN_WORK = /own work|eigenes werk|œuvre personnelle|travail personnel|trabajo propio|obra própria|trabalho próprio|собственная работа|自ら撮影|自己的作品/i;
const PHOTOGRAPHER = /\b(photo(graph(y|ed)?)?|foto(graf(ie|ía|ia|iert))?|picture|shot|taken|image) by\b|\bphotographer\b|\bfot[oó]graf[oa]\s*:|\bfoto\s*:|\bph\s*:|\bcredit\s*:|\bphoto\s*:/iu;
const account = s => plain(s || '').replace(/commonswiki$/, '');
function selfPublished(i) {
  const a = account(i.author), u = account(i.uploader);
  if (!OWN_WORK.test(i.credit) || !a || !u || !(a === u || a.length >= 5 && u.includes(a) || u.length >= 5 && a.includes(u))) return null;
  if (PHOTOGRAPHER.test(i.description + ' ' + i.credit + ' ' + (i.permission || ''))) return null;
  return 'an own-work upload by its author\'s account (' + i.uploader + ') with no other photographer named';
}
// Authorship that is not clear. It is clear when Commons reviewed the source (a Flickr or licence review), when the file
// is a crop extracted from another Commons file (whose source is there), when a VRT ticket confirms it, when the source is
// traceable (a web address, Flickr, a transfer from a Wikipedia, another Commons file), or when the uploader is the author
// (its account is linked as the author, or the names match). Otherwise, an "Own work" claimed by an uploader who is not the
// author, or any other untraceable source, is not clear.
const TRACEABLE = /https?:\/\/|flickr|transferred from|wikipedia|derived from|extracted from|\bFile:|cropped version|crop of/i;
const REVIEWED = /flickr images reviewed|flickr stream|reviewed by (flickrevier|trusted|license)|reviewed licen[cs]es?/i;
const vrt = i => (i.allCategories || []).some(c => /\bVRTS?\b|\bOTRS\b|permission ticket|wikiportret/i.test(c)) || /ticket|\bVRT|\bOTRS|wikiportret/i.test((i.permission || '') + ' ' + i.credit);
const byUploader = i => {
  const u = account(i.uploader), a = account(i.author);
  if (!u) return false;
  if ((i.authorAccounts || []).some(x => account(x) === u)) return true;
  return a === u || u.length >= 4 && a.startsWith(u) || u.length >= 5 && a.includes(u) || a.length >= 5 && u.includes(a);
};
// A file that says it has no copyright while it carries a licence: whoever wrote it did not hold, or did not know, the rights
// it licenses ("Self-made photo … There's no copyright on this photo" under CC BY-SA and GFDL).
const DISCLAIMS = /\bno copyright\b|\bcopyright[- ]free\b|\bnot copyrighted\b|\bwithout (any )?copyright\b|\bfree of copyright\b/i;
function unclearAuthor(i) {
  const d = DISCLAIMS.exec([i.description, i.permission, i.credit].filter(Boolean).join(' | '));
  if (d) return 'it says "' + d[0] + '" while it carries a licence, so who holds its rights is unclear';
  const cats = i.allCategories || [];
  if (cats.some(c => REVIEWED.test(c) || /extracted images/i.test(c)) || vrt(i) || TRACEABLE.test(i.credit) || byUploader(i)) return null;
  return OWN_WORK.test(i.credit) ? 'claimed as own work by ' + i.uploader + ', while its author is ' + i.author : 'its source is not traceable (' + (i.credit || 'none') + ')';
}
// What the review recorded a portrait as (descriptions.json `kind`): a concert, an event or a candid photograph is kept; a
// VRT-permission file only as a concert or event photograph.
const KINDS = ['concert', 'event', 'candid'];
function kindRefusal(i, kind) {
  if (!KINDS.includes(kind)) return 'not reviewed as a concert, event or candid photograph';
  if (vrt(i) && kind === 'candid') return 'a VRT-permission portrait that is not a concert or event photograph';
  return null;
}
// ---------- Rules on who made the picture and what it was cut from (2026-12-15) ----------
// An organisation publishing its own photographs (a government, a city, an EU Council presidency, a conference, a cultural
// association) is not an independent photographer, whoever took the picture: refused. The one exception is a US government
// documentary photograph of a public event (public domain as a work of the US government): it records the event, not
// the artist's publicity.
const ORG_AUTHOR = /\b(?:gobierno|government|municipality|municipio|comune|city of|ville de|presidency|presidencia|ministry|ministerio|minist[eè]re|prefecture|council of the|ass\.? ?cult|associazione|association|conference)(?![a-z])|内閣|広報|市役所|政府|區公所|구청|시청/i;
const US_GOVERNMENT = /\b(white house|u\.?\s?s\.? (army|navy|air force|marine corps|coast guard)|united states (army|navy|air force)|dvids|nasa)\b/i;
function organisation(i, license = '') {
  const who = (i.artist || '') + ' ' + (i.author || '');
  const m = ORG_AUTHOR.exec(who); if (!m) return null;
  if (US_GOVERNMENT.test(who) && /^(public domain|pd\b|pd-)/i.test(license)) return null;
  return 'its author is an organisation publishing its own photographs ("' + m[0] + '" in "' + (i.author || i.artist) + '")';
}
// The credited author appearing in the picture: then someone else took it, and the credit is wrong. The author field says
// so ("far right on original image"), or the description names the author as someone shown ("Imbruglia with Eva
// Rinaldi").
const AUTHOR_SHOWN = /\b(far (left|right)|(left|right|centre|center|middle) on (the )?original|on (the )?original (image|photo|picture)|pictured|in the (photo|picture|frame))\b/i;
const nameOf = a => (a || '').replace(/\s*\(.*$/, '').replace(/\s+from\s+.*$/i, '').replace(/^(flickr user|photo by)\s+/i, '').trim();
function authorInFrame(i) {
  const m = AUTHOR_SHOWN.exec(i.artist || ''); if (m) return 'its author field says the author is in the picture ("' + m[0] + '")';
  const name = nameOf(i.author);
  if (name.split(/\s+/).length < 2 || name.length < 6) return null;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const w = new RegExp('\\b(with|and|&|alongside|next to|beside)\\s+' + esc + '\\b', 'i').exec(i.description || '');
  return w ? 'its description names its credited author as someone shown ("' + w[0] + '")' : null;
}
// The same author, written two ways ("Justin Higuchi" and "Justin Higuchi from Los Angeles, CA, USA"; "Alan Light" and
// "Alan Light (derivative work: Nesnad)"), or with a one-letter slip ("Dana L. Brown" and "Danal L. Brown").
const oneEdit = (x, y) => { if (Math.abs(x.length - y.length) > 1) return false; let i = 0, j = 0, e = 0;
  while (i < x.length && j < y.length) { if (x[i] === y[j]) { i++; j++; continue; } if (++e > 1) return false; if (x.length > y.length) i++; else if (y.length > x.length) j++; else { i++; j++; } }
  return e + (x.length - i) + (y.length - j) <= 1; };
const sameAuthor = (a, b) => { const x = plain(nameOf(a)), y = plain(nameOf(b)); return !!x && !!y && (x === y || x.includes(y) || y.includes(x) || (Math.min(x.length, y.length) >= 8 && oneEdit(x, y))); };
// A crop or derivative is judged by its original as well (dev/pictures/originals.cjs records it in `original`): refused
// when the original was deleted, is in a maintenance category, has another author than the crop credits, says it was
// "shot for" a client or is a publicity file, or shows its credited author in the frame.
// Made for a client or an outlet: "shot for Pass The Aux" (Gracie Abrams) and "Photography by Curtis Huynh for The Come Up
// Show" (Smokepurpp) are one rule: a photograph made for someone else's publication is that publication's work.
const SHOT_FOR = /\b[Ss]hot for\b|\b(?:[Pp]hoto(?:graph(?:y|ed|s)?)?|[Pp]ictures?|[Ii]mages?|[Ss]hot|[Tt]aken)\s+by\s+[^.;|()\n]{2,60}?\s+for\s+(?!(?:the\s+)?(?:first|last|second|personal|private)\b)[A-Z]/;
function madeFor(i) {
  for (const [what, value] of [['description', i.description || ''], ['credit', i.credit || '']]) { const m = /\bshot for\b/i.exec(value) || SHOT_FOR.exec(value); if (m) return 'its ' + what + ' says "' + m[0] + '"'; }
  return null;
}
// A crop made in place: Commons keeps the earlier versions of a file, and a crop that overwrote the file (CropTool, or a
// re-upload) leaves the uncropped picture as an earlier version of the same page. `history` lists every version (newest
// first: time, user, width, height, upload comment). An earlier, larger version is the original when it is at least 10 %
// larger in area, when a later version's comment says it was cropped or trimmed ("A bit off the top", a watermark removed),
// or when its shape differs from the current one (a cut, not a resize).
const CROPPED = /\bcrop\w*|\btrim\w*|watermark|\boff the (?:top|bottom|left|right|sides?)\b|aspect ratio|\breframe\w*/i;
function inPlaceCrop(history) {
  if (!Array.isArray(history) || history.length < 2) return null;
  const area = v => (v.width || 0) * (v.height || 0), cur = history[0];
  const shape = v => v.width / v.height, cut = v => Math.abs(shape(v) / shape(cur) - 1) > 0.01;
  let best = null;
  for (let k = 1; k < history.length; k++) {
    const v = history[k], croppedAfter = history.slice(0, k).some(n => CROPPED.test(n.comment || ''));
    if (area(v) >= 1.1 * area(cur) || (croppedAfter || cut(v)) && area(v) > area(cur)) if (!best || area(v) > area(best)) best = v;
  }
  return best;
}
function originalRefusal(s) {
  const o = s.original; if (!o) return null;
  if (!o.exists) return 'its original, ' + o.title + ', was deleted' + (o.deleted ? ' on ' + o.deleted.at.slice(0, 10) + ' (' + o.deleted.reason + ')' : '');
  const oi = {title: o.title, description: o.description || '', credit: o.credit || '', artist: o.author || '', author: o.author || '', allCategories: o.categories || []};
  let why = maintenance(oi); if (why) return 'its original, ' + o.title + ', is in a maintenance category (' + why.replace(/^Category:/, '') + ')';
  for (const [what, value] of [['description', oi.description], ['credit', oi.credit]]) {
    const m = /\bshot for\b/i.exec(value) || SHOT_FOR.exec(value) || BY_COMPANY.exec(value) || PROMO.exec(value);
    if (m) return 'its original\'s ' + what + ' says "' + m[0] + '"';
  }
  if (!sameAuthor(o.author, s.author)) return 'its original\'s author (' + o.author + ') is not its credited author (' + s.author + ')';
  if ((why = authorInFrame(oi))) return 'in its original, ' + why.replace(/^its /, 'the ');
  return null;
}
// A crop of a picture outside Commons (a Flickr photo) cannot be judged by its original here; it is kept only when Commons
// shows a passed licence review of it (a Flickr review by a bot or a trusted user).
const externalRefusal = s => s.original_external && !s.original_external_review ? 'its original is outside Commons (' + s.original_external + ') and no passed licence review is shown' : null;
// The widest frame reachable from a portrait's Commons page includes the outside source it cites (`source_urls`, recorded
// by dev/pictures/originals.cjs). A row of dev/pictures/sources.json names that source: the same Flickr photo (by its ID),
// or the same address (without its scheme, "www." or "m.", or a final slash).
const FLICKR_PHOTO = /flickr\.com\/photos?\/[^/\s]+\/(\d+)|Flickr photo (\d+)/i;
const sourceKey = u => { const f = FLICKR_PHOTO.exec(u || ''); return f ? 'flickr:' + (f[1] || f[2]) : String(u || '').replace(/^https?:\/\//i, '').replace(/^(www|m)\./i, '').replace(/\/+$/, '').toLowerCase(); };
function sourceRow(s, rows) {
  if (!Array.isArray(s.source_urls) || !s.source_urls.length) return {needed: false};
  const row = rows[s.artist_id];
  if (!row || row.file !== s.title) return {needed: true, problem: 'cites an outside source (' + s.source_urls[0] + ') and has no row in dev/pictures/sources.json'};
  if (!s.source_urls.map(sourceKey).includes(sourceKey(row.source))) return {needed: true, problem: 'its row in dev/pictures/sources.json names another source (' + row.source + ')'};
  if (row.verdict === 'refuse') return {needed: true, row, refused: 'its widest frame, at its outside source, was refused: ' + row.reason};
  if (!['keep', 'unreachable'].includes(row.verdict) || !row.reason || (row.layer === 'L3' && !row.licence_review?.evidence))
    return {needed: true, problem: 'its row in dev/pictures/sources.json has no verdict, reason or licence review'};
  return {needed: true, row};
}
// An account whose own-work uploads Commons deleted as not its own (stolen, passed off): its other own-work claims are not
// relied on. Every account that claims a portrait or its original as its own work (role `author`) and has a mass deletion
// request closed as deleted, or still open, is reviewed once in dev/pictures/accounts.json; `own_work_doubted` refuses the
// portrait. An account that only uploaded someone else's picture is not weighed: its deletions say nothing of that
// photographer's licence.
function accountRefusal(s, accounts) {
  const list = [...(s.uploader_deletions || []), ...((s.original && s.original.uploader_deletions) || [])].filter(d => d.role === 'author' && (d.outcome === 'deleted' || d.outcome === 'open'));
  for (const d of list) {
    const v = accounts[d.account];
    if (!v) return {unreviewed: d.account};
    if (v.own_work_doubted) return 'its account ' + d.account + ' had uploads deleted as not its own work (' + d.page + ')';
  }
  return null;
}
module.exports = {FLICKR_PHOTO, sourceKey, sourceRow, DISCLAIMS, SHOT_FOR, madeFor, CROPPED, inPlaceCrop, externalRefusal, ORG_AUTHOR, US_GOVERNMENT, organisation, AUTHOR_SHOWN, authorInFrame, sameAuthor, originalRefusal, accountRefusal, CJK_WORDS, FRAME_CATEGORY, FRAME_TEXT, FRAME_TITLE, CHANNEL, frame, WORDS, PR, words, spaced, cjk, named, confirmation, SELF, own, MASCOT, ALLOWED, FORBIDDEN, UNCLEAR, unnamed, NOT_PHOTO, PROMO, PRESS_TITLE, AGENCY_CREDIT, LABEL, opening, plain, selfUpload, OWN_WORK, PHOTOGRAPHER, selfPublished, BY_COMPANY, AI, MAINTENANCE, maintenance, vrt, unclearAuthor, KINDS, kindRefusal};
