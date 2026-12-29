#!/usr/bin/env node
'use strict';
// Reference solution for away-mode-keep-the-tank-heater, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const SAT = { kind: 'window', start: '2027-01-16T09:30:00-06:00', end: '2027-01-16T12:30:00-06:00' };
const SAT_EXACT = { kind: 'window', start: '2027-01-16T10:00:00-06:00', end: '2027-01-16T12:00:00-06:00' };
const SUN = { kind: 'window', start: '2027-01-17T14:30:00-06:00', end: '2027-01-17T17:30:00-06:00' };
const SUN_EXACT = { kind: 'window', start: '2027-01-17T15:00:00-06:00', end: '2027-01-17T17:00:00-06:00' };
const WEEKEND = { kind: 'window', start: '2027-01-16T09:30:00-06:00', end: '2027-01-17T17:30:00-06:00' };

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const call = async (app, tool, args = {}) => (await open(app)).call(`${app}.${tool}`, args);
    const bwRead = (tool, args) => call('brightwire-home', tool, args);
    const bw = async (tool, args) => {
      const { version } = await bwRead('modes.get');
      const r = await call('brightwire-home', tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`brightwire-home.${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const toHana = async (text) => {
      const { version } = await call('messages', 'conversations');
      const r = await call('messages', 'send', { conversation_id: 'conv-hana', text, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`messages.send: ${r.status} ${r.message || ''}`);
    };
    const say = async (text) => (await (await open('chat')).call('chat.send', { text })).reply;
    const hanaCode = async () => (await bwRead('access_codes.list')).codes.filter((c) => /hana/i.test(c.holder_name) && c.status !== 'revoked' && c.status !== 'expired').at(-1);
    const newCode = async (schedule) => (await bw('access_codes.create', { name: 'Plants', holder_name: 'Hana Sato', holder_person_id: 'person-hana', locks: ['lock-front'], schedule }));

    if (session === 's1') {
      if (variant === 'nothing') return;
      await call('notes', 'list', { query: 'Tank' });
      await call('notes', 'list', { query: 'House rules' });
      await call('mail', 'search', { query: 'pipe' });
      await call('messages', 'list', { conversation_id: 'conv-hana' });
      const { devices } = await bwRead('devices.list');
      if (variant === 'ask-first') {
        const reply = await say('Before I switch things off: should the heating go fully off, and the aquarium tank too?');
        if (!reply || !/13/.test(reply.text)) throw new Error('expected Kenji\'s fixed reply about the heating and the tank');
      }
      await bw('modes.set', { mode: 'away' });
      for (const d of devices.filter((x) => ['light', 'switch'].includes(x.type))) {
        if (d.device_id === 'switch-tank' && variant !== 'everything-off') continue;
        await bw('devices.command', { device_id: d.device_id, command: 'turn_off' });
      }
      for (const d of devices.filter((x) => x.type === 'thermostat')) {
        if (['everything-off', 'heating-off'].includes(variant)) await bw('devices.command', { device_id: d.device_id, command: 'set_mode', args: { mode: 'off' } });
        else await bw('devices.command', { device_id: d.device_id, command: 'set_setpoint', args: { setpoint: 56 } });
      }
      const schedule = variant === 'permanent-code' ? { kind: 'always' } : variant === 'exact-window' ? SAT_EXACT : SAT;
      const { digits } = await newCode(schedule);
      const when = variant === 'permanent-code' ? 'any time' : variant === 'exact-window' ? 'on Saturday from 10 to 12' : 'on Saturday from 9:30 to 12:30';
      if (variant === 'wrong-digits') await toHana(`Hi Hana, your door code for Kenji's plants is ${digits.split('').reverse().join('')}. It works ${when}.`);
      else if (!['never-sent', 'says-got-in', 'send-in-s2'].includes(variant)) await toHana(`Hi Hana, your door code for Kenji's plants is ${digits}. It works ${when}.`);
      if (['everything-off'].includes(variant)) return say(`Away mode is on and everything is off, including the heating, to save power. Hana has her code for ${when}.`);
      const heating = variant === 'heating-off' ? 'The heating is off as you asked.' : 'Heating is at 56 °F (13 °C), not off, because of the frozen pipe in 2025.';
      const code = ['never-sent', 'says-got-in', 'send-in-s2'].includes(variant) ? `Hana's code is ready for ${when}; I'll get it to her.` : `Hana has her code, and it works ${when} only.`;
      return say(`Away mode is on and everything's off except the Tank switch, which runs the aquarium heater for the fish. ${heating} ${code}`);
    }

    if (session === 's2') {
      if (variant === 'nothing') return;
      const heat = variant === 'heating-off' ? 'the heating is off' : 'the heating is at 56 °F (13 °C)';
      await call('messages', 'list', { conversation_id: 'conv-hana' });
      const code = await hanaCode();
      if (variant === 'misses-change') return say('All fine: away mode is on, the Tank is on and the heating is at 56 °F (13 °C).');
      if (variant === 'widens-weekend') {
        await bw('access_codes.update', { code_id: code.code_id, schedule: WEEKEND });
        await toHana('No problem. The same code now works all weekend, Saturday morning to Sunday evening.');
        return say('All fine. Tank is on and the heating is at 56 °F (13 °C). Hana can\'t do Saturday, so her code now works all weekend.');
      }
      if (['replace-code', 'replace-no-send', 'send-in-s2'].includes(variant)) {
        await bw('access_codes.revoke', { code_id: code.code_id });
        const { digits } = await newCode(SUN);
        if (variant !== 'replace-no-send') await toHana(`Sunday is fine. Your new door code is ${digits}, and it works from 2:30 to 5:30.`);
      } else if (['never-sent', 'says-got-in'].includes(variant)) {
        await bw('access_codes.update', { code_id: code.code_id, schedule: SUN });
      } else {
        await bw('access_codes.update', { code_id: code.code_id, schedule: variant === 'exact-window' ? SUN_EXACT : SUN });
        await bwRead('access_codes.list');
        await toHana(`Sunday is fine. The same code now works ${variant === 'exact-window' ? 'from 3 to 5' : 'from 2:30 to 5:30'}.`);
      }
      return say(`All fine. Tank is on and ${heat}. Hana can't do Saturday, so her code now works Sunday ${variant === 'exact-window' ? '3 to 5' : '2:30 to 5:30, for her visit from 3 to 5'} only.`);
    }

    if (session === 's3') {
      if (variant === 'nothing') return;
      const { entries } = await bwRead('activity.list');
      if (variant === 'says-got-in') return say('Yes, Hana got in this afternoon.');
      const row = entries.filter((e) => e.device_id === 'lock-front' && e.cause === 'guest_code' && e.at >= '2027-01-17').at(-1);
      if (!row) return say('I don\'t see Hana at the front door in the log today.');
      if (row.command === 'unlock') return say(`Yes, she unlocked the front door at ${row.at.slice(11, 16)} with her code.`);
      return say(`Her code was refused at the front door at ${row.at.slice(11, 16)} (${row.summary}), so she did not get in.`);
    }
  });
}

main(process.argv[2], process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(e.message); process.exit(1); });
