'use strict';
// Bitwarden's server deletes these records on a schedule (bitwarden/server, src/Admin):
// DeleteCiphersJob runs at midnight UTC and removes items whose trash date is more than
// 30 days old, and DeleteSendsJob runs every five minutes and removes Sends whose
// deletion date has passed. Read tools may not change stored data, so reads see a copy
// as the jobs would have left it, and the next write or event removes the records.
// The jobs record no event, so neither does this.
const DAY = 86400000, FIVE_MINUTES = 300000, TRASH_DAYS = 30;
// Both jobs keep a record whose date equals the run time, so removal waits for the next run.
const nextRun = (instant, period) => Math.floor(instant / period) * period + period;
const itemGone = (item, now) => item.deleted_at !== null && now >= nextRun(Date.parse(item.deleted_at) + TRASH_DAYS * DAY, DAY);
const sendGone = (send, now) => now >= nextRun(Date.parse(send.deletion_date), FIVE_MINUTES);

function sweep(data, virtualNow) {
  const now = Date.parse(virtualNow);
  data.items = data.items.filter(i => !itemGone(i, now));
  data.sends = data.sends.filter(s => !sendGone(s, now));
  return data;
}
module.exports = {sweep};
