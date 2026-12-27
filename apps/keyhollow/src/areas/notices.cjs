'use strict';
// Notices waiting for Mail, read by Infra's sender (infra/sender.cjs).
const {fail} = require('../domain-utils.cjs');
const notices = require('../core/notices.cjs');

const READS = {
  'keyhollow.outbound'(ctx, data, args) {
    let list = data.notices;
    if (args.after !== undefined) {
      const index = list.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist.');
      list = list.slice(index + 1);
    }
    return {notices:list.map(n => notices.cloudEvent(data, n))};
  }
};
function validate(data, bad) {
  const ids = new Set();
  for (const n of data.notices) {
    if (n.id !== notices.noticeId(n) || ids.has(n.id)) bad('Notice ' + n.id + ' does not match its content or repeats.');
    ids.add(n.id);
    if (n.seq !== data.notices.filter(o => o.object_id === n.object_id && data.notices.indexOf(o) <= data.notices.indexOf(n)).length) {
      bad('Notice ' + n.id + ' is out of sequence for its object.');
    }
  }
}
module.exports = {READS, WRITES:{}, validate};
