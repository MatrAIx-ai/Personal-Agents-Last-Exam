# Rework status

Keyhollow 2.0.0 is rebuilt in stages after the review of 27 December 2026. Stages 1 and 2, the model and its tools, are in place: 107 tools and nine Infra events covering the session, account, settings, subscription, vault, generator, import, export, Send, emergency access, the six reports, the member access report and the Admin Console, with the smoke fixture. Stage 3a, the page shell, the shared components, the sign-in and lock pages and the vault pages with the item dialog, is in place too. `npm test` (166 tests), `npm run contracts:check`, `npm run test:mail`, `npm run test:web`, `tests/leak.integration.cjs`, `node tests/web.browser.cjs` (82 checks) and `npm run app:verify -- --app apps/keyhollow` pass. This file lists what still waits and what the later page helpers need to know.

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

## Tests kept until a later stage

These files are kept, not deleted. They still call 1.0.0 tools or read 1.0.0 records, so they fail or cannot run until the stage named.

| File | What it checks | What it needs |
| :--- | :--- | :--- |
| `tests/browser.sequences.cjs` | The ordered screenshot sequences of each workflow | The rebuilt pages and the new workflows (evidence stage) |
| `tests/evaluation.integration.cjs` | Each evaluation dataset loaded with `env.load_seed` and read back by month | The datasets rebuilt on the 2.0.0 model (datasets stage) |
| `tests/suite-datasets.cjs` | The dataset generator reproduces every dataset file | The rebuilt generator; `tests/business.test.cjs` does not load it until then |

The npm scripts `dataset`, `dataset:check`, `test:sequences`, `test:evaluation` and `evidence` run these files or the 1.0.0 dataset scripts, and wait with them. `test:web`, `test:browser` and `gui` run the 2.0.0 pages on the smoke fixture.

## Files that still describe 1.0.0

- `data/evaluation/`, `scripts/generate-dataset.cjs`, `scripts/dataset-households.cjs`, `scripts/dataset-catalog.cjs`, `scripts/breach-sources.cjs`, `scripts/breach-examples.cjs`, `scripts/breach-candidates.json`, `contribution/dataset.json` and `contribution/dataset.evaluation.json`: the three 1.0.0 datasets and their provenance. The datasets stage rebuilds them on the real sites and breaches, then points `app.json` back at the family dataset.
- `dev/serve.cjs` opens the smoke fixture by default and refuses the three evaluation datasets with that reason; the datasets stage lifts the refusal (the `REBUILT` list) and makes the family dataset the default again.
- `evidence/` and the README's page descriptions: the 1.0.0 evidence index, layout comparison, screenshots and readback. The evidence stage replaces them.

## Work for later stages

- The pages: Send, Tools (generator, import, export), Reports, Settings and the Admin Console pages, on the shell and components above.
- The datasets on the real sites, breaches and two-step directory records, and their real-data evidence, with `scripts/site-icons.cjs` run on the new seeds.
- A platform resource registration for Keyhollow items (`runtime/registrations/keyhollow.json`, naming `keyhollow.item.get`). Until a maintainer reviews one, the public host stores attachments but refuses `keyhollow.item.attachment.read`, and the item dialog says so when a download is refused; the App-local tests read them through the harness's file store.

## Points to check against the new captures

- Data breach takes an email address only, following the page's validation, and leaves out sensitive, retired and unverified breaches, following Have I Been Pwned's documentation.
- Archived items stay in the reports; the inventory excludes only trashed items.
- Send: whether the live dialog has an expiration date; "Specific people" Sends are not built, because the record keeps no recipient list.
- Emergency access: no notice is recorded when a grantor approves or rejects the account holder's request, because no event carries that decision; access after the wait time is worked out from the clock.
- Log-in-with-device requests never expire; the inventory gives no duration. An approved request still asks for two-step verification when the account has it on.
- Not built yet: the "My items" folders of an organization, the effects of the Remove export and Remove card item type policies, and monthly billing.
- The member access export always shows Account Recovery "Off", because the model keeps no enrolment record.
- The Event logs page shows each ID whole. The web vault shows the first 8 characters of a 36-character identifier; the App's IDs are short counters, which a cut would merge.
