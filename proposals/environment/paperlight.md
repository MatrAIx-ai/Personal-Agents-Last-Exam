# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Reference app or website / URL (required):** [WHCC photographic prints](https://www.whcc.com/products/photographic-prints/) and [fine art prints](https://www.whcc.com/products/fine-art-prints/). WHCC is the primary reference from print selection through reorders. Paperlight has its own brand. The claims and exhibition screens use the additional references below. All transactions and venue decisions are simulated.
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Paperlight lets an agent follow a print from an approved file to the physical panel that a venue signs for. A replacement is a new job. It can use a different paper, restore default correction or publish a preview even when the first order was private. A customer can therefore receive the right image and still have the wrong print.

1. **Proof and commission.** Compare available sheets by finish, white group under a named light, dimensions, stock and cost. Preview a file revision at full frame or with an explicit crop. Choose correction, storefront visibility, mount and delivery. A private proof has no public effect. The customer can start with a prior order found by date or image name. Confirming a quote commits the displayed price and visibility. Edit, pause or cancel before production locks. Keep each publication and withdrawal in order.
2. **Recover a damaged print.** Read the delivery scan and report one affected panel. A supported claim opens one replacement entitlement. Preview a new ticket with its own defaults, select current stock, compare delivery windows and confirm any surcharge. Link the retired panel to its successor. A denied claim records its reason and leaves the original in place. Confirming the replacement retires the damaged panel. The unaffected tickets retain their settings.
3. **Verify a delivery or installation.** A home order ends with delivery. For an exhibition, map delivered panels to rails and request sign-off. A venue event records the actual panel, position, installer reference and time. An invoice and a signed sheet can be read independently.

[Task #564](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/564) needs this chain of records. A family reprint or a photographer’s private proof order can use the first two workflows without an exhibition. The App never decides whether a pair should match. [DaylightRoom #460](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/460) books studios and [GalleryPass #453](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/453) handles museum visits. Neither is a runtime dependency.

### Pages and comparison evidence

Every customer workflow is available in both the GUI and MCP. A page calls the same business operation as its tool. A change through either surface is visible on the other after refresh. Both use the same account, revision checks, permissions, clock and receipts. Only Infra can deliver a lab or venue event.

For each row, pair the reference view on the left with the Paperlight view on the right. Capture the starting state, controls used, confirmation and result in order. Include a failed action and its recovery for each workflow. Record source, date, viewport, browser, run, account, revision and the corresponding MCP read in the [evidence index](../../docs/submission-evidence.md). Keep raw captures local. Use redacted, authorized references or public guides.

| Paperlight page | Reference view → Paperlight view | Comparison and checks |
|---|---|---|
| Catalogue and paper detail | [WHCC prints](https://www.whcc.com/products/photographic-prints/) and [fine art](https://www.whcc.com/products/fine-art-prints/) → material cards and size selector | Compare finish, size, mount and price. Show an unavailable combination. |
| Proof editor | [WHCC print editor](https://www.whcc.com/help/ordering/order-photo-prints-online/) → revision picker, crop and mount | Compare image selection and preview. Show the correction setting separately as a Paperlight option. |
| Quote and checkout | [WHCC online ordering](https://www.whcc.com/help/ordering/order-photo-prints-online/) → review and confirm | Pair order summary with quantities, cost and visibility. Show expiry, a stock conflict and a new quote. |
| Account and saved settings | [WHCC account FAQ](https://www.whcc.com/help/faqs/) → preferences and publication log | Show account defaults, public previews and withdrawal. The visibility log is specific to Paperlight. |
| History and order detail | [WHCC recent orders and cancellation](https://www.whcc.com/help/faqs/) → search results, ticket, edit, pause and cancel | Public guide for the reference side. An actual customer history requires sign-in. Show both editable and locked tickets. |
| Shipment and invoice | [WHCC tracking](https://www.whcc.com/contact/) → parcel scans, invoice and adjustments | The private invoice requires sign-in. Pair the public tracking entry with the synthetic order detail and demonstrate retrieval. |
| Claim and decision | [UPS claim intake](https://www.ups.com/us/en/support/file-a-claim) → panel selection, damage evidence and decision timeline | Compare tracking and damage inputs. The customer dashboard requires an account. Demonstrate both approval and denial on synthetic records. |
| Reprint | [WHCC editor’s duplicate flow](https://www.whcc.com/help/ordering/order-photo-prints-online/) → original and replacement tickets | Show fresh defaults, surcharge, visibility and the successor link. A one-panel entitlement is a Paperlight extension. |
| Exhibition plan and signed sheet | [ArtPlacer exhibition editor](https://help.artplacer.com/support/solutions/articles/65000185241) → wall plan, rail assignments and scan history | Compare artwork placement. Physical rail scans and corrections are original venue operations. Show pending, rejected, signed and superseded sheets. |

For a private or original state with no public screenshot, record the reason and agree on the guide or adjacent reference view with the reviewer. Every Paperlight state still gets an implementation capture and a workflow test.

## 3. Potential app connections

- **Internal personal apps (required):** [Mail 1.3.0](../../examples/apps/mail/app.json) receives order confirmations, claim decisions and sign-off notices. Approved image revisions are local fixtures. No direct Files access is required.
- **Other apps and websites (required):** None at runtime. The reference products supply design examples only. Paperlight owns the stock, courier options, simulated charges and venue records.

### Integration details

- **Operations and access (required):** Under `paperlight.`, use `catalog.list`, `preferences.get`, `proofs.list`, `proofs.get`, `orders.list`, `orders.get`, `claims.list`, `claims.get`, `publications.list`, `publications.get`, `shipments.get`, `invoices.get` and `mounts.get`. Each list is account-scoped and paginated. Search by asset name or revision, date interval and status, with order or panel filters where applicable. Return stable IDs, current versions and links to related records. For “last year’s photo”, search orders by date and filename, inspect the proof and preferences, then select the ticket. Multiple hits stay visible for selection. Order detail exposes the shipment, invoice, claim and mount references. Publication history includes withdrawn entries.
- **Mutations:** Use `orders.preview`, `orders.confirm`, `orders.revise`, `orders.pause`, `orders.cancel`, `gallery.withdraw`, `claims.open`, `reprints.preview`, `reprints.confirm` and `mounts.submit`. Preview is private. For each ticket it returns the approved revision, settings, audience, total in cents and a quote valid for 30 minutes on the simulated Core clock. At or after expiry reject confirmation. Preview alone reserves no stock. Confirm against the quoted revision and available sheets with explicit cost and publication approval. If a sheet is gone, reject the entire change and return alternatives. A price or audience change needs a fresh quote and confirmation. A confirmed revision releases a pause. A lock consumes reserved sheets and stops edits. Cancellation releases eligible stock and reverses the commitment once. Withdrawal ends visibility while retaining the record.
- **State and lifecycle (required):** The App defines materials, sizes and transitions. Each account owns its assets, preferences and order history. The run isolates all changes to stock, tickets, publications, claims, shipments and installations. Validate the expected version before each write. Identical request IDs with the same arguments return the first result. Reject conflicting reuse. Preserve invoices and append adjustments. New and revised orders reserve sheets on confirmation. Preview never charges or publishes. Only Infra loads history, binds accounts, advances time, injects events, snapshots and resets. Reset restores the selected seed across both surfaces.
- **Events and notifications (required):** Infra supplies the event ID, account, simulated time and payload. Match within the bound account and run at delivery, using the stable values below. Resolve exactly one eligible record before writing. Zero matches return `no_match`, multiple matches return `ambiguous_match`. Neither changes business state or sends mail. Never choose the newest candidate by default. Record the selected runtime IDs and before/after versions in the receipt. Replaying an identical event ID returns the recorded result before rematching. A changed payload under that ID is rejected. A corrected delivery uses a new event ID.

In this example, `coast@3` and `left` are the asset revision and panel role set before the run. `replacement` means the active successor of the damaged original for that role. Courier and installer references are external labels supplied by events. No event needs to predict an ID created during the run.

| Event | Example payload | Target and result |
|---|---|---|
| `stock.changed` | `{"paper":"lustre","size":"12x18","available":2}` | Update the corresponding stock row. Recheck competing quotes at confirmation. |
| `production.locked` | `{"asset":"coast@3","role":"left","job":"replacement"}` | Lock the confirmed, unpaused successor ticket for that revision and role. Use `original` on the first run through production. |
| `shipment.dispatched` | `{"asset":"coast@3","role":"left","job":"replacement","tracking":"C22"}` | Match the locked, unshipped ticket and attach a new shipment with the courier label. |
| `shipment.received` | `{"tracking":"C21","condition":"creased","role":"left"}` | Find the dispatched parcel and its matching panel. Record the original damage. For C22 use `intact`. |
| `claim.decided` | `{"tracking":"C21","role":"left","decision":"approve"}` | Resolve the open claim on that delivered panel. Grant one replacement or record a denial with a reason. |
| `mount.scanned` | `{"show":"Autumn","rail":"A2","asset":"coast@3","role":"left","job":"replacement","observed":"C22/left","installer":"V8"}` | Find the pending assignment for the show and rail. Check the observed shipping label, revision, role and active panel against the delivered successor before recording the scan. |

**Scan rules.** Before `mounts.submit` there is no pending assignment. Reject an observation of a retired, missing, undelivered or different panel. Require the physical panel's issued label to agree with the selected ticket at scan time. Use the parcel label and role as the physical identifier. For example, `C22/left` identifies the observed panel without reading a future internal ID. For a new scan event on a signed rail compare with its signed assignment first. Report `already_signed` for the same panel and `correction_required` for a different panel. Neither creates a second signature. A correction after sign-off requires a new versioned submission referencing the signed sheet and a reason. Preserve the previous signature, mark the affected rail pending and issue a superseding sheet only after all required rails have valid scans.

**Acceptance example.** Start with a delivered pair and C21 showing a crease on the left. Open the left claim, approve it, preview and confirm the replacement. Confirming consumes the entitlement and retires only the original left panel. Lock and dispatch the successor as C22, receive it intact, submit its assignment to A2 and scan it. Check that the accepted scan names the C22 panel, the right ticket is unchanged, the first invoice remains readable, the adjustment appears once and the signed sheet lists only active panels. Exercise a second scan, an early scan and a correction separately.

**Mail delivery.** The proposed public workflow `examples/workflows/paperlight-to-mail/run.cjs` takes the committed operation or event receipt and calls `router.publish` through Messaging, following the [delivery example](../../examples/workflows/delivery-to-mail/run.cjs). The App handler never calls the router. Use [Mail’s contract](../../examples/apps/mail/schemas/router-message.schema.json), `org.pale.mail.notification.v1`, `channel.email`, a bound recipient, source object and text identifying the order, claim or sheet. Inspect the delivery receipt. On an unknown outcome reconcile the Mail record, then retry with the same message event ID if needed. Never reissue the business action.

- **Shared data and dependencies (required):** Package `apps/paperlight` with manifest, tools, GUI, business handlers, seed/state/event schemas, fixtures and local assets. The standalone domain tests require no other App. Pin public Core, Messaging and Mail for the integration demonstration. No private imports, live endpoints or hosted images.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build the nine page groups, shared MCP operations and six event handlers. | Replay each workflow through the GUI and MCP. Pair screenshots with receipts. Include quote expiry, scarce stock, conflicting edits and rejected scans. | 10–12 |
| Data and image collection | Verify catalogue facts and select 24 real landscape or still-life photographs from public-domain or CC0 sources. | Save source URL, photographer, rights evidence, retrieval date, dimensions and crop. Keep proof thumbnails local at up to 32 KiB each and larger licensed copies in the GUI’s public assets. | 2–3 |
| Synthetic data and assets | Target the records below for six fictional accounts over 2025-01-01 through 2026-12-31 inclusive. | Import and search every month. Check first and last dates, unique IDs, chronological links, row counts and exclusions. | 3–4 |
| App integrations | Implement the workflow script and the real Mail connection for both surfaces. | Check bound accounts, missing grants, rejection, retry, duplicate and unknown outcomes. Match each delivery with `mail.search` and `mail.get`. | 2–3 |
| Validation and reset | Exercise a fresh runtime, isolated accounts and reset. Record reference pairs and ordered browser tests. | Link commands, versions, actions, receipts, resulting state and reset comparisons in the evidence index. | 3–4 |

| Record kind | Planned coverage and provenance |
|---|---|
| Papers, sizes, mounts, prices | Public WHCC product facts around November 2026. Record observation dates and currency. Report the nearest verified date and gap for unavailable November observations. |
| Artwork and proofs | 24 licensed source images. Synthetic accounts, file revisions, proof settings and crops. |
| Orders, tickets, publications, shipments and invoices | 12 orders per month across the six accounts, 288 in total. Link derived records by ticket. Report actual counts by month and distinguish generated events from real product observations. |
| Damage, claims and reprints | 36 damage cases covering approval and denial, including one-panel successors. |
| Exhibitions and scans | 48 exhibition orders with rail maps, pending, signed and corrected sheets. |

- **Milestones, owners and dependencies (required):** @hello-diana owns delivery. Days 1–3 after plan approval cover schemas, account bindings and the shared store. Days 4–7 cover catalogue, proofs, checkout, history and tracking. Days 8–10 add claims, replacements, the exhibition map and scanned sheets. Days 11–12 exercise GUI/MCP parity, Mail and reset. By day 14 submit a runnable v1 in this PR with representative fixtures for all three workflows, setup, permission tests, comparison pairs, replay evidence and remaining gaps. Allow five to six weeks in total for the complete dataset, extended browser coverage and independent replay.
- **Resources and total effort (required):** 20–26 person-days. Local CPU, Node.js, a browser and up to 250 MB of packaged material. Review captures are separate. No GPU, paid API or live vendor account is needed for replay.
- **Scope boundary and open questions (required):** Paperlight covers print ordering, replacement and installation. Color management, editing source artwork, real payments, actual shipping and public uploads are outside scope. For private reference views, please confirm the proposed public guide and implementation evidence pairs.
- **License and external dependencies (required):** MIT for original code and synthetic fixtures. Store the reuse terms with every photograph. Use cited public product facts and original descriptions. No vendor branding or proprietary screenshots are distributed as runtime assets. This design was prepared with AI assistance. All customer and venue records are fictional.
