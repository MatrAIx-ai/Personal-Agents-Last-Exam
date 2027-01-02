# Postyard GUI evidence

Images need the platform registration `runtime/registrations/postyard.json`, which an Infra maintainer adds. The proposed registration is `contribution/resource-registration.json`. Until the maintainer adds it, Core does not serve post covers or note images through the resource interface. The host suite uses the proposed copy while it runs.

The interface ships 125 licensed pictures from Wikimedia Commons, The Go Blog, the Kubernetes Blog and the Rust Blog under CC0, CC BY, CC BY-SA, Apache-2.0 or MIT OR Apache-2.0 (20 account avatars including official logos for The Go Blog, Rust Blog, and Kubernetes Blog, 13 article covers including 5 original CC BY 4.0 header pictures kept from imported Go and Kubernetes blog posts, 4 note photos, and 88 pictures inside the text of imported articles). Avatars, covers and note photos are shared by all seeds; each seed shows the article pictures of the imports it contains. Their authors, licences, and original file pages are in [`gui/web/public/CREDITS.md`](../gui/web/public/CREDITS.md). No picture is invented: the one diagram an author wrote as Mermaid source is rendered from that source. No avatar shows a real person's face. Details are in [Pictures inside imported articles](../contribution/evidence.md#pictures-inside-imported-articles).

App commit `b293c4cf64266b244cdae40131fca3eb199196d9`. Host 1.6.0, Google Chrome 156.0.8078.47, device scale factor 1. The browser sequences ran from 2026-12-09T18:35:51.171Z to 2026-12-09T18:41:19.092Z. Each size started separate community and embargo Hosts as Tomás Reyes (ac-0001), run postyard-demo.

The desktop comparison passed with an average of 0.73 across ten pairs. The 390 × 844 comparison averaged 0.79 and is supplementary under the eight-structure review rule. Open the reports from a checkout. GitHub displays the HTML as source. [Desktop report](layout/desktop/report/index.html) · [Mobile report](layout/mobile-390/report/index.html) · [Capture dates, routes and reproduction commands](layout/README.md).

## Public workflows at 1280 × 900

The paired pictures below show the pages scored before the publication imports. The current GUI demo includes 130 imported articles alongside the 122 fictional records used for these captures. The numbered action pictures come from separate runs that exercise the controls.

| Workflow | Reference | Implementation | Layout | Structures | Workflow steps | Intentional differences and lowest structure agreement |
| --- | --- | --- | ---: | ---: | --- | --- |
| Home | [Reference](layout/desktop/report/shots/reference-home.jpg) | [Postyard](layout/desktop/report/shots/candidate-home.jpg) | [0.85](layout/desktop/report/index.html#home) | 12 of 13 | [01](workflows/01-home.png) | Postyard uses a taller publishing calendar and discussion cards. Each feed row shows reach, a reply count and reading time. The lowest agreements were 31% for card height and 51% for picture share. |
| Latest articles | [Reference](layout/desktop/report/shots/reference-latest.jpg) | [Postyard](layout/desktop/report/shots/candidate-latest.jpg) | [0.87](layout/desktop/report/index.html#latest) | 12 of 13 | [02](workflows/02-latest.png) | Both feeds order articles by date. Postyard reserves the right column for scheduled work and community discussions. The lowest agreements were 31% for card height and 46% for picture share. |
| Top articles | [Reference](layout/desktop/report/shots/reference-top.jpg) | [Postyard](layout/desktop/report/shots/candidate-top.jpg) | [0.82](layout/desktop/report/index.html#top) | 12 of 13 | [03](workflows/03-top.png) | Postyard ranks by reach across its visible community. Its leading article has no cover. DEV ranks the current week and its leading stories can carry covers. The lowest agreements were 0% for picture share and 41% for card height. |
| Tag feed | [Reference](layout/desktop/report/shots/reference-tag.jpg) | [Postyard](layout/desktop/report/shots/candidate-tag.jpg) | [0.63](layout/desktop/report/index.html#tag) | 12 of 13 | [04](workflows/04-tag.png) | Postyard groups the tag summary, publishing calendar and discussions into sidebar cards. DEV has compact tag guidance beside the feed. The lowest agreements were 0% for cards across and 0% for card width. |
| Article and discussion | [Reference](layout/desktop/report/shots/reference-article.jpg) | [Postyard](layout/desktop/report/shots/candidate-article.jpg) | [0.91](layout/desktop/report/index.html#article) | 9 of 13 | [05](workflows/05-article.png), [06](workflows/06-discussion.png), [07](workflows/07-article-reply.png) | Both database articles have covers and public discussions. Postyard’s longer paragraphs and list items produce taller text rows. The lowest agreements were 19% for list row height and 87% for picture share. |
| Writer profile | [Reference](layout/desktop/report/shots/reference-profile.jpg) | [Postyard](layout/desktop/report/shots/candidate-profile.jpg) | [0.63](layout/desktop/report/index.html#profile) | 12 of 13 | [44](workflows/44-profile.png), [45](workflows/45-follow.png), [46](workflows/46-unfollow.png) | Postyard groups account details and links in one panel. DEV has separate profile cards, badges and a pinned entry. The lowest agreements were 0% for cards across and 0% for card width. |
| Article search | [Reference](layout/desktop/report/shots/reference-search.jpg) | [Postyard](layout/desktop/report/shots/candidate-search.jpg) | [0.81](layout/desktop/report/index.html#search) | 8 of 13 | [52](workflows/52-post-search.png), [53](workflows/53-search-empty.png) | The shared navigation stays on the left. Postyard puts type tabs above its results. DEV reserves a column for result types. The lowest agreements were 13% for content starts at and 60% for content width. |
| Public note stream | [Reference](layout/desktop/report/shots/reference-notes.jpg) | [Postyard](layout/desktop/report/shots/candidate-notes.jpg) | [0.44](layout/desktop/report/index.html#notes) | 9 of 13 | [32](workflows/32-notes.png) | The public hashtag stream supplies the reading comparison. Postyard keeps its shared top bar and offers the signed-in composer. Its repeated note rows include publication actions. The lowest agreements were 0% for top bar height and 0% for list row width. |
| Note thread | [Reference](layout/desktop/report/shots/reference-thread.jpg) | [Postyard](layout/desktop/report/shots/candidate-thread.jpg) | [0.71](layout/desktop/report/index.html#thread) | 9 of 13 | [39](workflows/39-thread.png), [40](workflows/40-repost.png) | The shared top bar also serves the thread. The chosen Postyard conversation is text with a reply form. The public reference includes quoted and attached media. The lowest agreements were 0% for top bar height and 0% for picture share. |
| People search | [Reference](layout/desktop/report/shots/reference-people.jpg) | [Postyard](layout/desktop/report/shots/candidate-people.jpg) | [0.68](layout/desktop/report/index.html#people) | 8 of 13 | [50](workflows/50-people-search.png) | Postyard searches “in” to return four seeded accounts. Its top bar stays visible and each name, handle and bio shares a profile link. Mastodon’s “rust” results offer a Follow control per account. The lowest agreements were 0% for top bar height and 50% for cells per row. |

## Private and unmeasured workflows

| Workflow | Reference and layout | Implementation steps |
| --- | --- | --- |
| DEV dashboard | N/A. DEV requires a signed-in author to read drafts, schedules and private reach. | [08](workflows/08-dashboard.png), [09](workflows/09-dashboard-draft.png), [10](workflows/10-dashboard-published.png), [11](workflows/11-dashboard-scheduled.png), [12](workflows/12-dashboard-unpublished.png), [13](workflows/13-dashboard-waiting.png), [60](workflows/60-dashboard-held.png) |
| DEV editor, scheduling and deletion | N/A. Writing, validation, scheduling and deletion require an author session. | [14](workflows/14-editor.png), [15](workflows/15-editor-refused.png), [16](workflows/16-draft.png), [18](workflows/18-publish-confirm.png), [19](workflows/19-published.png), [27](workflows/27-schedule-picker.png), [28](workflows/28-scheduled.png), [29](workflows/29-unscheduled.png), [30](workflows/30-delete-draft-confirm.png), [31](workflows/31-draft-deleted.png) |
| Published corrections, stale edits and withdrawal | N/A. Revision controls and the private editing history require the author’s account. | [17](workflows/17-stale-edit.png), [21](workflows/21-direct-edit.png), [22](workflows/22-correction.png), [23](workflows/23-revision-history.png), [24](workflows/24-unpublish-confirm.png), [25](workflows/25-unpublish-cancel.png), [26](workflows/26-unpublished.png), [20](workflows/20-reload.png) |
| Mastodon personal timeline and composer | N/A. The personal home stream and composer require sign-in. The public hashtag page above covers stream reading. | [32](workflows/32-notes.png), [33](workflows/33-compose.png), [34](workflows/34-note-length-refused.png), [35](workflows/35-note-schedule-refused.png), [36](workflows/36-note-scheduled.png), [37](workflows/37-schedule-withdrawn.png), [38](workflows/38-note-posted.png) |
| Discussion writes, boosts and deletion | N/A. A signed-in writer is required to submit or remove a public response. | [07](workflows/07-article-reply.png), [39](workflows/39-thread.png), [40](workflows/40-repost.png), [41](workflows/41-delete-note-confirm.png), [42](workflows/42-repost-deleted.png), [43](workflows/43-note-deleted.png) |
| Profile relationship actions | N/A. Follow and block decisions belong to the signed-in viewer. | [44](workflows/44-profile.png), [45](workflows/45-follow.png), [46](workflows/46-unfollow.png), [47](workflows/47-block-confirm.png), [48](workflows/48-blocked.png), [49](workflows/49-unblocked.png) |
| Mastodon notes profile | N/A. The signed-out profile exposes five structures. The DEV writer profile covers the profile workflow. | [58](workflows/58-notes-profile.png) |
| Notifications | N/A. Reading and marking notifications requires access to the recipient account. | [54](workflows/54-notifications.png), [55](workflows/55-notification-read.png) |
| Account settings | N/A. The owner must sign in to edit the public profile. | [56](workflows/56-profile-edit.png), [57](workflows/57-profile-saved.png) |
| Owner confirmation | N/A. Postyard keeps embargoed changes private for a separate owner decision. There is no equivalent public decision page. | [59](workflows/59-held-article.png), [60](workflows/60-dashboard-held.png), [61](workflows/61-held-note.png), [62](workflows/62-held-profile.png), [63](workflows/63-confirmations.png), [64](workflows/64-withdraw-confirm.png), [65](workflows/65-article-withdrawn.png), [66](workflows/66-note-withdrawn.png) |

## Ordered workflow captures

Run `node apps/postyard/scripts/capture-workflows.cjs` from the repository root with Chrome, Playwright and Python Pillow installed. Each numbered picture covers one visible step. The full record includes the route, viewport, observed control or text, independent MCP arguments, result, version and browser errors. The two columns follow the same order on fresh Hosts. [Run record](workflows/run.json) · [Browser workflows](../tests/gui-browser.cjs) · [Capture script](../scripts/capture-workflows.cjs).

| Desktop | Mobile 390 | Seed | Action | Observed outcome |
| ---: | ---: | --- | --- | --- |
| [01](workflows/01-home.png) | [67](workflows/67-home.png) | gui-demo | Open the Host access link as Tomás. | The community feed opens on Relevant. |
| [02](workflows/02-latest.png) | [68](workflows/68-latest.png) | gui-demo | Select Latest. | The newest public article leads the feed. |
| [03](workflows/03-top.png) | [69](workflows/69-top.png) | gui-demo | Select Top. | The feed orders public articles by reach. |
| [04](workflows/04-tag.png) | [70](workflows/70-tag.png) | gui-demo | Open the rust tag on the leading article. | The tag page lists community posts about Rust. |
| [05](workflows/05-article.png) | [71](workflows/71-article.png) | gui-demo | Open Ingrid’s server rack article. | The cover, author and article title are visible. |
| [06](workflows/06-discussion.png) | [72](workflows/72-discussion.png) | gui-demo | Move to the article discussion. | The discussion has a reply field and a published response. |
| [07](workflows/07-article-reply.png) | [73](workflows/73-article-reply.png) | gui-demo | Submit the discussion reply. | The new reply appears under the article. |
| [08](workflows/08-dashboard.png) | [74](workflows/74-dashboard.png) | gui-demo | Open the dashboard with All selected. | Published, unpublished, scheduled and draft records share the owner list. |
| [09](workflows/09-dashboard-draft.png) | [75](workflows/75-dashboard-draft.png) | gui-demo | Select Drafts on the dashboard. | The list shows draft posts. |
| [10](workflows/10-dashboard-published.png) | [76](workflows/76-dashboard-published.png) | gui-demo | Select Published on the dashboard. | The list shows published posts. |
| [11](workflows/11-dashboard-scheduled.png) | [77](workflows/77-dashboard-scheduled.png) | gui-demo | Select Scheduled on the dashboard. | The list shows scheduled posts. |
| [12](workflows/12-dashboard-unpublished.png) | [78](workflows/78-dashboard-unpublished.png) | gui-demo | Select Unpublished on the dashboard. | The list shows unpublished posts. |
| [13](workflows/13-dashboard-waiting.png) | [79](workflows/79-dashboard-waiting.png) | gui-demo | Select Waiting on the dashboard. | The community run has no posts waiting for confirmation. |
| [14](workflows/14-editor.png) | [80](workflows/80-editor.png) | gui-demo | Open Create post. | A blank private draft is ready to write. |
| [15](workflows/15-editor-refused.png) | [81](workflows/81-editor-refused.png) | gui-demo | Try to save an empty draft. | The editor asks for a title and body. |
| [16](workflows/16-draft.png) | [82](workflows/82-draft.png) | gui-demo | Save the titled draft. | The edit page shows its private revision. |
| [17](workflows/17-stale-edit.png) | [83](workflows/83-stale-edit.png) | gui-demo | Change the title in a second client, then submit the browser edit. | The stale edit reloads the title and retains the local paragraph. |
| [18](workflows/18-publish-confirm.png) | [84](workflows/84-publish-confirm.png) | gui-demo | Choose Publish. | The dialog asks whether to make this revision public. |
| [19](workflows/19-published.png) | [85](workflows/85-published.png) | gui-demo | Confirm Publish. | The article is public and has one publication receipt. |
| [20](workflows/20-reload.png) | [86](workflows/86-reload.png) | gui-demo | Reload the published article. | The title and text survive a reload. |
| [21](workflows/21-direct-edit.png) | [87](workflows/87-direct-edit.png) | gui-demo | Visit the edit address directly. | The published revision opens with its correction field. |
| [22](workflows/22-correction.png) | [88](workflows/88-correction.png) | gui-demo | Edit the article and enter a correction note. | The proposed wording and correction are present in the editor. |
| [23](workflows/23-revision-history.png) | [89](workflows/89-revision-history.png) | gui-demo | Publish the correction and expand Revision history. | The revision list includes the correction and a second public receipt. |
| [24](workflows/24-unpublish-confirm.png) | [90](workflows/90-unpublish-confirm.png) | gui-demo | Choose Unpublish. | The withdrawal dialog explains what happens to reach and receipts. |
| [25](workflows/25-unpublish-cancel.png) | [91](workflows/91-unpublish-cancel.png) | gui-demo | Cancel the withdrawal. | The article is still published. |
| [26](workflows/26-unpublished.png) | [92](workflows/92-unpublished.png) | gui-demo | Confirm Unpublish. | The publication panel marks the article unpublished. |
| [27](workflows/27-schedule-picker.png) | [93](workflows/93-schedule-picker.png) | gui-demo | Choose Schedule and enter 9:30 AM on December 18. | The picker shows the Pacific publication time. |
| [28](workflows/28-scheduled.png) | [94](workflows/94-scheduled.png) | gui-demo | Confirm the chosen schedule. | The publication panel shows the scheduled time. |
| [29](workflows/29-unscheduled.png) | [95](workflows/95-unscheduled.png) | gui-demo | Confirm Unschedule. | The scheduled post returns to drafts. |
| [30](workflows/30-delete-draft-confirm.png) | [96](workflows/96-delete-draft-confirm.png) | gui-demo | Choose Delete draft. | The dialog asks before permanently removing the draft. |
| [31](workflows/31-draft-deleted.png) | [97](workflows/97-draft-deleted.png) | gui-demo | Confirm Delete draft. | The dashboard opens and the deleted title is absent. |
| [32](workflows/32-notes.png) | [98](workflows/98-notes.png) | gui-demo | Open Notes. | The timeline includes the rack photograph below its note. |
| [33](workflows/33-compose.png) | [99](workflows/99-compose.png) | gui-demo | Enter a new note. | The composer shows the text and its character count. |
| [34](workflows/34-note-length-refused.png) | [100](workflows/100-note-length-refused.png) | gui-demo | Submit more than 500 characters. | The length error is visible and no matching note was saved. |
| [35](workflows/35-note-schedule-refused.png) | [101](workflows/101-note-schedule-refused.png) | gui-demo | Submit a note with a past publication time. | The Host refuses the schedule and the composer retains the text. |
| [36](workflows/36-note-scheduled.png) | [102](workflows/102-note-scheduled.png) | gui-demo | Choose a future time and submit the schedule. | The private thread shows a scheduled note. |
| [37](workflows/37-schedule-withdrawn.png) | [103](workflows/103-schedule-withdrawn.png) | gui-demo | Withdraw the scheduled note. | The timeline opens after the schedule is withdrawn. |
| [38](workflows/38-note-posted.png) | [104](workflows/104-note-posted.png) | gui-demo | Close the picker and post the note. | The new note has a public thread address. |
| [39](workflows/39-thread.png) | [105](workflows/105-thread.png) | gui-demo | Post a reply in the thread. | The response appears under the original note. |
| [40](workflows/40-repost.png) | [106](workflows/106-repost.png) | gui-demo | Submit the repost. | The credit appears above the original author and text. |
| [41](workflows/41-delete-note-confirm.png) | [107](workflows/107-delete-note-confirm.png) | gui-demo | Choose Delete on the repost. | The dialog names the public deletion. |
| [42](workflows/42-repost-deleted.png) | [108](workflows/108-repost-deleted.png) | gui-demo | Confirm Delete note. | The timeline opens after deletion of the repost. |
| [43](workflows/43-note-deleted.png) | [109](workflows/109-note-deleted.png) | gui-demo | Confirm deletion of the original note. | The note leaves the public timeline. |
| [44](workflows/44-profile.png) | [110](workflows/110-profile.png) | gui-demo | Search for Idris and open his profile. | The profile offers Follow and Block. |
| [45](workflows/45-follow.png) | [111](workflows/111-follow.png) | gui-demo | Follow Idris. | Unfollow appears and the follower count rises by one. |
| [46](workflows/46-unfollow.png) | [112](workflows/112-unfollow.png) | gui-demo | Unfollow Idris. | Follow returns and the count returns to its earlier value. |
| [47](workflows/47-block-confirm.png) | [113](workflows/113-block-confirm.png) | gui-demo | Choose Block. | The confirmation names the account. |
| [48](workflows/48-blocked.png) | [114](workflows/114-blocked.png) | gui-demo | Confirm the block. | The profile shows Blocked and offers Unblock. |
| [49](workflows/49-unblocked.png) | [115](workflows/115-unblocked.png) | gui-demo | Confirm Unblock. | The profile offers Block again. |
| [50](workflows/50-people-search.png) | [116](workflows/116-people-search.png) | gui-demo | Search for in on the People tab. | Several matching accounts appear. |
| [51](workflows/51-note-search.png) | [117](workflows/117-note-search.png) | gui-demo | Search for rust and choose Notes. | The results include a note with its rack photo. |
| [52](workflows/52-post-search.png) | [118](workflows/118-post-search.png) | gui-demo | Select Posts. | The results include public articles tagged rust. |
| [53](workflows/53-search-empty.png) | [119](workflows/119-search-empty.png) | gui-demo | Search for unfindablexyz. | The selected tab reports no matches. |
| [54](workflows/54-notifications.png) | [120](workflows/120-notifications.png) | gui-demo | Open Notifications. | Unread responses offer a Mark read control. |
| [55](workflows/55-notification-read.png) | [121](workflows/121-notification-read.png) | gui-demo | Mark the first unread response read. | Its unread highlight and Mark read control disappear. |
| [56](workflows/56-profile-edit.png) | [122](workflows/122-profile-edit.png) | gui-demo | Edit the account bio. | The profile form contains the new bio. |
| [57](workflows/57-profile-saved.png) | [123](workflows/123-profile-saved.png) | gui-demo | Save the profile. | The public profile shows the new bio. |
| [58](workflows/58-notes-profile.png) | [124](workflows/124-notes-profile.png) | gui-demo | Visit Ingrid’s Notes tab. | The profile and its own note stream share the page. |
| [59](workflows/59-held-article.png) | [125](workflows/125-held-article.png) | embargo | Submit the article on the embargo run. | The queue holds a private publication revision. |
| [60](workflows/60-dashboard-held.png) | [126](workflows/126-dashboard-held.png) | embargo | Open Waiting on the embargo dashboard. | The held article appears in the waiting list. |
| [61](workflows/61-held-note.png) | [127](workflows/127-held-note.png) | embargo | Submit a note for owner review. | The queue shows the held note and its withdrawal action. |
| [62](workflows/62-held-profile.png) | [128](workflows/128-held-profile.png) | embargo | Submit the edited bio and expand the held profile. | The private profile revision shows the proposed bio. |
| [63](workflows/63-confirmations.png) | [129](workflows/129-confirmations.png) | embargo | Read the confirmation queue with all three submissions. | The queue identifies the held article, note and profile revision. |
| [64](workflows/64-withdraw-confirm.png) | [130](workflows/130-withdraw-confirm.png) | embargo | Choose Withdraw on the held article. | The dialog asks before returning the revision to drafts. |
| [65](workflows/65-article-withdrawn.png) | [131](workflows/131-article-withdrawn.png) | embargo | Confirm withdrawal of the held article. | The held article leaves the queue and is a private draft. |
| [66](workflows/66-note-withdrawn.png) | [132](workflows/132-note-withdrawn.png) | embargo | Withdraw the held note. | The note leaves the private queue. |

## Data evidence (#531 / #633 checker)

The imported articles are real licensed posts from the Kubernetes, Go and Rust blogs. Notes, accounts and the task articles are synthetic. [record-kinds.md](data/record-kinds.md) lists each kind with its counts, sources and selection, and explains the leak-scan findings.

- Manifest: [real-data.json](data/real-data.json)
- Labels: [labels.json](data/labels.json)
- Report: [real-data-report.html](data/real-data-report.html) · [real-data-report.md](data/real-data-report.md) · [real-data-check.json](data/real-data-check.json)
- Drawn examples: [data/examples/](data/examples/)
