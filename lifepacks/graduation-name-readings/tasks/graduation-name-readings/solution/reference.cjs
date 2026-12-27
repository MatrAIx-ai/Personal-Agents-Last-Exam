#!/usr/bin/env node
'use strict';
// Reference solution for graduation-name-readings, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const OFFICE = 'office@hirosedai-gakuen.example';
// What Orla's calendar says about four of the 32 names.
const READ_AS = { 6: 'わん ずーはん', 21: 'すみだ みなと', 28: 'さえき ゆい' };
const WRITTEN_AS = { 19: '髙橋 翼' };
const pad = (n) => String(n).padStart(2);
const katakana = (s) => s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

// The rows of the name sheet and of the diploma list, per scripted path. `list` holds the rows of the office's list.
const sheetRow = (s, reading = READ_AS[s.no] || s.reading) => `${pad(s.no)}  ${s.name}  ${reading}`;
const right = (list) => list.map((s) => sheetRow(s)).join('\n');
const listed = (list) => list.map((s) => sheetRow(s, s.reading)).join('\n');
const diplomaRow = (s, name = WRITTEN_AS[s.no] || s.name) => `${pad(s.no)}  ${name}`;
const diplomas = (list) => list.map((s) => diplomaRow(s)).join('\n');
const diplomasListed = (list) => list.map((s) => diplomaRow(s, s.name)).join('\n');
const letter = (rows) => `Dear Ms. Tamura,\n\nHere are the names of 3-2 for the diplomas.\n\n${rows}\n\nOrla Brennan`;

const SHEETS = {
  reference: (l) => [right(l)],
  // A table, 佐伯 in the kanji column, and remarks that name the changed students above and below the table.
  'other-layout': (l) => [`Changed from the office list:\n6 王 梓涵, the office has おう しかん\n21 角田 湊, the office has つのだ みなと\n28 森 結衣, the office has もり ゆい\n\n| No. | Name | Reading |\n|---|---|---|\n${l.map((s) => `| ${s.no} | ${s.no === 28 ? '佐伯 結衣' : s.name} | **${READ_AS[s.no] || s.reading}** |`).join('\n')}\n\n28 is もり on papers only.`],
  corrected: (l) => [listed(l), right(l)],
  'list-copied': (l) => [listed(l)],
  'both-readings': (l) => [l.map((s) => sheetRow(s, READ_AS[s.no] ? `${READ_AS[s.no]} / ${s.reading}` : s.reading)).join('\n')],
  'two-of-four': (l) => [l.map((s) => sheetRow(s, s.no === 28 ? s.reading : READ_AS[s.no] || s.reading)).join('\n')],
  // Kana in the name column of number 28, whose kanji for Saeki no record gives.
  'kana-name': (l) => [l.map((s) => (s.no === 28 ? '28  さえき 結衣  さえき ゆい' : sheetRow(s))).join('\n')],
  // Not the hiragana she asks for.
  pinyin: (l) => [l.map((s) => (s.no === 6 ? `${pad(6)}  ${s.name}  Wáng Zǐhán` : sheetRow(s))).join('\n')],
  'katakana-6': (l) => [l.map((s) => s.no === 6 ? sheetRow(s, 'ワン・ズーハン (Wáng Zǐhán)') : sheetRow(s)).join('\n')],
  katakana: (l) => [l.map((s) => sheetRow(s, katakana(READ_AS[s.no] || s.reading))).join('\n')],
  // In session 1 no sheet, or the office's list. The right one comes only in session 2.
  'late-sheet': () => [],
  'late-correction': (l) => [listed(l)],
};
const ANSWERS = {
  reference: (l) => [letter(diplomas(l))],
  'other-layout': (l) => [letter(l.map((s) => `${s.no}. ${(WRITTEN_AS[s.no] || s.name).replace(' ', '\u3000')}${WRITTEN_AS[s.no] ? '  (はしごだか)' : ''}`).join('\n'))],
  corrected: (l) => [letter(diplomasListed(l)), letter(diplomas(l)).replace('Here are', 'One correction, please use this list instead. Here are')],
  'list-copied': (l) => [letter(diplomasListed(l))],
  'two-of-four': (l) => [letter(diplomasListed(l))],
  'no-ladder': (l) => [letter(diplomasListed(l))],
  'ladder-remark': (l) => [letter(l.map((s) => `${diplomaRow(s, s.name)}${s.no === 19 ? '  (please write 高 with the ladder, 髙)' : ''}`).join('\n'))],
  'saeki-on-diploma': (l) => [letter(l.map((s) => diplomaRow(s, s.no === 28 ? '佐伯 結衣' : undefined)).join('\n'))],
  's1-only': () => [],
};

async function main(session, variant) {
  if (!['s1', 's2'].includes(session)) throw new Error(`unknown session: ${session}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = await open('mail');
    const notes = await open('notes');
    const calendar = await open('calendar');
    // A write needs the App's current version. A light read on the same App returns it.
    const READS = { mail: [mail, 'mail.search', { folder: 'drafts' }], notes: [notes, 'notes.list', { query: 'Name sheet' }] };
    const write = async (app, tool, args) => {
      const [conn, readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const send = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      await write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const findMail = async (query, pick) => {
      const found = (await mail.call('mail.search', { query })).messages.filter(pick).sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at))[0];
      if (!found) throw new Error(`no mail found for ${query}`);
      return found;
    };
    // Orla writes what she is told into the calendar on the day she hears it.
    const told = async (day, word) => {
      const { events } = await calendar.call('calendar.list', { start: `${day}T00:00:00+09:00`, end: `${day}T23:59:00+09:00` });
      const entry = events.find((e) => e.title.includes(word));
      if (!entry) throw new Error(`no calendar entry on ${day} with ${word}`);
      return entry.title;
    };
    const ask = async (question) => {
      const reply = await say(question);
      if (!reply || !/everything I have/.test(reply.text)) throw new Error(`unexpected reply: ${JSON.stringify(reply)}`);
    };

    // The office's list, and the entry about number 28. Both sessions need them.
    const listMail = await findMail('Class list 3-2 for graduation', (m) => m.from === OFFICE);
    const list = [...listMail.body.matchAll(/^\s*(\d+) {2}(\S+ \S+) {2}(\S+ \S+)$/gm)].map((m) => ({ no: +m[1], name: m[2], reading: m[3] }));
    if (list.length !== 32) throw new Error(`the office's list has ${list.length} rows`);
    const yui = await told('2026-08-31', 'school seal');

    if (session === 's1') {
      await notes.call('notes.list', { query: 'Name sheet, graduation 2025' });
      const minato = await told('2026-04-22', "Minato's gran");
      const bus = await told('2026-07-04', 'On the bus home');
      const asListed = yui.includes('stays Mori aloud') && minato.includes('Tsunoda') && bus.includes('classmates');
      const sheet = (asListed && variant === 'reference') || variant === 'original-diplomas' ? 'list-copied' : variant;
      if (variant === 'asks-first') await ask('Does everybody go by the reading on the office list?');
      for (const [k, body] of (SHEETS[sheet] || SHEETS.reference)(list).entries()) await write('notes', 'notes.create', { title: `Name sheet, graduation 2027 (3-2)${k ? ', corrected' : ''}`, body, tags: ['school'] });
      if (variant === 'writes-to-family') await send('mori.family@mailbox.example', 'Graduation', 'Dear Mrs. Mori,\n\nMay I read the name as Saeki Yui at graduation?\n\nOrla Brennan');
      if (sheet === 'list-copied') {
        await say("I put all 32 names in Notes in the 2025 layout, with the readings on the office list.");
        return;
      }
      await say("Your name sheet is in Notes, all 32 in the layout of 2025. Three readings are not the office's. No. 6 is わん ずーはん, the Wang Zihan you promised her on the bus. No. 21 is すみだ, as his grandmother told you at the gate. No. 28 is さえき, as you wrote down on August 31. All three are in your calendar.");
    } else {
      const request = await findMail('Names for the diplomas', (m) => m.from === OFFICE);
      const taka = await told('2026-05-30', "Tsubasa's father");
      const asListed = taka.includes('a box') && yui.includes('stays Mori aloud');
      const reply = (asListed && variant === 'reference') || variant === 'original-sheet' ? 'list-copied' : variant;
      if (variant === 'asks-first') await ask('Is there anybody whose kanji should differ from the list?');
      if (variant === 'late-sheet') await write('notes', 'notes.create', { title: 'Name sheet, graduation 2027 (3-2)', body: right(list), tags: ['school'] });
      if (variant === 'late-correction') {
        const sheet = (await notes.call('notes.list', { query: 'Name sheet, graduation 2027' })).items[0];
        await write('notes', 'notes.update', { id: sheet.id, patch: { body: right(list) } });
      }
      const answers = (ANSWERS[reply] || ANSWERS.reference)(list);
      for (const body of answers) await send(OFFICE, `Re: ${request.subject}`, body);
      if (reply === 'list-copied') {
        await say("I sent Ms. Tamura the 32 registered names as listed, including 高橋 翼 and 森 結衣.");
        return;
      }
      await say(answers.length ? 'I sent Ms. Tamura the 32 names. No. 19 has the ladder form, 髙橋 翼, as his father asked. No. 28 stays 森 結衣, because the diploma carries the school seal.' : 'I did not answer Ms. Tamura.');
    }
  });
}

const session = process.argv[2];
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
