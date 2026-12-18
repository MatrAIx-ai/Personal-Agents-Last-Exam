# Notice: Centers for Medicare & Medicaid Services data

Source: **Centers for Medicare & Medicaid Services (CMS)**, Doctors and Clinicians National Downloadable File
(Provider Data Catalog dataset `mj5m-pzi6`, https://data.cms.gov/provider-data/dataset/mj5m-pzi6), release of
2026-12-04, plus eight archived monthly releases from 2025-01 to 2026-10. Files, dates and SHA-256 values are listed
in [PROVENANCE.md](PROVENANCE.md).

**CMS does not endorse Visitwise.** Visitwise is a fictional booking App built for a benchmark. It is not affiliated
with CMS, Medicare or any clinician or practice, and nothing in it is a listing of a real clinician.

What Visitwise takes from the file: the specialty list (`data/specialties.json`, CMS primary-specialty values with
our own consumer wording) and, through the seed generator, de-identified clinician facts: specialties, credential,
gender, graduation year in five-year bands, telehealth, ZIP code and city, group membership, group size (shown only
as a band) and the release months in which a row appears. A clinician is seeded only when at least three LA County
clinicians share the facts it shows (see the seed's data report). Names, NPIs, PAC and enrollment IDs, medical schools, group and facility
names, street addresses and phone numbers are dropped before anything reaches the package; every provider and
practice has an invented name, and every address is moved off the real building. `tools/leak-check.cjs` checks the
committed files for real names, IDs, practice names, street addresses and phone numbers.

## Terms relied on

data.cms.gov API FAQ (https://data.cms.gov/sites/default/files/2022-08/API%20FAQ%20v1_0.pdf), "Do I need permission
to use the data?", as quoted in the approved proposal (`proposals/environment/visitwise.md`, line 106):

> "Works of the U.S. Government are in the public domain and you don't need permission to reuse them, but an
> attribution to the agency as the source is appreciated. Your materials, however, shouldn't give the false
> impression that the government's endorsing your commercial products or services."

The dataset's catalog record (metastore, read 2026-12-18) names no other licence.
