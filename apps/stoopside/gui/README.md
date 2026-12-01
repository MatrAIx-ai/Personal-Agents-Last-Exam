# Stoopside pages

`index.html` and `src/app.js` are Stoopside's business pages for the shared Web Host (`runtime/web/server.cjs`), declared with the optional `pale.web` extension in `contribution/gui.json`. The Host serves only these two files plus its shared client and stylesheet, and forwards only the Agent tools the run's profile allows.

From the repository root:

```sh
node apps/stoopside/scripts/web-fixture.cjs
```

Open the access link the script prints. With no argument (and with `npm run web` in `apps/stoopside`) it starts the Host on the manifest seed, Hillcrest, at its clock (2026-11-18 09:00 PST, `web.hillcrest.registry.json`), inside the 2025-2026 coverage window. `node apps/stoopside/scripts/web-fixture.cjs maple-street` (`npm run web:maple-street`) starts the Host with `web.registry.json` (2027-03-01 09:00 EST) and loads the Maple St fixture at its clock through Infra's `env.load_seed`; see the package README, section Pages.

## What the pages show

The layout follows Meetup's pages (the reference screenshots are in `evidence/reference/`):

- **Groups** (`#/groups`): what waits for your answer, then a card per group with a colour cover, the member count and your membership.
- **Group** (`#/group/<id>`): a colour-block cover with the group's name, time zone and member count; tabs About, Events, Members and Discussions; Join this group, Leave group, Write a post and Create an event as buttons next to the tabs; an Organizers card on About. Events lists the upcoming events and every past event, newest first (six at first, then Show more or Show all). Members has the search and, for co-organizers, the export. Discussions shows posts as threads: the post on top, its replies indented below it, oldest first; ten threads at first, then Show more or Show all, so every post is reachable.
- **Your events** (`#/your-events`): the events you answered in every group, as Going, Waitlist (only when you are on one) and Past.
- **Event** (`#/event/<id>`): a large title and "Hosted by", the details text, the attendees with initials avatars, a card with the time and place, and an attend bar that stays at the bottom of the window with the primary button: Attend, Claim your place, Reconfirm or Edit attendance. The RSVP form is closed until that button is pressed. Guests and children are plus and minus steppers that show the value that will be used: the counts `rsvps.preview` would pre-fill from your latest RSVP in the group, with a line naming that RSVP, or the counts of the RSVP you are editing. A count you leave as shown is not sent, so the tool pre-fills it and its preview (or its error) names the source; a count you change is sent. After a confirmed yes the page says "You're going" and the button reads Edit attendance, which offers Going and Not going.
- **Change, composer, sheet, profile, help**: as before, with the same preview, confirm and receipt steps.

People are shown as a circle with their initials and groups as a colour block with theirs; there are no photos. The colour is one of eight, picked from the record's ID, so a member has the same colour on every page. Record IDs (`e-0121`, `m-027`, `pv-0001`, a notice ID) are never printed: they are `data-` attributes on the element they belong to, where the browser checks read them.

The pages hold no business state: every value shown is a Stoopside tool result, and Refresh reads again. Times are in the group's IANA time zone with the name in force on that date ("Sat, Mar 20, 2027, 4:00 PM EDT", "Wed, Mar 10, 2027, 7:00 PM EST"); previews are sentences with Confirm and Cancel; receipts stay on the page after a confirm and errors stay next to their form; delete and leave ask first; controls the profile or the user's role cannot use are hidden (the tools still enforce every rule). App text is at least 12px through a constructed stylesheet, because the Host allows no inline styles. The sidebar ends with the signed-in member (avatar, display name, link to the profile).

`tests/web-checks.cjs` drives every page in Chromium, on Maple St and on Hillcrest, and compares what it sees with the tool results over MCP; `--evidence` writes the screenshots indexed in `evidence/README.md`, 1280 px wide, full-page where a step is paired with a Meetup reference screenshot.
