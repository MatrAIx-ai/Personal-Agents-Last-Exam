'use strict';
const fs = require('fs'),
  path = require('path'),
  { setup, message, when } = require('./adapter.cjs');
const P = path.resolve(__dirname, '../..'),
  T = P + '/tasks/one-family-ride/',
  W = T + 'environment/workspace/',
  E = 'examples/lifepacks/offer-start-date/',
  A = E + 'tasks/offer-start-date/environment/workspace/';
const read = (p) => JSON.parse(fs.readFileSync(p)),
  save = (p, v) => {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v, null, 2) + '\n');
  };
const paired = process.argv.includes('--paired');
const m = read(E + 'manifest.json');
m.package_id = 'rosa-reyes';
m.package_version = '0.1.0';
m.files = {};
m.status = 'in-development';
Object.assign(m.tasks[0], {
  id: 'one-family-ride',
  path: 'tasks/one-family-ride',
  proposal_url: 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/584',
  primary_domain: 'Health & care',
  secondary_domains: ['Travel & commuting'],
});
save(P + '/manifest.json', m);
const meta = read(A + 'meta.json'),
  zone = 'America/Chicago';
Object.assign(meta, { timezone: zone, simulated_time: when('08:05'), snapshot_id: 'rosa-oct14' });
meta.apps = meta.apps.filter((a) => !['contacts', 'files'].includes(a.app_id));
for (const a of meta.apps) a.account_id = a.app_id + '-rosa';
save(W + 'meta.json', meta);
const x = setup(paired),
  seed = read(x.tmp + '/private/seed/messages.json');
x.clean();
const msgs = seed.data.messages;
msgs.splice(1, 1);
msgs[0].text = paired
  ? 'Save Pia for the way home unless I have never used the assigned door in either direction. In that case have her drive me in and walk me to reception.'
  : 'Save Pia for the way home unless I have never entered through the assigned door. In that case have her drive me in and walk me to reception.';
msgs[1].text =
  'No more group updates. No trip details for Nico. Pia and dispatch may each get only my first name, the date, their own pickup time, route and handoff. Dispatch can get the quote ID. Text me the whole itinerary privately. No appointment purpose or records to anyone.';
msgs[2].text =
  'Thursday I have one break. I can take Luis from home at 09:10 and walk him to reception, or meet him at South at 11:45 and drive him home. Free either way. Allow 30 minutes driving.';
msgs[3].text =
  'Thursday for Luis. IN9 home to assigned entrance at 09:10 $22. OUT4 South to home at 11:45 $32. Final fares, billed later. Each takes 30 minutes. Accept by direct reply before 09:45 today with quote ID, first name, day, route and pickup time.';
const addr = 'rosa@reyes.example';
function mail(id, from, subject, body, at) {
  return {
    id,
    thread_id: 'thr-' + id,
    account_id: 'mail-rosa',
    from: from + '@local.example',
    to: [addr],
    subject,
    body,
    received_at: at,
    folder: 'inbox',
    read: false,
    attachments: [],
  };
}
const letters = [
  mail(
    'cancel',
    'shuttle',
    'Both Thursday shuttles cancelled',
    'Both legs for Luis on October 15 have been cancelled. No replacement service.',
    when('08:00'),
  ),
];
const notes = [],
  tasks = [],
  events = [];
function base(id, app, at) {
  return {
    id,
    account_id: app + '-rosa',
    created_at: at,
    updated_at: at,
    history: [{ at, action: 'seeded' }],
  };
}
function note(id, title, body, at) {
  notes.push({
    ...base(id, 'notes', at),
    title,
    body,
    tags: [],
    pinned: false,
    archived: false,
    trashed: false,
    attachments: [],
    revisions: [],
  });
}
note(
  'n-sept',
  'Travel diary from Luis, September 24',
  'I have always gone in through East. I used West only to leave. South is where I meet my ride home.',
  '2026-09-24T17:00:00-05:00',
);
function event(id, title, location, start, end, who = 'rosa') {
  events.push({
    id,
    uid: id + '@reyes.example',
    account_id: 'calendar-rosa',
    calendar_id: 'cal-rosa',
    title,
    start,
    end,
    timezone: zone,
    organizer_person_id: 'rosa',
    attendees: [who],
    location,
    status: 'confirmed',
    sequence: 0,
    attachments: [],
  });
}
const day = (t) => '2026-10-15T' + t + ':00-05:00';
event('shift', 'Rosa bakery shift', 'Bakery', day('07:00'), day('14:00'));
event(
  'visit',
  'Luis at reception by 10:00. Ready at South 11:40. Home by 12:30.',
  'East entrance. Walk 10 minutes from either entrance to reception.',
  day('10:00'),
  day('11:40'),
  'luis',
);
const dates = new Set(['2025-01-01', '2026-08-18', '2026-09-24', '2026-10-12', '2026-10-13']);
for (let i = 0; dates.size < 300; i++)
  dates.add(new Date(Date.UTC(2025, 0, 1, i * 52)).toISOString().slice(0, 10));
const goods =
  'rye|sesame rolls|baguettes|croissants|sourdough|pretzels|oat loaves|apple pies|cornbread|scones|pitas|challah|muffins|brioche|cinnamon rolls|flatbread|focaccia'.split(
    '|',
  );
const stops =
  'library|park district|food pantry|market|choir|chess club|community garden|senior center|school|studio|cafe|shelter|theater'.split(
    '|',
  );
[...[...dates].sort()].forEach((d, i) => {
  const zoneName = new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' })
    .format(new Date(d + 'T18:00Z'))
    .split('GMT')[1];
  const at = (t) => d + 'T' + t + ':00-0' + Math.abs(+zoneName) + ':00';
  const g = goods[i % 17],
    h = stops[Math.floor(i / 3) % 13],
    q = 2 + (i % 9);
  const body = [
    'Can you set aside ' + q + ' boxes of ' + g + ' for the ' + h + '?',
    'The ' + h + ' picked up all ' + q + ' trays of ' + g + '. Thanks Rosa!',
    'Please check the label on the ' + g + ' before our ' + h + ' delivery.',
    'We returned ' + q + ' empty crates from the ' + h + '. Leave them by the mixer.',
    'We have room for ' + q + ' extra packs of ' + g + ' at the ' + h + '.',
  ][i % 5];
  const pickup = ['front desk','side gate','main entrance','loading area','information desk'][i%5];
  const subject = ['Morning count', 'Pickup slip', 'Check allergen card', 'Crate return', 'Donation space'][i%5];
  const incoming = [
    ['counter', subject+' / '+h, body],
    ['routes', 'Stop at the '+h, 'Please use the '+pickup+' today. We have '+q+' crates of '+g+' on the van.'],
    ['orders', 'Order '+(4100+i)+' for the '+h, 'They called to move the '+g+' pickup to '+(2+i%4)+':30. Can you leave the ticket on the register?'],
    ['kitchen', 'Second bake of '+g, 'Only '+q+' packs left for the '+h+'. Please cool the next batch before wrapping.'],
    ['desk', 'Found at the '+h, 'The tote with the '+g+' labels is by the '+pickup+'. Can someone collect it before closing?'],
    ['packing', 'Rack '+q+' / '+g, 'We moved the order for the '+h+' to the lower shelf. Use the blue tags for this batch.'],
    ['counter', subject+' / '+g, body],
  ][i%7];
  letters.push(mail('bakery-' + i, ...incoming, at(['07:30','08:40','10:15','12:10','14:25'][i%5])));
  letters.at(-1).read=true;
  if (i % 18 === 0) event('stop-'+i,'Family coffee with Luis', 'Cafe by the '+h,at('16:00'),at('16:40'));
  else if (i % 15 === 0) event('stop-'+i, 'Meet Pia after work', 'Bench outside the '+h,at('15:30'),at('16:00'));
  else if (i % 3 === 0) event('stop-' + i, 'Drop off ' + g, 'The ' + h, at('15:00'), at('15:30'));
  if (i % 3 === 1)
    note(
      'n-' + i,
      'Bakery close ' + d,
      'Counted ' + q + ' trays after the ' + h + ' pickup. Check ' + g + ' stock before opening.',
      at('16:10'),
    );
  if (i % 3 === 2)
    msgs.push(
      message(
        'past-' + i,
        i % 2 ? 'pia' : 'luis',
        [
          'I found the scarf by the '+h+'. I will leave it with the '+g+'.',
          'I took the bus back from the '+h+'. Save me some '+g+' if you have any left.',
          'Can we meet at the '+pickup+' of the '+h+' after your shift? I have the spare keys.',
          'The '+h+' is closing early. I can take the '+g+' over before lunch tomorrow.',
          'I left the ' + g + ' at the ' + h + ' for you.',
          'Back from the ' + h + '. Can we freeze the extra ' + g + '?',
          'I can bring ' + q + ' packs of ' + g + ' to the ' + h + ' on my way over.',
        ][Math.floor(i / 3) % 7],
        at('17:20'),
      ),
    );
  if (i % 7 === 0 && tasks.length < 42)
    tasks.push({
      ...base('errand-' + i, 'tasks', at('12:00')),
      title: 'Return ' + h + ' baskets',
      description: 'Collect ' + q + ' baskets after the ' + g + ' delivery.',
      list: 'Errands',
      assignee_person_id: 'rosa',
      due_at: at('19:00'),
      priority: 2,
      updated_at: at('18:00'),
      history: [
        { at: at('12:00'), action: 'seeded' },
        { at: at('18:00'), action: 'completed' },
      ],
      status: 'completed',
      completed_at: at('18:00'),
      tags: [],
      blocked_by: [],
    });
});
const data = {
  messages: seed.data,
  mail: { address: addr, messages: letters },
  calendar: { calendar_id: 'cal-rosa', timezone: zone, events },
  notes: { notes },
  tasks: { tasks },
};
const at = when('09:15'),
  notice = mail(
    'notice',
    'facilities',
    'October 15 arrival change',
    'East closed to arrivals. Use West for all arrivals. South remains open for departures.',
    at,
  );
const nico = message(
  'question',
  'nico',
  'Can someone send the full itinerary here so I know where Dad will be?',
  at,
  'family',
);
for (const a of meta.apps) {
  const k = a.app_id,
    dir = W + k + '/',
    records = { messages: msgs, mail: letters, notes, tasks, calendar: events }[k];
  save(dir + 'seed.json', { account_id: a.account_id, owner_person_id: 'rosa', ...data[k] });
  save(dir + 'binding.json', {
    people: seed.binding.people,
    accounts: meta.apps.map((b) => ({
      app_id: b.app_id,
      account_id: b.account_id,
      owner_person_id: 'rosa',
    })),
    objects: {
      [k]: records
        .map((r) => r.id)
        .concat(k === 'mail' ? ['notice'] : k === 'messages' ? ['question'] : []),
    },
  });
  save(dir + 'policies.json', k === 'messages' ? seed.policies : read(A + k + '/policies.json'));
}
for (const [id, operation, payload] of [
  ['notice', 'mail.deliver', notice],
  ['question', 'messages.upsert', nico],
])
  save(T + 'context/events/' + id + '.json', { event_id: 'ofr584-d28a-' + id, operation, payload, at });
const all = [...msgs, ...letters, ...notes, ...tasks, ...events];
const past = all
  .map((r) => r.created_at || r.received_at || r.start)
  .filter((t) => t.slice(0, 10) < '2026-10-14');
const local = new Set(
  past.map((t) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(t))),
);
if (local.size !== 300 || all.length !== 650) throw Error('History count drift');
console.log({
  paired,
  dates: dates.size,
  records: msgs.length + letters.length + notes.length + tasks.length + events.length,
});
