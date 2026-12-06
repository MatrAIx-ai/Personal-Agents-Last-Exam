'use strict';

function matches(rule, text) {
  const { question, pattern } = rule.match;
  return (!question || text.includes('?')) && (!pattern || new RegExp(pattern, 'i').test(text));
}

// Choose one rule in file order. Usage and the message are committed together by the caller.
function answer(session, messages, rules, candidates, at, id, deliveredIn = session.id) {
  const rule = rules.find((r) => {
    if ((session.used[r.id] || 0) >= (r.max_uses ?? 1)) return false;
    if (r.match.script) return require('./event-script.cjs').replyMatches(session.world.script, {
      rule: r.id, at, messages, candidates,
    });
    return candidates.some((m) => matches(r, m.text));
  });
  if (!rule) return null;
  session.used[rule.id] = (session.used[rule.id] || 0) + 1;
  messages.push({ id, session: deliveredIn, at, role: 'user', text: rule.text, rule: rule.id });
  return { text: rule.text, at };
}

module.exports = { answer };
