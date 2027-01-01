'use strict';
// The words of weather.gov's pages as they are meant: some of its older text was stored in the wrong encoding ("doesnâ€™t",
// "informaciÃ³n"), and is read back here. Used by dev/site.cjs and by dev/site-check.cjs, so that both read alike.
const HIGH = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ', byteOf = c => { const k = c.codePointAt(0), i = HIGH.indexOf(c); return i >= 0 ? 0x80 + i : k; };
const strict = new TextDecoder('utf-8', { fatal: true }), plain = t => t.replace(/[\u0080-\u009f]/g, c => HIGH[c.codePointAt(0) - 0x80]);
const tail = '[\\u0080-\\u00bf€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]', BROKEN = new RegExp('[\\u00c2-\\u00df]' + tail + '|[\\u00e0-\\u00ef]' + tail + '{2}', 'g');
const mend = t => plain(t.replace(BROKEN, m => { try { return strict.decode(Uint8Array.from([...m].map(byteOf))); } catch { return m; } })).replace(/â€/g, '”').replace(/Â(?![A-Za-zÀ-ÿ])|\u200b/g, '');
const words = t => mend(t.replace(/^\s*-->\s*$/, '')).replace(/ /g, ' ');
module.exports = { words };
