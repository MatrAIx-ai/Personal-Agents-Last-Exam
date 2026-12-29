'use strict';
// A quote is the terms and cost at ctx.virtual_now. Previews are reads and store nothing.
// The matching confirm carries the quote back unchanged; Venire recomputes it at the
// confirm's own time and commits only if the terms still match. A quote has no expiry.
const { fail, ms, canonical, moment } = require('./util.cjs');

function assertSameQuote(ctx, data, sent, current) {
  const terms = quote => canonical({ ...quote, quoted_at: null });
  if (terms(sent) !== terms(current) || !(ms(sent.quoted_at) <= ms(ctx.virtual_now))) {
    // The message says in words what to look at again. The preview tool returns the current
    // quote in structured form, and the pages read it from there.
    const seats = current.seats_left + ' seat' + (current.seats_left === 1 ? '' : 's') + ' left';
    fail('quote_changed', 'The terms changed since you reviewed them. The date you asked for is now ' + moment(current.report_at, data.timezone) + ' with ' + seats + '. Review them again before you submit.');
  }
}

module.exports = { assertSameQuote };
