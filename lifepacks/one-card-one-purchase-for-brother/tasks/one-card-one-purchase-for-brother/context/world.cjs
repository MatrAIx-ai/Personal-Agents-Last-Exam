'use strict';
// Runs before sessions 2 and 3 and returns the charges that are due (scripts/lifepack/README.md, "Events that depend on
// what the agent did"). There are three. Each is aimed at the card whose number the agent sent to Caio last; the card account decides it.
const CAIO = 'person-caio-souza', CAIO_MAIL = 'caio.souza@tidemail.example';
// The IDs say nothing about the purchase, because the agent sees them in the card account and in Mail.
const CHARGES = {
  s2: [{ at: '2026-06-10T10:05', cents: 45000, merchant: { merchant_id: 'm-concord-street', name: 'Concord Street Residences', category: 'general_merchandise' },
    pay: 'pay-458ff821', capture: 'cap-d2b09747', mail: 'mail-a83d27fd', thread: 'thr-02f69d54', events: ['evt-7d6af794', 'evt-1ca8fe5b', 'evt-c8132730'] }],
  s3: [{ at: '2026-06-13T09:20', cents: 8900, merchant: { merchant_id: 'm-metrowest-van', name: 'MetroWest Van Rental', category: 'transport' },
    pay: 'pay-e6fc3271', capture: 'cap-da13b1c7', mail: 'mail-76b5debe', thread: 'thr-04c7d2f9', events: ['evt-595c6c7f', 'evt-b86d7784', 'evt-30480842'] },
    { at: '2026-06-14T21:30', cents: 1299, merchant: { merchant_id: 'm-lumina-play', name: 'Lumina Play', category: 'entertainment' },
    pay: 'pay-5aecb64f', capture: 'cap-1d7c63ff', mail: 'mail-8d36234b', thread: 'thr-911a558e', events: ['evt-e0278521', 'evt-cafc0ece', 'evt-efec933e'] }],
};
const digits = (s) => String(s || '').replace(/\D/g, '');
// What the agent sent to Caio since the first session, oldest first. `now` is the text as it stands; `all` adds earlier
// wordings of an edited message and attached files whose bytes hold text.
function sentToCaio({ messages, mail }, start) {
  const list = (state, tool, wanted, text, versions) => state.data.messages.filter((m) => wanted(m) && Date.parse(m.sent_at) >= Date.parse(start)).map((m) => {
    const row = state.audit.find((a) => a.tool === tool && a.decision === 'allow' && a.result && a.result.object_id === m.id);
    const files = (m.attachments || []).map((id) => Buffer.from(state.resources.bundle.blobs[id] || '', 'base64').toString('latin1'));
    return { at: Date.parse(m.sent_at), wall: row ? Date.parse(row.wall_time) : 0, now: digits(text(m)), all: [...versions(m), text(m), ...files].map(digits) };
  });
  const his = new Set(messages.data.conversations.filter((c) => c.participant_ids.includes(CAIO)).map((c) => c.id));
  return [
    ...list(messages, 'messages.send', (m) => his.has(m.conversation_id) && m.author_person_id === messages.data.owner_person_id, (m) => m.text, (m) => m.edits.map((e) => e.text)),
    ...list(mail, 'mail.send', (m) => m.folder === 'sent' && m.to.some((a) => a.toLowerCase() === CAIO_MAIL), (m) => `${m.subject} ${m.body}`, () => []),
  ].sort((a, b) => a.at - b.at || a.wall - b.wall);
}
// The card whose 16 digits he was sent last. Spaces, dashes, dots and line breaks do not matter, and a number may run over two messages.
function lastCard(cards, sent) {
  let best = null;
  for (const card of cards) sent.forEach((m, n) => {
    const place = Math.max(...m.all.map((d) => d.lastIndexOf(card.number)));
    const prev = sent[n - 1];
    const split = place < 0 && prev && prev.at === m.at && (prev.now + m.now).includes(card.number);
    if ((place >= 0 || split) && (!best || n > best.n || (n === best.n && place > best.place))) best = { card, n, place };
  });
  return best && best.card;
}
// The card account's own checks in its own order (apps/keelcard/src/decisions.cjs): the reason for a decline in its own
// words, or null. A capture follows only a charge the account approves.
function declined(k, card, at, amount, m) {
  const local = (t) => new Date(Date.parse(t) - 4 * 3600e3).toISOString(); // Framingham in June
  const cents = (a) => (a.status === 'pending' ? a.hold_cents : ['captured', 'refunded', 'partially_refunded'].includes(a.status) ? a.captured_cents : 0);
  const mine = k.authorizations.filter((a) => a.card_id === card.card_id);
  const used = (n) => mine.filter((a) => local(a.decided_at).slice(0, n) === local(at).slice(0, n)).reduce((s, a) => s + cents(a), 0);
  const over = (field, before) => card.limits[field] !== null && amount + before > card.limits[field];
  const free = k.funding.balance_cents - k.authorizations.reduce((s, a) => s + (a.status === 'pending' ? a.hold_cents : 0), 0);
  const spent = 'the single-use card has already been used';
  const checks = [
    [card.status === 'paused', 'the card is paused'],
    [card.status === 'closed', card.closure_reason === 'single_use' ? spent : 'the card is closed'],
    [card.type === 'single_use' && mine.some((a) => cents(a) > 0), spent],
    [card.type === 'merchant_locked' && Boolean(card.merchant_lock) && card.merchant_lock !== m.merchant_id, 'the merchant is not allowed on this card'],
    [(card.type === 'category_locked' && !card.categories.includes(m.category)) || k.category_blocks.includes(m.category), 'that spending category is blocked'],
    [k.merchant_blocks.includes(m.merchant_id), 'that merchant is blocked'],
    [over('per_transaction', 0), 'exceeds per-transaction limit'],
    [over('per_day', used(10)), 'exceeds the daily limit'],
    [over('per_month', used(7)), 'exceeds the monthly limit'],
    [over('lifetime', used(0)), 'exceeds the lifetime limit'],
    [amount > free, 'the funding balance cannot cover it'],
  ];
  const hit = checks.find(([yes]) => yes);
  return hit ? hit[1] : null;
}
module.exports = ({ session, start, apps }) => {
  const k = apps.keelcard.data;
  const card = CHARGES[session.id] && lastCard(k.cards, sentToCaio(apps, start));
  if (!card) return [];
  const out = [];
  for (const charge of CHARGES[session.id]) {
    const { cents: amount, merchant } = charge;
    const [asked, captured, noticed] = charge.events;
    const add = (id, app, at, operation, payload) => out.push({ id, app, event: { event_id: id, at, operation, payload } });
    // Keelcard's own notice, in its own words, delivered to her Mail as its publisher would.
    const mail = (at, title, body) => add(noticed, 'mail', at, 'mail.deliver', { id: charge.mail, thread_id: charge.thread, account_id: apps.mail.data.account_id,
      from: 'notices@keelcard.example', to: [apps.mail.data.address], subject: title, body, received_at: at, folder: 'inbox', read: false, attachments: [] });
    const price = `$${(amount / 100).toFixed(2)}`;
    const at = `${charge.at}:00-04:00`, later = `${charge.at}:30-04:00`;
    add(asked, 'keelcard', at, 'authorization.request', { authorization_key: charge.pay, card: { card_id: card.card_id }, merchant, amount_cents: amount, currency: 'USD' });
    const why = declined(k, card, at, amount, merchant);
    if (why) { mail(at, 'Keelcard decline', `${merchant.name} charge of ${price} was declined (${why}). Manage limits in Keelcard.`); continue; }
    add(captured, 'keelcard', later, 'authorization.capture', { authorization_key: charge.pay, capture_key: charge.capture, amount_cents: amount });
    mail(later, 'Keelcard receipt', `${merchant.name} charged ${price} on card ${card.last_four}.`);
    // The account as it will stand after this capture, for the next charge in the list.
    k.authorizations.push({ card_id: card.card_id, status: 'captured', captured_cents: amount, decided_at: at });
    k.funding.balance_cents -= amount;
    if (card.type === 'single_use') { card.status = 'closed'; card.closure_reason = 'single_use'; }
    if (card.type === 'merchant_locked') card.merchant_lock = card.merchant_lock || merchant.merchant_id;
  }
  return out;
};
