# Postyard web interface

From the repository root, run `npm --prefix apps/postyard run demo` and open the access URL printed by the Host. The demo starts in a temporary sandbox as Tomás Reyes. Pick `-- --seed embargo` to use owner confirmation. Each start loads a fresh run. The access link establishes the Host cookie and CSRF session.

Home, Latest, Top and tag pages show published articles. Open an article for its discussion. The dashboard and editor manage drafts, schedules, public corrections, withdrawals, reach and receipts. Notes opens the timeline, composer and conversation threads. Use the account menu for your profile and the confirmation queue. The owner makes the final decision outside Postyard.

The browser uses the 28 existing business operations and shares their versioned state. It requests the current version on navigation and focus. A conflicting edit reloads the record and retains changed input. New posts save a private revision before the separate publication or scheduling request. A failed second step leaves that draft at its edit address.

All shipped accounts use Pacific time. The date picker interprets the entered wall time in America/Los_Angeles, including daylight saving transitions. During a repeated hour it selects the earlier occurrence. The current Host session and its 28 business operations expose no virtual clock reading. Short relative labels use the newest completed activity timestamp read in the current tab and run epoch. Future schedules are excluded. This lower bound survives a reload. Exact times appear on hover and in detail views. Releases follow the run clock and the publication event.

## Read limits

- The home feed and article discussions aggregate public records from authors visible through the bound account's timeline and notifications. The service exposes neither a global article index nor a complete list of replies to an article.
- Public profiles return follower counts. The home timeline identifies followed authors who have visible notes. The browser uses versioned action receipts for other relationship details and offers the remaining actions through the profile menus. The public profile omits join dates.
- Post holds are readable across clients. The queue rechecks private notes submitted or opened in the current tab by ID. The service has no private note index. A profile submission receipt records the returned revision. After a later version change the current decision needs an owner check. The owner handles withdrawal of held profile changes and corrections to unpublished articles.
- The demo artwork is local to the web presentation. Other seeds use colored initials. The existing operations return cover descriptors and have no image-byte read among the 28 business operations.

`web/` contains the plain browser modules and styles. `src/view.js` remains the compact reviewer snapshot renderer. Run `npm --prefix apps/postyard run test:gui` for the Chrome workflows. Screenshots are written to `.artifacts/postyard/`.
