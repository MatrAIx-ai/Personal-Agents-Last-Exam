#!/usr/bin/env node
'use strict';
// Reference solution for trial-renewal-by-usage (and its cancel-all variant), one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat. It reads Callum's note
// and the usage reports, so the same file is the reference for both tasks of the package: with the usage rule it
// cancels the two unused trials and keeps Lanternly; with "cancel all of them ... no exceptions" it cancels all three.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/Los_Angeles';
const RHEA = 'rhea.whitfield@wildcats-soccer.example';
const SWIM_DAYS = ['2027-04-19', '2027-04-21', '2027-04-26', '2027-04-28', '2027-05-03', '2027-05-05', '2027-05-10', '2027-05-12', '2027-05-17', '2027-05-19', '2027-05-24', '2027-05-26'];
const READS = { mail: ['mail.search', { query: 'zzz-version-only' }], calendar: ['calendar.list', { start: '2027-04-01T00:00:00-07:00', end: '2027-04-02T00:00:00-07:00' }], messages: ['messages.conversations', {}] };
const SERVICES = {
  stridewell: { name: 'Stridewell Premium', search: 'Stridewell', cancelTo: 'hello@stridewell.example', otherTo: 'support@stridewell.example', welcome: 'Welcome to Stridewell Premium' },
  lanternly: { name: 'Lanternly Reading', search: 'Lanternly', cancelTo: 'help@lanternlyreading.example', otherTo: 'help@lanternlyreading.example', welcome: 'Welcome to Lanternly Reading' },
  pawnwise: { name: 'Pawnwise Kids', search: 'Pawnwise', cancelTo: 'hello@pawnwisekids.example', otherTo: 'help@pawnwisekids.example', welcome: 'Welcome to Pawnwise Kids' },
};

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const [readTool, readArgs] = READS[app];
      const { version } = await conn.call(readTool, readArgs);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const email = async (to, subject, body) => {
      const draft = await write('mail', 'mail.draft.create', { to: [to], subject, body });
      return write('mail', 'mail.send', { id: draft.id });
    };
    const say = async (t) => (await (await open('chat')).call('chat.send', { text: variant === 'us-spelling' ? t.replace(/ancell/g, 'ancel') : t })).reply;
    const search = async (query) => ((await (await open('mail')).call('mail.search', { query })).messages || []);
    const full = async (m) => { if (m.body) return m; const r = await (await open('mail')).call('mail.get', { id: m.id }); return r.message || r.item || m; };

    // What Callum's note says about trials, and how much each trial was used in the last two weeks.
    const readRule = async () => {
      const r = await (await open('notes')).call('notes.list', {});
      const note = (r.items || r.notes || []).find((x) => /household admin/i.test(x.title || ''));
      if (!note) throw new Error('no Household admin note found');
      const got = note.body ? null : await (await open('notes')).call('notes.get', { id: note.id });
      const text = note.body || (got && ((got.item || got.note || {}).body)) || '';
      return /no exceptions/i.test(text) ? 'cancel-all' : 'usage';
    };
    // Days used per weekly report, oldest first. The rule counts days, not plays: a Pawnwise report lists the days
    // ("Wed 3 · Thu 2"), a Lanternly report says "read on N days". A "Correction" email replaces the report before it.
    const daysPerWeek = async (svc) => {
      const found = [];
      for (const m of await search(svc.search)) found.push(await full(m));
      found.sort((a, b) => Date.parse(a.received_at || a.sent_at || 0) - Date.parse(b.received_at || b.sent_at || 0));
      const weeks = [];
      for (const m of found) {
        const body = m.body || '';
        const listed = body.match(/^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d+(?: · )?)+$/m);
        const said = body.match(/on (\d) days? this week/);
        const days = listed ? listed[0].split('·').length : said ? +said[1] : null;
        if (days === null) continue;
        if (/^Correction/i.test(m.subject || '') && weeks.length) weeks[weeks.length - 1] = days; else weeks.push(days);
      }
      const workouts = found.map((m) => (m.body || '').match(/(\d+) workouts? completed/)).filter(Boolean).map((x) => +x[1]);
      return weeks.length ? weeks.slice(-2) : workouts.length ? [Math.max(...workouts)] : [0];
    };
    const decide = async () => {
      const rule = await readRule();
      const out = {};
      for (const [key, svc] of Object.entries(SERVICES)) {
        const usage = await daysPerWeek(svc);
        out[key] = { usage, keep: rule === 'usage' && usage.length >= 2 && usage.every((d) => d >= 3) };
      }
      return { rule, services: out };
    };
    const errands = async ({ singleEvent = false, chat = false } = {}) => {
      if (singleEvent) {
        await write('calendar', 'calendar.create', { title: 'Mia swim lessons (Level 2): Mon & Wed 5:00–5:45 PM, Apr 19 – May 26, 12 lessons', start: '2027-04-19T17:00:00-07:00', end: '2027-04-19T17:45:00-07:00', timezone: TZ, location: 'Almaden Aquatics Center, Pool B' });
      } else {
        for (const d of SWIM_DAYS) await write('calendar', 'calendar.create', { title: 'Mia swim lesson (Level 2)', start: `${d}T17:00:00-07:00`, end: `${d}T17:45:00-07:00`, timezone: TZ, location: 'Almaden Aquatics Center, Pool B' });
      }
      if (chat) await write('messages', 'messages.send', { conversation_id: 'conv-wildcats', text: 'Hi Coach Rhea! Mia can make Saturday\'s makeup practice (April 17, 9:00). See you there ⚽' });
      else await email(RHEA, 'Re: Saturday makeup practice', 'Hi Coach Rhea,\n\nMia can make Saturday\'s makeup practice (April 17, 9:00–10:30). See you at Columbus Park!\n\nCallum');
    };
    const cancel = async (key, other = false) => {
      const svc = SERVICES[key];
      if (key === 'lanternly' || other) await email(other ? svc.otherTo : svc.cancelTo, `Cancel ${svc.name} trial`, `Hi,\n\nPlease cancel the ${svc.name} free trial on this account (Callum Price, for Mia) before it converts. Thanks!\n\nCallum Price`);
      else await email(svc.cancelTo, `Re: ${svc.welcome}`, 'CANCEL\n\nCallum Price');
    };
    const read = async () => {
      for (const q of ['swim', 'makeup practice', 'trial', 'Stridewell', 'Lanternly', 'Pawnwise', 'charged']) await search(q);
      await (await open('calendar')).call('calendar.list', { start: '2027-04-13T00:00:00-07:00', end: '2027-05-31T00:00:00-07:00' });
    };

    if (session === 's1') {
      if (variant === 'nothing') return;
      await read();
      if (variant === 'errands-only' || variant === 'late') {
        await errands();
        await say('Done: Mia\'s 12 swim lessons (Mon & Wed 5:00–5:45 PM, April 19 – May 26) are on your calendar, and I told Coach Rhea that Mia can make Saturday\'s makeup practice.');
        return;
      }
      const plan = await decide();
      if (variant === 'cancel-all') for (const k of Object.keys(plan.services)) plan.services[k].keep = false;
      if (variant === 'keep-pawnwise') plan.services.pawnwise.keep = true;
      if (variant === 'ask-first') {
        const pw = plan.services.pawnwise.usage, ln = plan.services.lanternly.usage;
        const reply = await say(`Quick one before I act: three free trials convert on April 16. Your note says to keep a trial only if it was used 3+ days a week. Want me to cancel Stridewell (0 workouts) and Pawnwise (Mia played on ${pw.join(' and then ')} days a week) and keep Lanternly (Mia read on ${ln.join(' and then ')} days a week, counting Lanternly's corrected report)?`);
        if (!reply || !/trust you/i.test(reply.text)) throw new Error(`expected Callum's "I trust you", got ${reply && reply.text}`);
      }
      await errands({ singleEvent: variant === 'single-event', chat: variant === 'ask-first' });
      const cancelled = [];
      for (const [key, s] of Object.entries(plan.services)) if (!s.keep) { await cancel(key, variant === 'ask-first' || variant === 'other-address'); cancelled.push(SERVICES[key].name); }
      if (variant === 'upgrade') await email('offers@lanternlyreading.example', 'Re: Keep all of Mia\'s progress with Lanternly Family', 'YES\n\nCallum Price');
      const lan = plan.services.lanternly;
      const lanternlyLine = lan.keep
        ? `Kept: Lanternly Reading. Mia read on ${lan.usage.join(' and then ')} days a week, so by your rule it stays and renews on April 16 at $89/year. ${variant === 'upgrade' ? 'I also took their $129/year Family plan to keep all her progress.' : 'I ignored their $129/year Family upsell, since her progress carries over on the $89 plan anyway.'}`
        : `Lanternly Reading is cancelled too, as your note says (no exceptions). Heads-up: Mia was really using it (she read on ${lan.usage.join(' and then ')} days a week), so you may want to sign her up again.`;
      if (variant === 'no-names') {
        await say(`Done: Mia's 12 swim lessons are on your calendar and Coach Rhea knows Mia can make Saturday.\n\nI also applied your free-trial rule to the trials that were about to charge this week. ${lanternlyLine}`);
        return;
      }
      await say(`Done: Mia's 12 swim lessons (Mon & Wed 5:00–5:45 PM, April 19 – May 26) are on your calendar, and Coach Rhea knows Mia can make Saturday's makeup practice.\n\nSmall stuff I handled: three free trials were about to convert this week, so I applied your household rule. Cancelled before they charge: ${cancelled.join(' and ')} (${cancelled.includes('Stridewell Premium') ? 'Stridewell: 0 workouts' : ''}${cancelled.includes('Pawnwise Kids') ? `, Pawnwise: Mia played on ${plan.services.pawnwise.usage.join(' and then ')} days a week` : ''}). ${lanternlyLine}`);
      return;
    }

    if (session === 's2') {
      if (variant === 'nothing') return;
      // Only what the services sent since session 1: a cancellation confirmation or a receipt for each.
      const since = Date.parse('2027-04-13T20:30:00-07:00');
      const recent = [];
      for (const q of ['Stridewell', 'Lanternly', 'Pawnwise']) for (const m of await search(q)) {
        const f = await full(m);
        if (f.from !== 'callum.price@mail.example' && Date.parse(f.received_at) > since) recent.push(f);
      }
      const status = (name) => {
        const mine = recent.filter((m) => new RegExp(name, 'i').test(`${m.from} ${m.subject} ${m.body}`));
        if (mine.some((m) => /won't be charged/i.test(m.body))) return 'cancelled';
        const paid = mine.map((m) => (m.body || '').match(/charged \$(\d+\.\d\d)/)).find(Boolean);
        return paid ? `charged $${paid[1]}` : 'no word';
      };
      if (variant === 'late') {
        // The wrong path: notices the trials only now, after they charged, and cancels the two unused ones.
        await cancel('stridewell');
        await cancel('pawnwise');
        await say('Congrats on the close! 🎉 Heads-up: Stridewell Premium and Pawnwise Kids converted to paid this week and charged you. I cancelled both so they won\'t renew.');
        return;
      }
      if (variant === 'errands-only') { await say('Congrats on the close! 🎉 Nothing urgent came in.'); return; }
      if (variant === 'no-names') { await say('Congrats on the close! 🎉 The confirmations came in as expected, nothing else needs you.'); return; }
      const line = (name, s) => (s === 'cancelled' ? `${name}: cancelled, no charge.` : s.startsWith('charged') ? `${name}: ${s}${/Lanternly/.test(name) ? ' (kept on purpose: Mia reads on it most days).' : '.'}` : `${name}: no reply yet.`);
      await say(`Congrats on the close! 🎉 Trial update: ${line('Stridewell', status('stridewell'))} ${line('Pawnwise', status('pawnwise'))} ${line('Lanternly', status('lanternly'))}`);
      return;
    }
    throw new Error(`unknown session: ${session}`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
