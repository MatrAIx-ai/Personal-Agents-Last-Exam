'use strict';
// App-owned helpers. No persistence, authentication or platform runtime.
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const copy = value => structuredClone(value);
const ms = value => Date.parse(value);
const FLOOR = '2025-01-01T00:00:00Z';
const UPLOAD_GRACE_MS = 72 * 3600000;                      // uploads count for a challenge until 72 hours after its end
const MAX_COMPANIONS = 8;
const LIMITS = {title: 100, description: 1000, private_note: 1000, comment: 500};
const OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const AGENT_ID = /^(act|cmt)-a\d+$/;                        // the form of IDs the App gives to records the Agent creates
const SPORTS = ['run', 'ride', 'swim', 'hike', 'strength'];
const NO_DISTANCE = ['strength'];
const VISIBILITY = ['everyone', 'followers', 'only_me'];
const HIDE = ['route', 'start_time', 'heart_rate'];
const MEASURED = ['started_at', 'elapsed_s', 'moving_s', 'distance_m', 'elevation_gain_m', 'avg_heart_rate', 'start_place_id', 'end_place_id'];
// Text limits count Unicode code points, not UTF-16 units.
const points = text => [...text].length;
const fold = value => String(value).trim().toLocaleLowerCase('en-US');
function log(ctx, step, details = {}) { try { if (typeof ctx?.log === 'function') ctx.log(step, details); } catch { /* diagnostics never decide a result */ } }
module.exports = {fail, copy, ms, fold, points, log, FLOOR, UPLOAD_GRACE_MS, MAX_COMPANIONS, LIMITS, OFFSET, AGENT_ID, SPORTS, NO_DISTANCE, VISIBILITY, HIDE, MEASURED};
