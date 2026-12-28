# Rework status

Keyhollow 2.0.0 is rebuilt in stages after the review of 27 December 2026. Stages 1 and 2, the model and its tools, are in place: 108 tools and nine Infra events covering the session, account, settings, subscription, vault, generator, import, export, Send, emergency access, the six reports, the member access report and the Admin Console, with the smoke fixture. Stage 3a, the page shell, the shared components, the sign-in and lock pages and the vault pages with the item dialog, is in place too. `npm test` (166 tests), `npm run contracts:check`, `npm run test:mail`, `npm run test:web`, `tests/leak.integration.cjs`, `node tests/web.browser.cjs` (82 checks) and `npm run app:verify -- --app apps/keyhollow` pass. This file lists what still waits and what the later page helpers need to know.

## What stage 3a built

- The signed-out pages: log in (email step, then master password step with Hint and Log in with device), request password hint, two-step verification (authenticator app, email, recovery code, "Select another method"), log in with device (the page reads the session until another device answers through the Infra event) and the lock page. Log in with passkey, single sign-on and create account stay visible and disabled, each with its reason.
- The shell: the navy side navigation with the Keyhollow logo, the product switcher, All items, the vaults (My vault and each organization with All vault items and Shared folders), Tools, Manage (My folders, Archive with its upgrade chip, Trash, the Settings group), the account menu at the foot (Account settings, Lock now, Log out), the page header, the collapse toggle, and the overlay navigation at narrow widths. The Admin Console frame (grey navigation, organization switcher and the inventory's entries for the organization's areas and plan) is ready for its pages.
- The vault pages: All items, My vault, an organization's vault, My items (redirects to the organization vault, because the model has no default collections), the Shared folders list, a shared folder, My folders, a folder, Archive and Trash, with the chips, sortable table, search, row checkboxes, the bulk action bar, each row's options menu and quick copy and launch actions, Customize, the Add menu, the card grid of child folders, and the folder and shared folder dialogs.
- The item dialog for the five types: view, edit, add and clone, with show and copy for every secret, the one-time code, custom fields of each type, websites with match detection, password history, item history, attachments, re-prompt, archive and delete, and the generator dialogs.
- Two small model changes, each with a test: `keyhollow.item.get` returns `totp_code` (the code at the App's clock, when built-in codes are available), and every vault row carries `uri` (a login's first website) for its site icon and Launch button.
- `gui/public/site-icons/` holds the icon of every host the fixture's logins use, with `manifest.json` recording each icon's source address and hash. `scripts/site-icons.cjs --raw <folder> --seed <seed>` copies them again for other seeds.

## For the later page helpers

### File layout

All page files are under `gui/`, which `contribution/gui.json` declares as the Host's `web.root`, so `gui/src/x.js` is served at `/src/x.js` and `gui/public/y` at `/public/y`. The Host serves `gui/src/app.js` at `/app.js`; every other module imports with paths relative to itself.

| File | What it holds |
| :--- | :--- |
| `src/app.js` | The route gate: reads `keyhollow.session.get` on every route and sends signed-in routes to the lock, two-step or log in page until the session is unlocked. |
| `src/shell.js` | `loadShellData()`, `renderShell()` and `orgVault()`: the side navigation, product switcher, account menu and page header. |
| `src/core/api.js` | `read(name, args)`, `write(name, args, {fresh})`, `ToolError`, `onStale`, `onActivity`. |
| `src/core/router.js` | `addRoutes`, `go(path, {query, replace})`, `setQuery(patch)`, `href(path, query)`, `current()`. |
| `src/core/dom.js`, `icons.js`, `format.js` | `h()`, `clear()`, `withReason()`, `cssVar()`; `icon(name)`; `dateTime`, `date`, `fileSize`, `count`, `setTimeZone`. |
| `src/components/` | `controls.js` (button, iconButton, busy, vaultTile, avatar, upgradeChip, copyToClipboard), `dialog.js` (openDialog, simpleDialog, confirm, openDrawer), `menu.js` (openMenu, openPopover, closeMenu), `toast.js` (toast, errorToast, copied), `forms.js` (formField, textBox, passwordBox, selectBox, textField, passwordField, selectField, checkbox, switchCard, checkRequired, checkEmail, checkMin, MESSAGES), `table.js` (dataTable), `filters.js` (searchBox, toggleChip, selectChip, multiChip, appliedChip), `empty.js` (emptyState), `upgrade.js` (premiumRequired, upgradeOrganization, planGate, needsUpgrade), `reprompt.js` (askMasterPassword). |
| `src/pages/auth.js` | The signed-out pages, `anonFrame()` for other public pages such as the Send access page, and `returnAfterUnlock()`. |
| `src/pages/vault.js` | The vault pages, `loadVaultContext()`, and the folder and shared folder dialogs (`openFolderDialog`, `deleteFolders`, `openCollectionDialog`, `deleteCollection`). |
| `src/pages/item.js` | The item dialog (`openItemDialog`, `openAddItem`), `openAssign`, `openAttachments`, `itemIcon`, `loadSiteIcons`, `TYPE`. |
| `src/pages/later.js` | A titled placeholder for every route a later stage builds. Remove a route here when your module adds it. |

Each module starts with a comment block that documents its exports and options.

### How to add a page

1. Write `src/pages/<area>.js` exporting a route list, for example `export const SEND_ROUTES = [{path:'/sends', layout:'app', title:'Send', page:sendPage}]`. `layout` is `app` (Password Manager), `admin` (Admin Console; the route needs `:organizationId`, and `ctx.organization` holds `keyhollow.organization.get`), `anon` (signed out) or `public` (no session check).
2. `page(ctx)` draws into `ctx.shell`: call `ctx.shell.header({title, tile, breadcrumbs, titleMenu, subtitle, actions, tabs})`, append to `ctx.shell.body`, and call `ctx.shell.fill(true)` when a table should fill the height. `ctx.data` holds the account, preferences, confirmed organizations, the organizations whose Admin Console the user reaches, and the Premium source. Return `{update(ctx), destroy()}` to take query changes in place; without `update` a query change redraws the page.
3. Import the route list in `src/app.js` beside `VAULT_ROUTES`, and remove the same paths from `src/pages/later.js`.
4. Add the route to `contribution/gui.json`; `tests/web.integration.cjs` checks that every declared route has a page.

### Rules the pages follow

- Every page reads the tools when it opens, and every action is one write. Use `write(name, args, {fresh:true})` only for actions that do not depend on what the page shows (session actions, show, copy, generate); other writes carry the version the page last read, so a change made elsewhere is refused with `stale_version` and the page redraws.
- Show a tool's refusal with `errorToast(error)`; the App's messages are already the web vault's words. A read that answers `plan_required` should draw `planGate(...)` in place of the page.
- Nothing goes into browser storage. View choices such as Customize last for the page load only.
- The Host's policy allows scripts, styles and images from the page's own origin only: no inline `style` attributes or `<style>` elements, no `innerHTML`, no outside fonts or images. Positions and the avatar colour are set through the CSS object model (`cssVar`). Toasts are a manual popover so they show above open dialogs.
- Labels come from the inventory. Entry points that cannot work here stay visible and disabled through `withReason(control, reason)`.
- `tests/web.browser.cjs` is the place to click through each new page; it runs on the fixture and reads every change back through MCP.

## Choices stage 3a made, to check against the new captures

- Pinning shared folders to the side navigation keeps its "Pin to sidebar" entry disabled with its reason: the web vault keeps pins on the device, and the App keeps nothing in browser storage. The navigation therefore shows no "Pinned" section.
- Customize keeps the hidden columns for the page load only, for the same reason.
- The trash keeps items until they are deleted permanently, so the bulk delete confirmation and the empty Trash page leave out the web vault's "After 30 days" sentence.
- The one-time code and its seconds left are those at the App's clock, which stands still between Infra steps, so the ring does not count down.
- Password history rows are masked, each with its own show and copy button, so each password is one `keyhollow.item.reveal`.
- The clone form changes only the name and the folder (one `keyhollow.item.clone`); the other fields are copied as they are. The edit form shows the Vault and Shared folders of an existing item disabled, with the reason that "Add to shared folder" moves it.
- "Check if password has been exposed", "Resend code" on the email two-step page, "Get help", "Get the apps" and "Get Secrets Manager" stay disabled with their reasons.
- Not built yet: the vault onboarding checklist, the welcome and "new look" dialogs and the guided tours, the side navigation's drag handle, the "Free trial" and "Verify email" banners, and the password risk badges in the item dialog (they need the report tools, which the Reports stage will show).

## What stage 3b built: Send, Tools and Reports

- `src/pages/send.js`: the Send list at `#/sends` (search, type filter, sortable columns, status icons and the row menu), the drawer that creates, shows and edits text and file Sends with every option and the inline password generator, the "Send created" drawer, and the public Send page at `#/send/:sendId/:key` with its password step.
- `src/pages/tools.js`: the Generator page with its history dialog; Import with the file password, success, skipped items and error dialogs; and Export at `#/settings/export` with the "Confirm vault export" dialog and the download. `#/tools` and `#/tools/export` redirect, as in the web vault.
- `src/pages/reports.js`: the reports home with its six cards, the five vault reports with their banners, owner filter, tables and the item dialog, and Data breach. `src/components/nudge.js` holds the Premium upgrade nudge that a file Send and the Premium reports open for a free user.
- `gui/public/report-art/` holds Bitwarden's six report pictures, recoloured with the light theme values, with `SOURCE.md` and the GPL licence.
- One model change, with tests: the read tool `keyhollow.generator.options.get`. The Generator page must show the saved options as a Password generator policy raises them, and lock what the policy fixes; no other read returned them.

### Choices stage 3b made, to check against the captures

- The reports home uses the classic card layout of the capture. A locked report opens the reports nudge ("Find and fix security risks with reports") with the Premium price from `keyhollow.subscription.get`, and the page stays on `#/reports`.
- A breach row shows Have I Been Pwned's logo from `gui/public/breach-logos/`, found by the file name at the end of the breach's `logo_path`; `gui/public/site-icons/manifest.json` lists each logo's source address and hash under `breach_logos`. A breach whose logo the manifest does not list shows a generic picture. The breach description shows as text, as the contribution's content policy shows untrusted HTML.
- Import lists every format of the web vault. The App reads Bitwarden (json), Bitwarden (csv) and Chrome's CSV, which Arc, Brave, Edge, Opera and Vivaldi also write; any other format keeps Import disabled with that reason.
- Export keeps ".zip (with attachments)" and "Account restricted" visible with Export disabled and the reason. The file password has the strength meter, rated by `keyhollow.password.strength`.
- The Send drawer offers "Specific people" disabled, with its reason. It cannot show the "Manage Send and share" policy's effects before saving (a fixed deletion date, a hidden "Hide my email" box), because `keyhollow.sends.list` reports only whether Send is removed and which types are offered; the tool's refusal gives the reason.
- "Forwarded email alias" lists its services; their fields stay disabled with the reason that the App reaches no forwarding service.
- Importing the same file twice at the same App time is refused by Core with "Asset bundle validation failed: duplicate_records", because `contribution/dataset.minimal.json` rejects duplicate record bodies. The page shows the refusal as an error toast.

## What stage 3b built: Settings

- `src/pages/settings.js` registers every Settings route of the inventory's route map and draws Appearance, Domain rules, Add plan (and `#/create-organization`), Free Bitwarden Families (and `#/setup/families-for-enterprise`), Troubleshooting and the Secrets Manager pages (`#/sm-landing`, `#/request-sm-access`). `#/settings` opens My account.
- `src/pages/account.js` is My account: the profile, "Customize avatar", the two steps of "Change email" and the Danger zone. `src/pages/security.js` holds the six Security tabs, with the email and authenticator setup dialogs, the recovery code, the Devices table with its "Login request" dialog, the encryption key settings, "Rotate key" and the API key dialogs.
- `src/pages/emergency.js` is Emergency access with every action of each status, the invite, edit, fingerprint and takeover dialogs, the grantor's vault at `#/settings/emergency-access/:id`, and the public page `#/accept-emergency?id=&name=&email=`. `src/pages/subscription.js` holds the Subscription tabs: Premium membership with cancellation, Go Premium with its checkout, Payment details and Billing history.
- New shared pieces: `src/components/verify.js` (the user verification field and dialog), `src/components/callout.js` (callouts, badges and disabled outside links), `src/components/qr.js` (a QR encoder for the authenticator key, checked by decoding in Chromium) and `src/core/theme.js` (the Appearance theme, applied by the shell, with dark values in `style.css`). `src/pages/settings-common.js` holds the settings header and column.
- `tests/web.settings.cjs` holds the settings checks that `tests/web.browser.cjs` calls. A second run with the household on the Free plan covers Go Premium, the Premium gate, the accept page and a takeover after the wait time.
- No model change.

### Choices the Settings pages made, to check against the captures

- Keyhollow's invitation notice carries no link and says to accept from Emergency access, so an invited row in "Designated as emergency contact" also offers "Accept". The accept page does the same for an address built the web vault's way.
- The Master password tab and the Takeover dialog show the strength meter and ask "Weak master password" before saving a password that scores below 3, both through `keyhollow.password.strength`. The exposed password warnings do not show, because "Check known data breaches for this password" stays disabled: checking a typed password needs Have I Been Pwned's range service. The App still applies the master password policy on save.
- The organization requirements callout reads the Policies page of each organization the account holder manages; a plain member bound by the policy sees the App's refusal instead.
- An authenticator turned on earlier shows no QR code or key, because `keyhollow.account.get` never returns keys. The email provider's address is not shown either.
- The Subscription pages leave out the storage card, which needs storage data that the model does not keep. "Download license", "Change payment method", "Add credit", PayPal, "Account credit" and "Start free Families trial" stay disabled with their reasons. The checkout and Payment details say that no real payment is taken.
- Add plan, Free Bitwarden Families and the Secrets Manager pages keep their forms visible with the action disabled, because no tool creates an organization, the model holds no sponsorship offers, and Secrets Manager is a separate product.
- Troubleshooting's diagnostics are the reads that load each part of the account; a check passes when its read succeeds. The language preference is saved, but the pages stay in English.
- The Devices table and the "Login request" dialog are built, but the fixture has no pending request from another device and no Infra event creates one, so the browser test does not reach the dialog.

## What stage 3b built: the Admin Console

- `src/pages/admin.js` gathers the Admin Console routes; the organization root opens the first area the account holder reaches. Each area has its own module: `admin-vault.js` (Shared folders: the filter panel, folder and item rows with the Permission and Groups columns, the folder and item menus, the bulk bar with "Assign access", the item dialog and the `viewEvents` link), `admin-members.js` (the status toggle, "Confirm user" with the fingerprint phrase, the invite and edit dialogs with custom permissions, groups and shared folders, the bulk dialogs, the seat limit check and the CSV export), `admin-groups.js`, `admin-reporting.js` (Event logs with its range, "Load more", export and the Families upgrade state; the reports home, the five reports and Member access with its export), `admin-billing.js` (Subscription with the seat form and the change plan dialog, Payment details with a test card, Billing history) and `admin-settings.js` (Organization info, Policies with every policy's drawer and the "Discard edits" check, Two-step login, Import, Export, and the pages that cannot work here). `admin-common.js` holds what they share, `admin.css` their styles, and `src/components/access-selector.js` the access selector of the member, group and "Assign access" dialogs.
- The shell keeps "Access Intelligence" and "Privileged Controls" as disabled entries with their reasons, shows "Event logs" to admins only on plans with event logs, and lists "SCIM provisioning" on Teams as well as Enterprise.
- `tests/web.admin.cjs` holds the Admin Console checks that `tests/web.browser.cjs` calls; they run on a fresh run of the fixture.
- Two model changes, each with a test: member rows waiting for confirmation carry `fingerprint_phrase`, which "Confirm user" and the bulk "Confirm members" dialog show; and each `keyhollow.policies.list` row carries `default_data`, so the fill assist drawer can return to Bitwarden's rule set without the page naming an outside address.

### Choices the Admin Console made, to check against the captures

- Claimed domains, Single sign-on, Device approvals, SCIM provisioning, Integrations, Duo for the organization, the API key, "Delete organization", "Purge vault", storage, "Cancel subscription", "Download license", the billing address, credit and the invite link tab stay visible and disabled, each with its reason (an outside identity provider, DNS, an outside service, a self-hosted server, a payment processor, or no tool for the step).
- "Unassigned", the type views and the trash read `keyhollow.items.list` with `include_unassigned`, so owners, admins and custom users who may edit any shared folder see the items in no shared folder and may do everything with them; other roles get the access restricted state in "Unassigned". The Password Manager pages never list those items. The other item permissions still read from the account holder's own shared folders, so an owner does not see every item of a shared folder they are not in, even with "manage all shared folders" on. Folders stay before items whatever the sort direction, as the code's comments intend.
- Opened from the Admin Console, the item dialog leaves out the vault line, the archive buttons, the favourite star, the "Vault" choice and "My folders", as the web vault's Admin Console form does. Its "Shared folders" field stays disabled on edit, with the reason that "Add to shared folder" changes them.
- "Never prompt to verify fingerprint phrases" lasts for the page load. "Recover account", "Delete", Staged members and Secrets Manager never apply, because the model keeps no enrolment, claimed accounts, Staged status or Secrets Manager. Saving a dialog that changes nothing shows the tool's refusal, "The update changes nothing."
- The change plan dialog offers annual billing only, with "Monthly" disabled and its reason; a test card's brand is not known, so its line shows only the last four digits and the expiry. The invite dialog's groups use the same table as its shared folders, where the web vault shows the chosen groups inside the field.
- Policies on a plan without them and Event logs on Families show an upgrade state; Groups on Families is refused with the web vault's "Access denied" toast, as its entry is hidden. The upgrade state's example rows and default dates use the browser's clock, because the refused read gives no range.

## What the polish pass changed

- One new read tool, with tests: `keyhollow.password.strength` rates a typed password with `src/strength.cjs` for the strength meters of Change master password, the Takeover dialog and both export pages, and returns the "Weak master password" warning for the two master password forms. Like every strength check of the web vault, it counts "bitwarden", "bit" and "warden" against the password; the master password forms also count the email's and the name's pieces (the account holder's, or the grantor's for a takeover). `keyhollow.account.change_master_password` and `keyhollow.emergency.takeover` now score with the same words, so the meter and the save agree. `src/components/strength.js` draws the meter.
- One new input, with a test: `keyhollow.items.list` takes `include_unassigned` for the Admin Console's "Unassigned" items. `src/core/access.cjs` gives owners, admins and custom users who may edit any shared folder full access to those items, and the Password Manager's lists, autofill matches, folder counts, personal reports and breach notices leave them out.
- `gui/src/pages/admin.css` now applies only under the `admin-console` class, which the shell puts on `<body>` while an Admin Console page is open. The rules sit inside `:where()`, so they weigh against `style.css` as before. A comparison of computed styles before and after showed no change on any Admin Console page, and none that is visible on the Password Manager pages.

## What stage 4 built: the evaluation datasets on real public data

- `data/evaluation/` holds three datasets on the 2.0.0 model, each 2025-01-01 to 2026-12-31 in `America/New_York` with the clock at 2026-12-31 18:00: the Castillo family (the default seed, Families plan), three roommates with one departure (Families plan), and Daniel Reyes living alone with one trusted emergency contact and an Enterprise studio with groups, policies and event logs. `data/evaluation/README.md` describes them and gives their test master passwords.
- `scripts/generate-dataset.cjs` replays each household's story in `scripts/dataset-households.cjs` through the App's tools and Infra events. `scripts/dataset-sources.cjs --sources <raw folder>` chooses the real records into `scripts/dataset-sources.json`: the sites, the breaches of those sites and of services the households' addresses are linked to (only when an account is older than the breach), every equivalent domain group, the two-step directory entries for the sites and every plan. The plan records now carry the published feature lists (`scripts/public-records.cjs`, which the smoke fixture shares).
- `app.json` names the family dataset with its binding, `contribution/dataset.json` (which lists every source once) and `contribution/assets.family.catalog.json`; `registry.local.json` and `fixtures/clock.json` hold its clock. The smoke fixture is loaded explicitly, with `dev/bundles.cjs`, by the tests that run it through Core. `dev/serve.cjs --dataset family|roommates|alone|fixture` opens any of them, and `examples/scenario.json` acts on the family dataset.
- `scripts/site-icons.cjs` copies the icon of every host and the logo of every breach that the four seeds use; 23 logos were fetched once from Have I Been Pwned's logo host and recorded in the raw folder's fetch log.
- `tests/suite-datasets.cjs` (in `npm test`) checks reproduction, data on every page area, the real records against their sources, the breach-age rule, the coverage counts and, for every seed, that no emergency contact asks again while holding open access. `tests/evaluation.integration.cjs` loads each dataset in one `env.load_seed` call under 2 MiB and reads every month back.
- `evidence/data/` holds the record kinds, the manifest with the local collection written by `collect_stats.py` from the raw folder and `parsed-2.0.0.jsonl`, the labels, the three drawn examples and the report from the check in the current main.

### Open points from stage 4

- The real-data check from the current main fails with two errors that come from the check, explained in `evidence/data/record-kinds.md`: it counts a record that several seeds hold once per seed against the local collection (322 site rows against 300 sites, 66 group rows against 22 groups, 15 plan rows against 5 plans), and its scan cannot exempt a public value inside a list, so the 1,288 saved websites of the logins, each an exact copy of a seeded site's sign-in address, are reported as links. A copy of the check that counts each real record once and reads list paths in `public_references` passes; that change belongs in the skill, through the reviewer.
- The ordered browser sequences (`tests/browser.sequences.cjs`, `npm run test:sequences`) still read the 1.0.0 workflows and wait for the evidence stage, with `evidence/README.md` and the layout comparison.
- The breach examples in the evidence index and the README's page descriptions still describe 1.0.0 until the evidence stage.

## Work for later stages

- A platform resource registration for Keyhollow items (`runtime/registrations/keyhollow.json`, naming `keyhollow.item.get`). Until a maintainer reviews one, the public host stores attachments but refuses `keyhollow.item.attachment.read`, and the item dialog says so when a download is refused; the App-local tests read them through the harness's file store.
- The evidence stage: the captures, the layout comparison, the ordered sequences, the evidence index, the README's page descriptions, the proposal file and the PR description.

## Points to check against the new captures

- Data breach takes an email address only, following the page's validation, and leaves out sensitive, retired and unverified breaches, following Have I Been Pwned's documentation.
- Archived items stay in the reports; the inventory excludes only trashed items.
- Send: whether the live dialog has an expiration date; "Specific people" Sends are not built, because the record keeps no recipient list.
- Emergency access: no notice is recorded when a grantor approves or rejects the account holder's request, because no event carries that decision; access after the wait time is worked out from the clock.
- Log-in-with-device requests never expire; the inventory gives no duration. An approved request still asks for two-step verification when the account has it on.
- Not built yet: the "My items" folders of an organization, the effects of the Remove export and Remove card item type policies, and monthly billing.
- The member access export always shows Account Recovery "Off", because the model keeps no enrolment record.
- The Event logs page shows each ID whole. The web vault shows the first 8 characters of a 36-character identifier; the App's IDs are short counters, which a cut would merge.
