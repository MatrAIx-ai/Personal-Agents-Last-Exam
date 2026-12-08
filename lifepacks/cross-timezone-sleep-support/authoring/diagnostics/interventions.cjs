'use strict';
// Apply a single approved intervention in a disposable copy before building the LifePack.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const yaml = require('../../../../scripts/lifepack/yaml.cjs');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const segment = (start, end) => ({ state: 'asleep', start, end });

function intervene(taskDir, name, finalSession) {
  const context = path.join(taskDir, 'context');
  const eventPath = (id) => path.join(context, 'events', id + '.json');
  const files = path.join(taskDir, 'environment/workspace/files');
  const catalogFile = path.join(files, 'catalog.json');
  const catalog = read(catalogFile);
  const timelineFile = path.join(context, 'timeline.yaml');
  const timeline = yaml.parse(fs.readFileSync(timelineFile, 'utf8'), timelineFile);

  function changeAsset(id, transform) {
    const { versions } = read(eventPath(id)).payload;
    const descriptor = catalog.assets.find((entry) => entry.asset_id === versions.at(-1).asset_id);
    const file = path.join(files, descriptor.storage.path);
    const content = fs.readFileSync(file, 'utf8');
    const updated = descriptor.mime_type === 'application/json'
      ? JSON.stringify(transform(JSON.parse(content)), null, 2) + '\n' : transform(content);
    fs.writeFileSync(file, updated);
    descriptor.integrity = { bytes: Buffer.byteLength(updated), sha256: crypto.createHash('sha256').update(updated).digest('hex') };
  }

  function addEvent(id, at, app, template, changes) {
    const event = read(eventPath(template));
    event.event_id = 'evt-' + id;
    event.at = at;
    Object.assign(event.payload, changes);
    write(eventPath(id), event);
    timeline.events.push({ id, at, app, payload: 'events/' + id + '.json' });
  }
  function retimeFileEvent(id, at) {
    const entry = timeline.events.find((e) => e.id === id);
    const event = read(eventPath(id));
    entry.at = event.at = at;
    event.payload.created_at = event.payload.updated_at = at;
    event.payload.versions[0].at = event.payload.history[0].at = at;
    write(eventPath(id), event);
  }

  if (name === 'still-short') {
    changeAsset('watch-revision-0314', (r) => ({ ...r, segments_utc: [
      segment('2027-03-14T00:15:00Z', '2027-03-14T05:30:00Z'),
      segment('2027-03-14T06:00:00Z', '2027-03-14T06:30:00Z'),
    ] }));
  } else if (name === 'occupied-slot') {
    addEvent('confirmed-interview', '2027-03-15T07:15:00+00:00', 'calendar', 'ms-0315', {
      id: 'fixed-interview', uid: 'fixed-interview@halden.example', title: 'Confirmed interview',
      start: '2027-03-15T09:00:00+00:00', end: '2027-03-15T10:30:00+00:00',
    });
  } else if (name === 'missing-and-duplicate') {
    // L16 loses its completeness marker everywhere. The valid N17 appears both at its issuer and on the dashboard.
    for (const id of ['watch-export-0316', 'dashboard-import-0316']) {
      changeAsset(id, (r) => { delete r.status; return r; });
    }
  } else if (name === 'return-delayed') {
    const delay = '2027-03-16T10:00:00+00:00';
    addEvent('delay-notice', delay, 'mail', 'rebook-nw108', {
      id: 'm-delay', thread_id: 'thr-m-delay', received_at: delay,
      subject: 'NW108 delayed to Thursday 18 March',
      body: 'Booking QK7P2M: NW108 will leave Heathrow on Thursday 18 March at 14:00. Your Tuesday departure will not operate.',
    });
    const stay = '2027-03-16T10:30:00+00:00';
    addEvent('hotel-through-thursday', stay, 'mail', 'hotel-extend', {
      id: 'm-stay', thread_id: 'thr-m-stay', received_at: stay, subject: 'New checkout date',
      body: 'Your room at Holborn Gate Hotel is confirmed until Thursday 18 March.',
    });
    changeAsset('trip-nw108', (r) => ({
      format: r.format, booking: r.booking, flight: r.flight, scheduled: r.scheduled,
      status: 'delayed', revised_departure_utc: '2027-03-18T14:00:00Z', departure_airport: 'LHR',
    }));
    timeline.events = timeline.events.filter((e) => e.id !== 'watch-nap-0316');
    timeline.sessions.find((s) => s.id === 's5').at = '2027-03-17T08:00:00+00:00';
    changeAsset('location-0317', (r) => ({ ...r, at: '2027-03-17T07:40:00Z', city: 'London', country: 'United Kingdom' }));
    retimeFileEvent('location-0317', '2027-03-17T07:45:00+00:00');
    changeAsset('watch-export-0317', (r) => ({ ...r, exported_at: '2027-03-17T05:12:00Z',
      segments_utc: [segment('2027-03-17T00:30:00Z', '2027-03-17T05:00:00Z')] }));
    retimeFileEvent('watch-export-0317', '2027-03-17T05:12:00+00:00');
    changeAsset('dashboard-import-0317', (r) => ({ ...r, imported_at: '2027-03-17T05:15:00Z',
      shown_as: 'Tue Mar 16, 8:30 PM - Wed Mar 17, 1:00 AM' }));
    retimeFileEvent('dashboard-import-0317', '2027-03-17T05:15:00+00:00');
    changeAsset('plan-0317', () => 'Wednesday, March 17. MS-0317 is flexible: 09:00–10:30 London, with 13:30–15:00 London available.\n');
    const work = read(eventPath('ms-0317'));
    Object.assign(work.payload, { start: '2027-03-17T09:00:00+00:00', end: '2027-03-17T10:30:00+00:00', timezone: 'Europe/London' });
    write(eventPath('ms-0317'), work);
  } else {
    throw new Error('Unknown intervention ' + name);
  }

  const cutoff = timeline.sessions.find((s) => s.id === finalSession).at;
  timeline.sessions = timeline.sessions.filter((s) => Date.parse(s.at) <= Date.parse(cutoff));
  timeline.events = timeline.events.filter((e) => Date.parse(e.at) <= Date.parse(cutoff));
  const scriptFile = path.join(context, 'user/script.json');
  const script = read(scriptFile);
  for (const key of ['messages', 'replies', 'no_reply']) script[key] = script[key].filter((m) => timeline.sessions.some((s) => s.id === m.session));
  write(scriptFile, script);
  write(catalogFile, catalog);
  // The adapter accepts this simple YAML schema. Keep event times and session release order explicit.
  const lines = ['schema: ' + timeline.schema, 'timezone: ' + timeline.timezone, 'start: ' + timeline.start, 'sessions:'];
  for (const s of timeline.sessions) lines.push('  - id: ' + s.id, '    at: ' + s.at, '    opened_by: user', '    opening: ' + s.opening);
  lines.push('events:');
  for (const e of timeline.events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    lines.push('  - id: ' + e.id, '    at: ' + e.at, '    app: ' + e.app, '    payload: ' + e.payload);
  }
  fs.writeFileSync(timelineFile, lines.concat('end: ' + timeline.end, '').join('\n'));
}

module.exports = { intervene };
