'use strict';
// Infra-side sender for PalePay notifications. Runs outside PalePay: reads
// notification records from Infra's env.snapshot, builds Mail wire messages via
// src/notify-builder.cjs, brings Mail's clock to each event time, and publishes
// through Messaging with a per-epoch cursor in the run directory.
const fs = require('node:fs');
const notices = require('../src/notify-builder.cjs');

function readCursor(file, epoch) {
  if (!fs.existsSync(file)) return null;
  const c = JSON.parse(fs.readFileSync(file, 'utf8'));
  return c.epoch === epoch ? c.last : null;
}

async function deliver({ snapshot, publish, cursorFile, syncClock = async () => {} }) {
  const epoch = snapshot.version.epoch;
  const after = readCursor(cursorFile, epoch);
  const pending = notices.messages(snapshot.snapshot.data, { epoch, after });
  const delivered = [];
  for (const { notification_id, message } of pending) {
    await syncClock(message.time);
    const receipt = await publish({ request_id: message.id, message });
    if (receipt.status !== 'committed') {
      return { delivered, stopped: { notification_id, event_id: message.id, receipt } };
    }
    fs.writeFileSync(cursorFile, JSON.stringify({ epoch, last: notification_id }) + '\n');
    delivered.push({ notification_id, event_id: message.id, type: message.type, receipt });
  }
  return { delivered, stopped: null };
}

module.exports = { deliver, readCursor };
