# Inkwell web pages: evidence

Inkwell's pages beside the products whose workflows they follow, and the screenshots of the browser test's own steps. The approved plan was MCP only; the pages were added after approval (`contribution/evidence.md` says why), so everything here is evidence for added work. The tests, the MCP results and the data are reported in `contribution/evidence.md`.

| | |
| :--- | :--- |
| Layout | measured against Dropbox Sign's web app, saved from the author's own account, with the repository's `gui-layout-compare` skill: **1.00 over the 2 scorable pairs at 1280 by 900, pass on those two** (list 1.00, profile 1.00). Counted over all four Dropbox Sign pages, 2 of 4 pairs are scored, which the standard calls incomplete. The sign and completed pairs, and both pairs at 390 by 844, are visual-only: the skill finds nothing on those Dropbox Sign pages to score, so they are kept apart in `layout/visual-only/` and compared by eye ([`layout/`](layout/README.md); [report](layout/report/index.html)) |
| Browser | Chromium 149.0.7827.55 driven by Playwright 1.65.1 on Node v20.20.2 for `gui/` and `sequence/`; Google Chrome 158.0.8127.36 through Python Playwright 1.64.1 for `layout/` |
| Account | the synthetic account of `fixtures/minimal.json` (Rowan Ellery), clock 18 November 2026, 09:00 PST |

## What is here

| Folder | What | How it was made |
| :--- | :--- | :--- |
| `gui/` | 16 screens of Inkwell: 12 at 1280 × 900, 4 at 390 × 844 | `node apps/inkwell/scripts/capture-screens.cjs` on 10 December 2026, on the packaged data at its clock (18 November 2026, 09:00 PST), Chromium 149 in America/Los_Angeles, US English. `gui/screens.json` lists each screen with its state and viewport, and `sources.sha256`, a SHA-256 over the page, the App code, the data and the declarations; the evidence files and docs are outside it. |
| `sequence/` | 12 screenshots that `tests/web.browser.cjs` takes at its own steps | The browser test, run on 10 December 2026 with the browser in Asia/Tokyo, so the times on screen show that the pages use the account's zone. Each step is described in the "Web pages" table of `contribution/evidence.md`, with what was checked against Inkwell's state over MCP and Infra. |
| `layout/` | Four Dropbox Sign pages at 1280 × 900 and two at 390 × 844, measured beside the same Inkwell pages, with the facts, the scores, the skill's report page and every picture | `evidence/tools/measure-pages.py` and the skill's `layout_compare.py`, on 10 December 2026. Dropbox Sign's pages were saved from the author's own account and are kept outside the repository; in their pictures everything that shows the account holder is blurred. [`layout/README.md`](layout/README.md) gives the commands, the versions and the scores. |
| `reference/` | 37 screens of DocuSign, Dropbox Sign and Adobe Acrobat Sign | Public pages only, on 1 December 2026, with no sign-in. `reference/manifest.json` gives each one's source page (and, for a video, the video and the second), capture time, viewport and kind. Qualitative references: they are not in the measured pairs. |
| `tools/` | `measure-pages.py`, `pictures.py` | The measuring script for `layout/` and the check that every picture on a page has loaded before it is measured. |

Every screenshot in `gui/` and `sequence/` is the browser window, not a crop. The pictures in `layout/` are each page's first 2400 px, as the skill takes them.

## Dropbox Sign, measured

The author saved four pages of Dropbox Sign's current web app, and two of them again at 390 × 844, from their own free account (three test agreements), signed in by hand, and measured them beside the Inkwell page for the same step. Inkwell's pages follow the structure of Dropbox Sign's web app (`gui/README.md`, "The frame"), not its name, marks or artwork. In the Dropbox Sign pictures the account holder's name, initials, email address and avatar, and every picture (the rendered document pages) are blurred. The Layout column gives each pair's score from `layout/layout-compare.txt`; a visual-only pair is one the skill cannot score, because it finds no content column, card grid or list on the Dropbox Sign page (on the signing and completed pages the document is a picture; at 390 × 844 no row of the list is as wide as the skill needs a list row to be).

| Dropbox Sign | Inkwell | Layout |
| :---: | :---: | ---: |
| <img src="layout/shots-ref/list-a330395cc0a53ad1207736546afff4735940937564bbf75ce1edad40780d9139.jpg" width="420"> | <img src="layout/shots-app/list-a330395cc0a53ad1207736546afff4735940937564bbf75ce1edad40780d9139.jpg" width="420"> | |
| Documents, `app.hellosign.com/home/manage` | The open envelopes, `#/envelopes` (as `gui/d01-envelopes-open.png`) | 1.00 |
| <img src="layout/shots-ref/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg" width="420"> | <img src="layout/shots-app/profile-1900eab6c028483d7126599ee6f50de0d27907b5c65fa90524580b4b0f9852b0.jpg" width="420"> | |
| Settings, Profile tab, `app.hellosign.com/home/myAccount?current_tab=profile` | Account, Profile, `#/account` (as `gui/d12-account.png`) | 1.00 |
| <img src="layout/visual-only/shots-ref/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="420"> | <img src="layout/visual-only/shots-app/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="420"> | |
| A document waiting for the account holder's signature, `app.hellosign.com/sign/<id withheld>` | The roof repair agreement, waiting for Rowan's signature, `#/envelopes/env-rr-roof` | visual-only |
| <img src="layout/visual-only/shots-ref/completed-4ddb3e96801a1ee2b77dc5247c0db478d5f97a93b90e7cdb09f5f51d43764b08.jpg" width="420"> | <img src="layout/visual-only/shots-app/completed-4ddb3e96801a1ee2b77dc5247c0db478d5f97a93b90e7cdb09f5f51d43764b08.jpg" width="420"> | |
| A signed document in the viewer, `app.hellosign.com/editor/view/super_group_guid/<id withheld>` | The completed renters insurance policy, `#/envelopes/env-bm-renters` (as `gui/d06-completed.png`) | visual-only |
| <img src="layout/visual-only/phone/shots-ref/list-a330395cc0a53ad1207736546afff4735940937564bbf75ce1edad40780d9139.jpg" width="200"> | <img src="layout/visual-only/phone/shots-app/list-a330395cc0a53ad1207736546afff4735940937564bbf75ce1edad40780d9139.jpg" width="200"> | |
| Documents at 390 × 844 | The open envelopes at 390 × 844 (as `gui/p01-envelopes.png`) | visual-only |
| <img src="layout/visual-only/phone/shots-ref/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="200"> | <img src="layout/visual-only/phone/shots-app/sign-0b6f395ca14ac202374d5cff678b71157d0bef7e00c3045e9b80aab4ffb85276.jpg" width="200"> | |
| A document to sign at 390 × 844 | The roof repair agreement at 390 × 844 | visual-only |

- **List (1.00).** Same: a white top bar of 57 px with the mark on the left and help and the account on the right; a column on the left with the main action and the sections; the heading, one tab with the search box at its end, a row of filters, and a table with a header row and rows 64 px tall with five cells, ending in an action button and a "…" menu. Every structure agrees at 99 to 100% except where the text starts (48 / 32 px, 84%): Inkwell's rows have a second line with the sender and when the envelope is due, which moves the measured edge of the text onto the section names. Different on purpose: Inkwell's rows say whose move it is and the day the envelope came, and "Sign next" opens the envelope due soonest.
- **Profile (1.00).** Same: the top bar, a side rail of 240 px, the heading with a row of tabs, and label and value rows about 50 px tall, with a control on the right of each label. Every structure agrees at 98 to 100% (content width 831 / 820 px, row height 50 / 51 px). Different on purpose: no tool changes the profile, so Inkwell's values are in fields that cannot be edited, and the page says what the assistant may do.
- **Sign (visual-only).** Same: a bar above the document with how many required fields are left, the button to the first one and a menu of other actions; the fields marked where they stand in the document. Different on purpose: a version in Inkwell is structured text, so its clauses are numbered and each field sits under its clause, where Dropbox Sign shows the PDF page; Inkwell's title bar keeps Back, the title and Save (121 / 96 px).
- **Completed (visual-only).** Same: a bar with the title on the left and the download on the right, the document centered on gray. Different on purpose: Inkwell's copy is a text file checked against its SHA-256, and the certificate of completion and the activity are under the document. Dropbox Sign's page shows the signed PDF page itself (blurred in the picture), where Inkwell shows the document as text with the filled fields and the signature in place.
- **On a phone (visual-only).** Both lists keep a top bar, the heading, the search box and the status filter, with an icon button on each row; Inkwell moves its sections to a bar at the foot and drops the row menu. Both signing pages keep the count of fields left and the button to the first one in one line above the document.

Not measured, because Dropbox Sign has no such page (the reasons are in [`layout/README.md`](layout/README.md#pages-that-are-not-measured)): the permissions and the new-permission form (Dropbox Sign has no standing permission for an assistant), the notifications (no in-app list of notifications in Dropbox Sign's web app), the sign, decline and reassign questions (each a dialog over the signing page) and the help page.

## Public screens of three products

These pairs set Inkwell's screens beside 37 public screens of the three products, taken on 1 December 2026 without signing in. They are qualitative references, compared by eye; none is in the measured pairs above. They are of three kinds:

- **Official interactive demo:** DocuSign's guided tour of its web app, embedded at `docusign.com/products/electronic-signature/guided-tour`. It is a recording of the real product, with the tour's purple callouts on top and a blank strip below it.
- **Vendor video frame:** frames of Adobe's own Acrobat Sign tutorial videos on Experience League, at their native 1280 × 720.
- **Vendor documentation image:** screenshots inside Dropbox's help article on the signing experience, at their natural size. They show the HelloSign-era interface, with Dropbox's own red callouts.

None was taken inside a signed-in account. Nothing in them was masked: the names, addresses and numbers in the reference images are the vendors' own sample data, not anyone's personal data. These images show other companies' products and are kept here only for review; they are not part of Inkwell and are not covered by the package's license.

Inkwell copies no product's name, logo or artwork. Each pair shows the same step of the same workflow. The text under it says what is the same and what differs on purpose, and gives the measured Layout of that kind of page, where there is one.

### 1. Envelopes waiting for you

| Acrobat Sign: Manage, "Waiting for you" | Inkwell: open envelopes (`d01`) |
| :---: | :---: |
| <img src="reference/ref-01-acrobatsign-waiting-for-you-list.png" width="420"> | <img src="gui/d01-envelopes-open.png" width="420"> |

Same: a list of agreements waiting for the account holder, with sender and status, and a count in the menu. Different: the account holder only receives, so there is no Sent list or folders; an envelope opens on a page of its own, with Back to the list; "All envelopes" (`gui/d02-envelopes-all.png`) shows the history back to January 2025. Layout: the list against Dropbox Sign's Documents page, 1.00. Also: `ref-01-docusign-home-dashboard.png`, `ref-01-docusign-agreements-list.png`, `ref-01-acrobatsign-home-dashboard.png`.

### 2. A document open for signing

| Acrobat Sign: e-sign page | Inkwell: an envelope (`d03`) |
| :---: | :---: |
| <img src="reference/ref-02-acrobatsign-signing-page.png" width="420"> | <img src="gui/d03-envelope.png" width="420"> |

Same: the document with its fields in place, the required fields marked, a count of what is left and a way to the next one. Different: a version is structured text, so the clauses are numbered and each field sits under its clause; there is no PDF page or zoom. Layout: visual-only against Dropbox Sign's signing page. Also: `ref-02-docusign-signing-page.png`, `ref-02-dropboxsign-signing-page-get-started.png`.

### 3. Filling fields

| Dropbox Sign: required fields left, Next | Inkwell: two of four entered (`d04`) |
| :---: | :---: |
| <img src="reference/ref-03-dropboxsign-fields-next.png" width="420"> | <img src="gui/d04-filling.png" width="420"> |

Same: the number of required fields left and Next, in a bar above the document; the required fields are starred. Different: Next leads to the next empty field, which a "Next" tag marks in the document; entries are saved with Save before signing, and Inkwell checks each value by type (a refusal is said under its field). Also: `ref-03-acrobatsign-fill-fields.png`, `ref-03-dropboxsign-required-field-alert.png`.

### 4. Signing

| Acrobat Sign: Click to Sign | Inkwell: the sign question (`d05`) |
| :---: | :---: |
| <img src="reference/ref-04-acrobatsign-click-to-sign.png" width="420"> | <img src="gui/d05-sign-question.png" width="420"> |

Same: one confirming step that shows the signature and says it is binding. Different: the signature is the account's typed signature, with no drawn or uploaded one; the question names the version, and "Document details" gives its SHA-256. Layout: a dialog over the signing page, not a page (N/A). Also: `ref-04-docusign-finish-bar.png`, `ref-04-acrobatsign-adopt-signature.png`, `ref-04-dropboxsign-create-signature.png`, `ref-04-dropboxsign-continue-bar.png`.

### 5. Completed, with a copy

| Acrobat Sign: a completed agreement and its actions | Inkwell: a completed envelope (`d06`) |
| :---: | :---: |
| <img src="reference/ref-05-acrobatsign-completed-agreement-actions.png" width="420"> | <img src="gui/d06-completed.png" width="420"> |

Same: the completed agreement, who signed and when, and a download of the signed copy. Different: the copy is a UTF-8 text file holding the document, each signer's entries and the history, checked against its SHA-256; there is no PDF and no separate audit report. Layout: visual-only against Dropbox Sign's document viewer. Also: `ref-05-docusign-envelope-history.png`, `ref-05-acrobatsign-youre-all-set.png`, `ref-05-dropboxsign-confirmation-page.png`.

### 6. Declining

| Acrobat Sign: Options, Decline to sign | Inkwell: the decline question (`d07`) |
| :---: | :---: |
| <img src="reference/ref-06-acrobatsign-options-menu-decline-delegate.png" width="420"> | <img src="gui/d07-decline-question.png" width="420"> |

Same: Decline sits in a menu of other actions on the signing page ("Other actions"), and in the "…" menu of the envelope's row in the list. Different: Inkwell asks for the reason in a dialog and says that declining cannot be undone. The reference shows the menu only: the reason dialog needs a signed-in recipient (see below). Layout: a dialog (N/A).

### 7. Assigning to someone else

| Acrobat Sign: Delegate agreement | Inkwell: Assign to someone else (`d08`) |
| :---: | :---: |
| <img src="reference/ref-07-acrobatsign-delegate-dialog.png" width="420"> | <img src="gui/d08-assign-question.png" width="420"> |

Same: the new signer's email and a message, confirmed in a dialog. Different: Inkwell asks for a name, an email address and a reason, and offers this only where the sender allows it. Layout: a dialog (N/A). Also: `ref-07-acrobatsign-delegate-confirmation.png`, `ref-07-acrobatsign-delegate-from-email-page.png`.

### 8. Letting someone else act

| Acrobat Sign: Share My Account | Inkwell: a standing permission (`d09`) |
| :---: | :---: |
| <img src="reference/ref-08-acrobatsign-share-my-account-dialog.png" width="420"> | <img src="gui/d09-permission.png" width="420"> |

The closest public screen is Acrobat Sign's account sharing; its Auto Delegation page needs a signed-in account (see below). Different: an Inkwell permission states document types, senders, actions, a maximum value, an expiry and a note (`gui/d10-new-permission.png`), keeps its history, and is recorded, not enforced. Layout: N/A, Dropbox Sign has no standing permission for an assistant. Also: `ref-08-acrobatsign-view-other-accounts.png`, `ref-08-acrobatsign-request-to-view-account-dialog.png`.

### 9. Notifications

| Acrobat Sign: Recent Notifications | Inkwell: notifications (`d11`) |
| :---: | :---: |
| <img src="reference/ref-09-acrobatsign-recent-notifications.png" width="420"> | <img src="gui/d11-notifications.png" width="420"> |

Same: a list of events about agreements, newest first. Different: these are the notices Inkwell also hands to Mail, shown as a table with their kind and when they came, and they can be filtered by kind and date. Layout: N/A, Dropbox Sign's web app has no in-app list of notifications. The emails and text messages the products send are in `ref-09-acrobatsign-email-review-and-sign.png`, `ref-09-dropboxsign-email-review-and-sign.png`, `ref-09-docusign-sms-signing-notice.png` and `ref-09-acrobatsign-mobile-push-notification.png`.

### 10. Account

| Acrobat Sign: My Profile | Inkwell: account (`d12`) |
| :---: | :---: |
| <img src="reference/ref-10-acrobatsign-my-profile.png" width="420"> | <img src="gui/d12-account.png" width="420"> |

Same: name, email, time zone and the signature. Different: the account cannot be edited in these pages, so its values are in fields that cannot be edited, and the page says that the assistant has access and how its actions are labeled. Layout: the profile against Dropbox Sign's Settings, Profile tab, 1.00. Also: `ref-10-acrobatsign-my-signature-dialog.png`, `ref-10-acrobatsign-my-notifications-settings.png`.

### 11. On a phone

| Acrobat Sign app: Waiting for You | Inkwell at 390 pixels: open envelopes (`p01`) |
| :---: | :---: |
| <img src="reference/ref-11-acrobatsign-mobile-app-waiting-list.png" width="420"> | <img src="gui/p01-envelopes.png" width="200"> |

The reference is Acrobat Sign's iPhone app; no public page showed a mobile web signing page. Inkwell's narrow layout puts the sections in a bar at the foot, and shows a list and what it opens as separate screens with a way back (`gui/p02-envelope.png`, `gui/p03-completed.png`, `gui/p04-notifications.png`). Layout: visual-only against Dropbox Sign's pages at 390 × 844. Also: `ref-11-acrobatsign-mobile-app-home.png`, `ref-11-acrobatsign-mobile-app-document.png`.

## Not captured

These screens are shown only to a signed-in user, and none is among the Dropbox Sign pages saved from the author's account. The closest public screen is used above instead:

- **The decline dialog with its reason:** DocuSign (Other Actions, Decline to Sign), Acrobat Sign (Options, Decline to sign) and Dropbox Sign (the ⁝ menu, Decline).
- **Acrobat Sign's Auto Delegation page:** Account, Personal Preferences, Auto Delegation. The menu entry is visible in `ref-08-acrobatsign-view-other-accounts.png`.
- **DocuSign's Assign to Someone Else dialog:** Other Actions on the signing page.
- **DocuSign's signing page with text, date, check box and list fields filled in.**
- **A mobile web signing page of DocuSign or Acrobat Sign.** Dropbox Sign's, at 390 × 844, is in `layout/visual-only/phone/`.

## Ordered sequences

The browser test drives every workflow through the real controls and checks each step against Inkwell's state over a separate Infra connection and a second Agent connection: the start, the action, any question or intermediate state, and the result, including cancelled questions, refused entries, a correction while signing, a lost answer and its retry, a stale form, a reload and the read-only profile. The "Web pages" table in `contribution/evidence.md` lists those steps. The screenshots it takes on the way are in `sequence/`, in order:

| Screenshot | Step |
| :--- | :--- |
| `01-envelopes.png` | The page opens on the open envelopes, in Inkwell's order |
| `02-envelope.png` | The offer packet on its own page: the title bar with seven required fields left and Start, the signers in order, and the clauses with the fields under them |
| `03-sign-question.png` | The sign question on the roof agreement, version 2, after the required fields were saved |
| `04-completed.png` | The roof agreement after the contractor signed and the page was refreshed, with its copy just saved |
| `05-corrected.png` | The field trip form after the school corrected it while the sign question was open: the refusal in the title bar and the note that version 2 replaced version 1 |
| `06-waiting.png` | "No answer from Inkwell" after a decline whose answer was lost, with Dismiss and Retry |
| `07-untrusted-text.png` | An envelope whose title, clause and label hold markup, shown as text |
| `08-permission-form.png` | The new-permission form, filled in, after the page refused an expiry at 02:30 on 14 March 2027 (the clocks skip that hour) and End of day was chosen instead |
| `09-permissions.png` | The permission revoked by the agent, still on screen |
| `10-notifications.png` | All notices, newest first, after the filters and an envelope's own notices: the five this run wrote come first |
| `11-narrow.png` | A completed envelope at 390 pixels |
| `12-read-only.png` | The read-only profile: a completed envelope whose copy is still saved, since the export is a read, after a forced decline was refused |
