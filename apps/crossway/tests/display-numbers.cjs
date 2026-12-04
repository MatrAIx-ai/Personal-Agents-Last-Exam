'use strict';
// The printed numbers the pages show for an account, a notice and a receipt:
// the same fixed hash as gui/src/app.js (hash53 and digits), so a check can
// find a record on the page by the number a holder reads.
function hash53(text) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
const digits = (key, n) => String(hash53(key) % (9 * 10 ** (n - 1)) + 10 ** (n - 1));
module.exports = {
  accountNo: accountId => digits('account:' + accountId, 9),
  noticeNo: (accountId, id) => digits(accountId + ':notice:' + id, 11),
  confirmationNo: (accountId, id) => digits(accountId + ':receipt:' + id, 8),
};
