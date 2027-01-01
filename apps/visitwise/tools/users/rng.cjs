'use strict';
// Named random streams: the same names give the same numbers on every machine, so a rebuild gives the same files.
const {fnv1a32} = require('../../src/common.cjs');
class Rng {
  constructor(...name) { this.a = fnv1a32(name.join(':')); }
  float() {
    this.a = this.a + 0x6D2B79F5 | 0;
    let t = Math.imul(this.a ^ this.a >>> 15, 1 | this.a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  chance(p) { return this.float() < p; }
  int(a, b) { return a + Math.floor(this.float() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.float() * list.length)]; }
}
module.exports = {Rng};
