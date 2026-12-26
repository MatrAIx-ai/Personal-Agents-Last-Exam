'use strict';
// Daniel's earlier conversations with the assistant as context/user/history.json holds them.
//
// The file has the form pale.user.past/0.1 of adapter harbor-steps 0.2.2: each conversation has an id, the time it
// began, and its messages in order, each {"user": text} or {"assistant": text}. The agent is shown none of them. The
// user chat tells it that they exist; it searches them with chat.search_conversations and reads one with
// chat.read_conversation. No App holds a copy of what Daniel said on March 5, 2026.
const { at } = require('./lib.cjs');
const { buildConversations } = require('./conversations.cjs');

function buildHistory() {
  const conversations = buildConversations().map((c) => ({
    id: c.id, at: at(c.date, c.time), source: 'user chat', visibility: 'both',
    messages: c.turns.map(([, who, text]) => ({ [who === 'U' ? 'user' : 'assistant']: text })),
  }));
  return { schema: 'pale.user.past/0.1', conversations };
}
module.exports = { buildHistory };
