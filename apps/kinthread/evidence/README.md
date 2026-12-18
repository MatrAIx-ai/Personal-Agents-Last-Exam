# Kinthread Web GUI evidence

The captures use Kinthread 1.0.0 on the shared Web Host, Node 24.22.1 and headless Chromium 141.0.7390.37. The desktop viewport is 1440 × 900. The phone viewport is 390 × 844. The test also checks 1280 and 1920 pixel desktop layouts. All records belong to Daniel’s synthetic three-group demo. The test sets the browser clock to the demo date, November 20, 2026, and uses a Tokyo browser time zone to check Pacific account times. The school-group headers in the original captures show the older synthetic surnames (for example, Omar Parent). Their timelines display Kinthread activity.

Run `npm --prefix apps/kinthread run test:gui` from the repository root. It starts a fresh Host, uses visible controls and checks independent MCP reads after reload. It writes captures and request receipts to `.artifacts/kinthread-gui/`. To identify the implementation revision for the committed captures, run `git log -1 --format=%H -- apps/kinthread/evidence/screens`.

| Workflow | Ordered browser demonstration | Observed result |
| --- | --- | --- |
| Chats and group activity | [Open Chats](screens/01-chats.png), filter by admin or vault access, search for an absent group, clear search, then [open Osei Family Care](screens/02-activity.png). | Each filter returns the family group. Clearing search restores all three groups. The conversation matches the activity list and opens the current pinned note. |
| Group settings and membership | [Open Group info](screens/03-info.png), switch off profile announcements, change Mercy’s role, add Ines, then [review the removal](screens/04-membership-confirm.png). Cancel, reopen and confirm. | Settings and role reads reflect the writes. Ines stays after cancellation. Confirmation closes her membership. Only an owner can confirm an ownership transfer. |
| Member identity | Find Priya Shah in Harbor School Parents, open a result and [compare the profiles](screens/05-identity.png). Open a family member to see their profile pictures over time. | Lookup returns both exact matches. The comparison also includes the separately resolved name containing Cyrillic і. The handles distinguish all three people. |
| Vault and access | [Select a masked item](screens/06-vault.png), [confirm one field](screens/06a-reveal-confirm.png), dismiss the value, edit the field, grant Kofi reveal access with an expiry, then revoke it. [Try a reveal without a grant](screens/06b-reveal-refused.png). | A successful reveal adds one record. Dismissing the result restores the mask. The field version and grant status survive reload. Missing and expired grants preserve business state. |
| Care note and checklist | Save a note containing markup and check it shows as plain text in its version history. Save an ordinary note, then keep a draft open while a separate Agent client edits the note. [Try saving the draft](screens/07-note-conflict.png), then reload. [Add a task with an assignee and due time](screens/08-checklist.png), complete, reopen and remove it. | The editor keeps the draft on conflict. Reload shows the independent edit. The checklist read confirms the Pacific due time and each status transition. |
| Account and navigation | [Save an assistant label](screens/09-settings.png), visit each route directly, reload, use browser back and forward, then [open Group info on a phone](screens/10-mobile.png). | A retry after a lost reply uses the same request ID. The account gains one label-history entry. Mobile shows a single pane with a route back to the conversation and chat list. |

The [browser test](../tests/gui-browser.cjs) checks each of the 29 Kinthread tools through the Host, including all 15 write operations. The [receipts](receipts.json) contain the write status, version and request ID. The test uses a separate Infra snapshot to verify account history, reveal counts and unchanged business state after refusals. The existing [business and integration evidence](../contribution/evidence.md) covers Messages joins and Mail delivery.

## Reference comparison

The reference is [WhatsApp Web](https://web.whatsapp.com/). Every page Kinthread pairs with (chat list, group conversation, Group info, contact info, Media, links and docs, group description, Settings) needs a WhatsApp account linked from a phone. No account was linked or created for this work, so those pages have no reference and are N/A with that reason.

The Kinthread side of every reachable page is measured at 1440 x 900 and 1280 x 800 and committed in [layout/](layout/README.md). [layout/layout-compare.txt](layout/layout-compare.txt) has the gui-layout-compare output for December 9, 2026: the run is incomplete because no planned pair has a reference, and each pair is listed as N/A with its reason. The public WhatsApp pages that open without sign-in (the web.whatsapp.com sign-in page, whatsapp.com home, download, channels and communities, the Help Center and four help articles) were measured on December 3, 2026 and scored against every Kinthread page in [layout/public-reference-scores.md](layout/public-reference-scores.md). No pair reaches the review bar: the most structures a public page shares with a Kinthread page is 7 of 13, against a bar of 8, and a help article or marketing page is not the page it would stand in for, so none is used as a reference. [layout/capture-checklist.md](layout/capture-checklist.md) is an optional procedure for a maintainer with a test account.

| Workflow | Reference page | Layout |
| --- | --- | --- |
| Chats and group activity | Chat list; group chat with system lines and pinned message | N/A, signed-in page |
| Group settings and membership | Group info drawer; remove confirmation; admins-only refusal | N/A, signed-in page |
| Member identity | Contact info from Group info | N/A, signed-in page |
| Vault and access | Media, links and docs, Docs tab; empty Docs tab | N/A, signed-in page |
| Care note | Group description editor | N/A, signed-in page |
| Checklist | None | N/A, WhatsApp Web has no checklist page |
| Account settings | Settings, Account | N/A, signed-in page |
