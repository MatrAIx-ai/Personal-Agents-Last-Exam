'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {fixture} = require('./harness.cjs');
const snapshots = require('./read-snapshots.json');

for (const [seedName, cases] of Object.entries(snapshots)) {
  test(seedName + ' preserves each original response and exposes viewer fields', () => {
    const seed = seedName === 'minimal' ? require('../fixtures/minimal.json') : require('../examples/task-data/rejected-pr/seed.json');
    const f = fixture({seed});
    const viewer = seed.accounts.find(row => row.account_id === seed.account_id);
    for (const {tool, args, sha256} of cases) {
      const result = f.call('forkyard.' + tool, args);
      if (result.account || result.repository) {
        assert.deepEqual(result.viewer, {handle: viewer.handle, account_id: viewer.account_id});
        delete result.viewer;
      }
      if (result.account) {
        for (const key of ['viewer_follows', 'viewer_blocks', 'follower_count', 'following_count']) {
          assert.equal(result[key], key.startsWith('viewer') ? false : 0);
          delete result[key];
        }
      }
      if (result.repository) {
        assert.deepEqual(result.branches, seed.branches.filter(row => row.repo === args.repo).map(({repo, ...branch}) => branch));
        delete result.branches;
        const stars = (seed.stars || []).filter(s => s.repo === args.repo);
        assert.equal(result.repository.stargazers_count, stars.length);
        assert.equal(result.repository.starred_by_me, stars.some(s => s.account_id === seed.account_id));
        delete result.repository.stargazers_count;
        delete result.repository.starred_by_me;
      }
      for (const row of result.comments || []) {
        assert.deepEqual(row.reactions, []);
        delete row.reactions;
      }
      assert.equal(createHash('sha256').update(JSON.stringify(result)).digest('hex'), sha256);
    }
  });
}
test('relationship and reaction summaries follow writes', () => {
  const seed = structuredClone(require('../fixtures/minimal.json'));
  const created_at = seed.repositories[0].created_at;
  seed.follows.push({follower_account_id:'acc-ihalvorsen',target_account_id:'acc-shipfast99',created_at});
  const f = fixture({seed});
  const call = (name, args) => f.call('forkyard.' + name, args);
  const target = {account_id: 'acc-ihalvorsen'};
  assert.equal(call('people.get', target).following_count, 1);
  call('people.follow', target);
  assert.equal(call('people.get', target).viewer_follows, true);
  assert.equal(call('people.get', target).follower_count, 1);
  call('people.block', target);
  assert.equal(call('people.get', target).viewer_blocks, true);
  const repo = 'tidewater/tidewater';
  for (const [group, number] of [['issues', 12], ['pulls', 2318]]) {
    const {comment_id} = call(group + '.comment', {repo, number, text: 'Thanks for checking.'});
    const updated = f.data;
    updated.reactions.push({reaction_id:'rxn-other-'+group,comment_id,actor_account_id:'acc-ihalvorsen',name:'eyes',created_at});
    f.load(updated);
    call('reactions.set', {comment_id, name: 'eyes', active: true});
    const read = () => call(group + '.get', {repo, number}).comments.find(row => row.comment_id === comment_id).reactions;
    assert.deepEqual(read(), [{name: 'eyes', count: 2, viewer_reacted: true}]);
    call('reactions.set', {comment_id, name: 'eyes', active: false});
    assert.deepEqual(read(), [{name: 'eyes', count: 1, viewer_reacted: false}]);
  }
});
