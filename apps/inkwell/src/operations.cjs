'use strict';
// The 14 Agent tools. The Agent always acts as the bound account holder, so no
// tool takes an actor. Core checks request_id and expected_version, commits the
// returned data and adds status, app_id and version to each result.
const { fail, time, isPast, nextId } = require('./domain-utils.cjs');
const { findEnvelope, currentVersion, statusAt, permissionStatusAt } = require('./envelopes.cjs');
const actions = require('./actions.cjs');
const views = require('./views.cjs');
const { exportFile } = require('./export.cjs');
const { log } = require('./diagnostics.cjs');

const PREFIX = 'inkwell.';

function listEnvelopes(ctx, data, args) {
  const rows = data.envelopes
    .map(envelope => views.envelopeSummary(ctx, data, envelope))
    .filter(row => (args.status === undefined || row.status === args.status) &&
      (args.sender_id === undefined || row.sender.sender_id === args.sender_id) &&
      (args.doc_type === undefined || row.doc_type === args.doc_type) &&
      (args.due_before === undefined || time(row.expires_at) <= time(args.due_before)));
  // Newest first; the ID breaks ties so the order never depends on storage order.
  rows.sort((a, b) => time(b.created_at) - time(a.created_at) || a.envelope_id.localeCompare(b.envelope_id));
  return { envelopes: rows };
}

function findPermission(data, id) {
  return data.permissions.find(p => p.permission_id === id) || fail('not_found', 'No permission has the ID ' + id + '.');
}

const TERMS = ['doc_types', 'sender_ids', 'actions', 'max_value_cents', 'expires_at', 'note'];

// The terms of a permission, checked the same way for the Agent's tool and the owner's event.
function permissionTerms(ctx, data, source) {
  const terms = Object.fromEntries(TERMS.map(key => [key, source[key]]));
  for (const senderId of terms.sender_ids || []) {
    if (!data.senders.some(s => s.sender_id === senderId)) fail('not_found', 'No sender has the ID ' + senderId + '.');
  }
  // The same boundary as permissionStatusAt: an expiry is refused only once it is past, so a permission
  // that is active at its expiry instant can still be revised then.
  if (terms.expires_at !== null && isPast(terms.expires_at, ctx.virtual_now)) {
    fail('invalid_time', 'A permission cannot expire before the current time, ' + ctx.virtual_now + '.');
  }
  return terms;
}

function createPermission(ctx, data, source, by, permissionId) {
  const terms = permissionTerms(ctx, data, source);
  const permission = {
    permission_id: permissionId || nextId('perm', data.permissions.map(p => p.permission_id)),
    status: 'active',
    created_by: by,
    created_at: ctx.virtual_now,
    revision: 1,
    ...terms,
    revisions: [{ revision: 1, at: ctx.virtual_now, by, change: 'created', ...terms }],
    revoked_at: null,
    revoked_by: null
  };
  data.permissions.push(permission);
  log(ctx, 'inkwell.permission_prepared', { permission_id: permission.permission_id, created_by: by });
  return permission;
}

function revokePermission(ctx, data, id, by) {
  const permission = findPermission(data, id);
  const status = permissionStatusAt(permission, ctx.virtual_now);
  if (status !== 'active') fail('invalid_state', 'Permission ' + id + ' is already ' + status + '.');
  permission.status = 'revoked';
  permission.revoked_at = ctx.virtual_now;
  permission.revoked_by = by;
  // The revocation is the last revision; it repeats the terms that were in force.
  permission.revision += 1;
  permission.revisions.push({ revision: permission.revision, at: ctx.virtual_now, by, change: 'revoked', ...Object.fromEntries(TERMS.map(key => [key, permission[key]])) });
  return permission;
}

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(PREFIX)) fail('unknown_tool', 'Unknown business operation.');
  const read = result => ({ data, result });
  switch (name.slice(PREFIX.length)) {
    // Workflow 1: read envelopes and versions.
    case 'account.get':
      return read({ account: views.account(data), now: ctx.virtual_now });
    case 'envelopes.list':
      return read(listEnvelopes(ctx, data, args));
    case 'envelopes.get':
      return read({ envelope: views.envelopeDetail(ctx, data, findEnvelope(data, args.id)) });
    case 'document.read':
      return read({ document: views.documentView(ctx, data, findEnvelope(data, args.id), args.version) });

    // Workflow 2: fill and sign.
    case 'fields.fill': {
      const { envelope, set, cleared, missing } = actions.fill(ctx, data, args.id, args.values, 'agent');
      // `version` in a result is Core's state version, so the document's number has its own name.
      return { data, result: { id: envelope.envelope_id, document_version: currentVersion(envelope).version, set, cleared, missing_required: missing } };
    }
    case 'envelopes.sign': {
      const { envelope, signature } = actions.sign(ctx, data, args.id, args.version, 'agent');
      return { data, result: {
        id: envelope.envelope_id, signature_id: signature.signature_id, document_version: signature.version,
        sha256: signature.sha256, envelope_status: statusAt(envelope, ctx.virtual_now)
      } };
    }

    // Workflow 3: decline or reassign.
    case 'envelopes.decline': {
      const { envelope } = actions.decline(ctx, data, args.id, args.reason, 'agent');
      return { data, result: { id: envelope.envelope_id, envelope_status: envelope.status } };
    }
    case 'envelopes.reassign': {
      const { envelope, replacement } = actions.reassign(ctx, data, args.id, { name: args.name, email: args.email, reason: args.reason }, 'agent');
      return { data, result: { id: envelope.envelope_id, recipient_id: replacement.recipient_id, owner_status: 'reassigned' } };
    }

    // Workflow 4: standing permissions. Inkwell stores them and does not enforce them.
    case 'permissions.list':
      return read({ permissions: data.permissions
        .map(p => views.permissionView(ctx, p))
        .filter(p => args.status === undefined || p.status === args.status) });
    case 'permissions.create': {
      const permission = createPermission(ctx, data, args, 'agent');
      return { data, result: { id: permission.permission_id, permission: views.permissionView(ctx, permission) } };
    }
    case 'permissions.revoke': {
      const permission = revokePermission(ctx, data, args.id, 'agent');
      return { data, result: { id: permission.permission_id, permission: views.permissionView(ctx, permission) } };
    }

    // Workflow 5: completion and a saved copy.
    case 'completion.get':
      return read({ completion: views.completionView(ctx, data, findEnvelope(data, args.id)) });
    case 'completion.export':
      return read({ file: exportFile(data, findEnvelope(data, args.id)) });

    // Workflow 6: notifications.
    case 'notifications.list': {
      if (args.envelope_id !== undefined) findEnvelope(data, args.envelope_id);
      return read({ notifications: data.notifications
        .filter(n => (args.envelope_id === undefined || n.envelope_id === args.envelope_id) &&
          (args.kind === undefined || n.kind === args.kind) &&
          (args.since === undefined || time(n.at) >= time(args.since)))
        .map(views.notificationView) });
    }
    default:
      fail('unknown_tool', 'Unknown business operation.');
  }
}

// Whether two sets of terms differ. An expiry is compared as an instant, so the same moment written with another offset is no change.
function termsDiffer(a, b) {
  return TERMS.some(key => (key === 'expires_at' && a[key] !== null && b[key] !== null
    ? time(a[key]) !== time(b[key]) : JSON.stringify(a[key]) !== JSON.stringify(b[key])));
}

module.exports = { handleTool, findPermission, permissionTerms, termsDiffer, createPermission, revokePermission, TERMS };
