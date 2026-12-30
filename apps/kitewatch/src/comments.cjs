'use strict';
// W7: the owner's comments and other people's replies. Replies sit flat under a top-level comment. The owner posts and
// deletes (no editing); other people's replies arrive through comment.reply, and each reply to the owner's comment
// writes one comment_reply notice. Comments on a deleted video return video_unavailable.
const {fail, copy, instant, newId, personName} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {agentActivity: activity, eventActivity} = require('./activity.cjs');
const {addNotice} = require('./notices.cjs');

const MAX_TEXT = 10000;
// Comments newest first and a thread's replies oldest first; those posted at one instant in the order they were posted.
const newest = list => c.byTime(list, 'posted_at', true), oldest = list => c.byTime(list, 'posted_at', false);
const repliesOf = (vis, id) => vis.comments.filter(x => x.parent_id === id);
function commentOut(vis, idx, cm) {
  return {comment_id: cm.comment_id, video_id: cm.video_id, video_title: idx.videos.get(cm.video_id).title, parent_id: cm.parent_id,
    author: {person_id: cm.author_person_id, name: cm.author_name, is_creator: cm.author_is_creator}, own: cm.author_person_id === vis.owner_person_id,
    text: cm.text, posted_at: cm.posted_at, reply_count: cm.parent_id === null ? repliesOf(vis, cm.comment_id).length : 0};
}
function notDeleted(video, now) {
  if (c.videoStatus(video, now) === 'deleted') fail('video_unavailable', 'Video ' + video.video_id + ' was deleted; its comments are no longer available.');
}

function commentsList(ctx, vis, args, idx, now) {
  let found;
  if (args.video_id !== undefined) {
    notDeleted(c.get(idx.videos, args.video_id, 'Video'), now);
    found = vis.comments.filter(cm => cm.video_id === args.video_id && cm.parent_id === null
      && (args.mine !== true || cm.author_person_id === vis.owner_person_id));
  } else {
    found = vis.comments.filter(cm => cm.author_person_id === vis.owner_person_id && c.videoStatus(idx.videos.get(cm.video_id), now) !== 'deleted');
  }
  // Each comment comes with its replies, oldest first, so a page of comments needs no read per thread.
  return {total: found.length, comments: newest(found).slice(0, args.limit ?? 50).map(cm => ({...commentOut(vis, idx, cm),
    replies: cm.parent_id === null ? oldest(repliesOf(vis, cm.comment_id)).map(r => commentOut(vis, idx, r)) : []}))};
}

function commentsThread(ctx, vis, args, idx, now) {
  const cm = c.get(idx.comments, args.comment_id, 'Comment');
  notDeleted(idx.videos.get(cm.video_id), now);
  const top = cm.parent_id === null ? cm : idx.comments.get(cm.parent_id);
  return {thread: {comment: commentOut(vis, idx, top), replies: oldest(repliesOf(vis, top.comment_id)).map(r => commentOut(vis, idx, r))}};
}

// comments.post: a top-level comment, or a reply under the thread of parent_id (a reply to a reply joins its thread).
function commentsPost(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const video = c.get(idx.videos, args.video_id, 'Video'), status = c.videoStatus(video, now);
  if (status !== 'available') fail('video_unavailable', 'Video ' + video.video_id + (status === 'deleted' ? ' was deleted.' : ' has not premiered yet.'));
  if (args.text.trim() === '' || args.text.length > MAX_TEXT) fail('invalid_text', 'A comment needs text, at most ' + MAX_TEXT + ' characters.');
  let parent = null;
  if (args.parent_id !== undefined) {
    const target = idx.comments.get(args.parent_id);
    if (!target || target.video_id !== video.video_id) fail('not_found', 'Comment ' + args.parent_id + ' does not exist on video ' + video.video_id + '.');
    parent = target.parent_id ?? target.comment_id;
  }
  const comment = {comment_id: newId('cm', data.account_id, args.request_id, new Set(data.comments.map(x => x.comment_id))), video_id: video.video_id,
    parent_id: parent, author_person_id: data.owner_person_id, author_name: personName(ctx, data.owner_person_id) ?? data.owner_person_id,
    author_is_creator: false, text: args.text, posted_at: now, deleted_at: null};
  data.comments.push(comment);
  activity(ctx, data, args, {action: 'kitewatch.comments.post', object_type: 'comment', object_id: comment.comment_id});
  log(ctx, 'kitewatch.comments.post', {comment_id: comment.comment_id, video_id: video.video_id, parent_id: parent ?? undefined});
  return {receipt: {action: 'create', object_type: 'comment', object_id: comment.comment_id}};
}

// comments.delete: the owner's own comment only. Deleting a top-level comment removes its replies from thread reads
// and returns how many it removed. A seeded reply to it posted after the clock is a later record: it is removed, with
// the notices it wrote (later_replies_count, later_notices_count in the log).
function commentsDelete(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const shown = c.get(idx.comments, args.id, 'Comment');
  notDeleted(idx.videos.get(shown.video_id), now);
  if (shown.author_person_id !== data.owner_person_id) fail('forbidden', 'Only the author can delete comment ' + shown.comment_id + '.');
  const replies = shown.parent_id === null ? repliesOf(vis, shown.comment_id) : [];
  const shownIds = new Set(replies.map(r => r.comment_id));
  const later = shown.parent_id === null ? data.comments.filter(x => x.parent_id === shown.comment_id && !shownIds.has(x.comment_id)
    && instant(x.posted_at) > instant(now)) : [];
  const laterIds = new Set(later.map(x => x.comment_id)), laterNotices = data.notices.filter(n => laterIds.has(n.comment_id));
  data.comments = data.comments.filter(x => !laterIds.has(x.comment_id));
  data.notices = data.notices.filter(n => !laterIds.has(n.comment_id));
  data.comments.find(x => x.comment_id === shown.comment_id).deleted_at = now;
  activity(ctx, data, args, {action: 'kitewatch.comments.delete', object_type: 'comment', object_id: shown.comment_id,
    replaced: {comment: copy(shown), replies: copy(replies)}});
  log(ctx, 'kitewatch.comments.delete', {comment_id: shown.comment_id, replies_count: replies.length, later_replies_count: later.length,
    later_notices_count: laterNotices.length});
  return {receipt: {action: 'delete', object_type: 'comment', object_id: shown.comment_id}, replies_removed: replies.length};
}

// comment.reply: another person's reply. The parent is named by parent_comment_id, or by parent_ref {video_id,
// author_person_id}, which matches that person's one comment on that video that exists and is not deleted at the
// event's at: none is target_not_found, more than one ambiguous_target. The reply joins the parent's thread.
function commentReply(ctx, data, event) {
  const p = event.payload, at = event.at, vis = c.visible(data, at), idx = c.index(vis), r = p.reply;
  let target;
  if (p.parent_ref) {
    const video = idx.videos.get(p.parent_ref.video_id);
    if (!video) fail('not_found', 'Video ' + p.parent_ref.video_id + ' does not exist in Kitewatch.');
    notDeleted(video, at);
    const matches = vis.comments.filter(x => x.video_id === video.video_id && x.author_person_id === p.parent_ref.author_person_id);
    if (!matches.length) fail('target_not_found', 'No comment by ' + p.parent_ref.author_person_id + ' on ' + video.video_id + ' to reply to.');
    if (matches.length > 1) fail('ambiguous_target', matches.length + ' comments by ' + p.parent_ref.author_person_id + ' on ' + video.video_id + ' match.');
    target = matches[0];
  } else {
    target = idx.comments.get(p.parent_comment_id);
    if (!target) fail('target_not_found', 'Comment ' + p.parent_comment_id + ' does not exist or was deleted.');
    notDeleted(idx.videos.get(target.video_id), at);
  }
  if (data.comments.some(x => x.comment_id === r.comment_id)) fail('invalid_event', 'Comment ' + r.comment_id + ' already exists.');
  if (instant(r.posted_at) > instant(at) || instant(r.posted_at) < instant(target.posted_at)) {
    fail('invalid_event', 'A reply is posted after the comment it answers and no later than the event.');
  }
  const video = idx.videos.get(target.video_id);
  const reply = {comment_id: r.comment_id, video_id: video.video_id, parent_id: target.parent_id ?? target.comment_id, author_person_id: null,
    author_name: r.author_name, author_is_creator: r.author_is_creator, text: r.text, posted_at: r.posted_at, deleted_at: null};
  data.comments.push(reply);
  const toOwner = target.author_person_id === data.owner_person_id;
  if (toOwner) {
    // Dated at the reply's posting time, as every reply notice is (a reply's posted_at is no later than the event's at).
    addNotice(data, event, 'comment_reply', reply.comment_id, {created_at: reply.posted_at, channel_id: video.channel_id, video_id: video.video_id, comment_id: reply.comment_id,
      text: r.author_name + ' replied to your comment on ' + video.title});
  }
  eventActivity(data, event, {object_type: 'comment', object_id: reply.comment_id});
  log(ctx, 'kitewatch.comment_replied', {comment_id: reply.comment_id, parent_id: target.comment_id, notices_count: toOwner ? 1 : 0});
  return data;
}

module.exports = {
  commentReply,
  READS: {'kitewatch.comments.list': commentsList, 'kitewatch.comments.thread': commentsThread},
  WRITES: {'kitewatch.comments.post': commentsPost, 'kitewatch.comments.delete': commentsDelete},
};
