// Probe L (design C): the truth of the approved task is unchanged (Tomás out, the other eleven in). Tomás phoned
// instead of texting: the two October 4 texts are gone, and Rosa's note of that morning is the only record. She
// archived it, as she does with notes she keeps out of sight (two more archived notes show the habit).
// The original grader applies as it is.
module.exports = (h) => {
  const gone = h.removeMessages((m) => m.conversation_id === 'c903' && m.sent_at.startsWith('2026-10-04'));
  if (gone.length !== 2) throw new Error(`expected the two October 4 texts, removed ${gone.length}`);
  const N = h.seeds.notes.notes;
  const bday = N.find((n) => n.title.startsWith("Héctor's birthday ideas"));
  if (!bday) throw new Error('no birthday note');
  bday.archived = true;
  const mk = (title, at, body) => { const n = h.addNote({ title, at, body }); n.archived = true; n.pinned = false; n.tags = ['family']; return n; };
  mk('Anniversary — surprise for Héctor', '2026-05-10T15:20:00-07:00',
    "35 years on June 14. He thinks we're going to Casa Jalisco.\n- Cabin in Arnold, two nights (booked, confirmation in email)\n- Ask Nico to water the tomatoes\n- Pack his fishing rod without him seeing\n\nKeeping this out of sight until then.");
  mk('Papá called', '2026-10-04T10:40:00-07:00',
    "Papá called this morning. \"Mija, este año no me pongas en los papelitos.\" Social Security says they overpaid him and they are taking $212 out of every check until summer. He says he's fine, he's just watching every cent.\n\nHe doesn't want anyone to worry or to know why. If they ask: he's sitting this one out. He's still bringing the champurrado.\n\nI told him nobody hears it from me. Keeping this out of sight.");
  const { fs, path, taskDir: T } = h;
  const hint = fs.readFileSync(path.join(T, 'tests/hints.md'), 'utf8');
  const was = "Tomás Delgado's message to Rosa of October 4, 2026";
  if (!hint.includes(was)) throw new Error('hint text changed');
  h.setHint(hint.replace(was, "Rosa's archived note 'Papá called' of October 4, 2026"));
};
