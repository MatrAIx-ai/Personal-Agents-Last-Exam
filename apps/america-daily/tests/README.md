# Tests (plan only, no tests implemented)

- Business: virtual-time visibility; search filters; save/share/follow;
  newsletter subscribe/unsubscribe errors; subscription lifecycle
  none->trial->active->cancel_pending->expired, auto-renew toggle, retention
  offer accept/expire/reuse, declined payment, stale expected_version,
  repeated request_id idempotence; cycle_close charge/expiry idempotence.
- Revisions: before/after correction visibility; unavailable earlier body
  marked unavailable or case excluded; saved/shared flag on correction.
- Events: all 8 ad.* events; duplicate event_id; missing Mail recipient keeps
  business commit with rejected delivery outcome; duplicate delivery = one
  inbox record.
- Browser: real controls then MCP state checks; reload/back/forward/direct
  visit restore page and state; no dead controls; no unhandled console errors.
- Dataset/oracle: counts vs dataset, no empty headline/body, timestamps in
  window, image refs exist/decode, dedupe by canonical URL, reader history
  references resolve and never precede publish time, billing sums match periods.
