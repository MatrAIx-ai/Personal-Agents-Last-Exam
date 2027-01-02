# PermitSF service-specific reference facts (read-only actual visible detail pages)

These are paraphrased factual application requirements observed on the real public detail pages, not verbatim copies of the site's prose. Full interactive application forms were not opened because this may create an official government draft. Local forms should not request actual identity documents, licenses or payment information, and must clearly use synthetic fixture IDs/document metadata. Any validation in the simulation is a benchmark model, not legal advice or a verified reproduction of city eligibility decisions. No real transaction performed.

| Actual public service | Real path suffix | Observed facts/field groups |
|---|---|---|
| Contractor authorization | /categories/1082/record-types/6470 | Not a building permit. Contractor license holder; business name/CSLB/BAN, ID attachment, authorized agent names/email. Staff review ~2 business days. For offline simulation use synthetic agent IDs and synthetic document reference only. |
| Doors, siding, windows permit | /categories/1082/record-types/6434 | Like-for-like replacement without wall opening relocation/size change; duplicate same-address/scope application cancelled. Building construction and occupancy, existing use, street visibility, floor, valuation, owner/contractor authorization, historic property documents. Windows count, operation, rescue openings, setbacks, materials; door count/swing/material; siding area/material/design/weight change; skylight count/type/setback. |
| Reroofing permit | /categories/1082/record-types/6472 | No structural component replacement or plans; roof material existing/proposed, flat or pitched, skylights/panels, hot-work flag, historic property photo/approval, cool-roof information for applicable commercial projects, street space and duration, valuation, contractor authorization. |
| Sign or awning permit | /categories/1082/record-types/6473 | Building attributes; sign/awning type, illumination, ground clearance, dimensions (length/width/height), depth, weight, projection, attachment, planning approval where relevant, license/BAN, plans PDF for new installation, estimated value. Multiple signs on same address allowed. |
| Kitchen or bath remodeling permit | /categories/1082/record-types/6477 | R-3 residence or R-2 unit; no walls removed/moved; legal kitchen/bath; owner or B contractor. Building type/occupancy/use/stories/floors, count of kitchens/baths and floors, value, electrical/plumbing work, contractor. Related electrical / plumbing permits can be prompted separately. |
| Electrical permit (standard) | /categories/1087/record-types/6474 | Address-based; residential/commercial, floor, electrical work category, device/outlet count, wiring area, rooms/dwelling units, service size amps, components, related building permits. B-only contractor path tied to kitchen/bath-associated permit approvals and other review conditions. |
| Solar and energy storage permits | /categories/1087/record-types/6532 | Valuation, PV module count/watts, ESS count/kWh/separation, SolarAPP+ approval ID, contractor/business info, data sheet/specs/approval docs where applicable. C10 and C46 contractor distinction. |
| Electrical permit (non-addressed) | /categories/1087/record-types/6476 | Non-building/address utilities; equipment/sign/data/security category, device counts, service amps, component counts. |
| Plumbing and mechanical permit | /categories/1088/record-types/6475 | Work category, units/floors, valuation, contractor/business info, component count, commercial tenant spaces, stormwater/alternate water/underground plumbing flags, restaurant drainage or gas outlet counts, boiler serial number for removal. Related kitchen/bath context for certain contractor types. |
| Water flow information request | /categories/1081/record-types/6471 | Address/cross streets and connection street, public/private/state/federal location, project role, building stories/occupancy/construction; records analysis >=10 business days, field flow test if required >=5 additional business days, possible paid test; report returned to portal. Information request, not permission to do work. |
| Fire alarm permit | /categories/1081/record-types/6430 | Device counts, plan attachments, associated building permits, coverage square footage, control units and remote panels, detectors/strobes/speakers, architectural plans. |
| Fire sprinkler permit | /categories/1081/record-types/6431 | Plan attachment, associated permit, coverage sqft, sprinkler head count, standpipes, fire pumps, underground water supply, street mains. |
| Special event intake form | /categories/1083/record-types/6432 | Information-only intake, not an issued permit; reviewed to identify required application links, separate departmental applications thereafter; parks event handled independently by Parks. |

Important: Contractor authorization, water flow and special event intake do not themselves imply issuing a building permit or booking an inspection. A generic submit/fee/issue/inspection path for every service is inaccurate. Explicitly distinguish non-permit artifacts (authorization reference, informational report, recommended permit links). Add service-specific form controls where evidence supports them; do not invent city decisions as real facts. All source links are https://sanfranciscoca.portal.opengov.com plus the path above.

## Jan 2 service-detail fidelity revision

The prior table summarized field groups but did not preserve the complete public
service instructions. The revision expands the public catalogue to **13/13
service-specific instruction sets, 90 ordered content blocks and 137 rule/field
bullets**. The five department overviews and all thirteen service-card summaries
are also drawn from the captured source category pages. The client renders the
catalogue's declarative `guidance` arrays directly: paragraphs, explicit
sections, notices with the source peach or pink treatment, ordered groups of
bullets, and verified reference links. It does not substitute a generic
three-item description for any service.

The reference captures below are the complete source pages originally observed
on December 31 at 1348 px width, not mockups or local app screenshots. Each was
re-read in full during this revision (OCR plus visual inspection; the layout
and copy are inspected separately). The App uses the corresponding paths,
headings, rules and field groups in the source's reading order. Service names,
technical terms, measured thresholds, contact information and legal distinctions
are factual. Longer prose is paraphrased rather than copied verbatim.

| Service | Complete original source capture | Content order implemented |
|---|---|---|
| Contractor authorization | [source](layout/source-shots/service-contractor.jpg) | Informational purpose and phone/photograph guidance → license-holder eligibility → AUTH direct permit/agent rules → signup prerequisite → four requested data items → support → review/authorization within two business days. |
| Doors, siding, windows | [source](layout/source-shots/service-doors.jpg) | In-kind scope → fee and review target → pink opening-change/OTC notice → duplicate-project policy → support → general property/doc requirements → windows → skylights → doors → siding. Preserves EERO, 3-ft/5-ft boundaries, 10% weight-change threshold and optional photos. |
| Reroofing | [source](layout/source-shots/service-reroof.jpg) | Required permit scope → two-day prior AUTH rule → historic/commercial review → no-plans/nonstructural eligibility → pink OTC notice → roof/property/hot-work/photos/cool-roof/street-space/valuation groups → representative documents → support. |
| Sign or awning | [source](layout/source-shots/service-sign.jpg) | New/repair/relocation/legalization → multiple signs per address → building, mounting, dimensions and plan/photograph requirements → property-owner representative documents → contractor representative documents → support. |
| Kitchen or bath | [source](layout/source-shots/service-kitchen.jpg) | Fixture work → B-license AUTH → R-2/R-3 and legally permitted/no-wall-work eligibility → pink OTC/in-house alternatives → building, floors, rooms, valuation, contractor and documents → separately submitted and assessed electrical/plumbing permits → related B-contractor scope → hotline/email. |
| Electrical (standard) | [source](layout/source-shots/service-electrical.jpg) | Peach AUTH and B-only linked-permit notice → new permit only/legacy inspection route → addressed work and separate solar permit → required building/work/devices/area → conditional dwelling, amperage, component and related permit information → Port property route → support. |
| Solar and energy storage | [source](layout/source-shots/service-solar.jpg) | Peach SolarAPP+/AUTH vs staff-review notice → new permit/legacy inspection route → PV/ESS scope → C-10/C-46 separate eligibility → eight categories of project information → five supporting uploads, including 9540A and three-foot condition → support. |
| Electrical (non-addressed) | [source](layout/source-shots/service-electrical-nonaddress.jpg) | Peach AUTH notice → new permit/legacy inspection route → unaddressed examples → installation category/devices → conditional amperage/item count → support. |
| Plumbing and mechanical | [source](layout/source-shots/service-plumbing.jpg) | Peach AUTH/B-only related permits → new permit/legacy inspection route → separate plumbing and mechanical project applications → seven required groups → five scope-dependent groups including commercial tenant spaces/stormwater/restaurant drains/gas/boiler serials → Port property → hotline/email. |
| Water flow | [source](layout/source-shots/service-water.jpg) | SFFD hydrant data purpose → five input groups → 10-business-day analysis and ≥5 additional days if test → support and SFFD FAQ → after-apply records search → nearby suitable test in prior 12 months/report → otherwise request payment, test and publish report. |
| Fire alarm | [source](layout/source-shots/service-fire-alarm.jpg) | Four groups for all projects → five new-installation groups → official Administrative Bulletin 2.01 → support → peach as-build/revision filing route. |
| Fire sprinkler | [source](layout/source-shots/service-fire-sprinkler.jpg) | Four base groups including **PUC** fixture-count form within two months for combination meter → seven expansion groups including water report/hydraulic calculations → separate alarm permit for monitored panel → support → peach as-build revision rule. |
| Special event intake | [source](layout/source-shots/service-event.jpg) | Information-only purpose → links after intake review and independent department submissions → status in PermitSF account → peach Recreation & Parks alternative. |

Department source captures: [DBI](layout/source-shots/department-dbi.jpg),
[electrical](layout/source-shots/department-electrical.jpg),
[plumbing](layout/source-shots/department-plumbing.jpg),
[fire](layout/source-shots/department-fire.jpg) and
[events](layout/source-shots/department-events.jpg).
The electrical overview retains the displayed C7/C10/C46/D28/D34/B/A
license set; plumbing retains C4/C16/C20/C36/C54/D34/B/A. Both have
reference links to the relevant city code sections. The Department of
Building Inspection, Fire Department, and event category describe the
ongoing expansion of the portal and point to their relevant official
public information page.

### Source references and boundaries

* Every service's immutable source URL is carried in `catalog/services.json`
  (one URL per source capture above). Related in-catalog services link to their
  corresponding local routes rather than to a real filing form.
* The captured link labels include PermitSF portal how-tos, DBI Permit Tracking
  System, related service/authorization records, existing uses, Port Permit
  Desk, water flow report, the SFFD bulletin and FAQ, and RecPark. The following
  public official resource destinations were identified independently:
  [PermitSF how-tos](https://www.sf.gov/permitsf-how-tos/),
  [DBI legacy Permit Tracking System](https://dbiweb02.sfgov.org/dbipts/),
  [City building permits](https://sf.gov/topics/building-permits),
  [event permits](https://sf.gov/EventPermits) (published on the City's
  [February 2026 webinar slide 2](https://media.api.sf.gov/documents/Safe_Food__Fire_Compliance_at_Special_Events_-_Webinar_2.25.26.pdf#page=2)),
  [Port construction permits](https://www.sfport.com/constructionpermits),
  [existing uses](https://www.sf.gov/existing-uses-in-building-permits),
  [water service and fixture-count resources](https://www.sfpuc.gov/accounts-services/service-installations/water-service-installation),
  [SFFD Administrative Bulletin 2.01](https://sf-fire.org/201-fire-alarm-submittal),
  [SFFD Water Flow FAQ](https://sf-fire.org/water-flow-faqs) and
  [RecPark special events](https://recpark.sf.gov/424/Special-Events).
  Public references do not cause background network requests or submissions.
  The legacy PTS is a listed reference only, not an automated collection source.
* A fresh signed-out browser navigation was attempted; the actual source shell
  loaded but its API-east general-settings request was blocked by CORS in this
  cloud session. An independent fetch of some SF.gov supplementary pages
  likewise reached the site's JavaScript verification interstitial. Consequently
  the **complete December 31 source images** (not inferred new images) prove
  the public instructions and block order. The independently known public
  guide destinations above are included; any original micro-link whose exact
  href cannot be established from pixels (e.g., particular sample photos or
  forms) is presented by its observed factual label instead of inventing a URL.
  This does not claim a new direct source screenshot or all hidden hrefs.
* Public policy copy describes the actual source requirements (including
  government-issued ID or contractor documents); interactive fields in the
  App still represent only bound synthetic application metadata and fixture
  attachments. This distinction belongs in the author/README instructions,
  not repeated test-aware language inside the public service pages. No
  actual credentials, IDs, payment details, or government transactions have
  been entered or collected. No private application pages were created to
  prove a layout. Private-state source evidence is tracked separately.
* The new content does not silently redefine the authoritative private form
  contract. Compared to exact prior head `8efd2d96a0c5fcf3a2bc50cd1ece798c0ab23104`,
  all field keys, types, requiredness, option values and numeric ranges are
  unchanged; labels and hints use normal page terminology instead of
  simulation-specific copy. Posted public eligibility/field instructions
  are distinguished from the inferred local checks and does not assert
  exact coverage of unobserved signed-in form branching.

### Reproduction and independent checks

```sh
python scripts/expand-service-guidance.py
node --test tests/service-guidance.test.cjs
node --test tests/runtime.test.cjs
```

The guidance test reads the real `catalog.list` plugin operation; it checks
all 13 source image routes and the ordered block sequence, primary condition
facts per service, portal-internal hyperlinks, supported block types and
absence of test-aware guidance/field labels. The output contract explicitly
allows the bounded text/links-only guidance structure (strict properties,
oneOf block types); no arbitrary HTML is accepted. The native Core runtime
test verifies the actual catalog output schema in addition to application
state, version and seed isolation. These are local verification aids, not a
substitute for the separate human side-by-side visual inspection requested
by the maintainer.
