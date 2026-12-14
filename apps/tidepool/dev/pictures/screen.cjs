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
// Words that refuse a file wherever they stand in its description, credit, author, permission or categories.
const WORDS = /\b(press|press ?kits?|management|agency|promo\w*|publicity|labels?|unidentified|unknown|anonymous|public relations|communications)\b|יח["״]?צ|יחסי ציבור/i, PR = /\bPR\b/;
function words(i) {
  for (const [what, value] of [['description', i.description], ['credit', i.credit], ['author', i.artist], ['permission', i.permission || ''], ...(i.allCategories || []).map(c => ['category', c])]) {
    const m = PR.exec(value) || WORDS.exec(value);
    if (m) return 'its ' + what + ' says "' + m[0] + '"';
  }
  return null;
}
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
module.exports = {FRAME_CATEGORY, FRAME_TEXT, FRAME_TITLE, CHANNEL, frame, WORDS, PR, words, spaced, cjk, named, confirmation, SELF, own, MASCOT, ALLOWED, FORBIDDEN, UNCLEAR, unnamed, NOT_PHOTO, PROMO, PRESS_TITLE, AGENCY_CREDIT, LABEL, opening, plain, selfUpload, OWN_WORK, PHOTOGRAPHER, selfPublished};
