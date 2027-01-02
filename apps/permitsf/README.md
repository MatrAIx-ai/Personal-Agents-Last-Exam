# PermitSF: offline PALE Environment proposal implementation

**PermitSF January 2 implementation revision for review**, following the maintainer's confirmation of the product and continued use of [PR #5](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5#issuecomment-8246106434). The scope revision retains the original proposal filename and preserves prior Taskrabbit work. Plan and implementation acceptance remain separate maintainer gates. The current contribution contains genuine sources and fictional private workflows, not an official City/OpenGov service. See the [evidence index](evidence/README.md).

The workspace supports public service discovery, modern and historical permit/address lookup, local signup/verification, login and password recovery, account activity, service-specific draft/application adjudication, supporting file uploads and authorized downloads, messages, simulated fee confirmation and receipt downloads, and eligible inspections. Thirteen service types retain distinct fields and outcomes. Contractor authorization, water-flow reports and special event guidance do not issue construction permits.

## Open the workspace

Use PALE main at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca` plus the staged App at `apps/permitsf` and its local resource registration at `runtime/registrations/permitsf.json` (needed for Core-authorized file bytes). From the repo root:

```sh
node runtime/web/server.cjs --app permitsf --registry apps/permitsf/registry.json \
  --run permit-local-demo --profile sandbox --state-dir /tmp/pale-permitsf-demo
```

Use the printed local access link. For the baseline fictional fixture only, enter `jordan.taylor@example.test` and `PermitSF-Jordan-2026!`. These are deterministic offline test credentials, not an OpenGov identity. To select another independently bound fixture, provision it through Infra:

```sh
node apps/permitsf/scripts/seed-user.cjs local-user-001 permit-local-demo /tmp/pale-permitsf-demo
```

The fixture bank has 110 registered synthetic users plus one reserved signup fixture, with 2,284 independently generated applications. For twelve services with documented general-public rollout dates, fictional histories are constrained to the actual City availability windows; source and verification details are in [the chronology audit](evidence/PORTAL_ROLLOUT_CHRONOLOGY.md). Each run binds one account. The local password convention for numbered fixtures is `PermitSF-<account_id>-2026!`; the local signup/recovery flow has synthetic verification only. Never enter or reuse a real credential or applicant document. Restore/reset via Infra, not browser storage; the scenario profile permits read-only access.

The App launcher exposes independent Agent and Infra stdio processes using the same Core run/state directory. Agent sees only business tools; Infra owns seed/reset, adjudication, slots and virtual time. No live runtime dependency or egress is needed.

## Verify

```sh
node runtime/cli.cjs verify --app apps/permitsf --output /tmp/permitsf-verify.json
node --test apps/permitsf/tests/*.test.cjs
npm ci
npx playwright install chromium
PALE_WEB_REPORT_DIR=/tmp/permitsf-browser npm --prefix apps/permitsf run test:browser
python3 apps/permitsf/scripts/verify-provenance.py
```

Use `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if appropriate. The revised local tests and reference measures are recorded in the evidence index; human acceptance and inaccessible real private states are separate. The 82-state author review viewer is at [evidence/round-jan2/review.html](evidence/round-jan2/review.html).

## Data, external actions and scope

- [DataSF PermitSF](https://data.sf.gov/Housing-and-Buildings/PermitSF-Permitting-Data/tyz3-vt28): 17,986 genuine February–December 2026 records across 11 observed types.
- [DataSF legacy DBI Building Permits](https://data.sf.gov/Housing-and-Buildings/Building-Permits/i98e-djp9): 28,743 genuine address-level rows, 26,539 distinct permit numbers, covering January 2025–January 2026. This is the predecessor DBI source, **not** historical PermitSF. Total 46,729 public address/record rows, 24 calendar months and 683 source date-days. No synthetic public archive is used. See [data coverage](evidence/data-coverage.json) and [field policy](evidence/data/record-kinds.md).
- [Combined map evidence](evidence/combined-map-manifest.json): 26,066 distinct normalized addresses with exact source coordinates across both datasets, omitting ambiguity. The 16,378 public street geometries retain their separate [source and license](evidence/map-provenance.json). [Photos](evidence/CREDITS.md) retain individual licenses. All account details, private histories, application supporting files, transactions, payments and communications are fictional.
- Source eligibility and requirements guide local forms. Supporting documents are real bounded synthetic file bytes through the local Core, not genuine identity documents. The original private government PDFs, real submissions, payments, claim ownership, external messages or appointments are not generated. Nonempty source states requiring a live transaction were deliberately not observed.
- Genuine source captures are reference evidence, not imported official software or redistributable site assets. The screenshot comparison, three sample pairs/real-data report and maintainer acceptance are separately tracked. No government endorsement or official transaction is implied.
