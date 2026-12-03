# Inkwell web pages: evidence

Inkwell's pages beside the products whose workflows they follow, and the screenshots of the browser test's own steps. The approved plan was MCP only; the pages were added after approval (`contribution/evidence.md` says why), so everything here is evidence for added work. The tests, the MCP results and the data are reported in `contribution/evidence.md`.

## What is here

| Folder | What | How it was made |
| :--- | :--- | :--- |
| `gui/` | 16 screens of Inkwell: 12 at 1280 × 900, 4 at 390 × 844 | `node apps/inkwell/scripts/capture-screens.cjs` on the packaged data at its clock (18 November 2026, 09:00 PST), Chromium 149 in America/Los_Angeles, US English. `gui/screens.json` lists each screen with its state and viewport, and `sources.sha256`, a SHA-256 over the page, the App code, the data and the declarations; the evidence files and docs are outside it. |
| `sequence/` | 12 screenshots that `tests/web.browser.cjs` takes at its own steps | The browser test, with the browser in Asia/Tokyo, so the times on screen show that the pages use the account's zone. Each step is described in the "Web pages" table of `contribution/evidence.md`, with what was checked against Inkwell's state over MCP and Infra. |
| `reference/` | 37 screens of DocuSign, Dropbox Sign and Adobe Acrobat Sign | Public pages only, on 1 December 2026, with no sign-in. `reference/manifest.json` gives each one's source page (and, for a video, the video and the second), capture time, viewport and kind. |

Every screenshot is the whole window, not a crop. The reference screens are of three kinds:

- **Official interactive demo:** DocuSign's guided tour of its web app, embedded at `docusign.com/products/electronic-signature/guided-tour`. It is a recording of the real product, with the tour's purple callouts on top and a blank strip below it.
- **Vendor video frame:** frames of Adobe's own Acrobat Sign tutorial videos on Experience League, at their native 1280 × 720.
- **Vendor documentation image:** screenshots inside Dropbox's help article on the signing experience, at their natural size. They show the HelloSign-era interface, with Dropbox's own red callouts.

None was taken inside a signed-in account; the screens that need one are listed below. Nothing was masked: the names, addresses and numbers in the reference images are the vendors' own sample data, not anyone's personal data. These images show other companies' products and are kept here only for review; they are not part of Inkwell and are not covered by the package's licence.

## Side by side

Inkwell copies no product's name, logo or layout. Each pair shows the same step of the same workflow. The second column says what is the same and what differs on purpose.

### 1. Envelopes waiting for you

| Acrobat Sign: Manage, "Waiting for you" | Inkwell: open envelopes (`d01`) |
| :---: | :---: |
| <img src="reference/ref-01-acrobatsign-waiting-for-you-list.png" width="420"> | <img src="gui/d01-envelopes-open.png" width="420"> |

Same: a list of agreements waiting for the account holder, with sender and status, and a count in the menu. Different: the account holder only receives, so there is no Sent list or folders; the envelope chosen opens beside the list; "All" (`gui/d02-envelopes-all.png`) shows the history back to January 2025. Also: `ref-01-docusign-home-dashboard.png`, `ref-01-docusign-agreements-list.png`, `ref-01-acrobatsign-home-dashboard.png`.

### 2. A document open for signing

| Acrobat Sign: e-sign page | Inkwell: an envelope (`d03`) |
| :---: | :---: |
| <img src="reference/ref-02-acrobatsign-signing-page.png" width="420"> | <img src="gui/d03-envelope.png" width="420"> |

Same: the document with its fields in place, the required fields marked, a count of what is left and a way to the next one. Different: a version is structured text, so the clauses are numbered and each field sits under its clause; there is no PDF page or zoom. Also: `ref-02-docusign-signing-page.png`, `ref-02-dropboxsign-signing-page-get-started.png`.

### 3. Filling fields

| Dropbox Sign: required fields left, Next | Inkwell: two of four entered (`d04`) |
| :---: | :---: |
| <img src="reference/ref-03-dropboxsign-fields-next.png" width="420"> | <img src="gui/d04-filling.png" width="420"> |

Same: "required fields left" and Next at the foot. Different: entries are saved with Save before signing, and Inkwell checks each value by type (a refusal is shown with its reason). Also: `ref-03-acrobatsign-fill-fields.png`, `ref-03-dropboxsign-required-field-alert.png`.

### 4. Signing

| Acrobat Sign: Click to Sign | Inkwell: the sign question (`d05`) |
| :---: | :---: |
| <img src="reference/ref-04-acrobatsign-click-to-sign.png" width="420"> | <img src="gui/d05-sign-question.png" width="420"> |

Same: one confirming step that shows the signature and says it is binding. Different: the signature is the account's typed signature, with no drawn or uploaded one; the question names the version, and "Document details" gives its SHA-256. Also: `ref-04-docusign-finish-bar.png`, `ref-04-acrobatsign-adopt-signature.png`, `ref-04-dropboxsign-create-signature.png`, `ref-04-dropboxsign-continue-bar.png`.

### 5. Completed, with a copy

| Acrobat Sign: a completed agreement and its actions | Inkwell: a completed envelope (`d06`) |
| :---: | :---: |
| <img src="reference/ref-05-acrobatsign-completed-agreement-actions.png" width="420"> | <img src="gui/d06-completed.png" width="420"> |

Same: the completed agreement, who signed and when, and a download of the signed copy. Different: the copy is a UTF-8 text file holding the document, each signer's entries and the history, checked against its SHA-256; there is no PDF and no separate audit report. Also: `ref-05-docusign-envelope-history.png`, `ref-05-acrobatsign-youre-all-set.png`, `ref-05-dropboxsign-confirmation-page.png`.

### 6. Declining

| Acrobat Sign: Options, Decline to sign | Inkwell: the decline question (`d07`) |
| :---: | :---: |
| <img src="reference/ref-06-acrobatsign-options-menu-decline-delegate.png" width="420"> | <img src="gui/d07-decline-question.png" width="420"> |

Same: Decline sits in a menu of other actions on the signing page. Different: Inkwell asks for the reason in a sheet and says that declining cannot be undone. The reference shows the menu only: the reason dialog needs a signed-in recipient (see below).

### 7. Assigning to someone else

| Acrobat Sign: Delegate agreement | Inkwell: Assign to someone else (`d08`) |
| :---: | :---: |
| <img src="reference/ref-07-acrobatsign-delegate-dialog.png" width="420"> | <img src="gui/d08-assign-question.png" width="420"> |

Same: the new signer's email and a message, confirmed in a dialog. Different: Inkwell asks for a name, an email address and a reason, and offers this only where the sender allows it. Also: `ref-07-acrobatsign-delegate-confirmation.png`, `ref-07-acrobatsign-delegate-from-email-page.png`.

### 8. Letting someone else act

| Acrobat Sign: Share My Account | Inkwell: a standing permission (`d09`) |
| :---: | :---: |
| <img src="reference/ref-08-acrobatsign-share-my-account-dialog.png" width="420"> | <img src="gui/d09-permission.png" width="420"> |

The closest public screen is Acrobat Sign's account sharing; its Auto Delegation page needs a signed-in account (see below). Different: an Inkwell permission states document types, senders, actions, a maximum value, an expiry and a note (`gui/d10-new-permission.png`), keeps its history, and is recorded, not enforced. Also: `ref-08-acrobatsign-view-other-accounts.png`, `ref-08-acrobatsign-request-to-view-account-dialog.png`.

### 9. Notifications

| Acrobat Sign: Recent Notifications | Inkwell: notifications (`d11`) |
| :---: | :---: |
| <img src="reference/ref-09-acrobatsign-recent-notifications.png" width="420"> | <img src="gui/d11-notifications.png" width="420"> |

Same: a list of events about agreements, newest first. Different: these are the notices Inkwell also hands to Mail, and they can be filtered by kind and date. The emails and text messages the products send are in `ref-09-acrobatsign-email-review-and-sign.png`, `ref-09-dropboxsign-email-review-and-sign.png`, `ref-09-docusign-sms-signing-notice.png` and `ref-09-acrobatsign-mobile-push-notification.png`.

### 10. Account

| Acrobat Sign: My Profile | Inkwell: account (`d12`) |
| :---: | :---: |
| <img src="reference/ref-10-acrobatsign-my-profile.png" width="420"> | <img src="gui/d12-account.png" width="420"> |

Same: name, email, time zone and the signature. Different: the account cannot be edited in these pages, and it says that the assistant has access and how its actions are labelled. Also: `ref-10-acrobatsign-my-signature-dialog.png`, `ref-10-acrobatsign-my-notifications-settings.png`.

### 11. On a phone

| Acrobat Sign app: Waiting for You | Inkwell at 390 pixels: open envelopes (`p01`) |
| :---: | :---: |
| <img src="reference/ref-11-acrobatsign-mobile-app-waiting-list.png" width="420"> | <img src="gui/p01-envelopes.png" width="200"> |

The reference is Acrobat Sign's iPhone app; no public page showed a mobile web signing page. Inkwell's narrow layout puts the sections in a bar at the foot, and shows a list and what it opens as separate screens with a way back (`gui/p02-envelope.png`, `gui/p03-completed.png`, `gui/p04-notifications.png`). Also: `ref-11-acrobatsign-mobile-app-home.png`, `ref-11-acrobatsign-mobile-app-document.png`.

## Not captured without signing in

These screens are only shown to a signed-in user. The closest public screen is used above instead:

- **The decline dialog with its reason:** DocuSign (Other Actions, Decline to Sign), Acrobat Sign (Options, Decline to sign) and Dropbox Sign (the ⁝ menu, Decline).
- **Acrobat Sign's Auto Delegation page:** Account, Personal Preferences, Auto Delegation. The menu entry is visible in `ref-08-acrobatsign-view-other-accounts.png`.
- **DocuSign's Assign to Someone Else dialog:** Other Actions on the signing page.
- **DocuSign's signing page with text, date, check box and list fields filled in.**
- **Dropbox Sign's current interface:** the public images show the HelloSign-era one.
- **A mobile web signing page in any of the three products.**

## Ordered sequences

The browser test drives every workflow through the real controls and checks each step against Inkwell's state over a separate Infra connection and a second Agent connection: the start, the action, any question or intermediate state, and the result, including cancelled questions, refused entries, a correction while signing, a lost answer and its retry, a stale form, a reload and the read-only profile. The "Web pages" table in `contribution/evidence.md` lists those steps. The screenshots it takes on the way are in `sequence/`, in order:

| Screenshot | Step |
| :--- | :--- |
| `01-envelopes.png` | The page opens on the open envelopes, in Inkwell's order |
| `02-envelope.png` | The offer packet: clauses, fields under them, the employer's empty signature line |
| `03-sign-question.png` | The sign question on the roof agreement, version 2, after the required fields were saved |
| `04-completed.png` | The roof agreement after the contractor signed and the page was refreshed |
| `05-corrected.png` | The field trip form after the school corrected it while the sign question was open |
| `06-waiting.png` | "No answer from Inkwell" after a decline whose answer was lost, with Retry |
| `07-untrusted-text.png` | An envelope whose title, clause and label hold markup, shown as text |
| `08-permission-form.png` | The new-permission form, filled in |
| `09-permissions.png` | The permission revoked by the agent, still on screen |
| `10-notifications.png` | Notifications filtered by kind and date |
| `11-narrow.png` | A completed envelope at 390 pixels |
| `12-read-only.png` | The read-only profile: no inputs, the reason shown |
