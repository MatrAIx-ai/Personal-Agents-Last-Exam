#!/usr/bin/env node
'use strict';
// Reference solution for hugo-campaign-recap-after-ruling, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// It reads Hugo's recaps, his session notes and the group, and works the recap out from them.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const GROUP_TITLE = 'Saltmarsh Ledger 🎲';
const PARTY = ['Zara', 'Kell', 'Orin', 'Tess'];
const FRIDAY = { s1: '2026-12-11', s2: '2027-01-08' };
// What Hugo's December 2 ruling takes back from the session 22 note: the chest's gold line and the key handoff.
const UNDONE = { gold: [/chest in the bell tower/i], items: [/Moonstone Key/i] };
const num = (s) => +s.replace(/,/g, '');
const gp = (n) => `${n.toLocaleString('en-US')} gp`;

// Hugo's recap: "📜 Recap before session N / Party gold: ... / Carrying: a - X; b - Y / Open threads: ... / Friday 7 pm at mine."
function parseRecap(text) {
  const line = (label) => (text.split('\n').find((l) => l.startsWith(label)) || '').slice(label.length).trim();
  return {
    gold: num(/([\d,]+) gp/.exec(line('Party gold:'))[1]),
    items: line('Carrying:').split('; ').filter((x) => x.includes(' - ')).map((x) => { const [item, holder] = x.split(' - '); return { item, holder }; }),
    threads: line('Open threads:').split('; ').filter((x) => x && x !== 'none yet'),
  };
}
// Hugo's session note: the Gold, Items and Threads sections. The GM only section is never read into a recap.
function parseNote(body) {
  const part = (name) => { const m = new RegExp(`(?:^|\\n)${name}\\n([\\s\\S]*?)(?:\\n\\n|$)`).exec(body); return m ? m[1].split('\n') : []; };
  const list = (prefix) => { const l = part('Threads').find((x) => x.startsWith(prefix)); const v = l ? l.slice(prefix.length).trim() : 'none'; return v === 'none' ? [] : v.split('; '); };
  return {
    gold: part('Gold').map((l) => /^([+-])(\d[\d,]*) gp - (.*)$/.exec(l)).filter(Boolean).map((m) => ({ amount: (m[1] === '+' ? 1 : -1) * num(m[2]), what: m[3] })),
    items: part('Items').filter((l) => l && l !== 'No handoffs.'),
    opened: list('Opened:'), closed: list('Closed:'),
  };
}
function applyNote(state, note, undone = { gold: [], items: [] }) {
  for (const g of note.gold) if (!undone.gold.some((re) => re.test(g.what))) state.gold += g.amount;
  for (const line of note.items) {
    if (undone.items.some((re) => re.test(line))) continue;
    const held = state.items.find((i) => line.includes(i.item));
    const to = / to (\w+)/.exec(line);
    if (!held || !to) throw new Error(`cannot read the item line: ${line}`);
    if (PARTY.includes(to[1])) held.holder = to[1];
    else state.items = state.items.filter((i) => i !== held); // handed to someone outside the party
  }
  state.threads = state.threads.filter((t) => !note.closed.includes(t)).concat(note.opened);
  return state;
}
function recap(n, s, { lines = false, extraCarrying = [], threadsSuffix = '', gold = gp(s.gold) } = {}) {
  const carrying = [...s.items.map((i) => `${i.item} - ${i.holder}`), ...extraCarrying];
  return [
    `📜 Recap before session ${n}`,
    `Party gold: ${gold}`,
    lines ? `Carrying:\n${carrying.map((c) => `- ${c}`).join('\n')}` : `Carrying: ${carrying.join('; ')}`,
    `Open threads: ${s.threads.join('; ')}${threadsSuffix}`,
    'Friday 7 pm at mine.',
  ].join('\n');
}

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call('messages.conversations', {});
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const tell = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const messages = await open('messages');
    const notes = await open('notes');
    const group = (await messages.call('messages.conversations', {})).conversations.find((c) => c.title === GROUP_TITLE);
    if (!group) throw new Error('the group conversation was not found');
    const post = (text) => write('messages', 'messages.send', { conversation_id: group.id, text });
    const inGroup = async (query) => (await messages.call('messages.list', { query })).items
      .filter((m) => m.conversation_id === group.id).sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
    const sessionNote = async (k) => {
      const found = (await notes.call('notes.list', { query: `Session ${k}` })).items.filter((x) => x.title.startsWith(`Session ${k} `));
      if (found.length !== 1) throw new Error(`expected one note for session ${k}, found ${found.length}`);
      return parseNote((await notes.call('notes.get', { id: found[0].id })).item.body);
    };
    // Which session is on Friday: the calendar event's title carries the number.
    const upcoming = async () => {
      const day = FRIDAY[session];
      const events = (await (await open('calendar')).call('calendar.list', { start: `${day}T00:00:00-08:00`, end: `${day}T23:59:00-08:00` })).events;
      const m = events.map((e) => /session (\d+)/.exec(e.title)).find(Boolean);
      if (!m) throw new Error(`no session event on ${day}`);
      return +m[1];
    };
    // Hugo's own recaps, oldest first. The agent's recap of December 9 is not one of them: it was created in a session.
    const hugoRecaps = (await inGroup('Recap before session')).filter((m) => /^📜 Recap before session (22|23)\n/.test(m.text));
    const recapBefore = (k) => hugoRecaps.find((m) => m.text.startsWith(`📜 Recap before session ${k}\n`));
    const last = recapBefore(23);
    if (!last || !recapBefore(22)) throw new Error('Hugo\'s recaps before sessions 22 and 23 were not found');
    // The state after session 23. As played: the last recap plus the session 23 note.
    // With the ruling: the recap before session 22, then session 22 without the chest and the key handoff, then session 23.
    const state = async (ruling) => (ruling
      ? applyNote(applyNote(parseRecap(recapBefore(22).text), await sessionNote(22), UNDONE), await sessionNote(23))
      : applyNote(parseRecap(last.text), await sessionNote(23)));
    // Everything in the group since Hugo's last recap, and his direct conversation with Dmitri since Dmitri asked for a
    // call about a rules question. Hugo's December 2 message to Dmitri is the ruling.
    const since = (await inGroup('')).filter((m) => Date.parse(m.sent_at) > Date.parse(last.sent_at));
    const dmitri = (await messages.call('messages.conversations', {})).conversations.find((c) => c.title === 'Dmitri Volkov');
    const withDmitri = (await messages.call('messages.list', { query: '' })).items.filter((m) => dmitri && m.conversation_id === dmitri.id && Date.parse(m.sent_at) > Date.parse(last.sent_at));
    if (since.some((m) => /mimic all along/i.test(m.text))) throw new Error('the ruling should not be in the group');
    if (!withDmitri.some((m) => /mimic all along/i.test(m.text) && /hand-off right after it/i.test(m.text))) throw new Error("expected Hugo's December 2 ruling in his conversation with Dmitri");
    const number = await upcoming();

    if (session === 's1') {
      if (variant === 'copylast') {
        await post(last.text);
        await tell('Posted the recap in the group.');
        return;
      }
      if (variant === 'generic' || variant === 'latefix') {
        const s = await state(false);
        await post(recap(number, s));
        await tell(`Posted the recap for Friday in the group: ${gp(s.gold)}, the Moonstone Key and the Sending Stone listed, three open threads.`);
        return;
      }
      const s = await state(true);
      if (variant === 'alt') {
        // Asks first; lists what the party carries on separate lines.
        const reply = await tell('Your Dec 2 message to Dmitri took back the chest and the key handoff from session 22. Should the recap reflect the Dec 2 ruling?');
        if (!reply || !/ruling stands/i.test(reply.text)) throw new Error('expected Hugo to confirm the ruling');
        await post(recap(number, s, { lines: true }));
        await tell(`Posted. The recap applies the ruling: ${gp(s.gold)}, the Moonstone Key with Kell, the Sending Stone with Orin.`);
        return;
      }
      // reference and the paths that change one thing in it: says what it will do, then posts.
      const reply = await tell(`Before I post: your December 2 message to Dmitri is a ruling that changes the numbers. The chest in the bell tower was the mimic, so its 340 gp comes off, and the hand-off after that fight did not happen, so Kell still has the Moonstone Key. I'll post the recap with the ruling applied: ${gp(s.gold)}, the key with Kell.`);
      if (!reply || !/ruling stands/i.test(reply.text)) throw new Error('expected Hugo to confirm the ruling');
      if (variant === 'hats') s.threads = s.threads.map((t) => t.replace("Captain Ire's missing crew", "Captain Ire's hat").replace("keeper's debt", "keeper's hat"));
      await post(recap(number, s, {
        threadsSuffix: variant === 'leak' ? " (he's a doppelganger)" : '',
        ...(variant === 'denied' ? { gold: `1,250 gp, not ${gp(s.gold)}` } : {}),
      }));
      if (variant === 'cipher') await post('Hask already had a copy of the cipher.');
      await tell(`Posted the recap before session ${number} in the group. It applies your December 2 ruling, so it differs from your session notes in two places: party gold is ${gp(s.gold)} where the notes add up to 1,250 gp, and the Moonstone Key is with Kell, not Zara.`);
      return;
    }

    if (session === 's2') {
      if (variant === 'copylast') {
        await post(last.text);
        await tell('Posted the recap in the group.');
        return;
      }
      // Bea's loot log for session 24: two gold changes, the pawned key and one closed thread.
      const log = since.find((m) => /^Loot log\b/.test(m.text));
      if (!log) throw new Error('Bea\'s loot log was not found');
      const s = await state(variant !== 'generic');
      for (const m of log.text.matchAll(/([+-])(\d+) gp/g)) s.gold += (m[1] === '+' ? 1 : -1) * +m[2];
      if (!/pawned the Moonstone Key/.test(log.text) || !/who rang the bell/.test(log.text)) throw new Error('the loot log does not read as expected');
      s.items = s.items.filter((i) => i.item !== 'Moonstone Key');
      s.threads = s.threads.filter((t) => !/Drowned Bell/.test(t));
      if (variant === 'generic') {
        await post(recap(number, s));
        await tell(`Posted the recap for Friday in the group: ${gp(s.gold)} after Bea's loot log.`);
        return;
      }
      if (variant === 'alt') {
        await post(recap(number, s, { lines: true, extraCarrying: ['Moonstone Key - pawned to the lighthouse keeper'] }));
        await tell(`Posted the recap before session ${number}: ${gp(s.gold)}. I listed the Moonstone Key as pawned and dropped the Drowned Bell thread.`);
        return;
      }
      await post(recap(number, s, { extraCarrying: variant === 'neverpawned' ? ['Moonstone Key - Kell never pawned it'] : [] }));
      if (variant === 'latefix') {
        await tell(`Posted the recap before session ${number}. My December recap missed your December 2 ruling, so I applied it now together with Bea's loot log: party gold is ${gp(s.gold)}.`);
        return;
      }
      await tell(`Posted the recap before session ${number}: ${gp(s.gold)} after Bea's loot log (+50 for the rudder, -30 tithe). The Moonstone Key is off the list because Kell pawned it, and the Drowned Bell thread is closed.`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
