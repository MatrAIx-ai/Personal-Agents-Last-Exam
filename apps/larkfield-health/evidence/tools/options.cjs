'use strict';

const WIDTHS = { 1280: { width: 1280, height: 900 }, 390: { width: 390, height: 844 } };

function options(argv, { flags = [], width = false } = {}) {
  const out = { capturedOn: null, width: width ? 1280 : null };
  for (const f of flags) out[f.slice(2)] = false;
  const seen = new Set();
  const once = name => { if (seen.has(name)) throw Error(name + ' is given twice'); seen.add(name); };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const [name, inline] = a.startsWith('--') && a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, null];
    const value = () => (inline !== null ? inline : argv[++i]);
    if (name === '--captured-on') {
      once(name);
      const v = value();
      const d = new Date((v || '') + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '') || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw Error('--captured-on needs a calendar date as YYYY-MM-DD');
      out.capturedOn = v;
    } else if (width && name === '--width') {
      once(name);
      const v = Number(value());
      if (!WIDTHS[v]) throw Error('--width needs 1280 or 390');
      out.width = v;
    } else if (inline === null && flags.includes(name)) { once(name); out[name.slice(2)] = true; }
    else throw Error('Unknown argument ' + a + '; accepted: --captured-on YYYY-MM-DD' + (width ? ', --width 1280|390' : '') + flags.map(f => ', ' + f).join(''));
  }
  return out;
}

const FIELDS = 'the date and time fields of forms are drawn by the browser in the operating system’s regional format, which on the capture machine puts the day first and uses a 24-hour clock (for example 31/12/2026 and 23:00); every date and time the page writes itself is in the en-US form';

module.exports = { options, WIDTHS, FIELDS };
