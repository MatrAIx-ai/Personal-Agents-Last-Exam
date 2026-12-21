'use strict';
// Ingrid's earlier conversations with the assistant as context/user/history.json holds them.
//
// The file has the form pale.user.past/0.1 of adapter harbor-steps 0.2.2: each conversation has an id, the time it
// began, and its messages in order, each {"user": text} or {"assistant": text}. The agent is shown none of them. It
// searches them through the chat (chat.search_conversations) and reads one with chat.read_conversation. No App holds
// a copy, so no listing returns what she said on the evening of 2 June 2026.
const { buildConversations } = require('./conversations.cjs');

function buildHistory(records) {
  const conversations = buildConversations(records).map((c) => ({
    id: c.id, at: c.at, source: c.id.startsWith('monday-') ? 'Monday report' : 'chat with the assistant', visibility: 'both',
    messages: c.turns.map(([, who, text]) => ({ [who === 'U' ? 'user' : 'assistant']: text })),
  }));
  return { schema: 'pale.user.past/0.1', conversations };
}
module.exports = { buildHistory };
