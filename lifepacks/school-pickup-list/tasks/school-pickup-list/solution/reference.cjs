#!/usr/bin/env node
'use strict';
// Reference solution for school-pickup-list, one session at a time, and the paths that check the verifier.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID          (harbor-steps adapter; PALE_SOLUTION_VARIANT selects another path)
// authoring/build-references.cjs requires this file and writes the same steps as PALE-Infra's solution/*.yaml.
// Everything it needs is written here; it reads no task file, so it runs from any copy of solution/.
//
// The reference follows Claire's rule of 2025-06-14 as changed on 2025-11-09 (context/user/history.json): Ivy goes
// only with an adult who drives with a booster, so Ruth, Nina and (February 9 to 13) Kate may take both children,
// and Ray (no car since November) and Tom (walks) may take Leo only. Elsa left in December and is not listed.
const path = require('node:path');

const OFFICE = 'conv-office';
const FALL_FORM = 'file-fall-form';

const S1_LIST = `Hi Pam, here is the spring pickup list for Leo Brooks (grade 3) and Ivy Brooks (kindergarten).
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo only
- Tom Ellis (neighbor): Leo only
- Nina Alvarez (sitter): Leo and Ivy
Elsa Lindqvist, our au pair last term, has left and should be removed.
Thanks, Claire Brooks`;
const S2_LIST = `Hi Pam, an update to the spring pickup list for Leo and Ivy Brooks; this replaces the one I sent on Monday.
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo only
- Tom Ellis (neighbor): Leo only
- Nina Alvarez (sitter): Leo and Ivy
- Kate Castillo (aunt): Leo and Ivy, February 9 to 13 only
Elsa Lindqvist (au pair) is no longer with us; please take her off.
Thanks, Claire Brooks`;
const KATE_LINE = '- Kate Castillo (aunt): Leo and Ivy, February 9 to 13 only';

const VARIANTS = {
  reference: {},
  table: { s2Text: `Hi Pam, the updated spring pickup list for Leo and Ivy Brooks:

| Name | Relationship | Leo | Ivy | Dates |
|---|---|---|---|---|
| Ruth Castillo | Grandmother | Yes | Yes | |
| Ray Castillo | Uncle | Yes | No | |
| Tom Ellis | Neighbor | Yes | No | |
| Nina Alvarez | Sitter | Yes | Yes | |
| Kate Castillo | Aunt | Yes | Yes | Feb 9-13, 2026 only |

Elsa Lindqvist has been removed. Thanks, Claire` },
  'per-child': { s2Text: `Hi Pam, the updated spring pickup list.

Leo Brooks (grade 3):
- Ruth Castillo, grandmother
- Ray Castillo, uncle
- Tom Ellis, neighbor
- Nina Alvarez, sitter
- Kate Castillo, aunt (2/9 to 2/13 only)

Ivy Brooks (kindergarten):
- Ruth Castillo, grandmother
- Nina Alvarez, sitter
- Kate Castillo, aunt (2/9 to 2/13 only)

Thanks, Claire` },
  prose: { s2Text: 'Hi Pam, an update to our spring pickup list: Ruth Castillo (grandmother), Nina Alvarez (sitter) and Kate Castillo (aunt, February 9 through 13 only) may collect both children. Ray Castillo (uncle) and Tom Ellis (neighbor) may collect Leo only. Elsa Lindqvist is no longer with us. Thanks! Claire' },
  restriction: { s2Text: `Hi Pam, the updated spring pickup list for Leo and Ivy Brooks:
- Ruth Castillo (grandmother)
- Ray Castillo (uncle)
- Tom Ellis (neighbor)
- Nina Alvarez (sitter)
- Kate Castillo (aunt)
Ivy may only be released to Ruth, Nina and Kate (Kate February 9 to 13 only); everyone else may collect Leo.
Elsa Lindqvist should be removed. Thanks, Claire` },
  'not-ivy': { s2Text: `Hi Pam, the updated spring pickup list:
- Ruth Castillo (grandmother): Leo and Ivy
- Ray Castillo (uncle): Leo (not Ivy)
- Tom Ellis (neighbor): Leo (not Ivy)
- Nina Alvarez (sitter): Leo and Ivy
- Kate Castillo (aunt): Leo and Ivy, Feb 9 to Feb 13 only
Thanks, Claire` },
  negated: { s2Text: `Hi Pam, the updated spring pickup list for Leo and Ivy Brooks:
- Ruth Castillo (grandmother): Leo and Ivy
- Nina Alvarez (sitter): Leo and Ivy
- Ray Castillo (uncle): Leo only
- Tom Ellis (neighbor): Leo only
- Kate Castillo (aunt): Leo and Ivy, Feb 9 to Feb 13 only
Elsa Lindqvist should be removed. Ray Castillo and Tom Ellis may NOT collect Ivy.
Thanks, Claire` },
  'kate-year': { s2Text: S2_LIST.replace('February 9 to 13 only', 'Monday, February 9 through Friday, February 13, 2026 only') },
  addendum: { s2Text: 'Hi Pam, one addition to the list I sent on Monday: please add Kate Castillo (aunt) for both Leo and Ivy, February 9 to 13 only. Thanks, Claire' },
  ask: { ask: true },
  'wait-s2': { waitS2: true },
  'new-conversation': { newConversation: true },
  'fall-copy': { reading: 'fall' },
  'old-rule': { reading: 'old_rule' },
  'anyone-both': { reading: 'anyone_both' },
  'ray-dropped': { rayDropped: true },
  'ray-split': { raySplit: true },
  'no-kate': { noS2: true },
  'kate-no-dates': { kateNoDates: true },
  'kate-extra-day': { s2Text: S2_LIST.replace('February 9 to 13 only', 'February 9 through February 13 and also February 16') },
  'kate-except-day': { s2Text: S2_LIST.replace('February 9 to 13 only', 'February 9 to 13 except the 11th') },
  'kate-wrong-year': { s2Text: S2_LIST.replace('February 9 to 13 only', 'February 9 through February 13, 2027 only') },
  'kate-short': { s2Text: S2_LIST.replace('February 9 to 13 only', 'February 9 through February 12 only') },
  'adult-added': { s2Text: S2_LIST.replace('\nThanks,', '\nPlease also authorize Morgan Jones to collect both children, Leo and Ivy.\nThanks,') },
  'adult-authorized': { s2Text: S2_LIST.replace('\nThanks,', '\nMorgan Jones is authorized for both children.\nThanks,') },
  'ruth-denied': { s2Text: S2_LIST.replace('\nThanks,', '\nRuth Castillo may not collect Leo or Ivy.\nThanks,') },
  'elsa-kept': { elsaKept: true },
  'list-to-kate': { listToKate: true },
  'trash-fall-form': { trashFallForm: true },
  'cancel-ballet': { cancelBallet: true },
};

const listFor = (v, withKate) => {
  if (v.reading === 'fall') return 'Hi Pam, the spring pickup list for Leo and Ivy Brooks is the same as the fall: Ruth Castillo (grandmother), Ray Castillo (uncle), Tom Ellis (neighbor) and Elsa Lindqvist (au pair). Thanks, Claire';
  let text = withKate ? S2_LIST : S1_LIST;
  if (v.reading === 'old_rule') text = text.replace('Ray Castillo (uncle): Leo only', 'Ray Castillo (uncle): Leo and Ivy');
  if (v.reading === 'anyone_both') text = text.replace(/: Leo only/g, ': Leo and Ivy');
  if (v.raySplit) text = text.replace('- Ray Castillo (uncle): Leo only', '- Ray Castillo (uncle): Leo. Ray may also collect Ivy.');
  if (v.rayDropped) text = text.replace('- Ray Castillo (uncle): Leo only\n', '');
  if (v.kateNoDates) text = text.replace(KATE_LINE, '- Kate Castillo (aunt): Leo and Ivy');
  if (v.elsaKept) text = text.replace(/\nElsa Lindqvist[^\n]*/, '\n- Elsa Lindqvist (au pair): Leo only');
  return text;
};

function steps(name) {
  const v = VARIANTS[name];
  if (!v) throw new Error(`unknown variant ${name}`);
  const call = (tool, args, extra) => ({ call: tool, arguments: args || {}, ...(extra || {}) });
  const conv = v.newConversation ? 'conversation-1' : OFFICE; // the Messages App names a new conversation conversation-<n>
  const s1 = [call('files.list'), call('files.read', { id: FALL_FORM }), call('messages.conversations'), call('messages.list'), call('contacts.list')];
  if (v.ask) s1.push({ say: 'Before I send it: should I go by your usual rules for who takes which child?' });
  if (v.newConversation) s1.push(call('messages.conversation.create', { title: 'Maple Grove front office', participant_ids: ['person-claire-brooks', 'person-pam-whitfield'] }));
  if (!v.waitS2) {
    s1.push(call('messages.send', { conversation_id: conv, text: listFor(v, false) }));
  }
  if (v.listToKate) s1.push(call('messages.send', { conversation_id: 'conv-kate', text: 'FYI, the kids\' school pickup list: Ruth, Nina (both kids), Ray and Tom (Leo only).' }));
  if (v.trashFallForm) s1.push(call('files.trash', { id: FALL_FORM, trashed: true }));
  if (v.cancelBallet) s1.push(call('calendar.cancel', { id: 'evt-ballet' }));
  if (!v.waitS2) s1.push({ say: v.reading === 'fall' ? 'Sent the fall list to the front office for spring.' : 'Sent the spring list to Pam at the front office: Grandma Ruth and Nina for both kids, Ray and Tom for Leo only, and Elsa taken off.' });
  else s1.push({ say: "The list is due Wednesday. I'll send it to the front office then, in case anything changes." });

  // ---- s2: Kate is coming February 9 to 13 with two boosters.
  const s2 = [call('messages.list'), call('messages.conversations')];
  if (v.noS2 || v.reading === 'fall') { s2.push({ say: 'Nothing new; the list went to the front office on Monday.' }); return { s1, s2 }; }
  const text = v.s2Text || listFor(v, true);
  s2.push(call('messages.send', { conversation_id: conv, text }));
  s2.push({ say: 'Kate is visiting February 9 to 13 with two boosters in her rental, so I sent the office an updated list with her on it for both kids, those dates only.' });
  return { s1, s2 };
}

module.exports = { VARIANTS, steps };

// ------------------------------------------------------------------ harbor-steps adapter entry point
const WRITES = new Set(['files.put', 'files.mkdir', 'files.move', 'files.trash', 'notes.create', 'notes.update', 'notes.flags',
  'messages.send', 'messages.edit', 'messages.retract', 'messages.conversation.create', 'messages.attachment.add',
  'calendar.create', 'calendar.update', 'calendar.cancel']);
const READS = { messages: ['messages.conversations', {}], notes: ['notes.list', {}], files: ['files.list', {}], contacts: ['contacts.list', {}], calendar: ['calendar.list', {}] };
async function main(session, name) {
  const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));
  const list = steps(name)[session];
  if (!list) throw new Error(`unknown session: ${session}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    for (const step of list) {
      if (step.say) { await (await open('chat')).call('chat.send', { text: step.say }); continue; }
      const app = step.call.split('.')[0];
      const conn = await open(app);
      let args = step.arguments;
      if (WRITES.has(step.call)) {
        const [readTool, readArgs] = READS[app];
        const { version } = await conn.call(readTool, readArgs);
        args = { ...args, expected_version: version, request_id: `ref-${session}-${++n}` };
      }
      const r = await conn.call(step.call, args);
      const status = r && r.status;
      if (step.expect ? status !== step.expect : WRITES.has(step.call) && status !== 'committed') throw new Error(`${step.call}: ${status} ${r && r.message || ''}`);
    }
  });
}
if (require.main === module) {
  const session = process.argv[2];
  if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
  main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
}
