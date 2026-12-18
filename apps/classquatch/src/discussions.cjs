'use strict';
// Area B: discussion topics, posts, classmate posts and student.acted discussion_post.
// The item's due_at is the initial-post checkpoint and discussion.replies_due_at the replies checkpoint.
const c = require('./common.cjs');
const dates = require('./dates.cjs');
const areas = require('./areas.cjs');
const {fail} = c;

const MAX_TEXT = 20000, MAX_EDITS = 99;
const isMine = p => p.author_role === 'student';
const isInitial = p => isMine(p) && p.parent_post_id === null;
const topicPosts = (data, topicId) => data.posts.filter(p => p.topic_id === topicId);
const liveInitial = (data, topicId) => data.posts.find(p => p.topic_id === topicId && isInitial(p) && !p.deleted) || null;
// Under post_first the others' posts open once she has made an initial post (a later deletion does not close them again).
const gateOpen = (data, item) => !item.discussion.post_first || data.posts.some(p => p.topic_id === item.item_id && isInitial(p));
const past = (ms, due) => due !== null && due !== undefined && ms > c.parse(due);
const byTime = (a, b) => c.parse(a.posted_at) - c.parse(b.posted_at) || (a.post_id < b.post_id ? -1 : a.post_id > b.post_id ? 1 : 0);

function authorName(data, p) {
  if (isMine(p)) return data.student.preferred_name || data.student.name;
  return c.participantName(data, p.author_participant_id, p.author_name || (p.author_role === 'instructor' ? 'Instructor' : null));
}
// Her reply counts when it answers a classmate, is not deleted and is posted by her replies due date; later ones are late.
function replyFacts(data, p, d) {
  const parent = data.posts.find(x => x.post_id === p.parent_post_id);
  if (!isMine(p) || p.parent_post_id === null || p.deleted || !parent || parent.author_role !== 'classmate') return {counted:false, late:false};
  const late = past(c.parse(p.posted_at), d.replies_due_at);
  return {counted:!late, late};
}
function postView(data, d, p) {
  let counted = null, late = false;
  if (isInitial(p)) {
    counted = !p.deleted;
    late = !p.deleted && past(c.parse(p.posted_at), d.due_at);
  } else if (isMine(p)) ({counted, late} = replyFacts(data, p, d));
  return {id:p.post_id, post_id:p.post_id, parent_post_id:p.parent_post_id, author_role:p.author_role, author_name:authorName(data, p), mine:isMine(p),
    text:p.deleted ? '' : p.text, posted_at:p.posted_at, deleted:p.deleted, edited:p.revisions.length > (p.deleted ? 1 : 0),
    edited_after_due:p.edited_after_due, counted, late};
}
function initialStatus(data, item, d, nowMs) {
  const live = liveInitial(data, item.item_id);
  if (live) return past(c.parse(live.posted_at), d.due_at) ? 'late' : 'on_time';
  if (past(nowMs, d.due_at)) return 'missing';
  return data.posts.some(p => p.topic_id === item.item_id && isInitial(p)) ? 'deleted' : 'not_posted';
}
function topicView(ctx, data, item) {
  const d = dates.effectiveDates(data, item), disc = item.discussion, all = topicPosts(data, item.item_id), open = gateOpen(data, item);
  const shown = (open ? all : all.filter(isMine)).slice().sort(byTime);
  const live = liveInitial(data, item.item_id);
  const replies = all.filter(p => isMine(p) && p.parent_post_id !== null).map(p => replyFacts(data, p, d));
  return {...areas.itemSummary(ctx, data, item), prompt:disc.prompt, post_first:disc.post_first, allow_edits:disc.allow_edits,
    initial:{points:disc.initial_points, due_at:d.due_at, checkpoint_status:initialStatus(data, item, d, c.now(ctx)), post_id:live ? live.post_id : null},
    replies:{points:disc.replies_points, required:disc.replies_required, due_at:d.replies_due_at, counted:replies.filter(r => r.counted).length, late:replies.filter(r => r.late).length},
    hidden_posts:open ? 0 : all.length - shown.length, posts:shown.map(p => postView(data, d, p)),
    feedback:data.feedback.filter(f => f.item_id === item.item_id && f.target_type === 'discussion').map(f => c.feedbackView(data, f))};
}

function checkText(text) {
  if (typeof text !== 'string' || !text.trim()) fail('invalid_text', 'A post needs some text.');
  if (text.length > MAX_TEXT) fail('invalid_text', 'A post holds at most 20,000 characters; this one has ' + text.length.toLocaleString('en-US') + '.');
}
// Open means between available_from and the lock (inclusive); she uses her effective dates, classmates the class dates.
function checkOpen(ctx, data, item, d) {
  const state = dates.availability(d, c.now(ctx));
  if (state === 'upcoming') fail('topic_locked', item.title + ' opens on ' + dates.longDate(data, d.available_from) + '.');
  if (state === 'locked') fail('topic_locked', item.title + ' locked on ' + dates.longDate(data, d.available_until) + '.');
}
function newPost(ctx, item, fields, actedBy) {
  const p = {post_id:fields.post_id, topic_id:item.item_id, author_role:fields.author_role, author_participant_id:fields.author_participant_id || null,
    author_name:fields.author_name || null, parent_post_id:fields.parent_post_id || null, text:fields.text, posted_at:ctx.virtual_now,
    deleted:false, deleted_at:null, edited_after_due:false, revisions:[], history:[]};
  c.record(ctx, p, 'posted', actedBy);
  return p;
}
// Her post, from the tool or from student.acted, under the same rules.
function createPost(ctx, data, topicId, text, parentId, postId, actedBy) {
  const item = c.item(data, topicId, 'discussion'), d = dates.effectiveDates(data, item);
  checkOpen(ctx, data, item, d);
  checkText(text);
  if (parentId !== undefined && parentId !== null) {
    const parent = data.posts.find(p => p.post_id === parentId && p.topic_id === item.item_id);
    if (!parent || parent.deleted || (!isMine(parent) && !gateOpen(data, item))) fail('not_found', 'Post ' + parentId + ' is not a post she can reply to in ' + item.title + '.');
  } else {
    const live = liveInitial(data, item.item_id);
    if (live) fail('initial_post_exists', 'She already has an initial post in ' + item.title + ' (' + live.post_id + '); reply to a post or edit it instead.');
  }
  const p = newPost(ctx, item, {post_id:postId(item), author_role:'student', parent_post_id:parentId, text}, actedBy);
  data.posts.push(p);
  return {id:p.post_id, post:postView(data, d, p)};
}
const post = (ctx, data, args, actedBy) =>
  createPost(ctx, data, args.id, args.text, args.parent_post_id, item => c.deriveId('post', data, item.item_id, args.request_id), actedBy);
function studentActed(ctx, data, payload, actedBy) {
  createPost(ctx, data, payload.topic_id, payload.text, payload.parent_post_id, () => c.unusedId(data, payload.post_id), actedBy);
}

// A post she cannot see (unknown, on a removed topic, or a classmate's post hidden by post_first) fails with one generic
// not_found text, so the refusal reveals neither the post nor its author.
function ownPost(data, id, verb) {
  const p = data.posts.find(x => x.post_id === id), item = p ? data.items.find(x => x.item_id === p.topic_id && !x.removed && x.kind === 'discussion') : null;
  if (!p || !item || (!isMine(p) && !gateOpen(data, item))) fail('not_found', 'Post ' + id + ' is not a post she can ' + {edited:'edit', deleted:'delete'}[verb] + '.');
  if (!isMine(p)) fail('not_permitted', 'Only her own posts can be ' + verb + '; ' + id + ' is by ' + authorName(data, p) + '.');
  if (p.deleted) fail('not_permitted', 'Post ' + id + ' was deleted on ' + dates.longDate(data, p.deleted_at) + '; it cannot be ' + verb + '.');
  return {p, item, d:dates.effectiveDates(data, item)};
}
const checkpointDue = (p, d) => p.parent_post_id === null ? d.due_at : d.replies_due_at;
function edit(ctx, data, args, actedBy) {
  const {p, item, d} = ownPost(data, args.id, 'edited');
  if (!item.discussion.allow_edits) fail('not_permitted', item.title + ' does not allow edits.');
  if (dates.availability(d, c.now(ctx)) === 'locked') fail('topic_locked', item.title + ' locked on ' + dates.longDate(data, d.available_until) + '.');
  checkText(args.text);
  if (p.revisions.length >= MAX_EDITS) fail('not_permitted', 'Post ' + p.post_id + ' already has ' + p.revisions.length + ' revisions, the most kept.');
  const afterDue = past(c.now(ctx), checkpointDue(p, d));
  p.revisions.push({text:p.text, replaced_at:ctx.virtual_now});
  p.text = args.text;
  if (afterDue) p.edited_after_due = true;
  c.record(ctx, p, 'edited', actedBy, afterDue ? 'edited after the checkpoint due date' : null);
  return {id:p.post_id, edited_after_due:p.edited_after_due, revision_count:p.revisions.length};
}
// Delete before the checkpoint's due date (the lock when undated) while nobody else has replied; a placeholder remains.
function remove(ctx, data, args, actedBy) {
  const {p, item, d} = ownPost(data, args.id, 'deleted');
  const due = checkpointDue(p, d), deadline = due !== null ? due : d.available_until;
  if (past(c.now(ctx), deadline)) fail('locked_after_due', 'Post ' + p.post_id + ' can no longer be deleted: its ' + (p.parent_post_id === null ? 'initial post' : 'replies') + ' checkpoint in ' + item.title + ' was due ' + dates.longDate(data, deadline) + '.');
  const answers = data.posts.filter(x => x.parent_post_id === p.post_id && !isMine(x) && !x.deleted);
  if (answers.length) fail('has_replies', 'Post ' + p.post_id + ' has ' + answers.length + ' ' + (answers.length === 1 ? 'reply' : 'replies') + ' from others, so it cannot be deleted.');
  p.revisions.push({text:p.text, replaced_at:ctx.virtual_now});
  Object.assign(p, {text:'', deleted:true, deleted_at:ctx.virtual_now});
  c.record(ctx, p, 'deleted', actedBy);
  return {id:p.post_id, outcome:'deleted'};
}
const get = (ctx, data, args) => ({topic:topicView(ctx, data, c.item(data, args.id, 'discussion'))});

// A classmate's (or the instructor's) post or reply; the class dates apply, not her override.
function classmatePosted(ctx, data, payload, actedBy) {
  c.unusedId(data, payload.post_id);
  const item = c.item(data, payload.topic_id, 'discussion');
  if (payload.author_participant_id !== undefined && !data.people.some(x => x.participant_id === payload.author_participant_id)) {
    fail('not_found', 'Participant ' + payload.author_participant_id + ' does not exist in this account.');
  }
  checkOpen(ctx, data, item, dates.baseDates(item));
  if (payload.parent_post_id !== undefined) {
    const parent = data.posts.find(p => p.post_id === payload.parent_post_id && p.topic_id === item.item_id);
    if (!parent || parent.deleted) fail('not_found', 'Post ' + payload.parent_post_id + ' is not a post in ' + item.title + ' that can be answered.');
  }
  data.posts.push(newPost(ctx, item, {post_id:payload.post_id, author_role:payload.author_role || 'classmate', author_participant_id:payload.author_participant_id,
    author_name:payload.author, parent_post_id:payload.parent_post_id, text:payload.text}, actedBy));
}

// Her counted replies (replyFacts) in one topic, as the topic view counts them.
function countedReplies(data, item) {
  const d = dates.effectiveDates(data, item);
  return topicPosts(data, item.item_id).filter(p => isMine(p) && p.parent_post_id !== null && replyFacts(data, p, d).counted).length;
}
// Discussion work for item status: submitted is her live initial post; late is measured live against her current effective
// due date (posts store no lateness issued when posted).
function workState(ctx, data, item) {
  const live = liveInitial(data, item.item_id);
  if (!live) return {submitted:false, submitted_at:null, late:false, days_late:0};
  const days = dates.daysLate(c.parse(live.posted_at), dates.effectiveDates(data, item).due_at);
  return {submitted:true, submitted_at:live.posted_at, late:days > 0, days_late:days};
}

// Post rules that hold whatever dates change later.
function validate(ctx, data) {
  const nowMs = c.now(ctx), posts = new Map(data.posts.map(p => [p.post_id, p])), initials = new Set();
  const bad = (p, why) => fail('invalid_seed', 'Post ' + p.post_id + ' ' + why + '.');
  for (const p of data.posts) {
    if (isInitial(p) && !p.deleted) {
      if (initials.has(p.topic_id)) bad(p, 'is a second initial post in ' + p.topic_id);
      initials.add(p.topic_id);
    }
    if (p.deleted !== (p.deleted_at !== null) || (p.deleted && (p.text !== '' || !p.revisions.length))) bad(p, 'must be deleted with a deletion time, an empty placeholder and its text kept as a revision');
    if (p.edited_after_due && !p.revisions.length) bad(p, 'is marked edited after due without a revision');
    let last = c.parse(p.posted_at);
    for (const r of p.revisions) {
      const at = c.parse(r.replaced_at);
      if (at < last || at > nowMs) bad(p, 'has revisions out of order or after the clock');
      last = at;
    }
    if (p.deleted && (c.parse(p.deleted_at) < last || c.parse(p.deleted_at) > nowMs)) bad(p, 'is deleted before its last change or after the clock');
    const parent = p.parent_post_id === null ? null : posts.get(p.parent_post_id);
    if (parent && c.parse(p.posted_at) < c.parse(parent.posted_at)) bad(p, 'is a reply posted before its parent');
    if (parent && parent.deleted && c.parse(p.posted_at) > c.parse(parent.deleted_at)) bad(p, 'answers a post deleted before it');
    if (parent && isMine(parent) && parent.deleted && !isMine(p) && !p.deleted && c.parse(p.posted_at) <= c.parse(parent.deleted_at)) bad(parent, 'was deleted after others replied');
  }
}

module.exports = {
  ops:{'discussions.get':get, 'discussions.post':post, 'discussions.edit':edit, 'discussions.delete':remove},
  events:{'discussion.classmate_posted':classmatePosted},
  studentActed, workState, validate, countedReplies
};
