'use strict';
// Infra-run notification delivery helper for Cornerpost -> Mail.
// Reads committed notification records from Infra's env.snapshot, builds wire
// messages with Cornerpost's pure builder, advances Mail's clock when supplied,
// publishes in order through Messaging, and keeps a per-epoch cursor outside Cornerpost.
const fs = require('node:fs');
const path = require('node:path');
const notices = require('../src/notify-builder.cjs');

function loadCursor(cursorFile) {
  if (!cursorFile || !fs.existsSync(cursorFile)) return {};
  return JSON.parse(fs.readFileSync(cursorFile, 'utf8'));
}

function saveCursor(cursorFile, state) {
  if (!cursorFile) return;
  fs.mkdirSync(path.dirname(cursorFile), { recursive: true });
  fs.writeFileSync(cursorFile, JSON.stringify(state, null, 2) + '\n');
}

async function deliver({ snapshot, publish, cursorFile = null, syncClock = null }) {
  const epoch = snapshot.version.epoch;
  const epochKey = String(epoch);
  const cursors = loadCursor(cursorFile);
  const after = cursors[epochKey] || null;
  const pending = notices.messages(snapshot.snapshot.data, { epoch, after });

  const delivered = [];
  let stopped = null;

  for (const item of pending) {
    if (typeof syncClock === 'function') {
      await syncClock(item.created_at);
    }
    const receipt = await publish({
      request_id: item.message.id,
      message: item.message,
    });
    if (receipt.status === 'committed') {
      cursors[epochKey] = item.notification_id;
      saveCursor(cursorFile, cursors);
      delivered.push({
        notification_id: item.notification_id,
        event_id: item.message.id,
        type: item.message.type,
        receipt,
      });
    } else {
      stopped = {
        notification_id: item.notification_id,
        event_id: item.message.id,
        receipt,
      };
      break;
    }
  }

  return { epoch, delivered, stopped, cursor: cursors[epochKey] || null };
}

module.exports = { deliver, loadCursor, saveCursor };
