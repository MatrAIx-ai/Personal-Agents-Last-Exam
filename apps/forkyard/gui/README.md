# Forkyard web GUI

The shared Host serves the dashboard at the access link printed by the demo. Run these commands from the repository root.

```sh
node apps/forkyard/scripts/serve-demo.cjs --port 8080
node apps/forkyard/tests/browser.cjs
```

Each demo creates a fresh directory under `.state/forkyard-gui/`. The launcher defaults to `gui-demo`. Use `--seed` to select it explicitly or load rejected-pr, minimal, locked-project, owner-library or release-attribution. It loads the supplied data, binding and policies through an Infra client. The browser uses the Host's separate Agent session. A page reload reads the current backend state. The release-attribution fixture uses its November 24 clock so its publication is already visible. Other demos use November 18 at 09:00 Pacific.

## Browsing

| Destination | Controls and content |
| --- | --- |
| Dashboard | Bound account, owned repositories, recent contributions, search and unread notices |
| Search | Repository and people results, with a filter for all results, repositories or people |
| Repository | Star count and toggle, directory tree, line-numbered files, commit history, branches, README, contributors and publishing links |
| Issues and pull requests | State filters, conversations, replies, reactions, reviews, changed files, checks and history |
| Compare | Choose a base repository and the base and head branches, inspect ahead and behind counts and commits, open a draft or ready pull request |
| Tags and releases | Create a tag, save and edit a draft, publish it and inspect its publication receipt |
| Profile | Account links, Stars tab, repository list, contribution history, relationship controls and profile editing |
| Notifications | All or unread notices, with a read action on each unread row |

The application renders record text with DOM text nodes. Icons and account avatars are drawn locally. Dates use America/Los_Angeles. Public business reads carry epoch and revision numbers. These numbers carry no clock time, so the GUI uses absolute dates and supplies a detailed time on hover. The read-only reviewer functions remain available from `src/view.js`.

Forms carry their observed version and object revision when required. A retry after an interrupted response reuses the submitted payload and request identifier. A confirmed write reloads the page data. A viewer-less response hides account-dependent controls, and a response without branches supplies the repository default for branch selection.

The sandbox policies for locked-project and owner-library expose repository lookup only. Enter a known repository name, such as northwind/ledger or tomasreyes/fieldbook, on the dashboard. Tidewater already has a fork at tomasreyes/tidewater. The minimal seed has an available fork destination for ingrid/fieldnotes.

The GUI evidence index pairs the GitHub captures with the corresponding Forkyard pages and links each workflow step to its screenshot. [GUI evidence index](../evidence/README.md)

## Browser evidence

The browser suite uses the pinned Playwright package and Chrome at `/usr/bin/google-chrome`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to override the executable. Screenshots from the rejected-pr run are written to `.artifacts/forkyard/` at the repository root. The desktop viewport is 1280 by 900 and the mobile viewport is 390 by 844.

| Starting page | Action and expected observation | Screenshot suffix |
| --- | --- | --- |
| Signed-in dashboard | Browse activity and open the upstream Tidewater repository | dashboard, repository |
| Pull request 2288 | Open the conversation and select Files changed to inspect the patch | conversation, diff |
| Closed upstream pull | Inspect the policy refusal and the retained closed state | denied |
| Maintainer profile | Follow, reload, unfollow, block and unblock | profile |
| Owned fork | Tag a commit, draft a release, edit the notes and publish. Reload and download the publication receipt | release |
| Repository at mobile width | Read the stacked file rows and scroll to the About section | mobile-repository |

The locked-project scenario checks the locked conversation and the sixty-minute comment limit. The rejected-pr scenario checks unavailable write controls. The suite also compares browser edits with a second MCP client, checks duplicate-safe retries after an interrupted response, and exercises a stale form after an independent write. The test source contains the ordered interactions and assertions. [Browser checks](../tests/browser.cjs)
