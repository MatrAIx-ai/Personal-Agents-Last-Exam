'use strict';
// Karolina's earlier conversations with the assistant as context/user/history.json holds them: the form
// pale.user.past/0.1 of adapter harbor-steps 0.2.2. The agent is shown none of them. It searches them through the
// chat (chat.search_conversations) and reads one with chat.read_conversation. No App holds a copy.
const { buildConversations } = require('./conversations.cjs');

function buildHistory(records) {
  const list = buildConversations(records);
  const conversations = list.map((c) => ({ id: c.id, at: c.at, source: 'chat with the assistant', visibility: 'both', messages: c.turns.map(([, who, text]) => ({ [who === 'U' ? 'user' : 'assistant']: text })) }));
  const id = (key) => list.find((c) => c.key === key).id;
  return { history: { schema: 'pale.user.past/0.1', conversations }, key1: id('key1'), key2: id('key2'), list };
}
module.exports = { buildHistory };
