# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Anand B, @Anandb71
- **Reference app or website / URL (required):** A personal static site hosting dashboard. Workflow reference: Netlify app dashboard, https://app.netlify.com/ (workflow and layout reference only, independently branded as Fernpost)
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. What you plan to build

**Your answer (required):** Fernpost is a resettable hosting dashboard seen from one person's account. It covers uploading or importing a site build, creating preview deployments, promoting a deployment to production, rolling back to an earlier deployment, setting environment variables per context, attaching a custom domain and seeing its verification state, and setting or removing password protection on preview links. It is useful for personal agent tasks because publishing decisions depend on the owner's standing rules: which builds are safe to make public, who may see a preview, and when a rollback is preferred over a new deploy. All outcomes are checkable from deployment records, aliases, environment variable state and access settings.

## 3. Potential app connections

- **Internal personal apps (required):** Mail, optional, to receive deploy notifications and domain verification messages. Files, optional, as a source of uploaded site archives.
- **Other apps and websites (required):** A connected code hosting source is deferred to a future version. Forkyard (#88) could supply it later if maintainers agree.

### Integration details

- **Operations and access (required):** Agent facing actions through MCP tools and a web GUI over the same state: list sites, list deployments, create deployment from archive, promote deployment, rollback, set or delete environment variable, attach or check domain, set or remove preview password. Platform operations: reset to fixture, load history, inject events such as a failed build or a domain verification result.
- **State and lifecycle (required):** Each run gets its own account state copied from a versioned fixture. Reset restores the fixture exactly. Writes return a confirmation receipt with the resulting record version. Retried writes with the same request id are idempotent. Concurrent updates are rejected with a conflict result rather than silently overwritten.
- **Events and notifications (required):** Incoming events: build finished, build failed, domain verification succeeded or failed. Outgoing notifications: deploy succeeded, deploy failed, rollback completed, sent to Mail when the Mail connection is enabled.
- **Shared data and dependencies (required):** Records reference site ids, deployment ids and domain names owned by the account. Uploaded archives are zip files of static assets. The package runs on its own with only the shared runtime; Mail and Files are optional.

## 4. Construction plan and effort

**Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Dashboard, site detail, deployments list, deployment detail, environment variables, domains and access settings pages; about 8 pages | Each declared workflow works end to end including error paths; ordered screenshots compared with the reference layout | 5 to 7 |
| Data and image collection | Public screenshots of the reference dashboard layout for comparison only, kept local and redacted | Layout comparison report | 0.5 |
| Synthetic data and assets | Fictional sites, builds and deployment history for one account covering 2025-01-01 through 2026-12-31; sample static site archives | Monthly coverage report, provenance labels, consistency checks between deployments and aliases | 2 to 3 |
| App integrations | Optional Mail notifications for deploy results | Real dependency demonstration for each delivered connection | 1 |
| Validation and reset | Business tests, public runtime MCP checks, GUI workflow checks, reset and history loading checks | Commands, reports and an evidence index | 2 |

- **Milestones, owners and dependencies (required):** Anand B builds everything. Week 1: data model and core deploy, promote and rollback flows. Week 2: environment variables, domains, access settings and GUI. Week 3: history data, optional Mail link, validation evidence. No blocking dependencies.
- **Resources and total effort (required):** About 11 to 14 person-days. No paid services; runs locally.
- **Scope boundary and open questions (required):** Excluded from v1: real builds from source, serverless functions, billing, team accounts and repo connections. Open question: whether GUI is required for acceptance; I will follow the GUI standard if reviewers want it.
- **License and external dependencies (required):** Code and synthetic assets under MIT, matching the repository. No external service is needed at run time.
