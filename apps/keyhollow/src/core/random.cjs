'use strict';
// Every random choice the App makes (generated passwords, keys, codes) is drawn from
// HMAC-SHA-256 over the seed's random_seed and a label naming that one use. A replay
// of the same request on the same state therefore gives the same value, while two
// uses never share a label because the label carries the `random` counter.
const crypto = require('node:crypto');

function stream(seed, label) {
  let block = 0, buffer = Buffer.alloc(0), position = 0;
  const byte = () => {
    if (position >= buffer.length) {
      buffer = crypto.createHmac('sha256', seed).update(label + ':' + block++).digest();
      position = 0;
    }
    return buffer[position++];
  };
  // Rejection sampling keeps every value in [0, n) equally likely.
  const int = n => {
    if (n <= 256) {
      for (;;) { const b = byte(); if (b < 256 - 256 % n) return b % n; }
    }
    for (;;) {
      const v = ((byte() << 24) >>> 0) + (byte() << 16) + (byte() << 8) + byte();
      if (v < 2 ** 32 - 2 ** 32 % n) return v % n;
    }
  };
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) { const j = int(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  return {int, shuffle, pick:list => list[int(list.length)], bytes:n => Buffer.from(Array.from({length:n}, byte))};
}
function draw(data, purpose) {
  data.counters.random += 1;
  return stream(data.random_seed, purpose + ':' + data.counters.random);
}
module.exports = {stream, draw};
