'use strict';
// IDs come from one counter per kind, so replaying the same requests on the same
// state gives the same IDs.
const {fail} = require('../domain-utils.cjs');

function nextId(data, kind) {
  data.counters[kind] += 1;
  return kind + '-' + data.counters[kind];
}
function find(list, id, what) {
  const record = list.find(r => r.id === id);
  if (!record) fail('not_found', what + ' ' + id + ' does not exist.');
  return record;
}
module.exports = {nextId, find};
