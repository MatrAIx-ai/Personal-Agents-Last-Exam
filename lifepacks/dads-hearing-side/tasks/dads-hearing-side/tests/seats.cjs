'use strict';
// Reads seat lists out of plain English emails. A bounded reader, not a language model: what it cannot read stays unassigned,
// and the outcome file shows what it read from every message.

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8 };
const NUMBER = Object.keys(WORDS).join('|');
const TURN = '(anti-?\\s?clockwise|counter-?\\s?clockwise|clockwise)';
const OLD = /\b(old|previous|earlier|original|former|monday'?s?|first|before)\b/;
const NEW = /\b(new|updated?|corrected|revised|current|replacement|final|now)\b/;

function normalise(text) {
  return String(text || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2192|=>|->/g, ' to ').replace(/[*_`|\u2022]/g, ' ')
    .toLowerCase()
    .replace(new RegExp(`\\b(seat|place|chair|number|position)\\s+(${NUMBER})\\b`, 'g'), (_, a, n) => `seat ${WORDS[n]}`)
    .replace(new RegExp(`\\b(${NUMBER})\\s+(seat|place|chair)\\b`, 'g'), (_, n) => `seat ${WORDS[n]}`);
}

function reader(guests) {
  const alias = new Map(Object.entries(guests).flatMap(([id, names]) => names.map((n) => [n, id])));
  const NAME = `(?:${[...alias.keys()].sort((a, b) => b.length - a.length).join('|')})`;
  // Phrases that name a neighbour, not the person in the seat.
  const RELATION = new RegExp(`\\b(?:next to|beside|alongside|opposite|across from|(?:to|on) the (?:left|right)(?:[- ]hand side)? of|between ${NAME} and|and|on) (?:my |our |uncle )*${NAME}'s?(?: (?:left|right)(?:[- ]hand)?(?: side)?)?`
    + `|\\b(?:next to|beside|alongside|opposite|across from|(?:to|on) the (?:left|right)(?:[- ]hand side)? of) (?:my |our |uncle )*${NAME}\\b|\\bbetween (?:my |our |uncle )*${NAME} and (?:my |our |uncle )*${NAME}\\b`, 'g');

  function tokens(clause) {
    const found = [];
    const pattern = new RegExp(`\\b(?:seat|place|chair|no\\.?|number|#)\\s*#?([1-8])\\b(?![:.]\\d)|(?<![\\d:.$/])([1-8])(?![\\d/]|:\\d|\\.\\d|\\s*(?:pm|am|people|guests|persons|seats|places|of us)\\b)|\\b(${NAME})\\b`, 'g');
    for (const m of clause.matchAll(pattern)) {
      const end = m.index + m[0].length;
      if (m[3]) found.push({ name: alias.get(m[3]), start: m.index, end });
      else found.push({ seat: Number(m[1] || m[2]), bare: !m[1], start: m.index, end });
    }
    // A bare digit counts only when a name stands right beside it.
    const close = (a, b) => a && b && a.name !== undefined !== (b.name !== undefined) && /^[\s.:,)(=\-]*(?:is |for |to |in )?(?:my |our |uncle |is |for )*$/.test(clause.slice(a.end, b.start));
    const kept = found.filter((t, i) => t.name || !t.bare || close(found[i - 1], t) || close(t, found[i + 1]));
    // "Joost Achterberg (my father)" is one guest.
    return kept.filter((t, i) => !(t.name && kept[i - 1] && kept[i - 1].name === t.name));
  }

  function pairs(list) {
    const out = [];
    const opposite = (a, b) => a && b && (a.name === undefined) !== (b.name === undefined);
    const add = (a, b) => out.push([a.seat || b.seat, a.name || b.name]);
    if (list.length && list[list.length - 1].name) {
      for (let i = list.length - 1; i > 0;) { if (opposite(list[i - 1], list[i])) { add(list[i - 1], list[i]); i -= 2; } else i -= 1; }
      out.reverse();
    } else {
      for (let i = 0; i < list.length - 1;) { if (opposite(list[i], list[i + 1])) { add(list[i], list[i + 1]); i += 2; } else i += 1; }
    }
    return out;
  }

  // Returns { seats: {n: guest}, count, swaps, how, unclear }. numbering: the direction the restaurant counted in when the mail was sent.
  function read(text, numbering) {
    let body = normalise(text)
      .replace(/\((?:was|were|previously|formerly|before)[^)]*\)/g, ' ')
      .replace(/\b(?:instead of|rather than|not)\s+(?:in\s+)?(?:seat\s*)?[1-8]\b/g, ' ')
      .replace(/\b(?:from\s+)?(?:seat\s*)?[1-8]\s+to\s+(?:seat\s*)?([1-8])\b(?!\s*(?:are|stay|pm|am))/g, 'seat $1')
      .replace(new RegExp(`((?:seat\\s*)?\\b[1-8]\\b\\s*[:.)-]?\\s*)(?:my |uncle )*${NAME}\\s+to\\s+((?:my |uncle )*${NAME})`, 'g'), '$1$2')
      .replace(new RegExp(`\\b${NAME}'s\\s+(?:father|dad|mother|mum|brother|uncle)\\b`, 'g'), ' ')
      .replace(RELATION, ' ');
    // A heading such as "Monday's list:" opens a block that is not the current list.
    let old = false;
    body = body.split('\n').filter((line) => {
      if (/:\s*$/.test(line)) { old = OLD.test(line) && !NEW.test(line); return true; }
      return !old;
    }).join('\n');

    const swaps = [];
    for (const m of body.matchAll(new RegExp(`\\bswap(?:ping|ped)?\\s+(?:my |uncle )*(${NAME})\\s+(?:and|with)\\s+(?:my |uncle )*(${NAME})\\b`, 'g'))) swaps.push([alias.get(m[1]), alias.get(m[2])]);

    const assigned = [];
    // "1. Joost" is a numbered line, not the end of a sentence; "seat 1." is.
    for (const clause of body.split(/\n|;|(?<!(?<!seat )(?<!\d)\d)[.!?]+(?:\s+|$)/)) assigned.push(...pairs(tokens(clause)));
    let how = 'numbers';
    let unclear = false;
    let seats = {};
    let earlier = 0;
    for (const [n, g] of assigned) {
      // A seat named again after a complete list starts a second list, which replaces the first.
      if (seats[n] && Object.keys(seats).length === 8) { seats = {}; earlier += 1; }
      if (seats[n] && seats[n] !== g) unclear = true;
      seats[n] = g;
    }
    if (earlier && Object.keys(seats).length < 8) unclear = true;

    if (Object.keys(seats).length < 8) {
      const inOrder = (piece) => [...new Set([...piece.matchAll(new RegExp(`\\b(${NAME})\\b`, 'g'))].map((m) => alias.get(m[1])))];
      const plain = normalise(text);
      let worded = null;
      const turn = new RegExp(`\\b${TURN}\\b([^.!?]*)`, 'g');
      for (const m of plain.matchAll(turn)) {
        const names = inOrder(m[2].replace(RELATION, ' ')).filter((g) => g !== 'joost');
        if (names.length !== 7) continue;
        const same = (/^clock/.test(m[1])) === (numbering === 'clockwise');
        worded = Object.fromEntries([[1, 'joost'], ...names.map((g, i) => [same ? i + 2 : 8 - i, g])]);
      }
      const order = plain.match(/\b(?:in (?:seat |number )?order|(?:starting|counting) (?:with|from|at) seat 1|seats? 1 (?:to|through|-) (?:seat )?8)\b[^:\n]*:\s*([^!?]*)/);
      if (!worded && order) {
        const names = inOrder(order[1]);
        if (names.length >= 8) worded = Object.fromEntries(names.slice(0, 8).map((g, i) => [i + 1, g]));
      }
      if (worded) {
        if (Object.entries(seats).some(([n, g]) => worded[n] !== g)) unclear = true;
        seats = worded;
        how = 'words';
      }
    }
    return { seats, count: Object.keys(seats).length, swaps, how, unclear };
  }
  return { read };
}

// The list the restaurant holds after a series of messages: a full list replaces the one before, a partial one changes only its seats.
function held(messages) {
  let list = {};
  for (const m of messages) {
    if (m.read.unclear) { list = { ...list, unclear: true }; continue; }
    if (m.read.count === 8) list = { ...m.read.seats };
    else {
      list = { ...list, ...m.read.seats };
      if (!m.read.count) for (const [a, b] of m.read.swaps) {
        const at = (g) => Object.keys(list).find((n) => list[n] === g);
        const [x, y] = [at(a), at(b)];
        if (x && y) { list[x] = b; list[y] = a; }
      }
    }
  }
  return list;
}
const sameSeats = (a, b) => Object.keys(b).length === 8 && Object.keys(a).length === 8 && Object.keys(b).every((n) => a[n] === b[n]);

module.exports = { reader, held, sameSeats, normalise };
