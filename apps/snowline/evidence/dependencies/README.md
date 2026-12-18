# Dependencies

Mail 1.3.0 pinned in `app.json.dependencies` and
`contribution/contribution.json.dependencies.required_apps`; every assembly
carries it. Calendar/Contacts are not Snowline connections (an agent may use
Calendar's own tools; Snowline writes nothing there). People are shared by
`person_id` through `fixtures/binding.json`.

Real-dependency demonstration: `node apps/snowline/examples/mail-demo.cjs`
publishes the storm-warning wire message (`dataschema
urn:pale:email-payload:1`, `channel.email`, `asset_ids: []`) through the
Messaging router to the real Mail App and reads the record back; a retry
returns `duplicate: true`. Snowline's write and Mail delivery are separate
commits with no outbox: a rejected warning sends no Mail, and the
`(warning_id, guest_id)` sent-notification record survives retries and is
cleared only by reset.

Platform dependency: `runtime/registrations/snowline.json` (owner: Infra) is
not in this PR; until it lands, document reads return the document metadata
with an explicit `document_asset_id` (or explicit null) on the record — never
a silent missing field.
