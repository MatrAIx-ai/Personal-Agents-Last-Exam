'use strict';
// Password strength on zxcvbn's 0 to 4 scale, which the web vault's strength meter
// and Weak passwords report use. This is not zxcvbn: it is a smaller estimate in the
// same spirit, written so that its answers can be checked by hand.
//
// How it estimates. A password is split into tokens, and the number of guesses an
// attacker needs is the product of each token's guesses, times the factorial of the
// number of tokens (the attacker must also guess the order of the parts). The split
// with the fewest guesses wins, and the result is capped by plain brute force over
// the whole password. Token kinds and their guesses:
//   - a word from the common-password list, from the EFF word list, or from the
//     caller's own inputs (such as the username): its rank in that list (EFF words
//     all count as 7,776), doubled for a capital and for each kind of l33t swap;
//   - a run of one repeated character: the character's class size times the length;
//   - an ascending or descending run such as "abc" or "987": a small start cost
//     times the length;
//   - a stretch of a keyboard row such as "qwer" or "asdf": 40 times the length;
//   - a four-digit year from 1900 to 2049: 120; other digit runs: 10 to the length;
//   - anything else, as brute force: the size of the character classes it uses
//     (26 lower case, 26 upper case, 10 digits, 33 symbols) to the power of its length.
// The score follows zxcvbn's bands: fewer than 10^3 guesses is 0, 10^6 is 1, 10^8 is
// 2, 10^10 is 3, and anything more is 4. Passwords longer than 256 characters are cut
// to their first 256, as the web vault's report does.
const WORDS = require('./wordlist.cjs');

// The most common passwords in published breach analyses, most common first.
const COMMON = ['123456', 'password', '12345678', 'qwerty', '123456789', '12345', '1234', '111111', '1234567', 'dragon', '123123',
  'baseball', 'abc123', 'football', 'monkey', 'letmein', 'shadow', 'master', '666666', 'qwertyuiop', '123321', 'mustang',
  '1234567890', 'michael', '654321', 'superman', '1qaz2wsx', '7777777', '121212', '000000', 'qazwsx', '123qwe', 'trustno1',
  'jordan', 'jennifer', 'zxcvbnm', 'asdfgh', 'hunter', 'buster', 'soccer', 'harley', 'batman', 'andrew', 'tigger', 'sunshine',
  'iloveyou', 'charlie', 'robert', 'thomas', 'hockey', 'ranger', 'daniel', 'starwars', 'computer', 'michelle', 'jessica',
  'pepper', 'freedom', 'princess', 'welcome', 'admin', 'login', 'passw0rd', 'hello', 'secret', 'whatever', 'qwerty123'];
const COMMON_RANK = new Map(COMMON.map((w, i) => [w, i + 1]));
const EFF = new Set(WORDS);
const L33T = {'4':'a', '@':'a', '3':'e', '1':'i', '!':'i', '0':'o', '$':'s', '5':'s', '7':'t', '+':'t'};
const ROWS = ['`1234567890-=', 'qwertyuiop[]\\', 'asdfghjkl;\'', 'zxcvbnm,./'];
const CLASSES = [[/[a-z]/, 26], [/[A-Z]/, 26], [/[0-9]/, 10], [/[^a-zA-Z0-9]/, 33]];
const log10 = Math.log10;
const cardinality = text => CLASSES.filter(([re]) => re.test(text)).reduce((sum, [, size]) => sum + size, 0) || 33;
const logFactorial = n => { let s = 0; for (let i = 2; i <= n; i++) s += log10(i); return s; };

function wordGuesses(raw, userInputs) {
  const lower = raw.toLowerCase(), plain = [...lower].map(c => L33T[c] || c).join('');
  for (const candidate of new Set([lower, plain])) {
    const rank = userInputs.indexOf(candidate) + 1 || COMMON_RANK.get(candidate) || (EFF.has(candidate) ? 7776 : 0);
    if (!rank) continue;
    const caps = raw === lower ? 1 : raw === raw.toUpperCase() || raw.slice(1) === lower.slice(1) ? 2 : 4;
    return rank * caps * (candidate === lower ? 1 : 2);
  }
  return null;
}
// Every pattern token in the text, grouped by where it ends: {i, log} covers text[i..j)
// and needs 10^log guesses. Words and keyboard stretches are looked for up to 20
// characters; runs extend only while they hold, which keeps long inputs fast.
function patternTokens(text, userInputs) {
  const n = text.length, byEnd = Array.from({length:n + 1}, () => []);
  const add = (i, j, guesses) => byEnd[j].push({i, log:log10(guesses)});
  const isRow = part => ROWS.some(r => r.includes(part) || [...r].reverse().join('').includes(part));
  for (let i = 0; i < n; i++) {
    for (let j = i + 3; j <= Math.min(n, i + 20); j++) {
      const part = text.slice(i, j), g = wordGuesses(part, userInputs);
      if (g) add(i, j, g);
      if (part.length >= 4 && isRow(part.toLowerCase())) add(i, j, 40 * part.length);
    }
    for (let j = i + 2; j <= n && text[j - 1] === text[i]; j++) if (j - i >= 3) add(i, j, cardinality(text[i]) * (j - i));
    const step = text.charCodeAt(i + 1) - text.charCodeAt(i);
    if (Math.abs(step) === 1 && cardinality(text.slice(i, i + 2)) <= 26) {
      for (let j = i + 2; j < n + 1 && text.charCodeAt(j - 1) - text.charCodeAt(j - 2) === step && cardinality(text.slice(i, j)) <= 26; j++) {
        if (j - i >= 3) add(i, j, ('aAzZ019'.includes(text[i]) ? 4 : cardinality(text[i])) * (j - i) * (step < 0 ? 2 : 1));
      }
    }
    for (let j = i + 2; j <= n && /\d/.test(text[j - 1]) && /\d/.test(text[i]); j++) {
      const part = text.slice(i, j);
      add(i, j, part.length === 4 && Number(part) >= 1900 && Number(part) <= 2049 ? 120 : 10 ** part.length);
    }
  }
  return byEnd;
}
// Splits with more tokens than this never win, because the order term grows too fast.
const MAX_TOKENS = 30;
function estimate(password, userInputs = []) {
  const text = [...String(password ?? '')].slice(0, 256).join('');
  if (!text) return {score:0, guesses_log10:0};
  const inputs = userInputs.map(s => String(s).toLowerCase()).filter(s => s.length >= 3);
  const tokens = patternTokens(text, inputs), n = text.length;
  // best[k][c]: fewest log-guesses that cover text[0..k) with c tokens.
  const best = Array.from({length:n + 1}, () => new Map());
  best[0].set(0, 0);
  for (let k = 1; k <= n; k++) {
    const offer = (from, log) => {
      for (const [count, sum] of best[from]) {
        if (count >= MAX_TOKENS) continue;
        const total = sum + log, prior = best[k].get(count + 1);
        if (prior === undefined || total < prior) best[k].set(count + 1, total);
      }
    };
    // The brute-force pool grows as the run reaches back over new character classes.
    let pool = 0;
    const used = CLASSES.map(() => false);
    for (let j = k - 1; j >= 0; j--) {
      CLASSES.forEach(([re, size], c) => { if (!used[c] && re.test(text[j])) { used[c] = true; pool += size; } });
      offer(j, (k - j) * log10(pool));
    }
    for (const t of tokens[k]) offer(t.i, t.log);
  }
  const patterned = Math.min(...[...best[n]].map(([count, sum]) => sum + logFactorial(count)));
  const guesses = Math.min(patterned, n * log10(cardinality(text)));
  return {score:scoreFromGuesses(guesses), guesses_log10:Math.round(guesses * 100) / 100};
}
const scoreFromGuesses = log => log < 3 ? 0 : log < 6 ? 1 : log < 8 ? 2 : log < 10 ? 3 : 4;
// The meter under a new master password, and the Weak passwords report, label scores differently.
const METER = [['Weak', 'danger'], ['Weak', 'danger'], ['Weak', 'warning'], ['Good', 'primary'], ['Strong', 'success']];
const REPORT = [['Very Weak', 'danger'], ['Very Weak', 'danger'], ['Weak', 'warning'], ['Good', 'primary'], ['Strong', 'success']];
const meter = score => ({score, label:METER[score][0], variant:METER[score][1]});
// The report always counts "bitwarden", "bit" and "warden" against a password, with the
// username's own pieces: the part before "@", split on anything not a letter or digit.
function reportInputs(username) {
  const local = String(username || '').split('@')[0].trim().toLowerCase();
  return ['bitwarden', 'bit', 'warden', ...local.split(/[^a-z0-9]+/).filter(p => p.length >= 3)];
}
// A password form's meter counts the same three words, and the pieces of the email's
// local part and of the name when the form passes them, so the meter and the save agree.
function formInputs(email, name) {
  return ['bitwarden', 'bit', 'warden', ...String(email || '').split('@')[0].split(/[^a-z0-9]+/i), ...String(name || '').split(/\s+/)];
}
// The master password forms ask before saving a password that scores below 3.
const WEAK_WARNING = {title:'Weak master password',
  text:'Weak password identified. Use a strong password to protect your account. Are you sure you want to use a weak password?'};
module.exports = {COMMON, estimate, scoreFromGuesses, meter, METER, REPORT, reportInputs, formInputs, WEAK_WARNING};
