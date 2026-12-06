'use strict';
// The task runner calls this after each Agent call that committed a notice,
// and once more when the session ends. Kinthread does not publish by itself.
// A rejected result stops the run before the next notice. Infra can close
// the pending notice with notice.delivery_result, passing request_id as
// publish_request_id and source_version as the expected version.
const {publishPending} = require('../src/publisher.cjs');

async function publishPendingNotices({infra, router}) {
  return publishPending({infra, router});
}

module.exports = {publishPendingNotices};
