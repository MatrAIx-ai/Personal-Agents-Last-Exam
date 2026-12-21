'use strict';

function friendSet(data, profileId) {
  const set = new Set();
  for (const f of data.friendships) {
    if (f.pair[0] === profileId) set.add(f.pair[1]);
    else if (f.pair[1] === profileId) set.add(f.pair[0]);
  }
  return set;
}

function areFriends(data, a, b) {
  return data.friendships.some(
    (f) => (f.pair[0] === a && f.pair[1] === b) || (f.pair[0] === b && f.pair[1] === a)
  );
}

function isBlocked(data, blockerId, blockedId) {
  return data.blocks.some(
    (b) => b.blocker_profile_id === blockerId && b.blocked_profile_id === blockedId
  );
}

function isBlockedEitherWay(data, a, b) {
  return isBlocked(data, a, b) || isBlocked(data, b, a);
}

function mutualFriends(data, a, b) {
  if (a === b) return [];
  const fa = friendSet(data, a);
  const fb = friendSet(data, b);
  const out = [];
  for (const id of fa) {
    if (id !== b && fb.has(id)) out.push(id);
  }
  out.sort();
  return out;
}

// Visibility rule:
// - `public`: every profile in the instance
// - `friends`: the two parties and their friends (union of friends of either party)
// - `private`: the two parties only
// The two parties always see their own payment; anyone else blocked by or blocking
// either party is always excluded.
function computeViewers(data, fromId, toId, audience) {
  const parties = new Set([fromId, toId]);
  let candidates;
  if (audience === 'private') {
    candidates = new Set(parties);
  } else if (audience === 'friends') {
    candidates = new Set(parties);
    for (const id of friendSet(data, fromId)) candidates.add(id);
    for (const id of friendSet(data, toId)) candidates.add(id);
  } else {
    // public
    candidates = new Set(data.profiles.map((p) => p.profile_id));
  }

  const blockedByParties = new Set();
  for (const b of data.blocks) {
    if (b.blocker_profile_id === fromId || b.blocker_profile_id === toId) {
      blockedByParties.add(b.blocked_profile_id);
    }
    if (b.blocked_profile_id === fromId || b.blocked_profile_id === toId) {
      blockedByParties.add(b.blocker_profile_id);
    }
  }

  const viewers = [];
  for (const id of candidates) {
    if (parties.has(id) || !blockedByParties.has(id)) {
      viewers.push(id);
    }
  }
  viewers.sort();
  return viewers;
}

module.exports = {
  friendSet,
  areFriends,
  isBlocked,
  isBlockedEitherWay,
  mutualFriends,
  computeViewers,
};
