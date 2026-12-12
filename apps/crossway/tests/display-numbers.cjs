'use strict';
// The printed numbers the pages show for an account, a notice and a receipt,
// from src/numbers.cjs (the same fixed hash as gui/src/app.js), so a check can
// find a record on the page by the number a holder reads.
const {accountNo, noticeNo, confirmationNo} = require('../src/numbers.cjs');
module.exports = {accountNo, noticeNo, confirmationNo};
