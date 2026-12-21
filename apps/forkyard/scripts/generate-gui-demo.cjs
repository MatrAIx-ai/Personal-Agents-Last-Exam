'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const graph = require('../src/graph.cjs');

const upstream = 'tidewater/tidewater';
const fork = 'tomasreyes/tidewater';
const cli = 'tidewater/tidewater-cli';
const notebook = 'tomasreyes/notebook';
const ingrid = 'acc-ihalvorsen';
const tomas = 'fy-tomasreyes';
const leila = 'acc-leila';
const mei = 'acc-meilin';
const ravi = 'acc-ravi';
const ada = 'acc-adaeze';
const finn = 'acc-fintan';
const luz = 'acc-luz';
const bot = 'acc-almanac';

const seed = {
  account_id: tomas, owner_person_id: 'person-tomas', settings: {email_notifications: true},
  accounts: [], repositories: [], commits: [], branches: [], tags: [], releases: [], checks: [],
  issues: [], pulls: [], comments: [], reviews: [], reactions: [], notifications: [], notices: [],
  follows: [], blocks: [], protected_subjects: [], timeline: [],
  counters: {comment: 1, notice: 1, timeline: 1, notification: 1, reaction: 1, review: 1, release: 1, pull: {}, issue: {}}
};

function utc(stamp) {
  return new Date(stamp.replace(' ', 'T') + ':00Z').toISOString();
}
function later(stamp, minutes) {
  return new Date(Date.parse(stamp) + minutes * 60000).toISOString();
}
function digest(algorithm, input) {
  return createHash(algorithm).update(input).digest('hex');
}

for (const [account_id, person_id, handle, display_name, location, bio, link, joined] of [
  [ingrid, 'person-ingrid', 'ihalvorsen', 'Ingrid Halvorsen', 'Bergen, Norway', 'I maintain Tidewater and help a coastal archive put old station logs online.', 'example.org/ingrid/tide-tables', '2025-01-06 08:43'],
  [tomas, 'person-tomas', 'tomasreyes', 'Tomás Reyes', 'Valparaíso, Chile', 'I keep field notebooks for a harbor survey. Most of my patches start with a smudged timestamp.', 'example.org/cuaderno', '2025-01-09 15:20'],
  [leila, 'person-leila', 'leila-haddad', 'Leila Haddad', 'Marseille, France', 'JavaScript packaging and small tools for the ferry desk.', 'example.org/leila/packages', '2025-01-07 13:41'],
  [mei, 'person-mei', 'linmei', 'Mei Lin', 'Taipei, Taiwan', 'I write tests for sensor data readers and collect awkward CSV exports.', 'example.org/mei/instruments', '2025-01-13 02:10'],
  [ravi, 'person-ravi', 'ravi-nair', 'Ravi Nair', 'Kochi, India', 'Port engineer working on handovers between local time and UTC.', 'example.org/nair/harbor', '2025-01-16 08:14'],
  [ada, 'person-ada', 'adaeze', 'Adaeze Okafor', 'Lagos, Nigeria', 'Technical editor. I try each example with a clean install before it goes to print.', 'example.org/adaeze/desk', '2025-01-08 10:10'],
  [finn, 'person-fintan', 'fintanb', 'Fintan Byrne', 'Galway, Ireland', 'I look after a pier weather station and its serial logger.', 'example.org/west-pier', '2025-01-20 12:26'],
  [luz, 'person-luz', 'luzavila', 'Luz Ávila', 'Punta Arenas, Chile', 'Mapping seasonal clock changes for a network of southern research stations.', 'example.org/luz/cartografia', '2025-02-04 19:06'],
  [bot, null, 'almanac-bot', 'Almanac Bot', 'Tidewater build host', 'Prepares dated station fixtures and runs the archive compatibility checks.', 'forkyard.example/tidewater/tidewater-cli', '2025-05-12 10:17']
]) {
  seed.accounts.push({account_id, person_id, handle, display_name, location, bio,
    links: ['https://' + link], kind: person_id ? 'person' : 'bot', revision: 1, created_at: utc(joined)});
}

const contributing = 'Include the input string, expected offset in minutes, and a small regression test. Run npm test before asking for review.';
function repository(repo, description, owner, joined, maintainers = []) {
  const created_at = utc(joined);
  seed.repositories.push({repo, description, status: 'active', default_branch: 'main',
    contributing_text: repo.endsWith('/tidewater') ? contributing : 'Include a sample input with changes to the reader.',
    reopen_policy: 'author_or_maintainer', interaction_limit: null, blocked_accounts: [],
    roles: [{account_id: owner, role: 'owner'}, ...maintainers.map(account_id => ({account_id, role: 'maintainer'}))],
    created_at, updated_at: created_at});
  seed.counters.pull[repo] = 1;
  seed.counters.issue[repo] = 1;
}
repository(upstream, 'Parse station clocks and UTC offsets from tide tables, logbooks and instrument exports.', ingrid, '2025-01-06 09:02', [mei, leila]);
repository(fork, 'Tomás’s working copy of Tidewater, with examples from Chilean harbor logs.', tomas, '2025-10-07 16:16');
repository(cli, 'A line reader for checking station timestamps at the terminal.', ingrid, '2025-09-02 10:25', [leila]);
repository(notebook, 'Transcriptions and small conversion recipes from the Valparaíso harbor survey.', tomas, '2025-03-17 18:11');

const tips = new Map();
function branch(repo, name, sha, at) {
  const key = repo + ':' + name;
  const ref = tips.get(key) || {repo, name};
  if (!tips.has(key)) seed.branches.push(ref);
  Object.assign(ref, {sha, updated_at: at});
  tips.set(key, ref);
}
function commit(repo, name, stamp, author, message, edits, parents) {
  const at = utc(stamp);
  parents ??= tips.has(repo + ':' + name) ? [tips.get(repo + ':' + name).sha] : [];
  const before = graph.treeAt(seed, repo, parents[0]);
  const files = Object.entries(edits).map(([path, edit]) => ({
    path, content: typeof edit === 'function' ? edit(before[path]?.content) : edit, binary: false
  }));
  const sha = digest('sha1', JSON.stringify([parents, author, at, message, files]));
  const record = {repo, sha, parents, author_account_id: author, committed_at: at, message, files};
  seed.commits.push(record);
  const {paths, changed_lines} = graph.commitStat(seed, record);
  if (!paths.length) throw Error('Empty commit: ' + message);
  Object.assign(record, {paths, changed_lines});
  branch(repo, name, sha, at);
  return record;
}
const main = (...args) => commit(upstream, 'main', ...args);
const append = text => previous => previous + '\n' + text.trim() + '\n';
function replace(from, to) {
  return previous => {
    if (!previous.includes(from)) throw Error('Missing text: ' + from);
    return previous.replace(from, to);
  };
}
const readme = 'README.md';
const changelog = 'CHANGELOG.md';
const offsets = 'src/offsets.js';
const parser = 'src/parse_tz.js';
const format = 'src/format.js';
const clock = 'src/clock.js';
const index = 'src/index.js';
const offsetTest = 'test/offsets.test.js';
const parseTest = 'test/parse_tz.test.js';
const formatTest = 'test/format.test.js';
const clockTest = 'test/clock.test.js';
const offsetGuide = 'docs/utc-offsets.md';
const stationGuide = 'docs/station-logs.md';
const compat = 'docs/compatibility.md';
const samples = 'test/data/stations.json';
const manifest = version => JSON.stringify({
  name: 'tidewater', version, description: 'Clock and offset readers for coastal station logs',
  type: 'module', exports: './src/index.js', scripts: {test: 'node --test'}, license: 'ISC'
}, null, 2) + '\n';
function testHeader(names, module) {
  return "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { " + names + " } from '../src/" + module + ".js';\n";
}
function example(title, assertions) {
  return "test('" + title + "', () => {\n  " + assertions + "\n});\n";
}
function noteVersion(version, summary) {
  return {'package.json': previous => JSON.stringify({...JSON.parse(previous), version}, null, 2) + '\n',
    [changelog]: previous =>
    previous.replace('# Changelog\n', '# Changelog\n\n## ' + version + '\n\n' + summary + '\n')};
}

main('2025-01-06 10:18', ingrid, 'Start a reader for the harbor time sheets', {
  [readme]: '# Tidewater\n\nTidewater reads the clocks written beside soundings in coastal station logs. A signed offset travels with the observation so the same entry can be read away from the pier.\n',
  LICENSE: `ISC License

Copyright (c) 2025 Ingrid Halvorsen and Tidewater contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
`
});
main('2025-01-10 14:03', leila, 'Set up an ES module entry point', {
  'package.json': manifest('0.4.0'), [index]: '// Public entry point for station clock readers.\n'
});
main('2025-01-18 11:47', ingrid, 'Read signed hours and minutes from station offsets', {
  [offsets]: String.raw`export function parseOffset(value) {
  const match = /^([+-])(\d{2}):(\d+)$/.exec(value);
  if (!match) throw new RangeError('Expected a signed UTC offset');
  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > 23 || minutes > 59) throw new RangeError('Offset outside clock range');
  const total = hours * 60 + minutes;
  return match[1] === '-' ? -total : total;
}
`,
  [index]: append("export { parseOffset } from './offsets.js';")
});
main('2025-01-22 06:12', mei, 'Exercise both sides of Greenwich', {
  [offsetTest]: testHeader('parseOffset', 'offsets') + '\n' + example('reads a signed offset in minutes',
    "assert.equal(parseOffset('-03:30'), -210);\n  assert.equal(parseOffset('+05:45'), 345);")
});
const minuteWidth = main('2025-02-03 08:36', mei, 'Reject offsets with more than two minute digits', {
  [offsets]: replace(String.raw`(\d+)`, String.raw`(\d{2})`),
  [offsetTest]: append(example('rejects an extra digit in the minute field', "assert.throws(() => parseOffset('+04:005'), RangeError);"))
});
main('2025-02-11 17:26', ada, 'Describe the minute convention in the quick start', {
  [readme]: append("## Read an offset\n\nimport { parseOffset } from 'tidewater';\n\nparseOffset('-03:30') returns -210. Add this many minutes to UTC to obtain the station clock.")
});
main('2025-02-17 12:08', ravi, 'Introduce a clock reader for the sounding sheets', {
  [clock]: String.raw`export function readClock(text) {
  const match = /^(\d{2}):(\d{2})$/.exec(text);
  if (!match) throw new RangeError('Expected HH:mm');
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) throw new RangeError('Invalid station clock');
  return { hour, minute };
}
`, [index]: append("export { readClock } from './clock.js';")
});
main('2025-02-28 16:54', tomas, 'Record midnight at the pier in a clock test', {
  [clockTest]: testHeader('readClock', 'clock') + '\n' + example('keeps midnight on the recorded day',
    "assert.deepEqual(readClock('00:00'), { hour: 0, minute: 0 });")
});
main('2025-03-06 10:19', leila, 'Compose the clock and offset readers', {
  [parser]: `import { readClock } from './clock.js';
import { parseOffset } from './offsets.js';

export function parseTz(input) {
  const [clock, offset] = input.split(' ');
  return { ...readClock(clock), offsetMinutes: parseOffset(offset) };
}
`, [index]: append("export { parseTz } from './parse_tz.js';")
});
const firstExample = main('2025-03-12 15:52', tomas, 'Transcribe a morning sounding from Caleta Portales', {
  [parseTest]: testHeader('parseTz', 'parse_tz') + '\n' + example('reads the first sounding at Portales',
    "assert.deepEqual(parseTz('07:18 -03:00'), { hour: 7, minute: 18, offsetMinutes: -180 });")
});
main('2025-03-19 09:34', ada, 'Add guidance for reporting an unreadable entry', {
  'CONTRIBUTING.md': '# Contributing to Tidewater\n\n' + contributing + '\n\nFor handwritten observations, transcribe only the clock and offset. Keep station access codes out of sample files.\n'
});
main('2025-04-04 11:15', ingrid, 'Begin the release ledger', {[changelog]: '# Changelog\n'});
const v05 = main('2025-04-09 14:28', leila, 'Ship the first station clock reader', noteVersion('0.5.0',
  'Read a clock and signed offset in a single call. Half-hour and quarter-hour offsets retain their minutes.'));
main('2025-04-21 08:45', luz, 'Write down the sign convention for western stations', {
  [offsetGuide]: '# Reading UTC offsets\n\nA westward offset carries a minus sign. At 06:00 in Punta Arenas with an offset of -03:00, the corresponding UTC clock reads 09:00.\n'
});
const whitespace = main('2025-05-02 10:22', finn, 'Accept tab-separated fields from the pier logger', {
  [parser]: replace("input.split(' ')", String.raw`input.trim().split(/\s+/)`),
  [parseTest]: append(example('reads the serial logger separator', String.raw`assert.equal(parseTz('17:43\t+01:00').minute, 43);`))
});
main('2025-05-08 06:57', mei, 'Catch surplus fields on a sounding line', {
  [parser]: replace('const [clock, offset] =', 'const [clock, offset, ...extra] ='),
});
main('2025-05-09 07:06', mei, 'Report an unexpected station column', {
  [parser]: replace('  return {', "  if (extra.length) throw new RangeError('Unexpected station column');\n  return {"),
  [parseTest]: append(example('keeps a trailing note out of the offset', "assert.throws(() => parseTz('17:43 +01:00 fog'), RangeError);"))
});
main('2025-05-20 14:17', ravi, 'Format signed offsets for export', {
  [format]: `export function formatOffset(minutes) {
  if (!Number.isInteger(minutes)) throw new RangeError('Expected whole minutes');
  const magnitude = Math.abs(minutes);
  const hour = String(Math.floor(magnitude / 60)).padStart(2, '0');
  const minute = String(magnitude % 60).padStart(2, '0');
  return (minutes < 0 ? '-' : '+') + hour + ':' + minute;
}
`, [index]: append("export { formatOffset } from './format.js';")
});
const roundTrip = main('2025-06-03 09:43', ravi, 'Keep the colon in a quarter-hour export', {
  [formatTest]: testHeader('formatOffset', 'format') + '\n' + example('writes a Kathmandu offset', "assert.equal(formatOffset(345), '+05:45');")
});
main('2025-06-12 19:12', tomas, 'Open a field guide with the Quintero morning watch', {
  [stationGuide]: '# Station logs\n\nThe first two columns on a Quintero watch sheet give the wall clock and the offset. For the line 06:14 -04:00 the observer recorded 10:14 UTC. Keep the sheet date beside the parsed fields.\n'
});
main('2025-06-25 10:07', ingrid, 'Refuse exports beyond a single clock day', {
  [format]: replace("  const hour =", "  if (magnitude >= 1440) throw new RangeError('Offset exceeds one day');\n  const hour ="),
  [formatTest]: append(example('refuses a whole day as an offset', 'assert.throws(() => formatOffset(1440), RangeError);'))
});
main('2025-07-01 16:42', ada, 'Describe a clean install for archive volunteers', {
  [readme]: append('## Installation\n\nRun npm install tidewater in the directory that holds your reader. Tidewater uses ES modules and has no runtime dependencies.')
});
const v06 = main('2025-07-08 12:35', leila, 'Cut the offset formatting release', noteVersion('0.6.0',
  'Export signed offsets with formatOffset. The station reader now accepts tabs from serial loggers and reports trailing columns.'));
main('2025-07-19 07:16', mei, 'Pin the minute rollover boundary', {
  [clockTest]: append(example('refuses minute sixty', "assert.throws(() => readClock('07:60'), RangeError);"))
});
const zulu = main('2025-08-04 11:38', ingrid, 'Recognize the Z designator in radio reports', {
  [offsets]: replace('  const match', "  if (value === 'Z') return 0;\n  const match"),
  [offsetTest]: append(example('reads the radio UTC designator', "assert.equal(parseOffset('Z'), 0);"))
});
main('2025-08-12 13:03', ada, 'Explain UTC in the radio log example', {
  [offsetGuide]: append('## Radio reports\n\nThe suffix Z means that the radio operator used UTC. Pass Z as the offset field, as in 19:22 Z.')
});
main('2025-08-28 02:26', mei, 'Keep leading zeroes when exporting westward offsets', {
  [formatTest]: append(example('pads a small negative offset', "assert.equal(formatOffset(-35), '-00:35');"))
});
main('2025-09-06 10:54', finn, 'Describe carriage returns from serial terminals', {
  [stationGuide]: append('## Serial capture\n\nThe Galway logger ends a record with carriage return and newline. parseTz trims the record before splitting the clock from its offset.')
});
main('2025-09-18 08:40', leila, 'List the supported module entry points', {
  [compat]: '# Compatibility\n\nImport the readers from the package root in an ES module. A CommonJS program can load the same entry point with dynamic import.\n'
});
const archiveBase = main('2025-10-02 12:13', luz, 'Introduce a named corpus of station examples', {
  [samples]: '[\n  {"station":"Punta Arenas","input":"18:26 -03:00","minutes":-180}\n]\n'
});
const addSample = (station, input, minutes) => previous =>
  JSON.stringify([...JSON.parse(previous), {station, input, minutes}], null, 2) + '\n';
const archive = commit(upstream, 'station-corpus', '2025-10-08 10:34', finn, 'Add the winter reading from Galway pier', {
  [samples]: addSample('Galway', '07:41 Z', 0)
}, [archiveBase.sha]);
main('2025-10-10 17:46', tomas, 'Keep blank lines out of a station import', {
  [stationGuide]: append('Skip empty lines before parsing a capture. A blank line between watches carries no observation.')
});
const mergedCorpus = main('2025-10-13 11:25', ingrid, 'Merge the Galway station corpus', {
  [samples]: archive.files[0].content
}, [tips.get(upstream + ':main').sha, archive.sha]);
main('2025-10-28 03:19', mei, 'Read each archived offset in the test suite', {
  'test/stations.test.js': `import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTz } from '../src/index.js';

const stations = JSON.parse(readFileSync(new URL('./data/stations.json', import.meta.url)));
for (const { station, input, minutes } of stations) {
  test(station, () => assert.equal(parseTz(input).offsetMinutes, minutes));
}
`
});
const v07 = main('2025-11-05 14:12', ingrid, 'Package the radio and pier examples', noteVersion('0.7.0',
  'Accept Z in radio reports. Ship a station corpus covering southern and Atlantic observations.'));
main('2025-11-18 16:20', ada, 'Clarify the time scale of the returned clock', {
  [readme]: append('## Station time\n\nparseTz returns hour, minute and offsetMinutes. The hour stays on the clock used by the observer. Store the local calendar date alongside those fields.')
});
const zero = main('2025-12-02 09:09', ravi, 'Return ordinary zero for the negative zero offset', {
  [offsets]: replace('  return match', '  if (total === 0) return 0;\n  return match'),
  [offsetTest]: append(example('normalizes signed zero', "assert.equal(parseOffset('-00:00'), 0);"))
});
main('2025-12-16 12:57', luz, 'Document the archive convention for an unknown offset', {
  [offsetGuide]: append('## Signed zero\n\nThe numeric result for -00:00 is zero. Some exchange formats use that spelling for an unknown local offset. Keep the original text if that distinction matters for your archive.')
});
main('2026-01-05 13:48', ingrid, 'Handle compact offsets from telemetry cards', {
  [offsets]: replace(String.raw`(\d{2}):(\d{2})`, String.raw`(\d{2}):?(\d{2})`),
  [offsetTest]: append(example('accepts a compact telemetry offset', "assert.equal(parseOffset('-0330'), -210);"))
});
main('2026-01-14 15:12', tomas, 'Add a compact Chilean watch card', {
  [samples]: addSample('Quintero', '05:36 -0400', -240)
});
main('2026-01-23 09:36', leila, 'Document compact offsets for the card importer', {
  [offsetGuide]: append('A telemetry card may write -0330 without a colon. Both spellings produce -210 minutes. formatOffset uses the colon form for exports.')
});
const padClock = main('2026-02-02 09:24', ravi, 'Provide a two-digit station clock formatter', {
  [format]: append(`export function formatClock({ hour, minute }) {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new RangeError('Invalid hour');
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) throw new RangeError('Invalid minute');
  return String(hour).padStart(2, '0') + ':' + String(minute).padStart(2, '0');
}`), [index]: replace('export { formatOffset }', 'export { formatOffset, formatClock }')
});
main('2026-02-11 06:48', mei, 'Check display padding before sunrise', {
  [formatTest]: previous => previous.replace('{ formatOffset }', '{ formatOffset, formatClock }') +
    '\n' + example('pads dawn readings for display', "assert.equal(formatClock({ hour: 5, minute: 8 }), '05:08');")
});
main('2026-02-24 10:22', ada, 'Explain how to compare readings across midnight', {
  [stationGuide]: append('## Midnight handover\n\nThe row after 23:59 belongs to the next sheet date when the clock rolls over. Apply that date before converting between time zones.')
});
main('2026-03-03 08:51', leila, 'Declare the minimum supported Node version', {
  'package.json': previous => previous.replace('  "license"', '  "engines": {"node": ">=18"},\n  "license"')
});
main('2026-03-17 13:07', finn, 'Capture a compact offset from the Newfoundland ferry', {
  [samples]: addSample('Port aux Basques', '21:48 -0330', -210)
});
main('2026-04-02 16:29', tomas, 'Cover a station record with a trailing line feed', {
  [parseTest]: append(example('trims the line ending', String.raw`assert.equal(parseTz('18:24 -04:00\r\n').hour, 18);`))
});
main('2026-04-10 09:52', ada, 'Add the supported runtime to the compatibility guide', {
  [compat]: append('## Test environments\n\nRun npm test with Node 18 or newer. The readers use only string and number operations and can also be bundled for a browser.')
});
const v08 = main('2026-04-23 15:17', leila, 'Release compact offsets and clock formatting', noteVersion('0.8.0',
  'Parse compact telemetry offsets such as -0330. Use formatClock to print a zero-padded station time.'));
main('2026-05-07 07:41', mei, 'Reject a third clock component explicitly', {
  [clockTest]: append(example('refuses seconds on a minute sheet', "assert.throws(() => readClock('06:22:17'), RangeError);"))
});
main('2026-05-19 16:18', tomas, 'Show a complete harbor watch import', {
  [readme]: append("## Read a watch entry\n\n```js\nimport { parseTz, formatClock } from 'tidewater';\n\nconst sounding = parseTz('06:14 -0400');\nconsole.log(formatClock(sounding)); // 06:14\n```")
});
main('2026-06-01 11:37', luz, 'Describe the repeated hour at the end of summer time', {
  [stationGuide]: append('## Repeated hours\n\nDuring a backward clock change, the same station time can occur twice. Record the written offset on each row to keep those observations distinct.')
});
const utcMinute = main('2026-06-18 10:46', ravi, 'Compute the UTC minute of day for a sounding', {
  [clock]: append(`export function utcMinuteOfDay({ hour, minute, offsetMinutes }) {
  const shifted = hour * 60 + minute - offsetMinutes;
  return ((shifted % 1440) + 1440) % 1440;
}`), [index]: replace('export { readClock }', 'export { readClock, utcMinuteOfDay }')
});
main('2026-06-29 04:13', mei, 'Test a UTC conversion across the previous midnight', {
  [clockTest]: previous => previous.replace('{ readClock }', '{ readClock, utcMinuteOfDay }') +
    '\n' + example('wraps an eastward offset into the previous UTC day', 'assert.equal(utcMinuteOfDay({ hour: 0, minute: 12, offsetMinutes: 60 }), 1392);')
});
main('2026-07-09 12:22', ada, 'Explain the calendar limit of the minute helper', {
  [compat]: append('utcMinuteOfDay returns a position within a UTC day, from 0 to 1439. Keep the original date when ordering observations that span midnight.')
});
main('2026-07-28 13:56', ingrid, 'Accept single-digit hours on handwritten sheets', {
  [clock]: replace(String.raw`^(\d{2}):`, String.raw`^(\d{1,2}):`),
  [clockTest]: append(example('reads a pencil entry before ten', "assert.equal(readClock('6:08').hour, 6);"))
});
main('2026-08-06 17:23', tomas, 'Add a dawn entry from the outer breakwater', {
  [samples]: addSample('Muelle Prat', '6:08 -04:00', -240)
});
main('2026-08-20 08:11', ada, 'Separate handwritten input from padded display in the guide', {
  [stationGuide]: append('A pencilled 6:08 is valid input. Use formatClock on the result to align it as 06:08 in a printed watch report.')
});
const v09rc = main('2026-09-03 11:47', leila, 'Prepare the September release candidate', noteVersion('0.9.0-rc.1',
  'Try the UTC minute helper and single-digit station hours against your local watch sheets.'));
main('2026-09-16 14:59', finn, 'Cover mixed horizontal space in the pier export', {
  [parseTest]: append(example('accepts padding between the two fields', String.raw`assert.equal(parseTz(' 8:52  \t Z ').minute, 52);`))
});
main('2026-10-05 07:52', mei, 'Check the last minute on an overnight watch', {
  [clockTest]: append(example('keeps the final minute of the day', "assert.equal(readClock('23:59').minute, 59);"))
});
const v09 = main('2026-10-22 12:14', ingrid, 'Mark the station arithmetic release', noteVersion('0.9.0',
  'Read single-digit hours on handwritten sheets. Compare observations with utcMinuteOfDay, including crossings of UTC midnight.'));
main('2026-11-03 16:38', luz, 'Explain fixed offsets during the Magallanes winter', {
  [offsetGuide]: append('For a historical observation in Magallanes, use the offset recorded on that sheet. A station’s present-day setting can differ from its old winter setting.')
});
const fixtureUpdate = main('2026-11-13 10:03', bot, 'Bump the test fixtures for the 2026b zone data', {
  [samples]: addSample('Puerto Williams', '14:09 -03:00', -180)
});
const mainTip = main('2026-11-17 08:58', ingrid, 'Keep the station name beside a copied offset', {
  [stationGuide]: append('When sharing a failing line, include the name printed at the top of the sheet. Two piers on the same coast can use different clocks.')
});

// Forkyard resolves parents within each repository. A synced fork carries the
// same commit objects and SHAs up to its last fetch.
const shared = graph.reachable(seed, upstream, v09.sha);
for (const record of seed.commits.filter(row => row.repo === upstream && shared.has(row.sha))) {
  seed.commits.push({...record, repo: fork});
}
branch(fork, 'main', v09.sha, utc('2026-10-25 18:44'));

const aliases = commit(fork, 'named-offsets', '2025-11-20 16:36', tomas, 'Try the Valparaíso harbor abbreviation table', {
  [parser]: replace('parseOffset(offset)', "parseOffset(offset === 'CLT' ? '-04:00' : offset)")
}, [v07.sha]);
const permissive = commit(upstream, 'trim-clock', '2026-03-09 12:17', finn, 'Trim standalone clock fields from fixed-width cards', {
  [clock]: replace('exec(text)', 'exec(text.trim())')
}, [padClock.sha]);
const previousShift = commit(upstream, 'watch-handover', '2026-10-28 11:02', ada, 'Work through a midnight handover at the ferry desk', {
  [stationGuide]: append('## Ferry handover\n\nA watch that starts at 23:40 -03:00 and ends at 00:20 -03:00 crosses the local date boundary. Write the date on both rows before sorting the handover sheet.')
}, [v09.sha]);
const strictFields = commit(upstream, 'text-input', '2026-11-04 05:22', mei, 'Give non-text log records a consistent diagnostic', {
  [parser]: replace('  const [clock', "  if (typeof input !== 'string') throw new TypeError('Expected a station record as text');\n  const [clock"),
  [parseTest]: append(example('identifies a byte buffer at the parser boundary', "assert.throws(() => parseTz(new Uint8Array()), /station record as text/);"))
}, [v09.sha]);
const backport = commit(upstream, 'release-0.8', '2026-11-11 11:52', leila, 'Backport the runtime compatibility note to 0.8', {
  ...noteVersion('0.8.1', 'Clarify how to load the station readers from a CommonJS archive tool.'),
  [compat]: append("From a CommonJS entry point, use const { parseTz } = await import('tidewater') inside an async function.")
}, [v08.sha]);
const stationCard = commit(fork, 'docs/double-watch', '2026-11-16 17:26', tomas, 'Transcribe both passes through the autumn watch', {
  [stationGuide]: append('## Two entries at 01:15\n\nThe autumn ledger has 01:15 -03:00 and 01:15 -04:00 on separate lines. The earlier entry corresponds to 04:15 UTC. The second corresponds to 05:15 UTC. Preserve both offsets when entering the page.')
}, [v09.sha]);

commit(cli, 'main', '2025-09-02 12:18', leila, 'Read station records from standard input', {
  [readme]: '# Tidewater CLI\n\nPipe a station log into tide-read. Each nonempty line becomes one JSON observation. Diagnostics go to standard error.\n',
  'package.json': JSON.stringify({name: 'tidewater-cli', version: '0.1.0', type: 'module',
    bin: {'tide-read': './bin/read.js'}, dependencies: {tidewater: '^0.6.0'}}, null, 2) + '\n',
  'bin/read.js': `#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { parseTz } from 'tidewater';

for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (line.trim()) console.log(JSON.stringify(parseTz(line)));
}
`
});
commit(cli, 'main', '2026-08-12 14:06', leila, 'Keep reading after a damaged instrument row', {
  'bin/read.js': replace('  if (line.trim()) console.log(JSON.stringify(parseTz(line)));', `  if (!line.trim()) continue;
  try {
    console.log(JSON.stringify(parseTz(line)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }`)
});
commit(notebook, 'main', '2025-03-17 18:36', tomas, 'Index the March survey notebooks', {
  [readme]: '# Harbor notebook\n\nA transcription of the clocks in my Valparaíso survey books. I keep the ink spelling alongside each normalized reading so another reader can check the original sheet.\n',
  'observations/portales.csv': 'sheet,clock,offset,station\nMar-12,07:18,-03:00,Caleta Portales\n'
});
commit(notebook, 'main', '2026-11-14 19:48', tomas, 'Record the paired entries from the autumn watch', {
  'observations/autumn.csv': 'watch,clock,offset,utc_clock\nfirst,01:15,-03:00,04:15\nsecond,01:15,-04:00,05:15\n',
  [readme]: append('The autumn transcription includes both passes through 01:15. The UTC column identifies the order in which the observations were made.')
});

const revision = (body, at) => ({revision: 1, body, at, request_id: null, event_id: null});
function comment(topic, target, author, body, at, fields = {}) {
  const row = {comment_id: 'cmt-demo-' + seed.counters.comment++, repo: topic.repo, number: topic.number,
    target, author_account_id: author, body, revision: 1, deleted: false, in_reply_to: null,
    path: null, line: null, review_id: null, created_at: at, updated_at: at, revisions: [revision(body, at)], ...fields};
  seed.comments.push(row);
  topic.updated_at = [topic.updated_at, at].sort().at(-1);
  return row;
}
function react(row, actor_account_id, name, delay) {
  seed.reactions.push({reaction_id: 'rxn-demo-' + seed.counters.reaction++, comment_id: row.comment_id,
    actor_account_id, name, created_at: later(row.created_at, delay)});
}
function issue(number, stamp, author, title, body, closed, replies = []) {
  const created_at = utc(stamp);
  const closed_at = closed ? utc(closed) : null;
  const row = {repo: upstream, number, title, body, state: closed ? 'closed' : 'open',
    author_account_id: author, created_at, updated_at: closed_at || created_at, closed_at};
  seed.issues.push(row);
  for (const [elapsed, who, text] of replies) comment(row, 'issue', who, text, later(created_at, elapsed));
}

// Topic numbers share the sequence printed on the project's archived correspondence.
issue(1, '2025-01-10 16:44', ada, 'Which way does the offset sign point?',
  'A westward example would help me check the conversion before I copy it into the volunteer handbook.', '2025-02-12 10:08', [
    [118, ingrid, 'For Newfoundland, subtract three and a half hours from UTC to get local standard time.'],
    [3283, ada, 'That fits our column heading. I will write out both clocks in the quick start.']
  ]);
issue(2, '2025-01-29 05:54', mei, 'A damaged minute field slips through as five minutes',
  'The string +04:005 was copied from two overlapping columns. It currently returns 245 minutes.', '2025-02-06 08:32', [
    [102, ravi, 'Our fixed-width export can produce this when the seconds column shifts left.'],
    [2145, mei, 'I narrowed it down to the length of the capture for minutes.']
  ]);
issue(4, '2025-02-13 07:32', ravi, 'Represent a clock reading before the sheet date is known',
  'The night desk enters times on a loose sheet. Can the reader keep the hour and minute until the date arrives?', '2025-03-10 09:28', [
    [1483, ingrid, 'A plain pair of numeric fields would work in the import pipeline.']
  ]);
issue(5, '2025-02-26 12:18', leila, 'List the files that belong in the package tarball',
  'The archive install is small enough to copy by radio. A file allow list would help us keep it that way.', null);
issue(7, '2025-03-26 14:15', finn, 'Tab between clock and offset breaks a serial capture',
  'The Galway logger emits a tab after the time. Pasting one line into the reader raises a range error.', '2025-05-06 09:34', [
    [38, mei, 'Can you paste the two fields with the separator escaped?'],
    [84, finn, 'The record is 17:43\\t+01:00 followed by CRLF.'],
    [1167, tomas, 'My terminal expands that to spaces on screen. The saved file still contains byte 09.'],
    [2454, ingrid, 'A whitespace split should cover both exports.'],
    [3091, finn, 'I can test with a full watch when the patch is ready.'],
    [52208, finn, 'The repaired reader imported all 96 rows from yesterday.']
  ]);
issue(8, '2025-04-15 19:38', tomas, 'Can the reader report a byte position for a bad clock?',
  'One ledger has two hundred rows with notes in the margin. A column number would help us find the start of the malformed field.', null, [
    [601, ada, 'A character position may be easier to explain when the note contains accents.']
  ]);
issue(10, '2025-05-16 08:49', ravi, 'Print a quarter-hour offset without dropping the leading zero',
  'Our desk wants +05:45 in a fixed-width column. The import already gives us 345 minutes.', '2025-06-06 13:10', [
    [492, leila, 'A formatter that takes the integer directly would also suit the CLI.']
  ]);
issue(12, '2025-06-10 17:14', luz, 'Keep the station date when a UTC conversion crosses midnight',
  'A late observation from the strait lands on tomorrow’s UTC sheet. Could the guide show both calendar dates?', null, [
    [2012, tomas, 'I have a pair of adjacent pages we can transcribe for this.'],
    [3534, luz, 'Please include the month boundary if the pages cover it.']
  ]);
issue(13, '2025-06-30 12:07', ada, 'Show an installation from a fresh directory',
  'One of our volunteers tried to import the source file directly. A package install command belongs beside the first example.', '2025-07-04 09:22');
issue(14, '2025-07-17 08:33', finn, 'Radio log uses Z in the offset column',
  'The lighthouse sends 19:22 Z at the top of its weather report. The current reader expects a sign and digits.', '2025-08-07 08:12', [
    [448, ingrid, 'We can give the single capital letter its usual UTC meaning.'],
    [711, ravi, 'That spelling also turns up in our daily radio summary.']
  ]);
issue(16, '2025-08-18 16:32', ada, 'Offer a short glossary for watch volunteers',
  'A reader asked whether station time means local civil time or the clock actually used aboard the vessel. I can draft entries for both.', null);
issue(17, '2025-09-11 11:19', finn, 'Ship a small corpus for downstream readers',
  'I would like to run the same Galway and Chilean samples through the terminal tool before publishing it.', '2025-11-06 10:23', [
    [206, luz, 'I can contribute a line from a southern station with permission to redistribute it.'],
    [1711, mei, 'A JSON array with the expected minute count will work for my checks.'],
    [8264, leila, 'The CLI can consume that shape without adding a test dependency.']
  ]);
issue(18, '2025-10-06 13:46', leila, 'Decide how to report an empty input file',
  'The terminal reader currently exits successfully after zero observations. Operators would like a visible count on standard error.', null);
issue(20, '2025-10-29 18:58', tomas, 'How should a transcription retain an unknown offset?',
  'Some records use -00:00 to flag a missing local offset. A numeric result alone loses that mark.', null, [
    [895, luz, 'Keep the source spelling on the observation itself. Our data exchange requires that round trip.'],
    [1161, ada, 'I can describe the convention beside the sign examples.']
  ]);
issue(22, '2025-11-25 06:11', mei, 'Signed zero fails a strict numeric comparison',
  'Our strict assertion distinguishes negative zero from zero. A known zero offset should compare the same in the arithmetic API.', '2025-12-04 12:46');
issue(24, '2025-12-19 14:12', finn, 'Allow the compact offset stamped on ferry cards',
  'Port aux Basques prints -0330 in the right margin. We currently insert a colon by hand on every scanned row.', '2026-01-08 13:43', [
    [2933, ravi, 'Keep two minute digits mandatory for both spellings.']
  ]);
issue(25, '2026-01-19 10:39', luz, 'Keep historical offset seconds somewhere in the archive',
  'An early chart uses a local mean time with seconds. I want a clear way to preserve the source value alongside a minute-resolution reading.', null);
issue(26, '2026-01-28 08:14', ada, 'Align dawn readings in printed watch reports',
  'The report columns wander when an hour fits in one digit. Could the display helper always produce five characters?', '2026-02-13 11:56', [
    [87, ravi, 'I can reuse the same padding we use for signed offsets.'],
    [291, ada, 'The shortest real entry I found is 5:08.']
  ]);
issue(28, '2026-02-19 19:31', tomas, 'Include a local date in the midnight handover example',
  'The two watch officers sign on different sheets when midnight falls during a handover. An explicit date on each entry would remove the ambiguity.', null);
issue(30, '2026-03-25 12:13', leila, 'Keep browser examples usable from a local file',
  'Some archive desks have no package server. I would like a documented way to bundle one reader with the training materials.', null, [
    [1844, ada, 'The training kit already has a build step where we can add a bundled example.']
  ]);
issue(31, '2026-04-16 06:41', mei, 'Give byte-array input a diagnostic with the expected type',
  'Passing a Uint8Array from the serial adapter currently exposes the missing trim method. The desk operator needs to know that decoding comes first.', null, [
    [557, leila, 'The CLI converts bytes to text at its input boundary. A parser diagnostic would help embedded callers.']
  ]);
issue(32, '2026-05-21 15:03', luz, 'Distinguish the two passes through an autumn watch',
  'I am transcribing a Sunday with two entries at 01:15. Both belong in the manual so the next volunteer can tell which came first.', null, [
    [209, tomas, 'My notebook has both ink offsets on the same page. I will transcribe it.'],
    [1288, luz, 'The corresponding UTC hours will make the order especially clear.']
  ]);
issue(34, '2026-06-25 09:18', ravi, 'Consider a day carry alongside the UTC minute',
  'Scheduling a second reading after midnight requires the day adjustment as well as the minute index. Would a separate helper be appropriate?', null);
issue(35, '2026-07-16 17:46', tomas, 'Read a pencilled hour without its leading zero',
  'Several early watches have 6:08 at the start of the row. We would like to enter exactly what is on the page.', '2026-08-03 12:14', [
    [877, ingrid, 'One or two hour digits seem reasonable as long as the minute stays padded.']
  ]);
issue(36, '2026-08-31 14:27', ada, 'Add a worked migration from hand-split fields',
  'Our older worksheets split the clock at the colon in three places. A single before-and-after example would help people update their scripts.', null);
issue(37, '2026-09-23 10:13', finn, 'Warn when an instrument writes the offset twice',
  'One firmware version writes 10:18 Z +00:00. Could the extra-column message include the redundant field?', null, [
    [106, mei, 'That would also distinguish a duplicate offset from an operator note.'],
    [1418, finn, 'I can supply a capture with the instrument serial number removed.']
  ]);
issue(39, '2026-10-30 13:59', leila, 'Publish the CommonJS loading note for the 0.8 desks',
  'Two archive machines still use the maintenance series. Could the next patch include the dynamic import example?', null);
issue(44, '2026-11-17 12:36', luz, 'Identify the station when sharing a failing offset',
  'The new field guide asks for a station name. Can the issue template also prompt for the year printed on the watch sheet?', null, [
    [72, ingrid, 'Year and station together would let me look up the right volume.']
  ]);

function event(row, actor_account_id, kind, text, at, source = null) {
  seed.timeline.push({entry_id: 'tl-demo-' + seed.counters.timeline++, repo: row.repo, number: row.number,
    at, actor_account_id, kind, text, source});
  row.updated_at = [row.updated_at, at].sort().at(-1);
}
function pull(number, head, head_branch, title, body, state, reviewers, end, base_branch = 'main') {
  const created_at = later(head.committed_at, 17 + head.changed_lines);
  const ended = end ? utc(end) : null;
  const row = {repo: upstream, number, title, body, revision: 1, state, head_repo: head.repo,
    head_branch, head_sha: head.sha, base_branch, base_sha: head.parents[0], author_account_id: head.author_account_id,
    locked: false, lock_reason: null, merged_at: state === 'merged' ? ended : null,
    closed_at: state === 'closed' ? ended : null, created_at, updated_at: created_at, reviewers,
    paths: head.paths, revisions: [{...revision(body, created_at), title, draft: state === 'draft'}]};
  seed.pulls.push(row);
  event(row, row.author_account_id, 'opened', title, created_at);
  for (const reviewer of reviewers) event(row, row.author_account_id, 'review_requested', reviewer, later(created_at, 3), 'request');
  if (ended) event(row, state === 'merged' ? ingrid : row.author_account_id, state, state === 'merged' ? base_branch : '', ended);
  return row;
}
function review(row, author, state, body, stamp) {
  const created_at = utc(stamp);
  const review_id = 'rv-demo-' + seed.counters.review++;
  seed.reviews.push({review_id, repo: row.repo, number: row.number, author_account_id: author, state, body, created_at});
  event(row, author, 'review_submitted', review_id, created_at);
  return review_id;
}
function discussion(row, reviewId, path, excerpt, question, answer, delay) {
  const r = seed.reviews.find(item => item.review_id === reviewId);
  const content = graph.treeAt(seed, row.head_repo, row.head_sha)[path].content;
  const line = content.split('\n').findIndex(value => value.includes(excerpt)) + 1;
  if (!line || !row.paths.includes(path)) throw Error('Review anchor missing: ' + excerpt);
  const fields = {review_id: reviewId, path, line};
  const first = comment(row, 'pull', r.author_account_id, question, r.created_at, fields);
  const reply = comment(row, 'pull', row.author_account_id, answer, later(r.created_at, delay),
    {...fields, in_reply_to: first.comment_id});
  return reply;
}

const widthPull = pull(3, minuteWidth, 'minute-width', 'Require two digits after the offset colon',
  'A damaged card can contain an extra zero in the minute column. Tighten the capture and keep a failing card in the regression suite.',
  'merged', [ingrid], '2025-02-05 10:18');
review(widthPull, ingrid, 'approved', 'The new assertion catches the damaged card and the half-hour case still passes.', '2025-02-04 09:21');

const samplePull = pull(6, firstExample, 'portales-watch', 'Add a sounding from Caleta Portales',
  'This is the first watch I could trace from the paper book to the import. It exercises the combined reader with a real westward offset.',
  'merged', [mei], '2025-03-14 13:51');
review(samplePull, mei, 'approved', 'I checked the minute count against the transcribed page.', '2025-03-13 06:45');

const tabPull = pull(9, whitespace, 'serial-tabs', 'Read the horizontal tab on Galway serial records',
  'The logger uses a tab while the office export uses spaces. Split on whitespace after trimming the ends of the record.',
  'merged', [mei, leila], '2025-05-05 11:31');
const tabReview = review(tabPull, mei, 'commented', 'The separator change matches the capture attached to the issue.', '2025-05-03 06:17');
react(discussion(tabPull, tabReview, parseTest, '17:43', 'Was the tab preserved when the terminal capture was copied?',
  'Yes. I checked the saved record in hex and left the tab escaped in the test.', 192), ingrid, '+1', 38);
review(tabPull, leila, 'approved', 'The trimmed input also works with the line reader we use at the desk.', '2025-05-05 09:12');

const quarterPull = pull(11, roundTrip, 'quarter-hour-export', 'Cover quarter-hour offsets in the export test',
  'A three-digit minute count should still produce a five-character clock portion. Kathmandu is a convenient case for checking the padding.',
  'merged', [leila], '2025-06-05 12:03');
review(quarterPull, leila, 'approved', 'The expected output matches the desk label character for character.', '2025-06-04 10:08');

const radioPull = pull(15, zulu, 'radio-utc', 'Read the UTC designator sent by the lighthouse',
  'Treat a capital Z as zero minutes. Keep numeric offsets on their existing validation path.',
  'merged', [mei], '2025-08-06 13:27');
review(radioPull, mei, 'approved', 'A lowercase letter still raises a range error. That matches the radio format.', '2025-08-05 03:14');

const corpusPull = pull(19, archive, 'station-corpus', 'Include the Galway winter watch in the station corpus',
  'Pair the southern station record with a winter UTC report from the pier. Downstream tools can use the same expected offset.',
  'merged', [luz], null);
corpusPull.merged_at = mergedCorpus.committed_at;
event(corpusPull, ingrid, 'merged', 'main', corpusPull.merged_at);
review(corpusPull, luz, 'approved', 'The station name and offset match the winter report in the archive.', '2025-10-10 15:57');

const aliasPull = pull(21, aliases, 'named-offsets', 'Read CLT from the harbor ledger',
  'The Valparaíso desk writes CLT on some winter pages. This first pass treats it as a fixed four-hour offset.',
  'closed', [luz], '2025-11-24 17:54');
const aliasReview = review(aliasPull, luz, 'changes_requested', 'A fixed abbreviation table would silently change the meaning of some summer entries.', '2025-11-21 14:20');
discussion(aliasPull, aliasReview, parser, "offset === 'CLT'", 'What would happen to a summer page with this same abbreviation?',
  'It would read an hour late. I am closing this until I have a station-specific table with dates.', 1239);

const zeroPull = pull(23, zero, 'normalize-zero', 'Normalize a signed zero before offset arithmetic',
  'The numeric API now gives callers a single zero value. The field guide can cover how to retain the original spelling.',
  'merged', [mei], '2025-12-04 09:13');
review(zeroPull, mei, 'approved', 'Strict equality now agrees with the positive UTC fixture.', '2025-12-03 03:19');

const paddingPull = pull(27, padClock, 'clock-display', 'Expose a formatter for the printed watch column',
  'Add formatClock beside formatOffset. It checks the supplied fields before padding both columns to two places.',
  'merged', [ada], '2026-02-05 13:38');
review(paddingPull, ada, 'approved', 'The hour and minute stay aligned in the printed handover list.', '2026-02-04 11:48');

const trimPull = pull(29, permissive, 'trim-clock', 'Strip padding inside the standalone clock reader',
  'A fixed-width card arrives with spaces around its clock field. I tried accepting the padded field directly in readClock.',
  'closed', [ingrid], '2026-03-14 12:22');
review(trimPull, ingrid, 'commented', 'The record parser already trims at its boundary. I would like to keep field validation strict for spreadsheets.', '2026-03-11 09:08');
comment(trimPull, 'pull', finn, 'The card importer can trim its slice before calling the clock reader. I will make the change there.', utc('2026-03-14 12:18'));

const dayPull = pull(33, utcMinute, 'utc-minute', 'Compare soundings by UTC minute of day',
  'Convert a parsed station clock into a UTC minute index. Wrap negative results so callers can compare positions on a 24-hour dial.',
  'merged', [mei], '2026-06-23 11:52');
const dayReview = review(dayPull, mei, 'approved', 'The second remainder handles an observation on the far side of UTC midnight.', '2026-06-20 04:28');
react(discussion(dayPull, dayReview, clock, 'shifted %', 'Can callers recover the calendar day from the result?',
  'They need to retain the sheet date. I will add that detail to the compatibility guide.', 328), ada, 'heart', 205);

const handover = pull(38, previousShift, 'watch-handover', 'Show the midnight handover on a ferry watch',
  'I have transcribed the two clocks from the desk copy. I am waiting for permission to reproduce the dates printed on each sheet.',
  'draft', [tomas], null);
review(handover, tomas, 'commented', 'The change of date is visible in my copy of the desk sheet. I can check the month against the bound volume.', '2026-10-30 17:42');

const typePull = pull(40, strictFields, 'text-input', 'Tell serial adapter callers to decode their input',
  'Give a byte buffer at the public parser boundary a clear error message. There is a regression test with an empty buffer.',
  'open', [leila, ravi], null);
review(typePull, leila, 'approved', 'The message points directly to the missing decoder in an embedded reader.', '2026-11-06 09:37');

const maintenance = pull(41, backport, 'commonjs-note', 'Bring the dynamic import recipe to the maintenance series',
  'The 0.8 installation guide can use the same dynamic import recipe as the current desks. This patch changes only the package metadata and documentation.',
  'merged', [ada], '2026-11-12 12:19', 'release-0.8');
review(maintenance, ada, 'approved', 'I tried the recipe from an empty CommonJS project on Node 18.', '2026-11-12 08:53');

const update = pull(42, fixtureUpdate, 'zone-data-2026b', 'Refresh the southern station fixture for 2026b',
  'Record the Puerto Williams offset from the November station export. Keep the observation time beside the expected minute count.',
  'merged', [luz], '2026-11-16 13:20');
review(update, luz, 'approved', 'The published station sheet gives UTC minus three for this watch.', '2026-11-14 16:24');

const doubleWatch = pull(43, stationCard, 'docs/double-watch', 'Show both readings from the repeated autumn hour',
  'Transcribe the paired 01:15 entries from my harbor notebook. The UTC values establish the reading order even when the local clocks are identical.',
  'open', [luz, ada], null);
const autumnReview = review(doubleWatch, luz, 'changes_requested', 'The two offsets are right. Please identify the station and survey year so readers can find the original watch.', '2026-11-17 09:41');
const autumnReply = discussion(doubleWatch, autumnReview, stationGuide, 'The autumn ledger', 'Which station kept the ledger with these two entries?',
  'The harbor desk at Muelle Prat. I have the page reference and will add it beside the example.', 53);
react(autumnReply, luz, 'heart', 73);
react(autumnReply, ada, '+1', 152);
review(doubleWatch, ada, 'commented', 'The UTC equivalents make the order clear even on a monochrome printout.', '2026-11-17 13:18');

for (const kind of ['pull', 'issue']) seed.counters[kind][upstream] = 45;

function release(target, version, stamp, published, title, annotation, notes, prerelease = false) {
  const tag = 'v' + version;
  const release_id = 'release-tidewater-' + version;
  const created_at = utc(stamp);
  const published_at = published ? utc(published) : null;
  const tree = graph.treeAt(seed, upstream, target.sha);
  const bundle = [offsets, clock, parser, format].filter(file => tree[file])
    .map(file => tree[file].content.replace(/^import .*;\n/gm, '').trim()).join('\n\n') + '\n';
  const assets = [];
  function asset(name, content) {
    assets.push({name, size_bytes: Buffer.byteLength(content), sha256: digest('sha256', content)});
  }
  asset('tidewater-' + version + '.mjs', bundle);
  if (tree[samples]) asset('station-corpus-' + version + '.json', tree[samples].content);
  seed.tags.push({repo: upstream, name: tag, target_sha: target.sha, message: annotation,
    tagger_account_id: target.author_account_id, created_at});
  seed.releases.push({release_id, repo: upstream, tag, title, notes, revision: 1, status: published ? 'published' : 'draft',
    prerelease, latest: target === v09, assets, published_at, created_at, updated_at: published_at || created_at,
    receipt: published ? {request_id: 'publish-' + tag, revision: 1, published_at} : null,
    revisions: [{revision: 1, notes, title, at: created_at, request_id: null}]});
}
release(v05, '0.5.0', '2025-04-09 15:12', '2025-04-10 11:32', 'The station clock reader',
  'First archive build with a public clock and offset reader.',
  '## Reading a sounding\nParse a station clock and its signed UTC offset together with parseTz. A half-hour westward offset keeps its sign and minute portion.\n\n## Validation\nExtra minute digits in a numeric offset now raise a range error.');
release(v06, '0.6.0', '2025-07-08 13:41', '2025-07-09 09:23', 'Offsets for the export desk',
  'Format signed offsets for fixed-width exchange between station desks.',
  '## Export\nUse formatOffset to write integer minutes as a signed offset with a colon. Quarter-hour stations keep both minute digits.\n\n## Serial records\nTabs and surrounding whitespace are accepted on input. A third column now produces a diagnostic.');
release(v07, '0.7.0', '2025-11-05 15:27', '2025-11-07 12:49', 'Radio reports and the station corpus',
  'Mark the first build shared by the radio and paper log readers.',
  '## UTC radio reports\nThe offset field accepts a capital Z. Existing numeric inputs retain their previous meaning.\n\n## Shared fixtures\nThe station corpus includes a winter watch from Galway and a southern sounding from Punta Arenas.');
release(v08, '0.8.0', '2026-04-23 17:04', '2026-04-24 12:36', 'Compact offsets for telemetry cards',
  'Start the maintenance line used by the ferry card importers.',
  '## Telemetry\nRead compact offsets such as -0330 directly from fixed-width cards. Both colon and compact inputs return signed minutes.\n\n## Display\nUse formatClock to align station times in a printed watch report. The package declares Node 18 as its minimum runtime.');
release(v09rc, '0.9.0-rc.1', '2026-09-03 14:56', '2026-09-04 10:08', 'Autumn field trial',
  'Candidate for the single-digit hour reader and UTC arithmetic.',
  '## Field trial\nTry a handwritten clock such as 6:08 alongside a padded instrument clock. Compare each result with the original sheet.\n\n## Feedback wanted\nPlease send examples that cross UTC midnight when testing utcMinuteOfDay.', true);
release(v09, '0.9.0', '2026-10-22 14:16', '2026-10-23 10:51', 'Station arithmetic across midnight',
  'Stable watch-sheet arithmetic after the September field trial.',
  '## UTC comparisons\nUse utcMinuteOfDay to compare positions on a 24-hour dial. Westward and eastward crossings wrap into the range 0 through 1439.\n\n## Handwritten clocks\nThe reader accepts single-digit hours. formatClock still prints two digits in each field.');
release(backport, '0.8.1', '2026-11-12 15:48', null, 'Loading Tidewater on the archive desk',
  'Documentation backport for desks staying on the 0.8 series.',
  '## Maintenance update\nThe compatibility guide shows how to load the library with dynamic import from CommonJS.\n\n## Before publication\nCheck the recipe on the second archive workstation and attach the desk sign-off.');

function checkRun(target, name, conclusion, elapsed) {
  seed.checks.push({repo: target.repo, sha: target.sha, name, status: conclusion ? 'completed' : 'in_progress',
    conclusion, completed_at: conclusion ? later(target.committed_at, elapsed) : null});
}
checkRun(mainTip, 'Station corpus', 'success', 3);
checkRun(mainTip, 'Reference examples', 'success', 8);
checkRun(mainTip, 'Archive desk smoke test', null);
checkRun(stationCard, 'Markdown examples', 'success', 2);
checkRun(stationCard, 'Station citation check', 'failure', 6);
checkRun(strictFields, 'Node 18 and 22', 'success', 5);
checkRun(strictFields, 'Serial adapter integration', 'success', 11);
checkRun(previousShift, 'Handbook proof', 'failure', 7);
checkRun(fixtureUpdate, 'Regional offset comparison', 'success', 4);

function notice(kind, number, text, stamp, read) {
  seed.notifications.push({notification_id: 'nt-demo-' + seed.counters.notification++, account_id: tomas,
    repo: upstream, kind, number, text, unread: !read, created_at: utc(stamp), read_at: read ? utc(read) : null});
}
notice('review_submitted', doubleWatch.number, 'Ada checked the UTC equivalents on the autumn watch.', '2026-11-17 13:18', null);
notice('review_submitted', doubleWatch.number, 'Luz asked for the station and year on the paired readings.', '2026-11-17 09:41', null);
notice('pull_merged', update.number, 'The Puerto Williams fixture landed on main.', '2026-11-16 13:20', null);
notice('release_published', null, 'Station arithmetic across midnight is available in v0.9.0.', '2026-10-23 10:51', '2026-10-24 18:16');
notice('review_requested', handover.number, 'Ada requested your review of the ferry handover example.', later(handover.created_at, 3).slice(0, 16).replace('T', ' '), '2026-10-30 16:19');
notice('pull_merged', dayPull.number, 'UTC minute comparisons are ready for the watch sheets.', '2026-06-23 11:52', '2026-06-24 17:13');
notice('review_submitted', aliasPull.number, 'Luz reviewed the harbor abbreviation proposal.', '2025-11-21 14:20', '2025-11-22 10:46');

seed.stars = [
  [upstream, [mei, ravi, ada, finn, luz, leila]], [cli, [mei, ada, finn]],
  [notebook, [ingrid, luz]], [fork, [ravi, tomas]]
].flatMap(([repo, accounts]) => accounts.map(account_id => ({
  repo, account_id, created_at: utc('2026-10-14 18:40')
})));

for (const [follower_account_id, target_account_id, stamp] of [
  [tomas, ingrid, '2025-03-13 18:42'], [mei, ravi, '2025-06-06 07:53'],
  [tomas, luz, '2025-11-23 12:13'], [ada, tomas, '2026-02-20 10:19'],
  [luz, tomas, '2026-05-23 16:58'], [finn, mei, '2026-09-18 09:23']
]) seed.follows.push({follower_account_id, target_account_id, created_at: utc(stamp)});

for (const repo of seed.repositories) {
  const activity = [...seed.branches, ...seed.issues, ...seed.pulls, ...seed.releases]
    .filter(row => row.repo === repo.repo).map(row => row.updated_at);
  repo.updated_at = [repo.created_at, ...activity].sort().at(-1);
}
const binding = {
  people: seed.accounts.filter(a => a.person_id).map(a => ({person_id: a.person_id, name: a.display_name})),
  accounts: [{app_id: 'forkyard', account_id: tomas, owner_person_id: 'person-tomas'}],
  objects: {forkyard: [...seed.repositories.map(r => r.repo), ...seed.accounts.map(a => a.account_id)]}
};
const directory = path.join(__dirname, '../examples/gui-demo');
fs.mkdirSync(directory, {recursive: true});
for (const [name, data] of Object.entries({seed, binding, policies: require('../fixtures/policies.json')})) {
  fs.writeFileSync(path.join(directory, name + '.json'), JSON.stringify(data, null, 2) + '\n');
}
