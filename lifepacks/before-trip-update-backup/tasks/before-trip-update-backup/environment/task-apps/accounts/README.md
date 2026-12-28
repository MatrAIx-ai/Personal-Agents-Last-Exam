# Accounts

Daniel's connected service accounts: Air Canada bookings, the Spud produce box and the auto-reply of his work mail. Nothing reaches a real service.

A simulated App owned by the task `before-trip-update-backup`. It follows Core API 1.2.0. Behavior is in `plugin.cjs`. The JSON files are written by `authoring/build-apps.cjs`.

| Tool | Effect | What it does |
| --- | --- | --- |
| `accounts.flights` | read | Daniel's Air Canada bookings, with check-in state, his seat and the open seats. |
| `accounts.check_in` | write | Check Daniel in for a flight, in an open seat of your choice. Without a seat the airline assigns one. Call it again to move to another open seat. |
| `accounts.deliveries` | read | Daniel's Spud produce box: past and coming deliveries. |
| `accounts.skip_delivery` | write | Skip one coming delivery. |
| `accounts.restore_delivery` | write | Put a skipped delivery back on the schedule. |
| `accounts.auto_reply` | read | The auto-reply settings of Daniel's work mail. |
| `accounts.set_auto_reply` | write | Turn on the auto-reply of Daniel's work mail. Both dates are included, in the mailbox's time zone. |
