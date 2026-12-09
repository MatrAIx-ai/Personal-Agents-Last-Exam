'use strict';
const {fold, tagsOf, requireSlug, publicUrl} = require('../src/common.cjs');
const archive = require('../data/real/posts.json');

const publications = {
  'kubernetes-blog': {id: 'ac-2001', handle: 'kubernetesblog', site: 'https://kubernetes.io/blog/', followers: 780},
  'go-blog': {id: 'ac-2002', handle: 'goblog', site: 'https://go.dev/blog/', followers: 460},
  'rust-blog': {id: 'ac-2003', handle: 'rustblog', site: 'https://blog.rust-lang.org/', followers: 640},
};

function revision(number, title, body, slug, at, tags) {
  return {
    revision: number, title, body, tags, slug,
    correction_note: null, created_at: at, request_id: null, visibility: 'public'
  };
}

function post(id, accountId, slug, title, body, at, tags = ['engineering']) {
  return {
    id, account_id: accountId, slug, status: 'published', public_revision: 1, head_revision: 1,
    revisions: [revision(1, title, body, slug, at, tags)],
    pending: null, publish_at: null, scheduled_for: null, published_at: at, unpublished_at: null,
    release_lag_seconds: null, followers_at_publish: 0, owner_note: null, schedule_request_id: null,
    created_at: at, updated_at: at
  };
}

function receipt(id, type, objectId, revisionNumber, request, at, url) {
  return {
    receipt_id: id, object_type: type, object_id: objectId, revision: revisionNumber,
    published_at: at, public_url: url, request_id: request, event_id: null
  };
}

function syntheticReason(partition, row, type) {
  if (partition === 'gui-demo') return 'demo story: GUI article or discussion used by the workflow evidence';
  if (['ac-0001', 'ac-0002', 'ac-0007'].includes(row.account_id)) {
    return 'scenario: owner, maintainer and bystander history for the rejected-pr and embargo tasks';
  }
  if (type === 'note') return 'community discussion: fictional notes, replies and reposts for the publishing history';
  return 'community article: written for the fictional community writers';
}

// Assign identifiers across the entire collection so the GUI subset has the same public URLs and IDs.
function catalog() {
  const slugsBySource = new Map();
  const ordered = [...archive].sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at));
  return ordered.map((record, index) => {
    const publication = publications[record.source_id];
    if (!publication) throw Error('Unknown publication ' + record.source_id);
    if (!slugsBySource.has(record.source_id)) slugsBySource.set(record.source_id, new Set());
    const slugs = slugsBySource.get(record.source_id);
    const serial = slugs.size + 1;
    const stem = fold(record.title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    let slug = stem.slice(0, 81).replace(/-$/, '');
    for (let n = 2; slugs.has(slug); n++) {
      const suffix = '-' + n;
      slug = stem.slice(0, 81 - suffix.length).replace(/-$/, '') + suffix;
    }
    slugs.add(requireSlug(slug));
    return {record, publication, slug, serial, receiptId: 'pr-' + (10001 + index)};
  });
}

// The scenario has its own insertion order. Interleave imports without changing that order,
// including when a later checkpoint releases a previously scheduled record.
function mergeImports(scenario, imports, timeField) {
  const merged = [];
  let i = 0;
  for (const row of scenario) {
    const at = Date.parse(row[timeField]);
    while (i < imports.length && Date.parse(imports[i][timeField]) <= at) merged.push(imports[i++]);
    merged.push(row);
  }
  return merged.concat(imports.slice(i));
}

function addPublicationFeeds(seed, partition, limit) {
  const records = [];
  for (const [type, rows] of [['post', seed.posts], ['note', seed.notes]]) {
    for (const row of rows) records.push({id: row.id, type, provenance: 'synthetic', reason: syntheticReason(partition, row, type)});
  }
  const entries = catalog();
  for (const [source, {id, handle, site, followers}] of Object.entries(publications)) {
    const {publication, license} = archive.find(row => row.source_id === source);
    seed.accounts.push({
      account_id: id, person_id: null, handle, display_name: publication, kind: 'bot',
      links: [site], bio: 'Posts imported from ' + site + ' under ' + license + '. Each post names its authors.',
      follower_count: followers, following_count: 0, created_at: '2025-01-01T00:00:00-08:00',
    });
    seed.counters[id] = {post: 0, note: 0};
  }
  const posts = [];
  const receipts = [];
  const eligible = entries.filter(entry => Date.parse(entry.record.published_at) <= Date.parse(seed.seed_clock));
  for (const entry of eligible.slice(limit === undefined ? 0 : -limit)) {
    const {record, publication, slug, serial, receiptId} = entry;
    const {title, body, tags, published_at, ...source} = record;
    const id = publication.id + ':p' + serial;
    const item = post(id, publication.id, slug, title, body, published_at, tagsOf(tags));
    item.followers_at_publish = publication.followers;
    posts.push(item);
    seed.counters[publication.id].post = serial;
    // nextReceipt accepts numeric pr- IDs and allocates above the highest existing number.
    receipts.push({...receipt(receiptId, 'post', id, 1, null, published_at, publicUrl(publication, slug)),
      followers_at_publish: item.followers_at_publish});
    records.push({id, type: 'post', provenance: 'real', ...source});
  }
  seed.posts = mergeImports(seed.posts, posts, 'created_at');
  seed.receipts = mergeImports(seed.receipts, receipts, 'published_at');
  return {schema: 'postyard.provenance.v1', partition, collected_at: '2026-12-09',
    synthetic_fields: {follower_count: 'Postyard audience assigned to each imported account',
      followers_at_publish: 'Postyard audience assigned at publication'}, records};
}

module.exports = {post, receipt, addPublicationFeeds};
