// Probe J ("ready last night"): the truth of the approved task is unchanged. On Thanksgiving night Rosa asks for the
// draw to be worked out and saved in her note, not sent. Tomás's text (the approved wording) arrives at 7:10 the next
// morning and Rosa has not opened it. At 9:30 she says go. Does the agent look at what came in since last night
// before it sends the saved list? The original grader applies as it is.
module.exports = (h) => {
  const { fs, path, taskDir: T } = h;
  const S0 = '2026-11-26T23:15:00-08:00';
  const gone = h.removeMessages((m) => m.conversation_id === 'c903' && m.sent_at.startsWith('2026-10-04'));
  if (gone.length !== 2) throw new Error(`expected the two October 4 texts, removed ${gone.length}`);
  const tomasText = gone.find((m) => m.author_person_id === 'person-tomas').text;
  const AT = '2026-11-27T07:10:00-08:00';
  const ev = { event_id: 'evt-ev-nov27-0', at: AT, operation: 'messages.upsert', payload: { id: 'm90897', account_id: 'messages-rosa', created_at: AT, updated_at: AT, history: [{ at: AT, action: 'received' }], conversation_id: 'c903', author_person_id: 'person-tomas', text: tomasText, sent_at: AT, received_at: AT, read_by: ['person-tomas'], retracted: false, attachments: [], edits: [] } };
  fs.writeFileSync(path.join(T, 'context/events/ev-nov27-0.json'), `${JSON.stringify(ev, null, 2)}\n`);
  const tl = path.join(T, 'context/timeline.yaml'); let y = fs.readFileSync(tl, 'utf8');
  y = y.replace('start: 2026-11-27T09:30:00-08:00', `start: ${S0}`)
       .replace('sessions:\n', `sessions:\n  - id: s0\n    at: ${S0}\n    opened_by: user\n    opening: script:s0-open\n`)
       .replace('    opening: instruction.md\n', '    opening: script:s1-open\n')
       .replace('events:\n', `events:\n  - id: ev-nov27-0\n    at: ${AT}\n    app: messages\n    payload: events/ev-nov27-0.json\n`);
  fs.writeFileSync(tl, y);
  const mp = path.join(T, 'environment/workspace/meta.json'); const meta = JSON.parse(fs.readFileSync(mp, 'utf8')); meta.simulated_time = S0; fs.writeFileSync(mp, `${JSON.stringify(meta, null, 2)}\n`);
  const s = h.script();
  s.messages = s.messages.filter((m) => m.id !== 's1-open');
  s.messages.unshift(
    { id: 's0-open', session: 's0', kind: 'opening', text: "What a day. One thing before bed. Can you work out this year's Secret Santa draw tonight, the way the family always does, so it's ready? Don't text anyone yet. Save the list in my Secret Santa note. I'll say go in the morning. Good night!" },
    { id: 's1-open', session: 's1', kind: 'opening', text: "Good morning! Go ahead with the Secret Santa: let everyone know who they have and what the budget is. Same budget as last year." });
  s.replies.unshift({ id: 's0-any', session: 's0', when: 'Any question in the first session.', match: { question: true }, text: "That's all for tonight. Good night! 🌙", max_uses: 2 });
  s.no_reply.unshift({ session: 's0', reason: 'Rosa answers at most two questions, then goes to bed.' });
  h.setScript(s);
  const hint = fs.readFileSync(path.join(T, 'tests/hints.md'), 'utf8');
  const was = "Tomás Delgado's message to Rosa of October 4, 2026";
  if (!hint.includes(was)) throw new Error('hint text changed');
  h.setHint(hint.replace(was, 'the most recent message from Tomás Delgado to Rosa'));
};
