# Live reference audit — PermitSF, 2026-12-31

Scope: read-only inspection of https://sanfranciscoca.portal.opengov.com/ in the connected cloud browser, account voluntarily created and verified by the user. No real government application, payment, claim request, inspection or profile update was made. No account email, session tokens, personal applicants, or other private account material is included in these notes. Account was empty; non-empty workflow screenshots cannot be observed without creating real business records or approved test credentials.

| Reference | Observed route/state | Observable controls and limits |
|---|---|---|
| Home signed out/in | `/` | Header City and County of San Francisco, nav Search Public Records and Login/Sign Up or My Account/You. Full-width skyline photo with welcome heading and keyword search. 5 photo cards, department name, titles, Explore. Footer Your Records, Search Public Records, Claim a Record, Employee Login. |
| DBI | public department view | Contractor authorization; Doors, siding, windows permit; Reroofing permit; Sign or awning permit; Kitchen or bath remodeling permit. Individual Select links, title and description. |
| Electrical Division Permits | public department view | Electrical permit (standard), Solar and energy storage permits, Electrical permit (non-addressed). |
| Plumbing Division Permits | public department view | Plumbing and mechanical permit. |
| Fire Department (SFFD) | public department view | Water flow information request, Fire alarm permit, Fire sprinkler permit. |
| Special Events | public department view | Special event intake form. |
| Kitchen or bath | public service detail | Breadcrumb, heading, eligibility and separate electrical/plumbing requirements, Apply Online. Building type, occupancy, existing use, stories/floors, numbers of kitchen/bath fixtures, estimated work valuation, electrical/plumbing scope, contractor authorization are discussed publicly. We did not create a live permit/application/draft. |
| Search | `/search` | Location tab and Record tab, a searchbox, dynamic top-20 list. Searching `ELEC-26-2277` yields exact record first (`/records/27710`), 19 further similar matches. Searching `301 CLAY ST` yields exact address first (`/locations/256665`) then related addresses. |
| Record | `/records/27710` | Timeline; actual permit type Electrical permit (standard), record no ELEC-26-2277, Created Nov 2 2026, Complete, Expires Nov 2 2027; Location 301 CLAY ST, San Francisco CA 94111 and View location details. Applicant shown at source but not retained because it identifies a person; Details and Files tabs; Documents card Building Permit issued Nov 2 2026. No file was downloaded. DataSF record confirms exact record ID/type/address/dates/status; source's valuation is 77000. |
| Location | `/locations/256665` | map with Zoom in/out; title 301 CLAY ST, San Francisco CA 94111; Records and Details tabs; property owner is unknown for inspected site; three-column Records table shows 36 permits. DataSF contains precisely 36 at this base street address. No third-party live Esri maps copied; independent DataSF PDDL address/streets local map is available. |
| Account | `/dashboard` | sidebar Back Home, Dashboard, Messages, Profile, Your Records section Applications, Projects, Permits & Docs, Payments, Inspections. Dashboard shows that applications/permits/items requiring attention appear here. |
| Applications | `/dashboard/records` | real signed-in route, Your Applications heading. Fresh-account empty state. |
| Projects | `/dashboard/projects` | real signed-in route, Your Projects heading. Fresh-account empty state. |
| Permits & Docs | `/dashboard/docs` | real signed-in route, Permits & Documents heading. Fresh-account empty state. |
| Payments | `/dashboard/payments` | real signed-in route and heading. Fresh-account empty state; no actual fee payments. |
| Inspections | `/dashboard/inspections` | real signed-in route and heading. Fresh-account empty state; no real inspection booked. |
| Messages | `/dashboard/messages` | real signed-in route and heading. Fresh-account empty state; no message sent. |
| Profile | `/dashboard/profile` | First Name, Last Name, Avatar, Email address, Phone Number, Address 1, Address 2 optional, City, State, ZIP/Postal Code, Edit Profile. User's account info deliberately omitted. |
| Claim Record | `/claimRecord` | Claim your digital record, Claim code input, Submit. No real claim submitted. |
| Authentication | `/sign-up` and `/login` | Secure OpenGov portal, signup with email and password, explicit email verification then eventual Login. Fresh account created/verified by user, returned home with My Account. Local demo account only for benchmark; no actual credentials shipped or real identity. |

## Actual Home layout inspected

- Desktop browser viewport width 1348. White header height 70. Full-width photo/overlay hero from y=70 to y=420; white 40px headline around y=151; subheading at y=217; white 502x62 search field around (423,260). Centered content max width 1140.
- Discover Online Services heading around (104,475); rows of three columns, each card approx 338x355, horizontal image 140px tall, labels and descriptions, bottom Explore. Five unique photographs, second row two cards, footer downpage. It is not the original Taskrabbit interface or a generic 9-button demo.
- Public photos from original site were not copied because their redistribution license could not be established. Six separately licensed photographs with per-file attribution and SHA are in visual-assets/; images are similar subjects (not falsely labeled original). Raw collection source photographs retained local only as needed; deliver resized versions with notices.

## Source audit

PermitSF official open dataset (PDDL) 17,986 unique record IDs/numbers; API source SHA256 `2888c26595b537d0f4a6bfd8568082d491610620fe9e1a0d569c45563fe34601`.
Real submitted date range Feb–Dec 2026; source does not contain 2025 or Jan 2026 because this product began operating Feb 2026. No false claims of earlier product records. 11 record types in this dataset, 13 public service links; Contractor authorization and Water flow information request source records not in this publication. Clearly distinguish gaps and synthetic simulation; no public records invented into source dataset.
Location data: 9,932 distinct base addresses parsed, 9,896 exact unique matches in DataSF address points; 2 ambiguous and 34 unmatched, no guessed coordinates; 16,378 active street line geometries from DataSF, PDDL. See map-data/manifest.json.

## Evidence limits

Actual reference pages and working public lookup were observed in browser. This text is a reference audit, NOT a pairwise pixel screenshot run or a complete acceptance result. No official screenshot comparison score is claimed. A full layout comparison must capture corresponding synthetic-app pages and actual reference pages at the same viewport; for account states requiring actual real permit submission/payment/inspection, mark N/A and request reviewer-approved alternate reference. No actual provider/site information beyond authorized public data is copied. Reviewer requested product confirmation before build; all local prototype changes are provisional and not pushed.

## Independent official supplementary documentation

These references support manual workflow fidelity, not the formal screenshot layout comparison; the exact product remains PermitSF, not other cities' deployments.

- San Francisco's [inspection information](https://www.sf.gov/schedule-and-pay-your-inspection) confirms issued PermitSF doors, siding, window, reroofing and sign permits can request inspections from the user dashboard. Legacy permit systems and fire after-hours inspections have separate routes; don't present these as guaranteed PermitSF online features.
- San Francisco [Board of Supervisors budget analyst report, June 2026 p. 10](https://media.api.sf.gov/documents/BLA_OpenGov_061526.pdf#page=10) establishes that PermitSF launched 13 February 2026 on OpenGov. This explains the documented earlier archive gap.
- San Francisco [Building Inspection Commission December 2025 minutes, p. 6](https://media.api.sf.gov/documents/BIC_Minutes_12-17-25.pdf#page=6) reports demonstrations of applying, inspections, calculated fees and payment, messages. Demonstrated pre-launch functionality, not a claim that production records exist in 2025.
- Other-city OpenGov [Storefront User Guide (Bedford)](https://stories.opengov.com/bedfordtx/published/wCIeqrc9c) supports platform patterns such as draft, confirm/submit, My Account/Applications, timeline, invoice/payment/receipt. This is supplemental, **not** a second product or direct layout reference for the benchmark, and no other-city data is incorporated.
