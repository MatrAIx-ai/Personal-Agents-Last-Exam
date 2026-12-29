'use strict';
const { fail, parseTime, slotLabel } = require('./common.cjs');

// History may start on 2025-01-01: the delivery dataset covers 2025-01-01..2026-12-31
// (docs/submission-evidence.md). The approved plan started at 2026-01-01.
const EARLIEST_HISTORY_MS = Date.parse('2025-01-01T00:00:00Z');

// Stored facts that must already have happened at the clock. Schedules and
// sponsor embargoes are plans and may point forward.
function pastFacts(data) {
  const rows = [], add = (path, at) => { if (at) rows.push({ path, at }); };
  for (const s of data.sponsors) add(`${s.id}.updated_at`, s.updated_at);
  for (const p of data.posts) {
    add(`${p.id}.created_at`, p.created_at);
    add(`${p.id}.updated_at`, p.updated_at);
    add(`${p.id}.published_at`, p.published_at);
    for (const [i, r] of p.revisions.entries()) add(`${p.id}.revisions[${i}].at`, r.at);
    for (const [i, m] of p.moderation_history.entries()) add(`${p.id}.moderation_history[${i}].at`, m.at);
    for (const c of p.comments) add(`${p.id}/${c.id}.created_at`, c.created_at);
  }
  return rows;
}

function validateSeed(ctx, data) {
  if (!data || typeof data !== 'object') fail('invalid_seed', 'Seed data must be an object.');
  if (ctx?.virtual_now !== undefined) {
    const now = parseTime(ctx.virtual_now, 'invalid_seed');
    const late = pastFacts(data).filter(x => Date.parse(x.at) > now);
    if (late.length) {
      fail('invalid_seed', `${late.length} stored record(s) are dated after the clock ${ctx.virtual_now}, e.g. ${late[0].path} ${late[0].at}.`);
    }
  }
  const bound = ctx?.binding?.accounts?.find(
    a => a.app_id === 'reelpulse' && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id
  );
  if (ctx?.binding?.accounts && !bound) {
    fail('invalid_seed', 'Account or owner_person_id does not match binding.json.');
  }
  const postIds = new Set();
  const commentIds = new Set();
  const sponsorIds = new Set();
  const memberIds = new Set();

  for (const member of data.circles.members) {
    if (memberIds.has(member.person_id)) fail('invalid_seed', 'Duplicate circle member ID: ' + member.person_id);
    memberIds.add(member.person_id);
  }
  for (const id of data.circles.close_friends) {
    const m = data.circles.members.find(x => x.person_id === id);
    if (!m || m.circle !== 'close_friends') fail('invalid_seed', 'close_friends list disagrees with members.');
  }
  for (const id of data.circles.subscribers) {
    const m = data.circles.members.find(x => x.person_id === id);
    if (!m || m.circle !== 'subscribers') fail('invalid_seed', 'subscribers list disagrees with members.');
  }

  for (const sponsor of data.sponsors) {
    if (sponsorIds.has(sponsor.id)) fail('invalid_seed', 'Duplicate sponsor ID: ' + sponsor.id);
    sponsorIds.add(sponsor.id);
    if (parseTime(sponsor.earliest_publish_at, 'invalid_seed') < EARLIEST_HISTORY_MS ||
        parseTime(sponsor.updated_at, 'invalid_seed') < EARLIEST_HISTORY_MS) {
      fail('invalid_seed', 'Sponsor timestamps must start on or after 2025-01-01.');
    }
  }

  for (const post of data.posts) {
    if (postIds.has(post.id)) fail('invalid_seed', 'Duplicate post ID: ' + post.id);
    if (post.account_id !== data.account_id) fail('invalid_seed', 'Post account_id mismatch: ' + post.id);
    postIds.add(post.id);

    const createdMs = parseTime(post.created_at, 'invalid_seed');
    const updatedMs = parseTime(post.updated_at, 'invalid_seed');
    if (createdMs < EARLIEST_HISTORY_MS || updatedMs < createdMs) {
      fail('invalid_seed', 'Invalid post timeline on ' + post.id);
    }
    if (post.sponsor_id && !sponsorIds.has(post.sponsor_id)) {
      fail('invalid_seed', 'Post references unknown sponsor_id: ' + post.sponsor_id);
    }
    if (post.status === 'draft' && (post.audience !== null || post.scheduled_at !== null || post.published_at !== null)) {
      fail('invalid_seed', 'Draft post cannot have audience, scheduled_at or published_at.');
    }
    if (post.status === 'scheduled' && (!post.audience || !post.scheduled_at || post.published_at !== null)) {
      fail('invalid_seed', 'Scheduled post must have audience and scheduled_at without published_at.');
    }
    if (post.status === 'published' && (!post.audience || !post.published_at)) {
      fail('invalid_seed', 'Published post must have audience and published_at.');
    }
    // The posting slot of a published or scheduled post is the slot it went out in.
    const slotAt = post.status === 'published' ? post.published_at : post.status === 'scheduled' ? post.scheduled_at : null;
    if (slotAt && post.day_slot !== slotLabel(slotAt, data.timezone)) {
      fail('invalid_seed', `day_slot ${post.day_slot} on ${post.id} disagrees with ${slotAt} (${slotLabel(slotAt, data.timezone)} in ${data.timezone}).`);
    }

    let prevRev = createdMs;
    for (const rev of post.revisions) {
      const at = parseTime(rev.at, 'invalid_seed');
      if (at < prevRev || at > updatedMs) fail('invalid_seed', 'Invalid revision timeline on ' + post.id);
      prevRev = at;
    }

    // A post that was taken down and published again keeps its comments from before the
    // last take-down, so those may be older than the current published_at.
    const takenDownMs = Math.max(...post.revisions.filter(r => r.action.startsWith('unpublished_to_draft')).map(r => Date.parse(r.at)));
    for (const c of post.comments) {
      if (commentIds.has(c.id)) fail('invalid_seed', 'Duplicate comment ID: ' + c.id);
      commentIds.add(c.id);
      const commentMs = parseTime(c.created_at, 'invalid_seed');
      if (commentMs < EARLIEST_HISTORY_MS) fail('invalid_seed', 'Comment timestamp before 2025-01-01: ' + c.id);
      if (post.published_at && commentMs < Date.parse(post.published_at) && !(commentMs >= createdMs && commentMs <= takenDownMs)) {
        fail('invalid_seed', 'Comment is older than its post: ' + c.id);
      }
      if (c.parent_comment_id && !post.comments.some(x => x.id === c.parent_comment_id && x.id !== c.id)) {
        fail('invalid_seed', 'Reply points to a missing comment: ' + c.id);
      }
    }
    if (post.pinned_comment_id) {
      const pinned = post.comments.find(c => c.id === post.pinned_comment_id);
      if (!pinned || !pinned.pinned || pinned.hidden) {
        fail('invalid_seed', 'Invalid pinned_comment_id on ' + post.id);
      }
    }
  }

  for (const sponsor of data.sponsors) {
    const post = data.posts.find(p => p.id === sponsor.post_id);
    if (!post || post.sponsor_id !== sponsor.id) {
      fail('invalid_seed', 'Sponsor post_id relationship mismatch on ' + sponsor.id);
    }
  }
}

function assetReferences(data) {
  return (data.posts || []).flatMap(post =>
    [...new Set(post.asset_ids || [])].map(asset_id => ({
      asset_id,
      object_id: post.id,
      object_type: 'post',
    }))
  );
}

module.exports = {
  validateSeed,
  pastFacts,
  records: data => data.posts,
  objects: data => data.posts.map(p => p.id),
  references: () => [],
  assetReferences,
};
