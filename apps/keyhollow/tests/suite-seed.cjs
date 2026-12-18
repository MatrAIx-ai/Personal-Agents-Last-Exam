'use strict';
// What validateSeed refuses, on load and after every commit.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {compile} = require('./schema-validator.cjs');
const {fixture, seedWith} = require('./support.cjs');
const seedValid = compile(require('../schemas/seed.schema.json'), path.resolve(__dirname, '../schemas'));

const refused = (edit, pattern) => {
  const f = fixture(), seed = seedWith(edit);
  assert.throws(() => plugin.validateSeed(f.ctx, seed), e => e.code === 'invalid_seed' && pattern.test(e.message), pattern.source);
};

test('seed: derived statuses are never stored', () => {
  refused(s => { s.items[10].status = 'purged'; }, /derived status purged/);
  refused(s => { s.links[0].status = 'expired'; }, /derived status expired/);
  refused(s => { s.links[0].status = 'exhausted'; }, /derived status exhausted/);
  refused(s => { s.emergency[0].requests.push({id:'emr-1', requested_at:'2025-09-01T08:00:00-04:00', grant_at:'2025-09-03T08:00:00-04:00',
    message:null, status:'granted', answered_at:null, cause:'seed', answered_cause:null}); s.counters.emr = 1; }, /derived status granted/);
  assert.equal(seedValid(seedWith(s => { s.items[10].status = 'purged'; })), false, 'the seed schema refuses it as well');
});

test('seed: sites and emails stay on .example and card numbers start with 9', () => {
  refused(s => { s.items[0].revisions[0].values.urls = ['https://www.shopmart.com/login']; }, /\.example/);
  refused(s => { s.items[0].revisions[0].values.urls = ['http://www.shopmart.example/login']; }, /https/);
  refused(s => { s.links[0].recipient = 'sitter@mail.com'; }, /outside \.example/);
  refused(s => { s.items[2].revisions[0].values.number = '4400275839264735'; }, /starting with 9/);
  refused(s => { s.breaches[0].domain = 'streamly.com'; }, /\.example domain/);
  refused(s => { s.breaches[0].exposed_as_published = ['Passwords', 'Email addresses']; }, /published wording/);
});

test('seed: vaults keep an active manager and access entries stay within membership', () => {
  refused(s => { s.vaults[2].access_history[1].level = 'edit'; }, /no active member with manage/);
  refused(s => { s.members[2].status = 'left'; s.members[2].status_history.push({status:'left', at:'2026-01-01T00:00:00-05:00', cause:'seed', by_member_id:null}); },
    /starts or lasts after its member left/);
  refused(s => { s.members[2].status = 'left'; s.members[2].status_history.push({status:'left', at:'2026-01-01T00:00:00-05:00', cause:'seed', by_member_id:null});
    Object.assign(s.vaults[1].access_history[2], {from:'2026-01-02T00:00:00-05:00', to:'2026-01-03T00:00:00-05:00', closed_by:'seed'}); }, /starts or lasts after/);
  refused(s => { s.vaults[0].access_history.push({member_id:'mem-2', level:'view', from:'2025-02-01T00:00:00-05:00', to:null, opened_by:'seed', closed_by:null}); },
    /belongs to one member/);
  refused(s => { s.vaults[1].access_history.push({member_id:'mem-2', level:'view', from:'2025-02-01T00:00:00-05:00', to:null, opened_by:'seed', closed_by:null}); },
    /overlapping/);
});

test('seed: identity, policy, time zone and bookkeeping are checked', () => {
  refused(s => { s.account_id = 'keyhollow-other'; }, /binding/);
  refused(s => { s.organization.time_zone = 'Mars/Olympus'; }, /time zone/);
  refused(s => { delete s.organization.policy; }, /policy and a time zone/);
  refused(s => { s.members[0].status = 'invited'; s.members[0].status_history[0].status = 'invited'; }, /bound member/);
  refused(s => { s.counters.item = 11; }, /Counter item/);
  refused(s => { s.notices[0].text += ' Edited.'; }, /does not match its content/);
  refused(s => { s.items[0].revisions[1].changed = ['title']; }, /exactly the fields/);
  refused(s => { s.items[0].revisions[1].origin = null; }, /origin/);
  refused(s => { s.emergency[0].waiting_hours = 36; }, /period or scope/);
  assert.equal(seedValid(seedWith(s => { delete s.organization.time_zone; })), false);
});

test('seed: data kept by a run is itself a loadable seed', () => {
  const f = fixture();
  f.call('keyhollow.item.create', {vault_id:'vault-1', type:'login', title:'Library', generate:{}});
  f.call('keyhollow.member.invite', {person_id:'person-kofi'});
  f.call('keyhollow.share_link.create', {item_id:'item-13', max_views:1, recipient:'anyone_with_link'});
  f.call('keyhollow.item.reveal', {id:'item-13', field:'password', purpose:'Check'});
  const g = fixture({seed:f.data, now:f.ctx.virtual_now});
  assert.deepEqual(g.call('keyhollow.report.get'), f.call('keyhollow.report.get'));
});
