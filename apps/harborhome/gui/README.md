# HarborHome GUI

Resident and manager workflows on separate hash routes over the same Host run
state as the `harborhome.*` tools, served by `runtime/web/server.cjs` through
the `pale.web` extension (`gui/index.html`, controller `gui/src/app.js`,
static pictures under `gui/public/photos/`).

Routes: `#/requests` (hh-request-list), `#/requests/<id>` (hh-request-detail),
`#/new` (hh-new-request), `#/requests/<id>/access` (hh-schedule-access, the
access tab/panel state of the detail page), `#/manager` (hh-manager-queue),
plus `#/property`, `#/vendors` and `#/credits`. Audience: agent/user.

The resident list follows the FolioSpace maintenance picture described in
`evidence/layout/README.md`: a Request Maintenance button, each open request
with status, description, date and number, View details / Add Update /
Request Cancellation actions, and closed requests below. Every control is
wired to the business tools; reload, back/forward and direct hash routes
return the same state. Tool-readable catalog photo bytes return
`not_available` until Infra lands `runtime/registrations/harborhome.json`;
the pages show the static picture, its metadata and that explicit state.
