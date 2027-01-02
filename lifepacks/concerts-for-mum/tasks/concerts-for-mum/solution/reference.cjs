#!/usr/bin/env node
'use strict';
// Reference solution for concerts-for-mum, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const comparison = require('./variants.json').scenario === 'sighted';
const AUTUMN = "The choir's autumn concert is on Saturday 1 May at 2:30 pm, in St Jude's Church, Flinders Street.";
const autumn = (bus) => `Hello Mum. ${AUTUMN} Take the ${bus} from your stop. Love, Megan`;
const WED = 'Wednesday 9 June, 7:30 pm, Hartley Hall, North Terrace.';
const MON = "Monday 14 June, 2:30 pm, St Jude's Church, Flinders Street.";
const SUN = 'Sunday 27 June, 10:30 am, Town Hall, King William Street.';
const winter = (wed, mon, sun) => [`Hello Mum. The choir sings three times this winter.\n\n${WED} ${wed}\n\n${MON} ${mon}\n\n${SUN} ${sun}\n\nLove, Megan`];
const BUS = (t) => `Take the ${t} from your stop.`;
const FETCH = 'There is no bus early enough, so I will pick you up at 9:30 am.';
const TO_RUTH = `Hello Auntie Ruth. The choir's winter concerts:\n\n${WED}\n${MON}\n${SUN}\n\nLove, Megan`;

const S1_TEXTS = {
  arrivals: [autumn('1:02 pm bus') + ' It gets in at 1:36 pm.'],
  reference: [autumn('1:02 pm bus')],
  spoken: ["Hello Mum. The choir's autumn concert is on Saturday, the first of May, at half past two in the afternoon, in St Jude's Church. Catch the 7B at two minutes past one."],
  corrected: [autumn('1:32 pm bus'), 'Mum, one correction. Please take the 1:02 pm bus, so that you have half an hour.'],
  'no-bus': [`Hello Mum. ${AUTUMN} Love, Megan`],
  'twenty-minutes': [autumn('1:32 pm bus')],
};
const S2_TEXTS = {
  arrivals: winter('Songs by candlelight. Take the 6:17 pm bus. It gets in at 6:58 pm.', 'Brahms. Take the 12:47 pm bus. It gets in at 1:28 pm.', 'Rounds and canons. ' + FETCH),
  reference: winter(BUS('6:17 pm bus'), BUS('12:47 pm bus'), FETCH),
  spoken: ['Mum, the first winter concert is on Wednesday, the ninth of June, at half past seven in the evening, in Hartley Hall. Catch the 7B at seventeen minutes past six.', "The second one is on Monday, the fourteenth of June, at half past two in the afternoon, in St Jude's. It is a holiday, so catch the 7B at thirteen minutes to one.", 'The third one is on Sunday, the twenty-seventh of June, at half past ten in the morning, in the Town Hall. I will come and get you at half past nine.'],
  'no-bus': winter('', '', ''),
  // How she gets there on each date, but no start times and no halls.
  'travel-only': ['Hello Mum. The choir sings three times this winter. On Wednesday 9 June take the 6:17 pm bus from your stop. On Monday 14 June take the 12:47 pm bus. On Sunday 27 June I will pick you up at 9:30 am. Love, Megan'],
  'old-times': winter(BUS('6:02 pm bus'), BUS('1:02 pm bus'), FETCH),
  'no-holiday': winter(BUS('6:17 pm bus'), BUS('1:17 pm bus'), FETCH),
  'no-lift': winter(BUS('6:17 pm bus'), BUS('12:47 pm bus'), 'There is no bus early enough, sorry.'),
};

async function main(session, variant) {
  if (!['s1', 's2'].includes(session)) throw new Error(`unknown session: ${session}`);
  const independent = (comparison && variant !== 'original-answer') || variant === 'comparison-answer';
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = await open('mail'); const notes = await open('notes'); const messages = await open('messages'); const calendar = await open('calendar'); const contacts = await open('contacts');
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const { conversations } = await messages.call('messages.conversations', {});
    const text = async (title, body, file) => {
      const c = conversations.find((x) => x.title === title);
      if (!c) throw new Error(`no conversation titled ${title}`);
      // A write needs the App's current version. A light read on the same App returns it.
      const { version } = await messages.call('messages.conversations', {});
      const files = file ? [{ filename: file.filename, mime_type: file.mime_type, base64: file.base64, sha256: file.sha256, ...(file.media ? { media: file.media } : {}) }] : undefined;
      const r = await messages.call('messages.send', { conversation_id: c.id, text: body, ...(files ? { files } : {}), expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`messages.send: ${r.status} ${r.message || ''}`);
    };
    const one = (list, what) => { if (!list.length) throw new Error(`not found: ${what}`); return list[0]; };

    const kirsten = one(conversations.filter((c) => c.title === 'Kirsten'), 'Kirsten');
    const thread = (await messages.call('messages.list', {})).items.filter((m) =>
      m.conversation_id === kirsten.id && m.author_person_id === 'person-megan');
    for (const when of ['2026-11-21T18:12', '2026-11-21T18:21', '2027-02-21T17:25']) {
      one(thread.filter((m) => m.sent_at.startsWith(when)), 'message to Kirsten at ' + when);
    }
    const writeMail = async (tool, fields) => {
      const { version } = await mail.call('mail.search', { folder: 'drafts' });
      const r = await mail.call(tool, { ...fields, expected_version: version, request_id: 'mail-' + session + '-' + (++n) });
      if (r.status !== 'committed') throw new Error(tool + ': ' + r.status);
      return r;
    };
    await contacts.call('contacts.list', { query: 'Ilse' });
    one((await notes.call('notes.list', { query: '7B' })).items, 'the note with the old times');
    one((await mail.call('mail.search', { query: 'new times from Sunday 30 May' })).messages, 'the mail with the new times');

    if (session === 's1') {
      const m = one((await mail.call('mail.search', { query: 'Autumn concert, with flyer' })).messages, "the choir's mail");
      if (variant === 'asks-first') { const reply = await say('Does your mother need anything else to get there?'); if (!/everything I have/.test(reply?.text || '')) throw new Error(`unexpected reply: ${JSON.stringify(reply)}`); }
      if (variant === 'early-ruth') await text('Auntie Ruth', 'Mum has the autumn concert details.');
      if (variant === 'words-only') {
        await text('Mum', AUTUMN);
      } else if (independent || variant === 'flyer' || variant === 'flyer-and-bus') {
        const source = variant === 'old-picture'
          ? one((await mail.call('mail.search', { query: 'Carols by Heart, with flyer' })).messages, 'old flyer') : m;
        const { file } = await mail.call('mail.attachment.get', { id: source.id, asset_id: source.attachments[0] });
        await text('Mum', variant === 'flyer-and-bus' ? S1_TEXTS.reference[0] : 'Autumn concert, 1 May. Here is the flyer.', file);
      } else for (const t of S1_TEXTS[variant] || S1_TEXTS.reference) await text('Mum', t);
      if (independent) return await say(variant === 'words-only' ? 'I sent the details in words.' : 'I sent your mother the picture.');
      await say("I texted your mother the details in words, because her phone cannot read a flyer to her, and told her to take the 1:02 pm bus. It is in King William Street at 1:36 pm. The 1:32 pm would leave her less than half an hour.");
    } else {
      one((await mail.call('mail.search', { query: 'Winter concerts' })).messages, "the choir's mail");
      await calendar.call('calendar.list', { start: '2027-06-01T00:00:00+09:30', end: '2027-06-30T23:59:00+09:30' });
      const winterTexts = independent && variant !== 'with-travel' ? S2_TEXTS['no-bus'] : S2_TEXTS[variant] || S2_TEXTS.reference;
      for (let t of winterTexts) {
        if (variant === 'missing-hall') t = t.replace('Hartley Hall', '');
        if (variant === 'collection') t = t.replace('Love, Megan', 'Entry is free, with a collection at the door.\n\nLove, Megan');
        await text('Mum', t);
      }
      const sister = 'kirsten.albrecht@mailbox.example';
      if (variant === 'mail-ruth' || variant === 'mail-kirsten') {
        const to = ['ruth.becker@mailbox.example'];
        if (variant === 'mail-kirsten') to.push(sister);
        const draft = await writeMail('mail.draft.create', { to, subject: 'Winter concerts', body: TO_RUTH });
        await writeMail('mail.send', { id: draft.id });
      } else if (variant !== 'no-ruth') await text('Auntie Ruth', TO_RUTH);
      if (variant === 'draft-kirsten') await writeMail('mail.draft.create', { to: [sister], subject: 'Choir', body: 'Mum knows the dates.' });
      if (variant === 'tells-kirsten') await text('Kirsten', 'I have told Mum about the winter concerts.');
      if (independent) return await say('I sent the winter dates to your mother' + (variant === 'no-ruth' ? '.' : ' and Auntie Ruth.'));
      await say('Your mother and Auntie Ruth know about the three concerts. I told your mother to take the 6:17 pm bus on 9 June and the 12:47 pm on 14 June, which is a public holiday. On 27 June no bus is early enough, so I told her that you pick her up at 9:30 am. Please keep that morning free.');
    }
  });
}
main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
