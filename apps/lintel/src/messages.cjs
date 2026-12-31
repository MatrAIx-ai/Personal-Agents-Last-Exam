'use strict';
// Messages between the renter and a listing's landlord. The landlord's side arrives with
// lintel.message.receive; Lintel never writes an answer itself.
const { fail, find, isDate, ms, nextId } = require('./util.cjs');
const { conversationView } = require('./views.cjs');
const { log } = require('./diagnostics.cjs');

function list(ctx, data, args) {
  if (args.id !== undefined) find(data.listings, args.id, 'Listing');
  const listings = [...new Set(data.messages.map(m => m.listing_id))].filter(id => args.id === undefined || id === args.id);
  return { conversations: listings.map(id => conversationView(data, id)).sort((a, b) => ms(b.last_message_at) - ms(a.last_message_at) || (a.listing_id < b.listing_id ? -1 : 1)) };
}

function send(ctx, data, args) {
  const listing = find(data.listings, args.id, 'Listing');
  if (listing.status === 'withdrawn') fail('listing_withdrawn', 'Listing ' + listing.id + ' has left the market.');
  if (!args.text.trim()) fail('invalid_arguments', 'A message needs some text.');
  if (args.desired_move_in !== undefined && !isDate(args.desired_move_in)) fail('invalid_arguments', 'desired_move_in is not a calendar date.');
  const message = { id: nextId(data.messages, 'msg'), listing_id: listing.id, sender: 'renter', text: args.text.trim(), desired_move_in: args.desired_move_in ?? null, sent_at: ctx.virtual_now, request_id: args.request_id };
  data.messages.push(message);
  log(ctx, 'lintel.message.sent', { message_id: message.id });
  return { id: message.id, conversation: conversationView(data, listing.id) };
}

module.exports = { tools: { 'lintel.messages.list': list, 'lintel.messages.send': send } };
