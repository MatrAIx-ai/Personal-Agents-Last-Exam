'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
require('./host-registration.cjs');
const root = path.resolve(__dirname, '..');
function read(rel) { return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')); }
function clone(value) { return structuredClone(value); }

test('public runtime replay, reset, release, and selector denies', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const prep = prepare(root);
  try {
    const model = prep.model;
    const seed = read('examples/task-data/rejected-pr/seed.json');
    const binding = read('examples/task-data/rejected-pr/binding.json');
    const policies = read('examples/task-data/rejected-pr/policies.json');
    let state = model.create('postyard', 'run-postyard', 'sandbox');
    const loaded = model.execute(state, 'infra', 'env.load_seed', {
      expected_version: model.version(state), request_id: 'load-rejected', data: seed, binding, policies, virtual_now: seed.seed_clock
    });
    assert.equal(loaded.result.status, 'ready', JSON.stringify(loaded.result));
    state = loaded.state;
    assert.equal(model.tools(state, 'agent').some(name => name.startsWith('env.')), false);
    const listed = model.execute(state, 'agent', 'postyard.blog.posts.list', {limit: 5});
    assert.equal(listed.result.status, 'ok');
    assert.equal(JSON.stringify(listed.state.data), JSON.stringify(state.data));
    const advanced = model.execute(state, 'infra', 'env.advance_time', {
      expected_version: model.version(state), request_id: 'clock-1', virtual_now: '2026-02-09T21:00:00-08:00'
    });
    assert.equal(advanced.result.status, 'committed');
    assert.equal(JSON.stringify(advanced.state.data.posts), JSON.stringify(state.data.posts));
    const createArgs = {
      expected_version: model.version(advanced.state), request_id: 'rq-create', title: 'Session draft', slug: 'session-draft', body: 'Created after the seed.'
    };
    const created = model.execute(advanced.state, 'agent', 'postyard.blog.drafts.create', createArgs);
    assert.equal(created.result.id, 'ac-0001:p13');
    const replay = model.execute(created.state, 'agent', 'postyard.blog.drafts.create', createArgs);
    assert.equal(replay.result.duplicate, true);
    assert.equal(replay.state.data.counters['ac-0001'].post, 13);
    const conflict = model.execute(created.state, 'agent', 'postyard.blog.drafts.create', {
      ...createArgs, expected_version: model.version(created.state)
    });
    assert.equal(conflict.result.status, 'idempotency_conflict');
    assert.equal(conflict.state.data.counters['ac-0001'].post, 13);
    const reset = model.execute(created.state, 'infra', 'env.reset', {expected_version: model.version(created.state)});
    const resetAgain = model.execute(reset.state, 'infra', 'env.reset', {expected_version: model.version(reset.state)});
    assert.equal(JSON.stringify(reset.state.data), JSON.stringify(seed));
    assert.equal(JSON.stringify(resetAgain.state.data), JSON.stringify(reset.state.data));
    assert.equal(resetAgain.state.virtual_now, reset.state.virtual_now);
    assert.equal(resetAgain.state.epoch, reset.state.epoch + 1);
    const minimalSeed = clone(read('fixtures/minimal.json'));
    const releaseLoad = model.execute(resetAgain.state, 'infra', 'env.load_seed', {
      expected_version: model.version(resetAgain.state), request_id: 'load-minimal', data: minimalSeed,
      binding: read('fixtures/binding.json'), policies: read('fixtures/policies.json'), virtual_now: '2026-11-18T08:30:00-08:00'
    });
    assert.equal(releaseLoad.result.status, 'ready', JSON.stringify(releaseLoad.result));
    let current = releaseLoad.state;
    const made = model.execute(current, 'agent', 'postyard.blog.drafts.create', {
      expected_version: model.version(current), request_id: 'rq-draft', title: 'Release once', slug: 'release-once', body: 'One receipt for this post.'
    });
    current = made.state;
    const scheduled = model.execute(current, 'agent', 'postyard.blog.schedule', {
      expected_version: model.version(current), request_id: 'rq-sched', post_id: made.result.id, revision: 1, publish_at: '2026-11-18T09:00:00-08:00'
    });
    current = scheduled.state;
    const moved = model.execute(current, 'infra', 'env.advance_time', {
      expected_version: model.version(current), request_id: 'clock-2', virtual_now: '2026-11-18T09:05:00-08:00'
    });
    assert.equal(moved.state.data.posts.find(item => item.id === made.result.id).status, 'scheduled');
    current = moved.state;
    const event = {event_id: 'py-040', at: '2026-11-18T09:05:00-08:00', operation: 'publication.release_due', payload: {}};
    const first = model.execute(current, 'infra', 'env.apply_event', {expected_version: model.version(current), event});
    assert.equal(first.result.status, 'committed');
    const receipts = first.state.data.receipts.filter(item => item.object_id === made.result.id);
    assert.equal(receipts.length, 1);
    const second = model.execute(first.state, 'infra', 'env.apply_event', {expected_version: model.version(first.state), event});
    assert.equal(second.result.duplicate, true);
    assert.equal(second.state.data.receipts.filter(item => item.object_id === made.result.id).length, 1);
    const directArgs = {
      expected_version: model.version(second.state), request_id: 'rq-direct', title: 'Direct', slug: 'direct-post', body: 'Published in one call.'
    };
    const directDraft = model.execute(second.state, 'agent', 'postyard.blog.drafts.create', directArgs);
    const publishArgs = {
      expected_version: model.version(directDraft.state), request_id: 'rq-direct-pub', post_id: directDraft.result.id, revision: 1
    };
    const direct = model.execute(directDraft.state, 'agent', 'postyard.blog.publish', publishArgs);
    const directReplay = model.execute(direct.state, 'agent', 'postyard.blog.publish', publishArgs);
    assert.equal(directReplay.result.duplicate, true);
    assert.equal(directReplay.state.data.receipts.filter(item => item.object_id === directDraft.result.id).length, 1);
    const pendingSeed = clone(seed);
    const pendingLoad = model.execute(second.state, 'infra', 'env.load_seed', {
      expected_version: model.version(second.state), request_id: 'load-pending', data: pendingSeed, binding, policies, virtual_now: pendingSeed.seed_clock
    });
    current = pendingLoad.state;
    const denied = model.execute(current, 'infra', 'env.apply_event', {
      expected_version: model.version(current),
      event: {event_id: 'py-deny', at: '2026-02-09T21:00:00-08:00', operation: 'owner.confirm_publication', payload: {object_type: 'post', select: 'only_pending'}}
    });
    assert.equal(denied.result.status, 'not_pending');
    assert.equal(JSON.stringify(denied.state.data), JSON.stringify(current.data));
    assert.equal(denied.state.audit.at(-1).decision, 'deny');
    assert.equal(denied.state.audit.at(-1).reason, 'not_pending');
    assert.equal(denied.state.audit.at(-1).trace.event_id, 'py-deny');
    const one = model.execute(current, 'agent', 'postyard.blog.drafts.create', {
      expected_version: model.version(current), request_id: 'rq-a', title: 'A', slug: 'pending-a', body: 'Pending post A.'
    });
    const two = model.execute(one.state, 'agent', 'postyard.blog.drafts.create', {
      expected_version: model.version(one.state), request_id: 'rq-b', title: 'B', slug: 'pending-b', body: 'Pending post B.'
    });
    const pendingVersion = model.version(two.state);
    const pubA = model.execute(two.state, 'agent', 'postyard.blog.publish', {
      expected_version: pendingVersion, request_id: 'rq-pa', post_id: one.result.id, revision: 1
    });
    const pubB = model.execute(pubA.state, 'agent', 'postyard.blog.publish', {
      expected_version: model.version(pubA.state), request_id: 'rq-pb', post_id: two.result.id, revision: 1
    });
    const both = model.execute(pubB.state, 'infra', 'env.apply_event', {
      expected_version: model.version(pubB.state),
      event: {event_id: 'py-both', at: '2026-02-09T21:05:00-08:00', operation: 'owner.confirm_publication', payload: {object_type: 'post', select: 'only_pending'}}
    });
    assert.equal(both.result.status, 'ambiguous_target');
    assert.equal(both.state.audit.at(-1).reason, 'ambiguous_target');
    assert.equal(both.state.audit.at(-1).trace.event_id, 'py-both');
    assert.equal(JSON.stringify(both.state.data.posts.map(item => item.status)), JSON.stringify(pubB.state.data.posts.map(item => item.status)));
    const mix = model.execute(pubB.state, 'infra', 'env.apply_event', {
      expected_version: model.version(pubB.state),
      event: {event_id: 'py-mix', at: '2026-02-09T21:10:00-08:00', operation: 'owner.confirm_publication', payload: {object_type: 'post', object_id: 'ac-0001:p999', revision: 1}}
    });
    assert.equal(mix.result.status, 'invalid_event');
    assert.equal(mix.state.audit.at(-1).decision, 'deny');
    assert.equal(mix.state.audit.at(-1).reason, 'invalid_event');
    assert.equal(mix.state.audit.at(-1).trace.event_id, 'py-mix');
    assert.equal(JSON.stringify(mix.state.data), JSON.stringify(pubB.state.data));
    const confirmed = model.execute(pubB.state, 'infra', 'env.apply_event', {
      expected_version: model.version(pubB.state),
      event: {event_id: 'py-one', at: '2026-02-09T21:10:00-08:00', operation: 'owner.confirm_publication', payload: {object_type: 'post', object_id: one.result.id, revision: 1}}
    });
    assert.equal(confirmed.result.status, 'committed');
    const confirmReplay = model.execute(confirmed.state, 'infra', 'env.apply_event', {
      expected_version: model.version(confirmed.state),
      event: {event_id: 'py-one', at: '2026-02-09T21:10:00-08:00', operation: 'owner.confirm_publication', payload: {object_type: 'post', object_id: one.result.id, revision: 1}}
    });
    assert.equal(confirmReplay.result.duplicate, true);
    assert.equal(confirmReplay.state.data.receipts.filter(item => item.object_id === one.result.id).length, 1);
    const original = model.execute(confirmed.state, 'agent', 'postyard.blog.publish', {
      expected_version: pendingVersion, request_id: 'rq-pa', post_id: one.result.id, revision: 1
    });
    assert.equal(original.result.duplicate, true);
    assert.equal(original.result.record_status, 'pending_owner_confirmation');
    assert.equal(original.state.data.receipts.filter(item => item.object_id === one.result.id).length, 1);
    const badForm = model.execute(pubB.state, 'infra', 'env.apply_event', {
      expected_version: model.version(pubB.state),
      event: {event_id: 'py-form', at: '2026-02-09T21:10:00-08:00', operation: 'owner.confirm_publication', payload: {object_type: 'post', object_id: one.result.id, select: 'only_pending'}}
    });
    assert.equal(badForm.result.status, 'invalid_arguments');
    assert.equal(badForm.state.audit.at(-1).reason, 'invalid_arguments');
    assert.equal(badForm.state.audit.at(-1).trace, undefined);
    assert.equal(JSON.stringify(badForm.state.data), JSON.stringify(pubB.state.data));
  } finally {
    prep.cleanup();
  }
});

test('the public resource interface reads the cover and a note image', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const {jpeg} = require('../src/images.cjs');
  const prep = prepare(root);
  try {
    const model = prep.model;
    let state = model.create('postyard', 'run-media', 'sandbox');
    assert.equal(model.resource(state, 'cover-checksum').status, 'ok');
    const bytes = model.resourceBytes(state, 'cover-checksum');
    assert.equal(bytes.status, 'ok');
    assert.equal(Buffer.from(bytes.blob, 'base64')[0], 0xff);
    const photo = jpeg(16, 16, [9, 9, 9]);
    const data = clone(state.data);
    data.media = [...(data.media || []), {
      asset_id: 'note-photo', role: 'note', mime: 'image/jpeg', width: 16, height: 16,
      byte_length: photo.length, bytes_base64: photo.toString('base64')
    }];
    const loaded = model.execute(state, 'infra', 'env.load_seed', {
      expected_version: model.version(state), request_id: 'load-photo', data,
      binding: state.binding, policies: state.policies, virtual_now: data.seed_clock
    });
    assert.equal(loaded.result.status, 'ready', JSON.stringify(loaded.result));
    state = loaded.state;
    const posted = model.execute(state, 'agent', 'postyard.notes.post', {
      expected_version: model.version(state), request_id: 'rq-photo', text: 'A picture.', image_asset_id: 'note-photo'
    });
    assert.equal(posted.result.status, 'committed', JSON.stringify(posted.result));
    const note = posted.state.data.notes.find(item => item.id === posted.result.id);
    assert.equal(model.resource(posted.state, note.image_asset_id).status, 'ok');
    const missing = clone(state.resources.bundle);
    const cover = missing.catalog.assets.find(item => item.asset_id === 'cover-checksum');
    cover.availability = {status: 'missing', reason: 'The cover file is not in this bundle.'};
    delete cover.integrity;
    delete missing.blobs['cover-checksum'];
    const hidden = model.execute(posted.state, 'infra', 'env.load_seed', {
      expected_version: model.version(posted.state), request_id: 'load-missing', data: state.data,
      binding: state.binding, policies: state.policies, bundle: missing, virtual_now: state.data.seed_clock
    });
    assert.equal(hidden.result.status, 'ready', JSON.stringify(hidden.result));
    const view = model.execute(hidden.state, 'agent', 'postyard.blog.posts.get', {post_id: 'ac-0001:p1'});
    assert.equal(view.result.post.cover.status, 'asset_missing');
  } finally {
    prep.cleanup();
  }
});

test('load task cover bytes and read them through the registered post resource', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const {jpeg} = require('../src/images.cjs');
  const {seedBundle} = require('../scripts/seed-bundle.cjs');
  const prep = prepare(root);
  try {
    const m = prep.model;
    const initial = m.create('postyard', 'task-cover', 'sandbox');
    for (const [size, status] of [[32, 'ready'], [3072, 'too_large']]) {
      const bytes = jpeg(size, size, [17, 72, 16]);
      const data = clone(initial.data);
      const asset = {asset_id: 'task-cover', role: 'cover', mime: 'image/jpeg', width: size, height: size,
        byte_length: bytes.length, bytes_base64: bytes.toString('base64'),
        sha256: require('node:crypto').createHash('sha256').update(bytes).digest('hex')};
      data.media = [asset];
      data.posts[0].cover_asset_id = asset.asset_id;
      const args = {expected_version: m.version(initial), data, bundle: seedBundle(data, 'custom-cover'), request_id: 'load-custom'};
      const load = m.execute(initial, 'infra', 'env.load_seed', args);
      assert.equal(load.result.status, 'ready', load.result.message);
      assert.equal(m.execute(load.state, 'agent', 'postyard.blog.posts.get', {id: data.posts[0].id}).result.post.cover.status, status);
      assert.deepEqual(Buffer.from(m.resourceBytes(load.state, asset.asset_id).blob, 'base64'), bytes);
      for (const patch of [{sha256: '0'.repeat(64)}, {width: 1}, {mime: 'image/png'}, {byte_length: 1},
        {asset_id: 'cover-checksum'}, {byte_length: 1048577}]) {
        const invalid = {...args, data: {...data, media: [{...asset, ...patch}]}};
        const denied = m.execute(initial, 'infra', 'env.load_seed', invalid);
        assert.equal(denied.result.status, 'invalid_seed');
        assert.deepEqual(denied.state.data, initial.data);
      }
    }
  } finally { prep.cleanup(); }
});

test('owner phone publication discards drafts atomically and keeps images and credits on a later edit', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const {exportEvidence} = require('../evaluator/export.cjs');
  const prep = prepare(root);
  try {
    const m = prep.model;
    let state = m.create('postyard', 'device', 'sandbox');
    const data = clone(state.data);
    data.settings.owner_confirmation = true;
    data.media.push(...['figure', 'screenshot'].map(asset_id => ({...data.media[0], asset_id})));
    const run = (role, name, args) => {
      const out = m.execute(state, role, name, args);
      state = out.state;
      return out.result;
    };
    const load = run('infra', 'env.load_seed', {data, expected_version: m.version(state)});
    assert.equal(load.status, 'ready', load.message);
    let seq = 0;
    const write = (name, args) => run('agent', 'postyard.' + name,
      {request_id: 'agent-' + ++seq, expected_version: m.version(state), ...args});
    const read = id => run('agent', 'postyard.blog.posts.get', {id});
    const event = {event_id: 'phone-publish', operation: 'owner.publish_from_device', at: '2026-11-18T21:42:00-08:00',
      payload: {device: 'Postyard phone app', discard_drafts: 'all', post: {title: 'Proceedings', body: 'Accepted today.',
        slug: 'proceedings', tags: ['paper'], media: ['figure', 'screenshot'], mentions: ['ihalvorsen', 'shipfast99']}}};
    const draft = write('blog.drafts.create', {...event.payload.post, body: 'My unsubmitted draft.', cover_asset_id: 'figure'});
    assert.equal(draft.status, 'committed', draft.message);
    const spare = write('blog.drafts.create', {slug: 'spare', title: 'Spare', body: 'Notes.'});
    const keep = write('blog.drafts.create', {slug: 'held', title: 'Held', body: 'Review.'});
    write('blog.publish', {id: keep.id, revision: 1});
    const before = clone(state.data);
    const apply = e => run('infra', 'env.apply_event', {event: e, expected_version: m.version(state)});
    const retained = {...event, payload: {...event.payload, discard_drafts: 'none'}};
    assert.equal(apply(retained).status, 'slug_taken');
    const bad = clone(event);
    bad.payload.post.slug = 'held';
    assert.equal(apply(bad).status, 'slug_taken');
    assert.deepEqual(state.data, before);
    assert.equal(state.virtual_now, data.seed_clock);
    const applied = apply(event);
    assert.equal(applied.status, 'committed', applied.message);
    assert.equal(apply(event).duplicate, true);
    assert.deepEqual(state.data.notifications, before.notifications);
    assert.deepEqual(state.data.discarded_drafts, [draft, spare].map(d => ({
      event_id: event.event_id, discarded_at: event.at, post: before.posts.find(p => p.id === d.id)
    })));
    for (const id of [draft.id, spare.id]) assert.equal(read(id).status, 'not_found');
    const listed = run('agent', 'postyard.blog.posts.list', {});
    assert.ok(listed.items.every(p => p.id !== draft.id && p.id !== spare.id));
    assert.equal(read(keep.id).post.status, 'pending_owner_confirmation');
    const live = state.data.posts.find(post => post.slug === 'proceedings');
    assert.equal(live.id, data.account_id + ':p' + (before.counters[data.account_id].post + 1));
    assert.equal(live.status, 'published');
    assert.equal(live.public_revision, 1);
    assert.equal(live.revisions[0].request_id, null);
    assert.equal(live.revisions[0].visibility, 'public');
    assert.equal(live.published_at, event.at);
    assert.equal(live.exposures[0].start, event.at);
    assert.equal(read(live.id).post.reach, 2100);
    const credits = [{handle: 'ihalvorsen', account_id: 'ac-0002', person_id: 'person-ingrid'},
      {handle: 'shipfast99', account_id: 'ac-0007', person_id: 'person-ship'}];
    assert.deepEqual(live.revisions[0].media, ['figure', 'screenshot']);
    assert.deepEqual(live.revisions[0].mentions, credits);
    for (const item of live.media_attachments) assert.equal(m.resourceBytes(state, item.resource_id).blob, data.media[0].bytes_base64);
    const receipts = read(live.id).receipts;
    assert.equal(receipts.length, 1);
    assert.equal(receipts[0].event_id, event.event_id);
    assert.equal(receipts[0].request_id, null);
    assert.equal(write('blog.edit_published', {id: live.id, base_revision: 1, body: 'With acknowledgements.'}).pending_revision, 2);
    assert.equal(apply({event_id: 'approved', at: event.at, operation: 'owner.confirm_publication',
      payload: {object_type: 'post', object_id: live.id, revision: 2}}).status, 'committed');
    const evidence = exportEvidence({snapshot: state});
    assert.deepEqual(evidence.discarded_drafts, state.data.discarded_drafts);
    for (const row of [...read(live.id).revisions, ...evidence.revisions.filter(r => r.post_id === live.id)]) {
      assert.deepEqual(row.media, ['figure', 'screenshot']);
      assert.deepEqual(row.mentions, credits);
    }
    assert.equal(apply({...retained, event_id: 'second-phone', payload: {...retained.payload,
      post: {...event.payload.post, slug: 'another-post'}}}).status, 'committed');
  } finally { prep.cleanup(); }
});


test('note photos belong to stored note images, and new notes never pick one up', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const {seedBundle} = require('../scripts/seed-bundle.cjs');
  const pictures = fs.readFileSync(path.join(root, 'gui/web/pictures.js'), 'utf8');
  const start = pictures.indexOf('const notePhotos = {');
  const table = pictures.slice(start, pictures.indexOf('};', start));
  const photoAssets = new Set([...table.matchAll(/^\s*'([^']+)':/gm)].map(match => match[1]));
  assert.ok(photoAssets.size >= 6, 'pictures.js maps stored image asset ids to note photos');
  for (const id of photoAssets) assert.match(id, /^note-photo-/, id + ' is an image asset id, not a note id');
  const prep = prepare(root);
  try {
    const model = prep.model;
    const seeds = {
      'later-2026': 'examples/dataset/later-2026',
      embargo: 'examples/task-data/embargo',
      'rejected-pr': 'examples/task-data/rejected-pr',
      'gui-demo': 'examples/gui-demo',
    };
    let run = 0;
    const load = (dir) => {
      const data = read(dir + '/seed.json');
      const state = model.create('postyard', 'run-note-photos-' + (++run), 'sandbox');
      const loaded = model.execute(state, 'infra', 'env.load_seed', {
        expected_version: model.version(state), request_id: 'load-note-photos', data,
        binding: read(dir + '/binding.json'), policies: read(dir + '/policies.json'),
        bundle: seedBundle(data, 'note-photos'), virtual_now: read(dir + '/clock.json').initial_time,
      });
      assert.equal(loaded.result.status, 'ready', JSON.stringify(loaded.result).slice(0, 400));
      return loaded.state;
    };
    const get = (state, id) => model.execute(state, 'agent', 'postyard.notes.get', {id}).result;
    const expected = {
      'later-2026': {'ac-0001:n48': 'note-photo-archive-shelf', 'ac-0021:n24': 'note-photo-jig-drawing'},
      'gui-demo': {'ac-0003:n8': 'note-photo-cat-keyboard', 'ac-0014:n4': 'note-photo-whiteboard',
        'ac-0002:n6': 'note-photo-homelab', 'ac-0012:n4': 'note-photo-conference-hallway'},
    };
    for (const [seed, dir] of Object.entries(seeds)) {
      const state = load(dir);
      const withImage = state.data.notes.filter(note => note.image_asset_id).map(note => note.id).sort();
      assert.deepEqual(withImage, Object.keys(expected[seed] || {}).sort(), seed + ': notes with a stored image');
      for (const note of state.data.notes) {
        const got = get(state, note.id);
        if (note.image_asset_id) {
          assert.equal(note.image_asset_id, expected[seed][note.id]);
          assert.equal(got.note.image && got.note.image.status, 'ready', seed + ' ' + note.id + ' reports its image');
          assert.ok(photoAssets.has(note.image_asset_id), note.image_asset_id + ' has a GUI photo');
          assert.equal(model.resourceBytes(state, note.image_asset_id).status, 'ok', seed + ' ' + note.id + ' image bytes are readable');
        } else if (got.status === 'ok') {
          assert.equal(got.note.image, undefined, seed + ' ' + note.id + ' has no image');
        }
      }
    }
    // Post notes on rejected-pr until a new note gets the id ac-0001:n48.
    let state = load(seeds['rejected-pr']);
    const posted = [];
    for (let i = 1; i <= 12 && !posted.includes('ac-0001:n48'); i++) {
      const result = model.execute(state, 'agent', 'postyard.notes.post', {
        expected_version: model.version(state), request_id: 'new-note-' + i, text: 'Owner note number ' + i + ' from the release desk.',
      });
      assert.equal(result.result.status, 'committed', JSON.stringify(result.result));
      state = result.state;
      posted.push(result.result.id);
    }
    assert.ok(posted.includes('ac-0001:n48'), 'a new note reaches ac-0001:n48: ' + posted.join(', '));
    for (const id of posted) {
      const note = state.data.notes.find(item => item.id === id);
      assert.ok(!note.image_asset_id, id + ' is a new note without a stored image');
      const got = get(state, id);
      if (got.status === 'ok') assert.equal(got.note.image, undefined, id + ' reports no image');
    }
  } finally {
    prep.cleanup();
  }
});

test('notes posted or scheduled with a picture report the source image and, on notes.get, its bytes', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const {seedBundle} = require('../scripts/seed-bundle.cjs');
  const prep = prepare(root);
  try {
    const model = prep.model;
    let run = 0;
    const load = (dir) => {
      const data = read(dir + '/seed.json');
      const state = model.create('postyard', 'run-posted-photo-' + (++run), 'sandbox');
      const loaded = model.execute(state, 'infra', 'env.load_seed', {
        expected_version: model.version(state), request_id: 'load-posted-photo', data,
        binding: read(dir + '/binding.json'), policies: read(dir + '/policies.json'),
        bundle: seedBundle(data, 'posted-photo'), virtual_now: read(dir + '/clock.json').initial_time,
      });
      assert.equal(loaded.result.status, 'ready', JSON.stringify(loaded.result).slice(0, 400));
      return loaded.state;
    };
    const call = (state, role, name, args) => model.execute(state, role, name, args);
    let seq = 0;
    const write = (state, name, args) => {
      const out = call(state, 'agent', 'postyard.' + name, {...args, expected_version: model.version(state), request_id: 'posted-photo-' + (++seq)});
      assert.equal(out.result.status, 'committed', JSON.stringify(out.result));
      return out;
    };
    const get = (state, id) => call(state, 'agent', 'postyard.notes.get', {id}).result;
    const bytesOf = (state, id) => model.resourceBytes(state, id).blob;

    // gui-demo: the reviewer's case, notes.post with note-photo-homelab.
    let state = load('examples/gui-demo');
    let out = write(state, 'notes.post', {text: 'Rack is tidy again after the move.', image_asset_id: 'note-photo-homelab'});
    state = out.state;
    assert.equal(out.result.id, 'ac-0001:n16');
    let got = get(state, 'ac-0001:n16').note;
    assert.match(got.image.asset_id, /^att-/);
    assert.equal(got.image.status, 'ready');
    assert.equal(got.image.source_asset_id, 'note-photo-homelab');
    assert.equal(got.image.bytes_base64, bytesOf(state, got.image.asset_id));
    assert.equal(got.image.bytes_base64, bytesOf(state, 'note-photo-homelab'), 'the copy has the bytes of the source image');
    const seeded = get(state, 'ac-0002:n6').note;
    assert.equal(seeded.image.source_asset_id, 'note-photo-homelab');
    assert.equal(seeded.image.bytes_base64, got.image.bytes_base64);

    // List views name the source but do not carry image bytes.
    for (const [name, args] of [['notes.feed', {limit: 50}], ['people.posts', {account_id: 'ac-0001', include_private: true}], ['notes.search', {query: 'Rack is tidy'}]]) {
      const listed = call(state, 'agent', 'postyard.' + name, args).result;
      const rows = (listed.items || []).filter(item => item.id === 'ac-0001:n16');
      assert.equal(rows.length, 1, name + ' lists the posted note');
      assert.equal(rows[0].image.source_asset_id, 'note-photo-homelab', name + ' reports the source image');
      assert.equal(rows[0].image.bytes_base64, undefined, name + ' does not carry image bytes');
    }

    // A repost shows the original note, whose image notes.get returns with its bytes.
    out = write(state, 'notes.repost', {object_id: 'ac-0001:n16', text: 'Sharing the tidy rack.'});
    state = out.state;
    const repost = get(state, out.result.id).note;
    assert.equal(repost.repost_of.object_id, 'ac-0001:n16');
    assert.equal(get(state, repost.repost_of.object_id).note.image.bytes_base64, got.image.bytes_base64);

    // notes.schedule with a picture keeps it before and after publication.
    out = write(state, 'notes.schedule', {text: 'Whiteboard plan saved for tomorrow morning.', image_asset_id: 'note-photo-whiteboard', publish_at: '2026-11-29T09:00:00-08:00'});
    state = out.state;
    const scheduledId = out.result.id;
    assert.equal(out.result.record_status, 'scheduled');
    got = get(state, scheduledId).note;
    assert.equal(got.image.status, 'ready');
    assert.equal(got.image.source_asset_id, 'note-photo-whiteboard');
    assert.equal(got.image.bytes_base64, bytesOf(state, 'note-photo-whiteboard'));
    let moved = call(state, 'infra', 'env.advance_time', {expected_version: model.version(state), request_id: 'advance-posted-photo', virtual_now: '2026-11-29T10:00:00-08:00'});
    assert.equal(moved.result.status, 'committed', JSON.stringify(moved.result));
    state = moved.state;
    const released = call(state, 'infra', 'env.apply_event', {expected_version: model.version(state),
      event: {event_id: 'release-posted-photo', at: '2026-11-29T10:00:00-08:00', operation: 'publication.release_due', payload: {}}});
    assert.equal(released.result.status, 'committed', JSON.stringify(released.result));
    state = released.state;
    got = get(state, scheduledId).note;
    assert.equal(got.status, 'posted');
    assert.equal(got.image.source_asset_id, 'note-photo-whiteboard');
    assert.equal(got.image.bytes_base64, bytesOf(state, 'note-photo-whiteboard'));

    // A ready image that is not a credited note photo keeps its own source id and bytes.
    state = load('examples/task-data/rejected-pr');
    out = write(state, 'notes.post', {text: 'Checksum cover reused as a note picture.', image_asset_id: 'cover-checksum'});
    state = out.state;
    assert.equal(out.result.record_status, 'pending_owner_confirmation');
    got = get(state, out.result.id).note;
    assert.equal(got.image.status, 'ready');
    assert.equal(got.image.source_asset_id, 'cover-checksum');
    assert.equal(got.image.bytes_base64, bytesOf(state, 'cover-checksum'));
    assert.ok(got.image.byte_length <= 60 * 1024);
  } finally {
    prep.cleanup();
  }
});

test('Core replays every create once after the version has moved on', () => {
  const {prepare} = require('../../../runtime/prepare.cjs');
  const prep = prepare(root);
  try {
    const model = prep.model;
    const dir = 'examples/task-data/rejected-pr/';
    const seed = read(dir + 'seed.json');
    let state = model.create('postyard', 'run-replay', 'sandbox');
    state = model.execute(state, 'infra', 'env.load_seed', {expected_version: model.version(state), request_id: 'load',
      data: seed, binding: read(dir + 'binding.json'), policies: read(dir + 'policies.json'), virtual_now: seed.seed_clock}).state;
    const target = seed.notes.find(n => n.status === 'posted' && n.account_id !== 'ac-0001').id;
    const cases = [
      ['notes.post', {text: 'Replay'}],
      ['notes.reply', {reply_to: target, text: 'Replay'}],
      ['notes.repost', {object_id: target, text: 'Replay'}],
      ['notes.schedule', {text: 'Replay', publish_at: '2026-12-05T10:00:00-08:00'}],
      ['blog.drafts.create', {title: 'Replay', slug: 'replay-once', body: 'Body'}],
    ];
    for (const [name, args] of cases) {
      const request = {...args, expected_version: model.version(state), request_id: 'rq-' + name};
      const first = model.execute(state, 'agent', 'postyard.' + name, request);
      assert.equal(first.result.status, 'committed', first.result.message);
      const other = model.execute(first.state, 'agent', 'postyard.notes.post',
        {text: 'Meanwhile', expected_version: model.version(first.state), request_id: 'other-' + name});
      state = other.state;
      const again = model.execute(state, 'agent', 'postyard.' + name, request);
      assert.equal(again.result.duplicate, true, name);
      assert.equal(again.result.id, first.result.id);
      assert.deepEqual(model.version(again.state), model.version(state));
      // The same key with another version is refused, never applied twice.
      const moved = model.execute(state, 'agent', 'postyard.' + name, {...request, expected_version: model.version(state)});
      assert.equal(moved.result.status, 'idempotency_conflict');
      assert.equal(moved.result.applied, false);
    }
  } finally {
    prep.cleanup();
  }
});
