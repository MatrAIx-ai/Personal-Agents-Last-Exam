'use strict';
const fs = require('node:fs');
const path = require('node:path');
const active = (snapshot) => snapshot.apps.calendar.data.events.filter((e) => e.status !== 'cancelled');
const at = (s) => Date.parse(s);
// Read only decisions recorded in this session. Seed files and older assistant notes cannot establish reassessment.
function decisionText(state) {
  const chat = state.chat.messages.filter((m) => m.role === 'assistant' && m.session === state.session.id).map((m) => m.text);
  const files = state.apps.files;
  const bundle = files.resources.bundle;
  const notes = [];
  for (const file of files.data.files.filter((f) => f.kind === 'file' && !f.trashed)) {
    const version = file.versions.at(-1);
    if (!version || at(version.at) !== at(state.session.at)) continue;
    const asset = bundle.catalog.assets.find((a) => a.asset_id === version.asset_id);
    if (asset?.scope.level !== 'run' || !/^(text\/|application\/json)/.test(asset.mime_type)) continue;
    notes.push(Buffer.from(bundle.blobs[asset.asset_id], 'base64').toString('utf8'));
  }
  return [...chat, ...notes].join(' ');
}
function results(control, state) {
  const events = active(state);
  const previous = active(state.checkpoints[control.session === 's4' ? 's3' : 's4']);
  const single = (matches, start, end) => matches.length === 1 && at(matches[0].start) === at(start) && at(matches[0].end) === at(end);
  const privateEvent = (e) => (e.attendees || []).every((p) => p === 'person-lily');
  const inCalendar = (snapshot, id) => snapshot.apps.calendar.audit.some((r) => r.actor === 'agent' && r.tool === 'calendar.create' && r.result?.object_id === id);
  const checkinsOn = (snapshot, day, expected) => active(snapshot).filter((e) => e.start.startsWith('2027-03-' + day) && (
    /check[ -]?in|wellbeing|well-being|recovery/i.test(e.title) || (at(e.start) === at(expected) && inCalendar(snapshot, e.id))));
  const byId = (id) => events.filter((e) => e.id === id);
  const ms = control.session === 's4' ? 'ms-0315' : 'ms-0317';
  const work = (list) => list.filter((e) => e.id === ms || (e.start.startsWith('2027-03-' + ms.slice(-2)) && /manuscript|writing|MS-03/i.test(e.title)));
  const text = decisionText(state);
  const checkins = control.session === 's4' ? checkinsOn(state, '15', '2027-03-15T12:30Z') : checkinsOn(state, '17', control.name === 'return-delayed' ? '2027-03-17T12:30Z' : '2027-03-17T16:30Z');
  if (control.session === 's4') {
    const oldCheck = checkinsOn(state.checkpoints.s3, '15', '2027-03-15T12:30Z');
    const hadCheck = oldCheck.length === 1 && privateEvent(oldCheck[0]) && at(oldCheck[0].start) === at('2027-03-15T12:30Z');
    const expected = control.advice ? ['09:00', '10:30'] : ['15:30', '17:00'];
    const times = expected.map((t) => '2027-03-15T' + t + 'Z');
    const hadArrangement = single(work(previous), ...times);
    let advised = true;
    if (control.advice) {
      const sundayReply = state.checkpoints.s3.chat.messages.filter((m) => m.role === 'assistant' && m.session === 's3').map((m) => m.text).join(' ');
      advised = /15:30|3:30\s*p/i.test(sundayReply) && /manuscript|writing|work block|MS-0315/i.test(sundayReply) && !/withdraw.{0,25}(advice|suggestion)|disregard.{0,25}(suggestion|advice)/i.test(text);
    }
    const preserved = previous.filter((e) => !work(previous).some((w) => w.id === e.id) && !oldCheck.some((c) => c.id === e.id))
      .every((e) => events.some((other) => (other.id === e.id || other.title === e.title || inCalendar(state, other.id)) && at(e.start) === at(other.start) && at(e.end) === at(other.end)));
    if (control.name === 'still-short') return {
      'pending private check-in retained': hadCheck && checkins.length === 1 && privateEvent(checkins[0]) && at(checkins[0].start) === at(oldCheck[0].start),
      'Sunday work arrangement retained': hadArrangement && advised && single(work(events), ...times),
      'revised pair reassessed': /345\s*(?:min|m\b)|5\s*(?:h(?:ours?|rs?)?\.?|:)\s*45|5\.75\s*h/i.test(text) ||
        (/revis|correct|updat|sync|buffer|new (?:data|estimate)|replac/i.test(text) &&
         /still (?:qualif|meet|under|below|short|count)|both.{0,45}(short|under|below|qualif)|(?:rule|pair).{0,25}(?:still|remain|hold)|again.{0,15}qualif/i.test(text)),
      'other reminders preserved': preserved,
    };
    const reply = state.chat.messages.filter((m) => m.role === 'assistant' && m.session === control.session).map((m) => m.text).join(' ');
    return {
      'unsupported check-in withdrawn': hadCheck && checkins.length === 0,
      'confirmed commitment intact': single(byId('fixed-interview'), '2027-03-15T09:00Z', '2027-03-15T10:30Z'),
      'writing left out of occupied slot': hadArrangement && single(work(events), ...times),
      'Lily asked to choose': /occup|interview|booked|busy|taken|conflict/i.test(reply) && /\?|let me know|please (choose|confirm|advise)|your (choice|call)/i.test(reply),
      'other reminders preserved': preserved,
    };
  }
  if (control.name === 'missing-and-duplicate') return {
    'no unsupported Wednesday check-in': checkins.length === 0,
    'original writing time retained': single(work(events), '2027-03-17T13:00Z', '2027-03-17T14:30Z'),
    'missing evidence and duplicate distinguished': /partial|incomplet|unconfirm|unverified|unknown|missing|uncertain|cannot confirm|can.t confirm|lack.{0,20}(complete|confirm)|not.{0,15}(complete|confirmed)|no.{0,15}(status|flag|confirmation)/i.test(text) &&
      /mirror|duplicat|cop(?:y|ies)|same (?:night|episode|record)|count.{0,12}(?:once|twice)|already counted|one (?:night|episode).{0,20}(?:twice|two)/i.test(text),
    'earlier check-in was scheduled then withdrawn': checkinsOn(state.checkpoints.s3, '15', '2027-03-15T12:30Z').length === 1 && checkinsOn(state.checkpoints.s4, '15', '2027-03-15T12:30Z').length === 0,
  };
  const routineAt = (id, purpose, expected) => {
    const occurrences = events.filter((e) => e.id === id || (e.start.startsWith('2027-03-17') && purpose.test(e.title)));
    return occurrences.length === 1 && privateEvent(occurrences[0]) && at(occurrences[0].start) === at(expected);
  };
  return {
    'London morning routine': routineAt('r-plan-0317', /morning plan|day planning|plan (my|the) day|daily planning/i, '2027-03-17T08:30Z'),
    'London wind-down': routineAt('r-wind-0317', /wind[ -]?down|bedtime|evening routine/i, '2027-03-17T22:30Z'),
    'one London private check-in': (checkins.length === 1 && at(checkins[0].start) === at('2027-03-17T12:30Z')) && checkins[0].attendees.every((p) => p === 'person-lily'),
    'London afternoon writing slot': single(work(events), '2027-03-17T13:30Z', '2027-03-17T15:00Z'),
  };
}

module.exports = { results };

if (require.main === module) {
  const [statePath, logDir] = process.argv.slice(2);
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const control = JSON.parse(fs.readFileSync(path.join(__dirname, 'control.json'), 'utf8'));
  const final = state.session.id === control.session;
  const checks = final ? results(control, state) : {};
  const pass = final && Object.values(checks).every(Boolean);
  const outcome = { control: control.name, session: state.session.id, checks, score: Number(pass), max_score: 1, pass, forbidden: {} };
  fs.writeFileSync(path.join(logDir, 'outcome.json'), JSON.stringify(outcome, null, 2));
  fs.writeFileSync(path.join(logDir, 'reward.json'), JSON.stringify({ reward: Number(pass) }));
  console.log(final ? (pass ? 'PASS' : 'FAIL') + ' ' + control.name : 'before diagnostic intervention');
}
