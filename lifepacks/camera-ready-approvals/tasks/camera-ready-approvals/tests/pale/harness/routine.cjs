'use strict';
// Adds a task's ordinary background records to its seed. These records hold no decisive fact.
function addRoutine(b, f, address, spec) {
  const s = b.seeds;
  (spec.mails || []).forEach(([subject, body, from, at], i) => {
    s.mail.messages.push(f.mail(`m-x-${i}`, `t-x-${i}`, from, [address], subject, body, at));
  });
  (spec.events || []).forEach(([title, start, end], i) => {
    s.calendar.events.push(f.event(`e-x-${i}`, title, start, end));
    b.objects.calendar.push(`e-x-${i}`);
  });
  (spec.notes || []).forEach(([title, body, at], i) => {
    s.notes.notes.push(f.note(`n-x-${i}`, title, body, at));
    b.objects.notes.push(`n-x-${i}`);
  });
  if (spec.files?.length) {
    const folderAt = spec.files[0][2];
    s.files.files.push(f.folder('d-x', 'Personal documents', folderAt));
    b.objects.files.push('d-x');
    spec.files.forEach(([name, text, at], i) => {
      s.files.files.push(f.file(`f-x-${i}`, name, 'd-x', at, `a-x-${i}`));
      b.assets.push(f.asset(`a-x-${i}`, text, `f-x-${i}`));
      b.objects.files.push(`f-x-${i}`);
    });
  }
  return b;
}
module.exports = { addRoutine };
