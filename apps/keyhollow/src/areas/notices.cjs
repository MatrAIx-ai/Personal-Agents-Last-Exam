'use strict';
// Notices waiting for Mail, read by Infra's sender (infra/sender.cjs). A run usually
// has the bound person's Mail only, so the list holds that person's notices unless
// person_id names another person of the binding; notices to an address no account of the
// seed holds reach nobody and are never listed.
const {fail} = require('../domain-utils.cjs');
const notices = require('../core/notices.cjs');

const READS = {
  'keyhollow.outbound'(ctx, data, args) {
    const seed = data.seed, person = args.person_id ?? seed.owner_person_id;
    let list = seed.notices.filter(n => n.person_id === person);
    if (args.after !== undefined) {
      const index = list.findIndex(n => n.id === args.after);
      if (index < 0) fail('not_found', 'Notice ' + args.after + ' does not exist.');
      list = list.slice(index + 1);
    }
    return {notices:list.map(n => notices.cloudEvent(seed, n))};
  }
};
function validateShared(data, bad, {people}) {
  const ids = new Set();
  for (const n of data.notices) {
    if (n.person_id !== null && !people.has(n.person_id)) bad('Notice ' + n.id + ' goes to a person outside the binding.');
    if (n.account_id !== null && !data.accounts.some(a => a.account_id === n.account_id)) bad('Notice ' + n.id + ' concerns an account the seed does not have.');
    if (n.id !== notices.noticeId(n) || ids.has(n.id)) bad('Notice ' + n.id + ' does not match its content or repeats.');
    ids.add(n.id);
    if (n.seq !== data.notices.filter(o => o.object_id === n.object_id && data.notices.indexOf(o) <= data.notices.indexOf(n)).length) {
      bad('Notice ' + n.id + ' is out of sequence for its object.');
    }
  }
}
module.exports = {READS, WRITES:{}, validateShared};
