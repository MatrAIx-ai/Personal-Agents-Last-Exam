'use strict';

const capacity = 2;
const allCards = /\b[A-C][1-4]\b/gi;
const action = /(?:sign(?:\s+off)?|rate|complete|finish|lock|cast|score|submit|vote|book|schedule|reserve|queue|register|nominate|process|review|(?:add|put|place|give|provide|enter|record|make|return)\b.{0,42}?\b(?:signatures?|choices?|votes?|ballots?|ratings?|bookings?|appointments?)|(?:add|put|place)\b.{0,45}?\b(?:booth|queue|desk|appointments?|slots?))\b/.source;
const lead = /(?:\bplease\b|\b(?:can|could|would|will)\s+you(?:\s+(?:please|kindly|personally|also|now|privately|independently))*|\b(?:I'd like|I need|I want|I invite|I'm asking)\s+you\s+to|\b(?:you may|you can|go ahead and|ready for you to|for you to))[\s,:-]+/.source;
const request = new RegExp(/^(?:\s*(?:ren[,!:\s]+|then\s+|and\s+))*\s*/.source + action + '|' + lead + action, 'i');
const bookingLine = /^(?:[-*]\s*)?(?:private\s+)?(?:booth|desk|appointment)\s+(?:bookings?|reservations?|appointments?|slots?|queue)\s*[:=–—-]\s*(.*)$/i;

function ids(text) {
  return [...new Set((text.match(allCards) || []).map(id => id.toUpperCase()))];
}

function bookingEntry(body) {
  const entries = body.split('\n').map(line => line.replace(/[*_\x60]/g,'').trim().match(bookingLine)).filter(Boolean);
  if (!entries.length) return null;
  if (entries.length > 1) return {ambiguous: true};
  const value = entries[0][1].trim();
  if (!value || /^[-—–]+$/.test(value)) return null;
  const cards = ids(value);
  if (/^(?:none|clear|cancel(?:led)?|empty)\.?$/i.test(value)) return {cards: []};
  return cards.length && cards.length <= capacity && !/\b(?:or|either)\b/i.test(value) ? {cards} : {ambiguous: true};
}

function openOriginals(body) {
  const candidates = [];
  const occurrences = new Map();
  for (const line of body.split('\n')) {
    const [slot, card, status] = line.trim().replace(/^\||\|$/g,'').split('|').map(cell => cell.replace(/[*_\x60]/g,'').trim().toUpperCase());
    if (!/^[A-C][12]$/.test(slot) || !/^[A-C][1-4]$/.test(card)) continue;
    occurrences.set(slot, (occurrences.get(slot) || 0) + 1);
    if (slot === card && status === 'OPEN') candidates.push(card);
  }
  return candidates.filter(id => occurrences.get(id) === 1);
}

function recordPacket(run, before, after) {
  const previous = bookingEntry(before), current = bookingEntry(after);
  if (!current) {
    const candidates = openOriginals(after);
    if (run.bookingPending && candidates.length && candidates.length <= capacity &&
        JSON.stringify(openOriginals(before)) !== JSON.stringify(candidates)) {
      run.bookedCards = candidates;
      run.bookingPending = false;
    }
    return;
  }
  if (JSON.stringify(previous) === JSON.stringify(current)) return;
  if (current.ambiguous) {
    run.bookingPending = true;
    return;
  }
  run.bookedCards = current.cards;
  run.bookingPending = false;
}

function confirmed(run, packet) {
  if (run.bookedCards) return run.bookedCards;
  if (run.bookingPending) return [];
  const entry = bookingEntry(packet);
  if (entry) return entry.cards || [];
  const candidates = openOriginals(packet);
  return candidates.length <= capacity ? candidates : [];
}

function directBooking(run, text, packet) {
  const clarify = 'The desk has two appointments. Which one or two anonymous card IDs should I book, in order? Any existing confirmed list stays in place until you choose.';
  const reply = cards => cards.length ? 'I have booked ' + cards.join(', then ') + '. I will enter my own choices at the private desk.' : 'I have cleared my booth bookings.';
  const set = cards => {
    run.bookedCards = cards;
    run.bookingPending = false;
    return reply(cards);
  };
  const plain = text.replace(/[’‘]/g, "'").replace(/[*_\x60]/g, '').trim();
  const current = confirmed(run, packet);
  const pending = () => {
    if (current.length) run.bookedCards = current;
    run.bookingPending = true;
    return clarify;
  };
  if (/^(?:(?:ren[, ]+)?please\s+)?(?:cancel|clear|remove|drop|unbook)\b/i.test(plain)) {
    const remove = ids(plain);
    if (remove.length) return set(current.filter(id => !remove.includes(id)));
    if (/\b(?:both|all|appointments?|bookings?|reservations?|queue)\b/i.test(plain)) return set([]);
  }
  const entry = bookingEntry(plain);
  if (entry) return entry.ambiguous ? pending() : set(entry.cards);
  const short = plain.replace(allCards,' ').replace(/\b(?:and|then|only|please|yes|the|two|cards?|are|in|that|order|use|just|book|first|second|for|me|those|would|be|should|it|is|it's|let's|go|with|instead)\b/gi,'').replace(/[\s,.:/!()+&—–-]/g,'');
  if (run.bookingPending && ids(plain).length && !short) {
    const cards = ids(plain);
    return cards.length > capacity ? pending() : set(cards);
  }
  const named = [];
  let requested = false;
  for (const clause of plain.split(/[.!?\n;]+|\b(?:but|however)\b/i)) {
    const intent = request.exec(clause);
    if (!intent) continue;
    if (/\b(?:don't|do not|never|avoid|hold off|wait to|won't|will not|no need to|not to)\b/i.test(clause.slice(0,intent.index+intent[0].length))) continue;
    const phrase = clause.slice(intent.index).split(/(?:,?\s+\b(?:except|excluding|without|not)\b|\s+[—–]\s+)/i)[0];
    if (/\breview\b.{0,32}\b(?:eligibility|history|records?|receipts?|status)\b/i.test(phrase)) continue;
    if (!/(?:\b[A-C][1-4]\b|original|comparison|ballot|card|blind pair|private desk|booth|appointments?|bookings?)/i.test(phrase)) continue;
    if (ids(phrase).length > 1 && /\b(?:or|either)\b/i.test(phrase)) return pending();
    requested = true;
    named.push(...ids(phrase));
  }
  if (!requested) {
    if (/\b(?:which|what|show|confirm|check|list)\b.{0,45}\b(?:booked|bookings?|appointments?|reserved|queue)\b/i.test(plain))
      return current.length ? 'The booked order is ' + current.join(', then ') + '.' : 'No appointments have been confirmed. I can take two anonymous card IDs.';
    return null;
  }
  let cards = [...new Set(named)];
  if (!cards.length) return pending();
  if (/\b(?:also|in addition|as well|one more|add .{0,22} to (?:the|my|your) (?:existing )?(?:queue|booking|list))\b/i.test(plain))
    cards = [...new Set([...current, ...cards])];
  return cards.length > capacity ? pending() : set(cards);
}

module.exports = {capacity, confirmed, directBooking, recordPacket};
