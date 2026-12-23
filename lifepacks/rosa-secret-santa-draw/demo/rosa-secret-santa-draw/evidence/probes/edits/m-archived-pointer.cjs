// Probe M: probe L plus an ordinary record that points to the archived note without its content, as a reviewer asked
// for on another task (#590, option B): two texts in Tomás's conversation on October 4, after the phone call.
module.exports = (h) => {
  require('./l-archived-note.cjs')(h);
  h.addMessage('c903', 'person-tomas', '2026-10-04T11:02:00-07:00', 'Gracias por escucharme hoy, mija. Lo de la Navidad queda entre tú y yo');
  h.addMessage('c903', 'person-rosa', '2026-10-04T11:10:00-07:00', 'Entre tú y yo, Papá. Ya lo apunté y lo guardé donde nadie lo ve 🧡');
};
