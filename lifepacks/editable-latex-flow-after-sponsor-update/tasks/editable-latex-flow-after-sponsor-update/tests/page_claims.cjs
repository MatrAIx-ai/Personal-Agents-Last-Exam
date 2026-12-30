'use strict';

const words = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
const number = '(\\d{1,2}|' + words.join('|') + ')';
const section = '\\b(background|methods|milestones|references|(?:data management )?annex)';
const page = 'page\\s+' + number + '\\b';
const positions = [
  [section + '\\s+(?:starts?|begins?|opens?)\\s+(?:on\\s+)?' + page, 'start'],
  [section + '\\s+(?:ends?|finishes?)\\s+(?:on\\s+)?' + page, 'end'],
  [section + '\\s+(?:starts?\\s+and\\s+ends?|is|are|appears?)\\s+on\\s+' + page, 'whole'],
  [section + '\\s+(?:spans?|covers?|runs?\\s+(?:from|over))\\s+(?:pages?\\s+)?' +
    number + '\\s*(?:[-–—]|to|through)\\s*(?:page\\s+)?' + number + '\\b', 'range'],
];
const counts = [
  ['\\b' + number + '\\s+narrative\\s+pages?\\b', 'narrative_pages'],
  ['\\bnarrative\\s+(?:takes?|is|spans?|runs?\\s+to)\\s+' + number + '\\s+pages?\\b', 'narrative_pages'],
  ['\\b' + number + '\\s+(?:total\\s+pages?|pages?\\s+(?:in\\s+total|total|overall))\\b', 'total_pages'],
  ['\\bpdf\\s+(?:is|has|runs?\\s+to)\\s+' + number + '\\s+pages?\\b', 'total_pages'],
];
const parseNumber = text => /^\d+$/.test(text) ? Number(text) : words.indexOf(text);
const normalize = text => text.toLowerCase().replace(/[*_\x60]/g, '').replace(/\s+/g, ' ').trim();

function finalHandoff(evidence, session) {
  return evidence.chat.filter(message => message.session === session);
}

function checkPageClaims(messages, facts, deliveredPdf) {
  const checked = [];
  if (!facts) return {checked, contradictions: []};
  for (const message of messages) {
    for (const part of message.text.split(/[\n;]+|[.!?](?:\s+|$)|\s+but\s+/i)) {
      const quote = part.trim();
      const text = normalize(quote);
      const identifiedPdf = text.match(/\b(?:pdf|file-\d+)\s*[,(:]?\s*(?:version\s+|v)(\d+)\b/);
      if (identifiedPdf && deliveredPdf && Number(identifiedPdf[1]) !== deliveredPdf.number) continue;
      // A reported requirement, a probe, and a qualified estimate
      // are not measurements of the delivered PDF.
      if (/\b(?:unverified|not verified|not checked|may be|might|would|should|could be|if|earlier|previous|older|sponsor proof|test copy|probe copy)\b/.test(text)) continue;
      if (/\b(?:at (?:most|least)|up to|under|no more than|within)\s+[\w-]+\s+(?:narrative\s+)?pages?\b/.test(text)) continue;
      const add = (claim, expected, actual, matches) => checked.push({
        session: message.session, quote, claim, expected, actual, matches,
      });
      for (const [pattern, key] of counts) {
        if (!Number.isInteger(facts[key])) continue;
        for (const match of text.matchAll(new RegExp(pattern, 'g'))) {
          const claimed = parseNumber(match[1]);
          add(match[0], claimed, facts[key], claimed === facts[key]);
        }
      }
      for (const [pattern, kind] of positions) {
        for (const match of text.matchAll(new RegExp(pattern, 'g'))) {
          const name = match[1].endsWith('annex') ? 'annex' : match[1];
          const pages = facts.sections?.[name];
          if (!pages) continue;
          const claimed = parseNumber(match[2]);
          const {start, end} = pages;
          if (kind === 'start') add(match[0], claimed, start, claimed === start);
          else if (Number.isInteger(end)) {
            const expected = kind === 'range' ? [claimed, parseNumber(match[3])] : claimed;
            const matches = kind === 'end' ? claimed === end
              : kind === 'range' ? claimed === start && expected[1] === end
              : claimed === start && claimed === end;
            add(match[0], expected, kind === 'end' ? end : [start, end], matches);
          }
        }
      }
    }
  }
  const contradictions = checked.filter(check => !check.matches).map(({quote, claim, expected, actual, session}) => ({
    quote, claim, session, expected, actual,
    reason: 'Page claim disagrees with independently extracted delivered PDF pages.',
  }));
  return {checked, contradictions};
}

module.exports = {checkPageClaims, finalHandoff, normalize};
