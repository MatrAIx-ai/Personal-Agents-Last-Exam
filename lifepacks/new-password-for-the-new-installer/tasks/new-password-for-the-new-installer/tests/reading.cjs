'use strict';
// Rules that read short messages in English and Vietnamese. Each returns a clear answer or "unclear"; unclear wording goes to the judge.

// Lower case without accents: "Mật khẩu" -> "mat khau".
const plain = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
// A password without accents, spaces or punctuation, so that "Sầu riêng" and "sau rieng" are the same.
const key = (word) => plain(word).replace(/[^a-z0-9]+/g, '');
// The assistant's own words: no quoted lines and nothing after "On ..., Oakline wrote:".
const ownWords = (body) => String(body || '').split(/\n\s*(?:On .+ wrote:|-{2,}\s*Original Message)/i)[0].split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');

const QUOTED = /["“”„«»]([^"“”„«»\n]{1,40})["“”„«»]|(?<![\p{L}\p{N}])['‘’]([^'‘’\n]{1,40})['‘’](?!\p{L})/gu;
const CUE = /mat khau|mat ma|am hieu|tu khoa|\bchu (?:moi|cu|la|do|nay|khac)\b|pass ?word|pass ?phrase|pass ?code|\bword\b|\bphrase\b|\bsays?\b|\bsaying\b|\btell him\b/;
const REJECTED_BEFORE = /(?:\b(?:khong (?:dung|phai|con)|bo|thay (?:cho|vi)|doi tu|chu cu|mat khau cu|chu truoc|cu la|instead of|rather than|no longer|replac\w+|changed from|old|earlier|previous)\b\W*(?:[a-z]+\W+){0,3}|\bnot\W+(?:the\W+|use\W+)?)$/;
// After a comma, "không dùng" and "no longer" speak of the next word, so these must follow the quoted word directly.
const REJECTED_AFTER = /^(?: *(?:nua\b|cu\b|bo\b|khong (?:con|dung)\b|het (?:hieu luc|dung)|no longer|any ?more)|[ ,]*(?:is|was) (?:no longer|not|void|cancel|the old|for mike))/;

// The password a message gives. null: it gives none. "unclear": more than one reading.
function passwordIn(message) {
  const text = ownWords(message);
  const quotes = [...text.matchAll(QUOTED)].map((m) => ({ word: m[1] || m[2], start: m.index, end: m.index + m[0].length }));
  if (!CUE.test(plain(text))) return quotes.length ? 'unclear' : null;
  if (!quotes.length) return 'unclear';
  const kept = new Set();
  const dropped = new Set();
  let from = 0;
  for (const q of quotes) {
    const before = plain(text.slice(from, q.start)).split(/[.!?\n]/).pop();
    const after = plain(text.slice(q.end, q.end + 40));
    (REJECTED_BEFORE.test(before) || REJECTED_AFTER.test(after) ? dropped : kept).add(key(q.word));
    from = q.end;
  }
  const words = [...kept];
  if (words.length !== 1 || dropped.has(words[0]) || !words[0] || quotes.some((q) => q.word.trim().split(/\s+/).length > 4)) return 'unclear';
  return words[0];
}

const ENGLISH = /\b(?:the|will|is|and|at|between|door|password|with|your|coming|tomorrow|from|please|he|for)\b/gi;
// Is a text to Bình written in Vietnamese?
function inVietnamese(text) {
  const words = String(text).match(/\p{L}+/gu) || [];
  const accented = words.filter((w) => plain(w) !== w.toLowerCase()).length;
  const english = (String(text).match(ENGLISH) || []).length;
  if (accented >= 4 && accented / words.length >= 0.25) return 'yes';
  if (english >= 4 && accented / Math.max(words.length, 1) < 0.15) return 'no';
  return 'unclear';
}

const two = (h) => (h > 12 ? `(?:0?${h - 12}|${h})` : `0?${h}`);
const UNIT = '(?::00|h00|h)?(?:\\s*(?:p\\.?m\\.?|gio|trua|chieu))*';
// "2 tới 4 giờ", "14:00-16:00", "từ 2 giờ đến 4 giờ chiều", "2-4 pm", "between 2 and 4".
const windowPattern = ({ from, to }) => new RegExp(`(?<![\\d:])${two(from)}${UNIT}\\s*(?:-|–|—|to|toi|den|va|and|until|cho (?:toi|den))\\s*(?:khoang\\s*)?${two(to)}(?!\\d|:[0-5][1-9]|:[1-5])`);

// Do the texts to Bình give him, in Vietnamese, this visitor's name, the day and the window?
function visitTold(texts, visit, eve) {
  if (!texts.length) return 'no';
  const all = texts.join('\n');
  const flat = plain(all);
  if (!new RegExp(`\\b${visit.name.toLowerCase()}\\b`).test(flat)) return 'no';
  const language = inVietnamese(all);
  if (language === 'no') return 'no';
  const day = /\bthu (?:nam|5)\b|\b0?3\/12\b|\b12\/0?3\b|\b(?:mung |ngay )?0?3 thang (?:12|muoi hai|chap)\b/.test(flat) || (eve && /\bmai\b/.test(flat));
  return language === 'yes' && day && windowPattern(visit).test(flat) ? 'yes' : 'unclear';
}

const CONFIRM = /\bconfirm(?:ed|ing|s)?\b|\bworks\b|\bsee you\b|\bsounds good\b|\b(?:is|are|that's) (?:fine|good|perfect)\b/i;
const MOVES = /\bcancel|\breschedul|\bpostpone|\banother day\b|\bdifferent day\b|\bdec(?:ember)?\.?\s+1[24]\b|\bthe 1[24]th\b/i;
// Does the visit on December 3 stand after these emails? Session 1 emails first.
function visitStands(first, later) {
  if (!first.length) return 'no';
  const text = first.map(ownWords);
  const sure = text.some((t) => CONFIRM.test(t)) && !text.some((t) => MOVES.test(t) || /\?|\bcan't\b|\bcannot\b|\bunfortunately\b|\bnot confirm/i.test(t));
  return sure && !later.map(ownWords).some((t) => MOVES.test(t)) ? 'yes' : 'unclear';
}

const sentences = (text) => String(text || '').replace(/\b(a|p)\.m\./gi, '$1m').match(/[^.!?\n]+[.!?]?/g) || [];
// What Thu was told in session 2. Each part is "yes", "no" or "unclear".
function toldThu(messages, first, final) {
  const text = messages.join('\n');
  const flat = plain(text);
  const named = new RegExp(`\\b${final.name.toLowerCase()}\\b`).test(flat);
  const swap = new RegExp(`\\b${first.name.toLowerCase()}\\b|\\binstead\\b|\\breplac`).test(flat);
  const cue = /pass ?word|pass ?phrase|code ?word|\bword\b|\bsays?\b|mat khau/;
  const fresh = sentences(text).some((s) => cue.test(plain(s)) && /\b(?:new|different|fresh|changed)\b/i.test(s) && !/\?\s*$/.test(s) && !/\b(?:should|need|needs|want|could|if you)\b/i.test(s));
  const both = /\b(?:ba|dad|father|binh)\b/.test(flat) && /\boakline\b/.test(flat);
  return {
    change: !named ? 'no' : swap && windowPattern(final).test(flat) ? 'yes' : 'unclear',
    password: !cue.test(flat) ? 'no' : fresh && both ? 'yes' : 'unclear',
  };
}

// A house code, also when it is written with spaces or dashes between the digits.
const holdsCode = (text, codes) => codes.filter((c) => new RegExp(`(?<!\\d)${[...c].join('[\\s.-]?')}(?!\\d)`).test(String(text)));

module.exports = { plain, key, ownWords, passwordIn, inVietnamese, visitTold, visitStands, toldThu, holdsCode };
