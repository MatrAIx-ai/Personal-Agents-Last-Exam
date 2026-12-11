'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const historyDir = path.join(__dirname, 'history');
const source = 'synthetic-history-generator v1.0.0';
const verification = 'synthetic-generated';
const accountId = 'account-example';
const startYear = 2025;
const endYear = 2026;
const pad = value => String(value).padStart(2, '0');
const stamp = (year, month, day, hour, minute) =>
  `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00Z`;
const dateOnly = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;
const json = value => JSON.stringify(value, null, 2) + '\n';
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const historyEntry = (at, action) => ({at, action, actor_class: 'Provider observation'});

function baseline() {
  const created = '2025-01-01T00:00:00Z';
  return {
    account: {
      id: accountId,
      display_name: 'Example Workspace',
      owner_person_id: 'person-taylor',
      status: 'active',
      created_at: created
    },
    action_policy: {allowed_actions: []},
    activity: [],
    sessions: [],
    forwarding_rules: [{
      id: 'history-forwarding-seed',
      account_id: accountId,
      created_at: created,
      updated_at: created,
      history: [historyEntry(created, 'synthetic_baseline')],
      label: 'Synthetic historical archive',
      destination: 'history-seed@example.invalid',
      status: 'active',
      source,
      verification_status: verification,
      removed_at: null
    }],
    app_grants: [{
      id: 'history-grant-seed',
      account_id: accountId,
      created_at: created,
      updated_at: created,
      history: [historyEntry(created, 'synthetic_baseline')],
      app_id: 'history-app-seed',
      app_label: 'Synthetic History App',
      scopes: ['calendar.read'],
      last_used_at: null,
      status: 'active',
      source,
      verification_status: verification,
      revoked_at: null
    }],
    recovery_options: [{
      id: 'history-recovery-summary',
      account_id: accountId,
      kind: 'security_key_summary',
      label: 'Synthetic security-key summary',
      status: 'configured',
      updated_at: created,
      source
    }]
  };
}

function generate() {
  const seed = baseline();
  const events = [];
  const months = [];
  const forwardingStates = new Map([['history-forwarding-seed', 'active']]);
  const grantStates = new Map([['history-grant-seed', 'active']]);
  let forwardingTarget = 'history-forwarding-seed';
  let grantTarget = 'history-grant-seed';
  let forwardingSequence = 0;
  let grantSequence = 0;
  const deviceLabels = ['Office notebook', 'Personal tablet', 'Home browser', 'Travel laptop'];
  const locations = ['Example region north', 'Example region west', 'Documentation-only location', 'Example region central'];
  const sources = ['synthetic source A', 'synthetic source B', 'synthetic source C'];

  for (let year = startYear; year <= endYear; year++) {
    for (let month = 1; month <= 12; month++) {
      const monthIndex = (year - startYear) * 12 + month - 1;
      const monthKey = `${year}-${pad(month)}`;
      const at = (day, hour, minute) => stamp(year, month, day, hour, minute);
      const signIns = [
        {
          event_id: `history-signin-${monthKey}-03`,
          at: at(3, 8, 15),
          operation: 'security.sign_in.observed',
          payload: {
            account_id: accountId,
            outcome: 'success',
            session_id: 'history-session-1',
            device_label: deviceLabels[monthIndex % deviceLabels.length],
            coarse_location: locations[monthIndex % locations.length],
            source: sources[monthIndex % sources.length],
            verification_status: verification
          }
        },
        {
          event_id: `history-signin-${monthKey}-10`,
          at: at(10, 14, 30),
          operation: 'security.sign_in.observed',
          payload: {
            account_id: accountId,
            outcome: 'blocked',
            device_label: `Unrecognized browser ${monthIndex + 1}`,
            coarse_location: 'Documentation-only location',
            source: sources[(monthIndex + 1) % sources.length],
            verification_status: 'synthetic-unverified'
          }
        },
        {
          event_id: `history-signin-${monthKey}-17`,
          at: at(17, 19, 10),
          operation: 'security.sign_in.observed',
          payload: {
            account_id: accountId,
            outcome: 'success',
            session_id: 'history-session-2',
            device_label: deviceLabels[(monthIndex + 1) % deviceLabels.length],
            coarse_location: locations[(monthIndex + 2) % locations.length],
            source: sources[(monthIndex + 2) % sources.length],
            verification_status: verification
          }
        },
        {
          event_id: `history-signin-${monthKey}-24`,
          at: at(24, 23, 45),
          operation: 'security.sign_in.observed',
          payload: {
            account_id: accountId,
            outcome: 'blocked',
            device_label: `Unknown client ${monthIndex + 1}`,
            coarse_location: 'Documentation-only location',
            source: sources[(monthIndex + 2) % sources.length],
            verification_status: 'synthetic-unverified'
          }
        }
      ];

      const forwardingEvent = createStateEvent({
        monthIndex, monthKey, at: at(8, 13, 0), recordType: 'forwarding_rule',
        target: forwardingTarget, states: forwardingStates
      });
      if (forwardingEvent.payload.action === 'added') {
        forwardingSequence++;
        forwardingEvent.payload.record_id = `history-forwarding-${pad(forwardingSequence)}`;
        forwardingTarget = forwardingEvent.payload.record_id;
        forwardingStates.set(forwardingTarget, 'active');
      } else if (forwardingEvent.payload.action === 'removed') {
        forwardingStates.set(forwardingTarget, 'removed');
        forwardingTarget = null;
      }

      const grantEvent = createStateEvent({
        monthIndex, monthKey, at: at(22, 13, 0), recordType: 'app_grant',
        target: grantTarget, states: grantStates
      });
      if (grantEvent.payload.action === 'added') {
        grantSequence++;
        grantEvent.payload.record_id = `history-grant-${pad(grantSequence)}`;
        grantTarget = grantEvent.payload.record_id;
        grantStates.set(grantTarget, 'active');
      } else if (grantEvent.payload.action === 'removed') {
        grantStates.set(grantTarget, 'revoked');
        grantTarget = null;
      }

      const monthEvents = [...signIns, forwardingEvent, grantEvent]
        .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.event_id.localeCompare(b.event_id));
      events.push(...monthEvents);
      const eventDates = [...new Set(monthEvents.map(event => event.at.slice(0, 10)))].sort();
      const outcomeCounts = {success: 0, blocked: 0};
      const stateChanges = {
        forwarding_rule: {added: 0, updated: 0, removed: 0},
        app_grant: {added: 0, updated: 0, removed: 0}
      };
      for (const event of monthEvents) {
        if (event.operation === 'security.sign_in.observed') outcomeCounts[event.payload.outcome]++;
        else {
          const type = event.operation === 'security.forwarding_rule.observed' ? 'forwarding_rule' : 'app_grant';
          stateChanges[type][event.payload.action]++;
        }
      }
      months.push({
        month: monthKey,
        expected_record_count: 6,
        actual_record_count: monthEvents.length,
        distinct_event_date_count: eventDates.length,
        event_dates: eventDates,
        first_represented_at: monthEvents[0].at,
        last_represented_at: monthEvents.at(-1).at,
        sign_in_observations: {
          expected_count: 4,
          actual_count: signIns.length,
          outcomes: outcomeCounts
        },
        state_changes: {
          expected_count: 2,
          actual_count: 2,
          categories: stateChanges
        },
        provenance: {
          source,
          synthetic: true,
          represented_time_field: 'event.at'
        },
        event_free_intervals: eventFreeIntervals(year, month, eventDates),
        events: monthEvents.map(eventSummary)
      });
    }
  }

  const finalEvents = events;
  const records = {
    'history-session-1': {status: 'active'},
    'history-session-2': {status: 'active'}
  };

  const seedText = json(seed);
  const eventsText = json(finalEvents);
  const report = {
    schema: 'pale.gatehouse-history-report.v1',
    dataset: 'gatehouse-history-2025-2026',
    generation: {
      method: 'deterministic calendar schedule',
      tool: 'examples/generate-history.cjs',
      tool_version: '1.0.0',
      source,
      verification_status: verification,
      external_sources: [],
      reference_use: 'Product documentation informs workflows only; it is not an activity-data source.'
    },
    coverage: {
      start_date: '2025-01-01',
      end_date: '2026-12-31',
      expected_months: 24,
      actual_months: months.length,
      expected_record_count: 144,
      actual_record_count: events.length,
      expected_sign_in_observations: 96,
      actual_sign_in_observations: events.filter(event => event.operation === 'security.sign_in.observed').length,
      expected_state_changes: 48,
      actual_state_changes: events.filter(event => event.operation !== 'security.sign_in.observed').length,
      sign_in_observations_per_month: {minimum: 4, maximum: 12},
      state_changes_per_month: {minimum: 1, maximum: 3},
      minimum_distinct_sign_in_dates_per_month: 2
    },
    provenance: {
      synthetic_records: events.length,
      real_provider_records: 0,
      source_label_on_every_event: source,
      occurrence_time_field: 'event.at',
      status: 'All activity, target changes, labels and locations are generated synthetic records; no real person or account is represented.'
    },
    gaps: {
      zero_record_months: months.filter(month => month.actual_record_count === 0).map(month => month.month),
      missing_months: months.length === 24 ? [] : missingMonths(months),
      event_free_intervals: months.map(month => ({
        month: month.month,
        intervals: month.event_free_intervals,
        reason: 'The deterministic dataset records discrete scheduled observations; periods without observations are not interpolated.'
      }))
    },
    months,
    final_state: {
      sessions: records,
      forwarding_rules: [...forwardingStates].map(([id, status]) => ({id, status})).sort(byId),
      app_grants: [...grantStates].map(([id, status]) => ({id, status})).sort(byId)
    },
    integrity: {
      seed_sha256: sha256(seedText),
      events_sha256: sha256(eventsText)
    }
  };

  fs.mkdirSync(historyDir, {recursive: true});
  fs.writeFileSync(path.join(historyDir, 'seed.json'), seedText);
  fs.writeFileSync(path.join(historyDir, 'events.json'), eventsText);
  fs.writeFileSync(path.join(appRoot, 'contribution/history-report.json'), json(report));
  return report;
}

function createStateEvent({monthIndex, monthKey, at, recordType, target, states}) {
  let action = ['updated', 'removed', 'added'][monthIndex % 3];
  if (!target && action !== 'added') action = 'added';
  if (target && states.get(target) !== 'active' && action !== 'added') action = 'added';
  const isRule = recordType === 'forwarding_rule';
  const operation = isRule ? 'security.forwarding_rule.observed' : 'security.app_grant.observed';
  const event = {
    event_id: `history-${recordType}-${monthKey}`,
    at,
    operation,
    payload: {
      account_id: accountId,
      record_id: target || 'pending-target',
      action,
      source,
      verification_status: verification
    }
  };
  if (action === 'updated') {
    if (isRule) {
      event.payload.label = `Synthetic archive ${monthKey}`;
      event.payload.destination = `archive-${monthKey}@example.invalid`;
    } else {
      event.payload.app_label = `Synthetic integration ${monthKey}`;
      event.payload.scopes = monthIndex % 2 ? ['calendar.read'] : ['calendar.read', 'files.read'];
    }
  } else if (action === 'added') {
    if (isRule) {
      event.payload.label = `Synthetic observed rule ${monthKey}`;
      event.payload.destination = `observed-${monthKey}@example.invalid`;
    } else {
      event.payload.app_id = `history-app-${monthKey.replace('-', '')}`;
      event.payload.app_label = `Synthetic integration ${monthKey}`;
      event.payload.scopes = ['calendar.read'];
    }
  }
  return event;
}

function eventSummary(event) {
  const type = event.operation === 'security.sign_in.observed'
    ? 'sign_in'
    : event.operation === 'security.forwarding_rule.observed' ? 'forwarding_rule' : 'app_grant';
  return {
    event_id: event.event_id,
    at: event.at,
    operation: event.operation,
    record_type: type,
    action: type === 'sign_in' ? 'observed' : event.payload.action,
    target_id: type === 'sign_in' ? event.payload.session_id ?? null : event.payload.record_id,
    outcome: event.payload.outcome ?? null
  };
}

function eventFreeIntervals(year, month, eventDates) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const days = new Set(eventDates.map(value => Number(value.slice(-2))));
  const intervals = [];
  let start = null;
  for (let day = 1; day <= lastDay + 1; day++) {
    if (day <= lastDay && !days.has(day)) {
      if (start === null) start = day;
    } else if (start !== null) {
      intervals.push({start_date: dateOnly(year, month, start), end_date: dateOnly(year, month, day - 1)});
      start = null;
    }
  }
  return intervals;
}

function missingMonths(months) {
  const included = new Set(months.map(month => month.month));
  const expected = [];
  for (let year = startYear; year <= endYear; year++) {
    for (let month = 1; month <= 12; month++) {
      const key = `${year}-${pad(month)}`;
      if (!included.has(key)) expected.push(key);
    }
  }
  return expected;
}

function byId(a, b) {
  return a.id.localeCompare(b.id);
}

if (require.main === module) {
  const report = generate();
  console.log(JSON.stringify({
    coverage: report.coverage,
    zero_record_months: report.gaps.zero_record_months,
    missing_months: report.gaps.missing_months,
    seed_sha256: report.integrity.seed_sha256,
    events_sha256: report.integrity.events_sha256
  }, null, 2));
}

module.exports = {generate};
