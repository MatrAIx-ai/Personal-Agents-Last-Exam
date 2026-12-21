'use strict';
/*
 * Provider Services messages.
 * Handlers: (ctx, data, args) -> {data, result}; result has exactly the keys of the operation's output in
 * src/contract.cjs, without status, app_id and version (Core adds them). Writes change and return data.
 * Messages are stored oldest first; Corvane's replies arrive by the thread.replied event. A thread that
 * gets a message moves to the end of threads[], so that threads[] is in order of last message and
 * threads.list stays right when two messages carry the same time (Agent writes do not move the clock).
 */
const {fail, nextId, ENUMS, ID_PREFIX} = require('../contract.cjs');
const {memberRef} = require('./shared.cjs');
const {allIds} = require('../model.cjs');
const {newestFirst} = require('./workflow-shared.cjs');

function findThread(data, threadId) {
  const thread = data.threads.find(t => t.id === threadId);
  if (!thread) fail('not_found', 'No thread has the ID ' + threadId + '.');
  return thread;
}

/** The member, claim or estimate a thread is about; not_found when about.id names nothing. */
function aboutObject(data, about) {
  const candidates = {member: data.members, claim: data.claims, estimate: data.estimates}[about.kind];
  const found = candidates.find(x => x.id === about.id);
  if (!found) fail('not_found', 'No ' + about.kind + ' has the ID ' + about.id + '.');
  return found;
}

/** {kind, id, member}: member is the member itself, or the member of the claim or estimate. */
function aboutResult(data, about) {
  if (!about) return null;
  const object = aboutObject(data, about);
  const member = about.kind === 'member' ? object : data.members.find(m => m.id === object.member_id);
  return {kind: about.kind, id: about.id, member: memberRef(member)};
}

// A thread is open when created and stays open (ENUMS.thread_status), so the status is not stored.
const STATUS = 'open';

function threadResult(data, thread) {
  return {
    thread_id: thread.id,
    subject: thread.subject,
    status: STATUS,
    about: aboutResult(data, thread.about),
    messages: thread.messages.map(m => ({at: m.at, from: m.from, text: m.text}))
  };
}

const lastMessage = thread => thread.messages[thread.messages.length - 1];

/** threads.list: the thread with the most recent message first. */
function list(ctx, data) {
  return {
    data,
    result: {
      threads: newestFirst(data.threads, t => lastMessage(t).at).map(thread => ({
        thread_id: thread.id,
        subject: thread.subject,
        status: STATUS,
        about: aboutResult(data, thread.about),
        last_message_at: lastMessage(thread).at,
        last_from: lastMessage(thread).from,
        message_count: thread.messages.length
      }))
    }
  };
}

/** threads.get */
function get(ctx, data, args) {
  return {data, result: {thread: threadResult(data, findThread(data, args.thread_id))}};
}

/**
 * threads.send. With thread_id the message joins that thread; without it a new thread opens with
 * subject and, optionally, about. Text and subject are trimmed; a blank subject is the same as no
 * subject, and about: null the same as no about. The same text sent twice is stored twice (default
 * rule 10).
 */
function send(ctx, data, args) {
  const text = args.text.trim();
  if (!text) fail('invalid_input', 'Message text cannot be blank.');
  const subject = (args.subject ?? '').trim();
  const about = args.about ?? null;
  let thread;
  if (args.thread_id === undefined) {
    if (!subject) fail('invalid_input', 'A new thread needs a subject.');
    if (about) {
      if (!ENUMS.about_kind.includes(about.kind)) fail('invalid_input', 'A thread can be about a member, a claim or an estimate.');
      aboutObject(data, about);
    }
    thread = {id: nextId(ID_PREFIX.thread, allIds(data)), subject, ...(about ? {about: {kind: about.kind, id: about.id}} : {}), messages: []};
  } else {
    if (subject || about) fail('invalid_input', 'Subject and about are only for a new thread; leave them out to write in ' + args.thread_id + '.');
    thread = findThread(data, args.thread_id);
    data.threads.splice(data.threads.indexOf(thread), 1);
  }
  data.threads.push(thread);
  thread.messages.push({at: ctx.virtual_now, from: 'practice', text});
  return {data, result: {thread: threadResult(data, thread)}};
}

module.exports = {list, get, send};
