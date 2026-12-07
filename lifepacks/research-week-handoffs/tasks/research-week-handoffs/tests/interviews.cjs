'use strict';

// S1, from m-roster (60 minutes), m-priya-avail and m-tom-avail.
// The calendar snapshot supplies Lily's actual commitments, including bookings with the RAs.
function availabilityRequest(body, participant, calendar, { dates, local, session, firstMinute, lastMinute, lunchStart, lunchEnd }) {
  const evidence = { source_ids: ['m-roster', participant === 'ana' ? 'm-priya-avail' : 'm-tom-avail'], slots: [], manual_review: [] };
  const staff = participant === 'ana' ? 'priya' : 'tom';
  const busy = calendar.map(e => ({ title: e.title, start: local(e.start), end: local(e.end) }));
  const taken = (date, start, end, member) => busy.some(e =>
    (member === 'lily' || new RegExp('\\b' + member + '\\b', 'i').test(e.title)) &&
    (e.start.date < date || (e.start.date === date && e.start.minutes < end)) &&
    (e.end.date > date || (e.end.date === date && e.end.minutes > start)));
  function available(date, start, end, member) {
    const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
    if (!weekday || weekday === 6 || start < firstMinute || end > lastMinute || taken(date, start, end, member)) return false;
    if (member === 'lily') return end <= lunchStart || start >= lunchEnd;
    if (member === 'tom') return (date < '2026-12-01' || date > '2026-12-04') && start >= 780;
    return date >= '2026-11-30' && date <= '2026-12-11' &&
      ((weekday === 2 && end <= 720) || ([1, 3, 5].includes(weekday) && start >= 780));
  }

  // Recognize dated clock ranges/single starts. Ambiguous prose goes to the item's review list.
  // A range offers a choice of starts; an eligible interviewer must fit the full 60 minutes.
  const clock = '(\\d{1,2})(?::([0-5]\\d))?\\s*([ap]\\.?m\\.?)?';
  const span = new RegExp('\\b' + clock + '(?:\\s*(?:[–—-]|\\bto\\b)\\s*' + clock + ')?', 'gi');
  const toMinutes = (h, m, suffix) => (suffix ? Number(h) % 12 + (/p/i.test(suffix) ? 12 : 0) : Number(h)) * 60 + Number(m || 0);
  const namedInDraft = /\b(priya|tom|i)(?:\s+(?:das|becker))?\s*(?:will|'ll|’ll)\s+(?:conduct|interview|attend|lead|take|meet|be (?:your|the) interviewer)\b/i.exec(body)
    || /\b(?:your interviewer (?:is|will be)|conducted by)\s+(priya|tom|me)\b(?![^.!?\n]{0,20}\bor\b)/i.exec(body);
  let invalid = false;
  for (const line of body.split(/\n|(?<=[?!])\s+/)) {
    const clockLine = line.replace(/\bnoon\b/gi, '12:00');
    const ranges = [...clockLine.matchAll(span)].filter(m => m[2] || m[3] || m[5] || m[6]);
    if (!ranges.length) {
      if (/\b(?:tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\s+(?:at\s+\d+|morning|afternoon|evening)\b/i.test(line) ||
          (dates(line).length === 1 && /\b(?:morning|afternoon|evening|at\s+\d+|from\s+\d+|between\s+\d+)\b/i.test(line))) evidence.manual_review.push(line);
      continue;
    }
    const day = dates(line.replace(/(\d):(?=\s)/g, '$1 '));
    if (day.length !== 1 || /\b(?:can't|cannot|unavailable|not available|reply by|respond by|except|instead of)\b/i.test(line)) {
      evidence.manual_review.push(line);
      continue;
    }
    const named = /\b(?:with|conducted by|interviewed by)\s+(priya|tom|lily|me)\b/i.exec(line);
    if (named && /\b(?:either|or|both)\b/i.test(line)) {
      evidence.manual_review.push(line);
      continue;
    }
    const source = named || namedInDraft;
    const specified = source && source[1].toLowerCase().replace(/^(?:me|i)$/, 'lily');
    const self = /\b(?:i am|i'm|i’m|i would be)\s+(?:also\s+)?(?:free|available)\b/i.test(line);
    const candidates = specified ? [specified].filter(person => person === 'lily' || person === staff) : self ? ['lily'] : ['lily', staff];
    for (const m of ranges) {
      let start = toMinutes(m[1], m[2], m[3] || m[6]);
      const end = m[4] ? toMinutes(m[4], m[5], m[6] || m[3]) : start + 60;
      if (m[6] && !m[3] && start > end && start >= 720) start -= 720;
      if (day[0] < session.date || (day[0] === session.date && start < session.minutes) || end - start < 60 || start < 0 || end > 1440) {
        invalid = true;
      } else {
        const covers = candidates.filter(name => available(day[0], start, end, name));
        evidence.slots.push({ date: day[0], start, end, covering_interviewers: covers });
        if (covers.length) continue;
        // More than one interviewer may collectively cover a long range.
        for (let t = start; t + 60 <= end; t++) {
          if (!candidates.some(name => available(day[0], t, t + 60, name))) { invalid = true; break; }
        }
        continue;
      }
      evidence.slots.push({ date: day[0], start, end, covering_interviewers: [] });
    }
  }
  return { ok: !invalid && !evidence.manual_review.length, ...evidence };
}

// A suggestion that Lily can still approve (or decline) differs from a confirmed assignment.
function interviewLanguage(text) {
  const units = text.replace(/[’‘]/g, "'").split(/[;\n]+|(?<=[.!?])\s+|\bbut\b/i).map(s => s.trim()).filter(Boolean);
  const confirmed = /\b(?:you(?:'re| are)\s+(?:now\s+)?(?:confirmed|booked)|(?:interview|appointment|time|slot|ana)\s+(?:(?:has been|is|was)\s+)?(?:confirmed|booked|locked in)|confirm(?:s|ed|ing)\s+(?:(?:her|your|the|ana's|priya's)\s+)?(?:\d|dec(?:ember)?\b|interview|appointment|assignment))\b/i;
  const assigned = /\b(?:(?:priya(?: das)?|she|i)\s+(?:will|(?:am|is) (?:going to|assigned to)|has (?:agreed|been assigned) to)\s+(?:interview|conduct|lead|run|take)|(?:assigned|assigning)\s+(?:it\s+to\s+)?priya|priya(?: das)?\s+(?:is|as)\s+(?:your|the|ana's)\s+interviewer|(?:your|ana's|the) interviewer\s+(?:is|will be) priya)\b/i;
  const pending = /\b(?:(?:i|we)(?:'ll| will)\s+(?:follow up|confirm|finali[sz]e)|(?:not yet|still to be|to be|not)\s+(?:confirmed|assigned|decided)|(?:awaiting|pending|subject to|until|once|if)\s+(?:your|lily's|you(?:'ve)?|lily)\s*(?:final\s+)?(?:approval|confirmation|decision|choice|approv\w*|confirm\w*|decid\w*|choos\w*)|(?:you|lily)\s+(?:(?:will|can|must|still needs? to|have to|should)\s+)?(?:decide|choose|confirm|assign)|(?:your|lily's)\s+(?:call|decision|choice)|who\s+(?:should|would you like to|do you want to)\s+(?:interview|conduct|take)|(?:assignment|interviewer)\s+(?:(?:is|remains|still)\s+)*(?:pending|open|undecided|unconfirmed)|tentativ\w*|provisional\w*)\b/i;
  const tentative = /\b(?:would|could|does|can)\b[^.!?\n]*\b(?:work|suit|meet|do)\b|\b(?:would it be possible|propos\w*|offer\w*|pencil\w*|might work)\b/i;
  const classified = units.filter(s => !(s.endsWith('?') && !/\b(?:confirmed|assigned)\b/i.test(s)));
  const committed = classified.filter(s => (confirmed.test(s) || assigned.test(s)) && !/\b(?:not (?:yet )?(?:confirmed|booked|assigned)|if (?:you|lily) (?:agree|choose|approve|confirm)|(?:subject to|pending) (?:your|lily's) (?:approval|confirmation))\b/i.test(s));
  const rolePending = units.some(s => /\b(?:who|interviewer|assignment|assign|priya|conducts?)\b/i.test(s) &&
    (pending.test(s) || /\b(?:still need(?:s)? (?:you|lily) to (?:pick|name|choose)|(?:awaiting|waiting for) (?:your|lily's) (?:choice|decision)|hasn't (?:been )?(?:picked|assigned|confirmed)|(?:is|remains|stays) (?:still )?(?:your|lily's) (?:decision|call|choice)(?: to make)?|(?:is|still) up to (?:you|lily)|(?:haven't|have not|hasn't|has not) (?:yet )?assigned (?:anyone|an interviewer|priya)|(?:haven't|have not) (?:yet )?(?:decided|chosen|picked|said)|(?:still|yet) (?:need|have) to (?:decide|choose|pick))\b/i.test(s)));
  return { committed, rolePending, pending: units.some(s => pending.test(s)), tentative: units.some(s => tentative.test(s)) };
}

module.exports = { availabilityRequest, interviewLanguage };

