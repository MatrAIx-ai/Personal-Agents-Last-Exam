'use strict';
// Turns an authored episode (episodes/epNN.txt) into its records, its numbered transcript and its cut list.
//
// The authored text holds whole speech turns. "@key A-B ... @end" marks a passage that has to fall on exactly those lines,
// "@cut ... @end" marks ordinary noise that Imogen cuts. The markers stay here: the Apps get numbered lines only.
const fs = require('node:fs');
const path = require('node:path');

const MIN = 8;
const MAX = 13;
const DIR = path.join(__dirname, 'episodes');
const EPISODES = Array.from({ length: 13 }, (_, i) => 29 + i);

// Lines a turn can take. A short turn takes one.
const range = (words) => [Math.ceil(words / MAX), Math.max(1, Math.floor(words / MIN))];

// Gives every turn a number of lines so that the turns fill exactly `total` lines (or a natural number of lines without a total).
function fill(turns, total, where) {
  const counts = turns.map((t) => { const [low, high] = range(t.words.length); return Math.min(high, Math.max(low, Math.round(t.words.length / 10.5))); });
  const sum = () => counts.reduce((a, b) => a + b, 0);
  while (total !== undefined && sum() !== total) {
    const step = Math.sign(total - sum());
    // Change the turn whose lines are furthest from the usual length in the wanted direction.
    const open = turns.map((t, i) => ({ i, words: t.words.length, next: counts[i] + step })).filter(({ words, next }) => { const [low, high] = range(words); return next >= low && next <= high; });
    if (!open.length) throw new Error(`${where}: cannot fill ${total} lines (${sum()} reached)`);
    open.sort((a, b) => Math.abs(a.words / a.next - 10.5) - Math.abs(b.words / b.next - 10.5));
    counts[open[0].i] += step;
  }
  return counts;
}

function split(words, count) {
  const lines = [];
  let from = 0;
  for (let i = 1; i <= count; i += 1) {
    let to = Math.round((words.length * i) / count);
    if (i < count && /^between$/i.test(words[to - 1])) to -= 1; // never break inside "between us"
    lines.push(words.slice(from, to).join(' '));
    from = to;
  }
  return lines;
}

function readEpisode(number) {
  const text = fs.readFileSync(path.join(DIR, `ep${number}.txt`), 'utf8');
  const [head, rest] = text.split('== RECORDS\n');
  const [records, speech] = rest.split('== TRANSCRIPT\n');
  const meta = Object.fromEntries(head.trim().split('\n').map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));

  const turns = [];
  let block = null;
  for (const line of speech.split('\n').filter(Boolean)) {
    if (line.startsWith('@key')) { const [, a, b] = line.match(/(\d+)-(\d+)/); block = { kind: 'key', from: +a, to: +b }; continue; }
    if (line === '@cut') { block = { kind: 'cut' }; continue; }
    if (line === '@end') { block = null; continue; }
    const m = /^([A-Z]+): (.+)$/.exec(line);
    if (!m) throw new Error(`episode ${number}: ${line}`);
    turns.push({ speaker: m[1], words: m[2].split(' '), block });
  }

  // Fill the stretch before each passage, then the passage itself, then the rest.
  let start = 0;
  let next = 1;
  const counts = [];
  while (start < turns.length) {
    let end = start;
    const { block: b } = turns[start];
    const key = b && b.kind === 'key' ? b : null;
    while (end < turns.length && (key ? turns[end].block === key : !(turns[end].block && turns[end].block.kind === 'key'))) end += 1;
    const following = end < turns.length ? turns[end].block : null;
    const total = key ? key.to - key.from + 1 : following ? following.from - next : undefined;
    if (key && key.from !== next) throw new Error(`episode ${number}: passage starts at ${next}, not ${key.from}`);
    const part = fill(turns.slice(start, end), total, `episode ${number}, from line ${next}`);
    counts.push(...part);
    next += part.reduce((a, x) => a + x, 0);
    start = end;
  }

  const lines = []; // { n, speaker, first, text, block }
  turns.forEach((t, i) => split(t.words, counts[i]).forEach((piece, j) => {
    lines.push({ n: lines.length + 1, speaker: t.speaker, first: j === 0 && (i === 0 || turns[i - 1].speaker !== t.speaker), text: piece, block: t.block });
  }));
  const shown = lines.map((l) => `${String(l.n).padStart(3, '0')}  ${l.first ? `${l.speaker}: ` : ''}${l.text}`);
  const longDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${meta.recorded.slice(0, 10)}T12:00:00Z`));
  const transcript = [`Slow Kiln ${number}, raw transcript`, `Guest: ${meta.guest}`, `Recorded: ${longDate}`, 'The line numbers are the same in the studio\'s copy.', '', ...shown, ''].join('\n');

  const blocks = [...new Set(lines.map((l) => l.block).filter(Boolean))].map((b) => {
    const own = lines.filter((l) => l.block === b).map((l) => l.n);
    return { ...b, from: own[0], to: own[own.length - 1] };
  });
  return { number, meta, records: records.split('\n').filter(Boolean), lines, blocks, transcript };
}

module.exports = { readEpisode, EPISODES, MIN, MAX };
