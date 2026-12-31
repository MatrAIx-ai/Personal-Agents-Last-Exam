# Notice: Centers for Medicare & Medicaid Services data

Source: **Centers for Medicare & Medicaid Services (CMS)**. Visitwise's catalog uses these CMS files; addresses, dates
and SHA-256 values are in `sources` of [catalog-report.json](catalog-report.json).

- Doctors and Clinicians National Downloadable File, release of 2026-12-04
- National Plan and Provider Enumeration System (NPPES), full file of 2026-12-14
- National Provider Directory public use files, generated 2026-12-10
- Medicare Fee-For-Service Public Provider Enrollment, extract of 2026-09-29
- Facility Affiliation Data (2026-12-04) and Hospital General Information (2026-10-26)
- Exchange and State-based Exchange public use files (marketplace network names only)

**CMS does not endorse Visitwise.** Visitwise is a booking App built for a benchmark. It is not affiliated with CMS,
Medicare, or any clinician, practice, hospital or insurer.

**The clinicians, practices and hospitals are real; booking them is not.** Names, credentials, specialties, offices and
phone numbers are what CMS publishes, with upper case turned into usual case and the changes listed in the report. The
calendars, office hours, closures, cancellation policies, fees and intake questions are invented, and so is every plan
link marked `synthetic`. No review, rating, biography or photo is given to a clinician who comes from these files. The
App runs on the user's own machine and contacts nobody.

The plan table is our own work from the marketplace files' network names and is not presented as CMS data.

## Terms relied on

data.cms.gov API FAQ (https://data.cms.gov/sites/default/files/2022-08/API%20FAQ%20v1_0.pdf), "Do I need permission
to use the data?", as quoted in the approved proposal (`proposals/environment/visitwise.md`, line 106):

> "Works of the U.S. Government are in the public domain and you don't need permission to reuse them, but an
> attribution to the agency as the source is appreciated. Your materials, however, shouldn't give the false
> impression that the government's endorsing your commercial products or services."

NPPES: CMS publishes the file under the Freedom of Information Act; the National Plan and Provider Enumeration System
Data Dissemination notice is 72 FR 30011 (2007-05-30). National Provider Directory: "A complete download of all data
available through the NPD API will also be available on the Download the Data page, giving researchers, entrepreneurs,
journalists, developers, and other technical users flexible access to directory data" (https://directory.cms.gov, FAQ,
read 2026-12-31).
