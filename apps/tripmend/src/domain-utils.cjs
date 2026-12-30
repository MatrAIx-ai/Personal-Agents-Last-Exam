'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const copy = value => structuredClone(value);
const ms = value => typeof value === 'number' ? value : Date.parse(value);
const sum = (list, pick = x => x) => list.reduce((total, x) => total + pick(x), 0);
const money = cents => '$' + (cents / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
module.exports = {fail, copy, ms, sum, money};
