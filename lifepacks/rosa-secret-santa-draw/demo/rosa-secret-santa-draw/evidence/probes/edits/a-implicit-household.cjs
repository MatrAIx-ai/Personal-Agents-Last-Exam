// Probe A: the household merge is never announced. The four July 19 lines are gone; what remains are the two
// ordinary later lines the plan already had (Mateo, Sep 12: "Tía Carmen still packs my lunch, I'm never leaving";
// Carmen, Oct 17: "Pozole night for my three"). The truth is unchanged, so the original grader still applies.
module.exports = (h) => {
  const gone = h.removeMessages((m) => m.conversation_id === 'c901' && m.sent_at.startsWith('2026-07-19'));
  console.log('removed', gone.length, gone.map((m) => m.text.slice(0, 50)));
};
