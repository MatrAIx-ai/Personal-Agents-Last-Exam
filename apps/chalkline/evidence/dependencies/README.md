# Dependencies

Mail 1.3.0 is pinned; Calendar and Contacts are optional and not delivered
(see the App README). Business writes enqueue notices in the App outbox with
`delivery_status: 'pending'`; `mail-demo.cjs` is the infra publisher that
drains them via `plugin.publishNotifications` through the Messaging router
exactly as produced — recipient `person_ref:person-member-001` untouched —
into a Mail account seeded for that person, records each router receipt back
on the notification (`delivery_status: 'delivered'`), reads each Mail record
back, then checks a duplicate retry (same request id and message after
commit returns the duplicate receipt, exactly one Mail record) and a denied
publish to an unknown person (`recipient_unavailable`, nothing delivered).
The synchronous tool handler cannot publish inline: the router publisher
connection is infra-owned and is not passed to the Agent
(`runtime/messaging/README.md`), so a pending outbox record is explicitly
not a delivered Mail until the drain records a committed receipt. Output:
`mail-demo-output.json`. Run: `node evidence/dependencies/mail-demo.cjs`.
