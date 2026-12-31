'use strict';
// Send: the Send page, its drawer and the public page a recipient opens. A Send stops
// being reachable at its deletion date, at its expiration date, once its access count
// reaches the maximum, or when it is disabled. Organization policies ("Manage Send and
// share") limit what the account holder may create and change.
const nodeCrypto = require('node:crypto');
const {fail} = require('../domain-utils.cjs');
const {nextId, find} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const orgEvents = require('../core/org-events.cjs');
const {myMember, confirmedIn, needPremium, premiumSource} = require('../core/plans.cjs');
const {applying} = require('../core/policies.cjs');
const {fold} = require('../core/items.cjs');
const time = require('../time.cjs');

const ms = Date.parse;
const HOST = 'vault.keyhollow.example';
const MAX_FILE_BYTES = 524288000;
// The drawer's "Deletion date" options, in hours, as the policy also stores them.
const DELETION = {'1 hour':1, '1 day':24, '2 days':48, '3 days':72, '7 days':168, '14 days':336, '30 days':720};
const SEND_CONTROLS = 21;
const SORTS = ['name', 'deletion_date'];
const UNAVAILABLE = 'The Send you are trying to access does not exist or is no longer available.';
const REMOVED = 'Due to an Enterprise policy, you are only able to delete an existing Send.';
const LINK = new RegExp('^https://' + HOST.replace(/\./g, '\\.') + '/#/send/([A-Za-z0-9_-]{22})/([A-Za-z0-9_-]{22})/?$');
const label = type => type === 'text' ? 'Text' : 'File';
// Bitwarden's event types: created, created with a password, edited, deleted and accessed.
const EVENTS_FOR = {text:{created:2500, created_password:2502, updated:2506, deleted:2508, accessed:2510},
  file:{created:2503, created_password:2505, updated:2507, deleted:2509, accessed:2511}};

// What the "Manage Send and share" policies that bind the account holder allow. Each
// organization's allowed types narrow the choice, and none in common turns Send off.
function sendPolicy(data) {
  const rules = applying(data, SEND_CONTROLS);
  let types = ['text', 'file'];
  for (const r of rules) if (Array.isArray(r.data.allowed_send_types)) types = types.filter(t => r.data.allowed_send_types.includes(t));
  const fixed = rules.find(r => r.data.deletion_hours);
  const access = rules.map(r => r.data.who_can_access);
  return {removed:rules.some(r => r.data.disable_send) || !types.length, types, hide_email:!rules.some(r => r.data.disable_hide_email),
    deletion:fixed ? {hours:fixed.data.deletion_hours, organization:data.organizations.find(o => o.id === fixed.organization_id).name} : null,
    who_can_access:access.includes('email_verification') ? 'email_verification' : access.includes('password') ? 'password' : 'any'};
}
const blockedByPolicy = (send, policy) => policy.removed || !policy.types.includes(send.type);
function needEditable(send, policy) {
  if (policy.removed) fail('organization_access_denied', REMOVED);
  if (!policy.types.includes(send.type)) {
    fail('organization_access_denied', label(send.type) + ' Sends are not allowed for your organization. This Send will automatically expire at the set deletion date.');
  }
}

// The App encrypts nothing, so the key part of a link is derived from the seed instead
// of stored. It only proves that the caller holds the whole link.
const linkKey = (data, send) => nodeCrypto.createHmac('sha256', data.random_seed).update('send-key:' + send.access_id).digest().subarray(0, 16).toString('base64url');
const linkOf = (data, send) => `https://${HOST}/#/send/${send.access_id}/${linkKey(data, send)}`;

const isPast = (instant, now) => instant !== null && ms(now) >= ms(instant);
const exhausted = send => send.max_access_count !== null && send.access_count >= send.max_access_count;
const reachable = (send, now) => !isPast(send.deletion_date, now) && !isPast(send.expiration_date, now) && !exhausted(send) && !send.disabled;

function sendRow(send, now, policy) {
  return {id:send.id, type:send.type, name:send.name, deletion_date:send.deletion_date, expiration_date:send.expiration_date,
    password_protected:send.password !== null, expired:isPast(send.expiration_date, now), max_access_count_reached:exhausted(send),
    pending_deletion:isPast(send.deletion_date, now), disabled:send.disabled, policy_disabled:blockedByPolicy(send, policy), available:reachable(send, now)};
}
function sendView(data, send, now, policy) {
  return {...sendRow(send, now, policy), notes:send.notes, text:send.text ? {...send.text} : null,
    file:send.file ? {file_name:send.file.file_name, size:send.file.size} : null, link:blockedByPolicy(send, policy) ? null : linkOf(data, send),
    max_access_count:send.max_access_count, access_count:send.access_count,
    views_left:send.max_access_count === null ? null : send.max_access_count - send.access_count, hide_email:send.hide_email,
    created_at:send.created_at, revision_date:send.revision_date};
}

// Send events go to every organization the account holder is confirmed in whose plan
// keeps event logs, as user events do.
function recordSend(data, send, kind, at) {
  for (const org of data.organizations) {
    if (!confirmedIn(org)) continue;
    if (kind === 'accessed') {
      // A recipient opens a link without an account, so the event names only the Send's creator.
      orgEvents.record(data, org, EVENTS_FOR[send.type].accessed, {send_id:send.id, member_id:myMember(org).id}, at);
    } else {
      orgEvents.recordMine(data, org, EVENTS_FOR[send.type][kind], {send_id:send.id}, at);
    }
  }
}
// One opening of a Send, by the access page or by an outside recipient.
function open(data, send, at) {
  if (!reachable(send, at)) fail('send_closed', UNAVAILABLE);
  send.access_count += 1;
  recordSend(data, send, 'accessed', at);
}

function deletionDate(data, choice, now, policy) {
  let hours;
  if (policy.deletion) {
    // The select is disabled and holds the organization's period.
    if (choice !== undefined && DELETION[choice] !== policy.deletion.hours) fail('organization_access_denied', policy.deletion.organization + ' has set this deletion date.');
    hours = policy.deletion.hours;
  } else {
    if (!Object.hasOwn(DELETION, choice)) fail('invalid_value', 'Deletion date is one of ' + Object.keys(DELETION).join(', ') + '.');
    hours = DELETION[choice];
  }
  return time.iso(ms(now) + hours * 3600000, data.account.time_zone);
}
function checkName(name) {
  const value = typeof name === 'string' ? name.trim() : '';
  if (!value) fail('invalid_value', 'Send name: Input is required.');
  return value;
}
function checkMaxAccess(value, accessCount) {
  if (value === null) return null;
  if (value < 1) fail('invalid_value', 'Input value must be at least 1.');
  // The record cannot show more openings than its limit, so a limit below the count is refused.
  if (value < accessCount) fail('invalid_value', `This Send has been opened ${accessCount} times, so its maximum access count cannot be lower.`);
  return value;
}
const hashed = (data, password) => crypto.saltedHash(password, draw(data, 'send-password'));
const note = value => typeof value === 'string' && value ? value : null;
// The drawer's line after saving: the time left, rounded up, in hours below a day.
function availability(send, now) {
  const hours = Math.ceil((ms(send.deletion_date) - ms(now)) / 3600000);
  const left = hours < 24 ? (hours === 1 ? '1 hour' : hours + ' hours') : (Math.ceil(hours / 24) === 1 ? '1 day' : Math.ceil(hours / 24) + ' days');
  return 'Copy and share this Send link. The Send will be available to anyone with the link' + (send.password ? ' and password you set' : '') +
    ' for the next ' + left + '.';
}

const READS = {
  'keyhollow.sends.list'(ctx, data, args) {
    if (args.type !== undefined && !['text', 'file'].includes(args.type)) fail('invalid_value', 'Send types are text and file.');
    if (args.sort !== undefined && !SORTS.includes(args.sort)) fail('invalid_value', 'Sort by ' + SORTS.join(' or ') + '.');
    const now = ctx.virtual_now, policy = sendPolicy(data), search = args.search ? fold(args.search.trim()) : '';
    const text = s => fold([s.name, s.notes, s.text?.text, s.file?.file_name].filter(Boolean).join('\n'));
    const rows = data.sends.filter(s => (args.type === undefined || s.type === args.type) && (!search || text(s).includes(search)))
      .map(s => sendRow(s, now, policy));
    const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'}) || a.id.localeCompare(b.id);
    const sign = args.direction === 'desc' ? -1 : 1;
    rows.sort((a, b) => sign * (args.sort === 'deletion_date' ? ms(a.deletion_date) - ms(b.deletion_date) || byName(a, b) : byName(a, b)));
    const premium = !!premiumSource(data, now);
    return {sends:rows, count:rows.length, send_removed:policy.removed,
      available_types:policy.removed ? [] : policy.types.filter(t => t === 'text' || premium)};
  },
  'keyhollow.send.get'(ctx, data, args) {
    return {send:sendView(data, find(data.sends, args.id, 'Send'), ctx.virtual_now, sendPolicy(data))};
  }
};

const WRITES = {
  'keyhollow.send.create'(ctx, data, args) {
    const now = ctx.virtual_now, policy = sendPolicy(data);
    if (policy.removed) fail('organization_access_denied', REMOVED);
    if (!policy.types.includes(args.type)) fail('organization_access_denied', label(args.type) + ' Sends are not allowed for your organization');
    if (args.type === 'file') needPremium(data, now);
    if (policy.who_can_access === 'email_verification') {
      fail('not_supported', 'Your organization lets Sends reach only specific people, who verify their email with a code. Keyhollow cannot send those codes, so it cannot create this Send.');
    }
    if (args.type === 'text' && args.file !== undefined) fail('invalid_value', 'A text Send has no file.');
    if (args.type === 'file' && (args.text !== undefined || args.hide_text !== undefined)) fail('invalid_value', 'A file Send has no text.');
    const send = {id:nextId(data, 'send'), access_id:draw(data, 'send-access-id').bytes(16).toString('base64url'), type:args.type, name:checkName(args.name),
      notes:note(args.notes), text:null, file:null, password:null, max_access_count:checkMaxAccess(args.max_access_count ?? null, 0), access_count:0,
      deletion_date:deletionDate(data, args.deletion ?? (policy.deletion ? undefined : '7 days'), now, policy), expiration_date:null,
      hide_email:!!args.hide_email, disabled:false, created_at:now, revision_date:now};
    // The drawer has no separate expiration field; it saves the deletion date as the expiration too.
    send.expiration_date = send.deletion_date;
    if (send.hide_email && !policy.hide_email) fail('organization_access_denied', 'Your organization requires email visibility. Uncheck "Hide your email from viewers" to save.');
    if (args.password) send.password = hashed(data, args.password);
    else if (policy.who_can_access === 'password') fail('invalid_value', 'Password: Input is required.');
    if (args.type === 'text') {
      if (typeof args.text !== 'string' || !args.text) fail('invalid_value', 'Text to share: Input is required.');
      send.text = {text:args.text, hidden:!!args.hide_text};
    } else {
      const f = args.file;
      if (!f?.filename) fail('invalid_value', 'File to share: Input is required.');
      const size = Buffer.from(String(f.base64 ?? ''), 'base64').length;
      if (size > MAX_FILE_BYTES) fail('invalid_value', 'Maximum file size is 500 MB.');
      if (!ctx.assets) fail('not_supported', 'This host does not provide file storage.');
      const [assetId] = ctx.assets.add({object_type:'send', object_id:send.id, files:[{filename:f.filename, mime_type:f.mime_type, base64:f.base64,
        sha256:f.sha256, ...(f.media ? {media:f.media} : {})}]});
      send.file = {file_name:f.filename, size, asset_id:assetId};
    }
    data.sends.push(send);
    recordSend(data, send, send.password ? 'created_password' : 'created', now);
    return {send:sendView(data, send, now, policy), message:'Send created successfully!', availability:availability(send, now)};
  },
  'keyhollow.send.update'(ctx, data, args) {
    const send = find(data.sends, args.id, 'Send'), now = ctx.virtual_now, policy = sendPolicy(data);
    needEditable(send, policy);
    if (send.type === 'file' && (args.text !== undefined || args.hide_text !== undefined)) fail('invalid_value', 'A file Send has no text.');
    const before = JSON.stringify(send);
    if (args.name !== undefined) send.name = checkName(args.name);
    if (args.notes !== undefined) send.notes = note(args.notes);
    if (args.text !== undefined) {
      if (typeof args.text !== 'string' || !args.text) fail('invalid_value', 'Text to share: Input is required.');
      send.text.text = args.text;
    }
    if (args.hide_text !== undefined) send.text.hidden = args.hide_text;
    if (args.deletion !== undefined) {
      if (policy.deletion) fail('organization_access_denied', policy.deletion.organization + ' has set this deletion date.');
      send.deletion_date = send.expiration_date = deletionDate(data, args.deletion, now, policy);
    }
    if (args.max_access_count !== undefined) send.max_access_count = checkMaxAccess(args.max_access_count, send.access_count);
    if (args.password) {
      if (send.password) fail('not_allowed_for_status', 'This Send already has a password. Remove it first to set a new one.');
      send.password = hashed(data, args.password);
    }
    if (args.hide_email !== undefined) send.hide_email = args.hide_email;
    if (send.hide_email && !policy.hide_email) fail('organization_access_denied', 'Your organization requires email visibility. Uncheck "Hide your email from viewers" to save.');
    if (JSON.stringify(send) === before) fail('invalid_value', 'The update changes nothing.');
    send.revision_date = now;
    recordSend(data, send, 'updated', now);
    return {send:sendView(data, send, now, policy), message:'Item saved'};
  },
  'keyhollow.send.delete'(ctx, data, args) {
    const send = find(data.sends, args.id, 'Send');
    data.sends = data.sends.filter(s => s !== send);
    recordSend(data, send, 'deleted', ctx.virtual_now);
    return {id:send.id, message:'Send deleted'};
  },
  'keyhollow.send.remove_password'(ctx, data, args) {
    const send = find(data.sends, args.id, 'Send'), now = ctx.virtual_now, policy = sendPolicy(data);
    needEditable(send, policy);
    if (!send.password) fail('not_allowed_for_status', 'This Send has no password.');
    if (send.disabled) fail('not_allowed_for_status', 'This Send is disabled.');
    if (policy.who_can_access !== 'any') fail('organization_access_denied', 'Your organization requires a password or email verification on every Send.');
    Object.assign(send, {password:null, revision_date:now});
    recordSend(data, send, 'updated', now);
    return {send:sendView(data, send, now, policy), message:'Password removed'};
  },
  'keyhollow.send.access'(ctx, data, args) {
    const link = LINK.exec(String(args.url ?? '').trim());
    if (!link) fail('invalid_value', `Give the whole Send link, in the form https://${HOST}/#/send/<access ID>/<key>.`);
    const send = data.sends.find(s => s.access_id === link[1]), now = ctx.virtual_now;
    if (!send) fail('not_found', UNAVAILABLE);
    if (link[2] !== linkKey(data, send)) fail('invalid_value', 'An unexpected error has occurred while loading this Send. Try again later.');
    if (!reachable(send, now)) fail('send_closed', UNAVAILABLE);
    if (send.password) {
      if (!args.password) fail('invalid_value', 'Enter the password to view this Send. Don\'t know the password? Ask the sender for the password needed to access this Send.');
      if (!crypto.verifySecret(args.password, send.password)) fail('invalid_value', 'Invalid password. Ask the sender for the password needed to access this Send.');
    }
    open(data, send, now);
    let file = null;
    if (send.file) {
      if (!ctx.assets) fail('not_supported', 'This host does not provide file storage.');
      const stored = ctx.assets.read(send.file.asset_id);
      file = {file_name:send.file.file_name, size:send.file.size, mime_type:stored.mime_type, base64:stored.base64, sha256:stored.sha256};
    }
    const email = send.hide_email ? null : data.account.email;
    return {send:{name:send.name, type:send.type, text:send.text ? {...send.text} : null, file, sender_email:email, expiration_date:send.expiration_date,
      warning:email ? null : 'The Keyhollow user who created this Send has chosen to hide their email address. You should ensure you trust the source of this link before using or downloading its content.'},
    message:email ? `Keyhollow member ${email} shared the following with you` : 'View Send'};
  }
};

// Someone the account holder shared a link with opens it.
const EVENTS = {
  'keyhollow.send.accessed'(ctx, data, p, at) {
    open(data, find(data.sends, p.send_id, 'Send'), at);
  }
};

function validate(data, bad, {unique}) {
  unique(data.sends, 'Send');
  for (const s of data.sends) {
    const where = 'Send ' + s.id;
    if ((s.type === 'text') !== (s.text !== null) || (s.type === 'file') !== (s.file !== null)) bad(where + ' must hold exactly the block of its type.');
    if (s.max_access_count !== null && s.access_count > s.max_access_count) bad(where + ' was opened more often than its limit.');
    if (ms(s.deletion_date) <= ms(s.created_at) || (s.expiration_date !== null && ms(s.expiration_date) <= ms(s.created_at))) {
      bad(where + ' must end after it was created.');
    }
    if (ms(s.revision_date) < ms(s.created_at)) bad(where + ' was revised before it was created.');
  }
}
// A Send link names its access ID only, so one ID may open one Send in the whole seed.
function validateShared(data, bad) {
  const ids = data.accounts.flatMap(a => a.sends.map(s => s.access_id));
  if (new Set(ids).size !== ids.length) bad('Two Sends share an access ID.');
}
module.exports = {READS, WRITES, EVENTS, DELETION, validate, validateShared};
