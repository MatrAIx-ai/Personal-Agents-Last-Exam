'use strict';
// Where the v3 catalogue comes from: every source used, with its address, date and terms, and every source left out with
// the reason. data/catalog-report.json carries both lists; sizes and SHA-256 come from the build's own input records.
const GOV = '17 U.S.C. 105: a work of the United States Government has no copyright';
const SOURCES = [
  {id: 'cms-doctors-clinicians', name: 'CMS Doctors and Clinicians, National Downloadable File', date: '2026-12-04', url: 'https://data.cms.gov/provider-data/dataset/mj5m-pzi6', file: 'cms/2026-12-04/DAC_NationalDownloadableFile.csv',
    used_for: 'Clinicians who bill Medicare: name, gender, credential, medical school, graduation year, specialty, telehealth, group practice and its size, offices, phones, Medicare assignment', terms: GOV + '; see data/NOTICE-cms.md'},
  {id: 'nppes', name: 'CMS National Plan and Provider Enumeration System, full file', date: '2026-12-14', url: 'https://download.cms.gov/nppes/NPPES_Data_Dissemination_December_2026_V2.zip', file: 'nppes/2026-12-14/NPPES_V2.zip',
    used_for: 'Specialties Medicare does not cover (dentists, therapists, urgent care, imaging centers and others), the month a clinician got the NPI, a second credential, who else works at an address', terms: 'Published by CMS under the Freedom of Information Act for public use (72 FR 30011); ' + GOV},
  {id: 'npd-practitioners', name: 'CMS National Provider Directory, practitioners', date: '2026-12-10', url: 'https://directory.cms.gov/downloads/06-Practitioner.ndjson.zst', file: 'npd/06-Practitioner.ndjson.zst',
    used_for: 'Leaving people out: an address the directory does not publish (it withholds those marked as residential), and clinicians excluded or inactive', terms: 'Public use files (https://directory.cms.gov/downloads); ' + GOV},
  {id: 'npd-networks', name: 'CMS National Provider Directory, plans, networks and their member organisations', date: '2026-12-10', url: 'https://directory.cms.gov/downloads/08-OrganizationAffiliation.ndjson.zst', more_urls: ['https://directory.cms.gov/downloads/05-InsurancePlan.ndjson.zst', 'https://directory.cms.gov/downloads/01-Organization.ndjson.zst'], file: 'npd/08-OrganizationAffiliation.ndjson.zst',
    used_for: 'Which practices are in a Medicare Advantage network', terms: 'Public use files (https://directory.cms.gov/downloads); ' + GOV + '. CMS says of it: "you may occasionally see relationships or data associations that look incomplete or incorrect"'},
  {id: 'ppef', name: 'CMS Medicare Fee-For-Service Public Provider Enrollment, enrollment extract', date: '2026-09-29', url: 'https://data.cms.gov/sites/default/files/2026-09/b840a66b-6781-4630-9238-d056ecd633ce/PPEF_Enrollment_Extract_2026.09.29.csv', file: 'cms/ppef/PPEF_Enrollment_Extract_2026.09.29.csv',
    used_for: 'From a practice\'s group number to its organisation NPIs, by state', terms: GOV},
  {id: 'cms-affiliations', name: 'CMS Facility Affiliation Data', date: '2026-12-04', url: 'https://data.cms.gov/provider-data/dataset/27ea-46a8', file: 'cms/facilities/Facility_Affiliation.csv', used_for: 'Hospital affiliations', terms: GOV},
  {id: 'cms-hospitals', name: 'CMS Hospital General Information', date: '2026-10-26', url: 'https://data.cms.gov/provider-data/dataset/xubh-q36u', file: 'cms/facilities/Hospital_General_Information_2.csv', used_for: 'Hospital names, cities and ZIP codes', terms: GOV},
  {id: 'census-geocoder', name: 'U.S. Census Bureau Geocoder, address batch', date: '2026-12-31', url: 'https://geocoding.geo.census.gov/geocoder/locations/addressbatch', file: 'visitwise-v3/geocode.json', used_for: 'Map points of the offices (street, city, state and ZIP code sent, no names)', terms: GOV + '; see data/NOTICE-census.md'},
  {id: 'census-tiger', name: 'U.S. Census Bureau TIGER/Line 2026, Gazetteer 2026 and 2020 ZCTA relationship files', date: '2026', url: 'https://www2.census.gov/geo/tiger/TIGER2026/', file: null, used_for: 'City boundaries, ZIP code points, base maps (inputs in tools/census-inputs.json)', terms: 'Free to reproduce, cite the Census Bureau; see data/NOTICE-census.md'},
  {id: 'medi-cal', name: 'California DHCS, Enrolled Medi-Cal Fee-for-Service Providers', date: '2026-12-28', url: 'https://data.chhs.ca.gov/dataset/medi-cal-providers-ffs', file: 'medicaid/ca-ffs.csv', used_for: 'Medi-Cal acceptance in Los Angeles, San Diego and San Jose; languages where a clinician\'s own record lists five or fewer', terms: 'CalHHS Open Data Portal Terms of Use (2023-01-27): "You are welcome to freely download and use this Content as long as you abide by these Terms of Use"'},
  {id: 'ny-medicaid', name: 'New York State Medicaid Enrolled Provider Listing', date: '2026-12-28', url: 'https://health.data.ny.gov/d/keti-qx5t', file: 'medicaid/ny-ffs.csv', used_for: 'New York Medicaid acceptance (rows of type FFS only)', terms: 'OPEN-NY Terms of Use (2013-03-08): "you may use it as you wish, subject to no other requirements" beyond lawful use'},
  {id: 'marketplace-pufs', name: 'CMS Exchange public use files for 2027 (Texas, Arizona) and State-based Exchange public use files for 2026 (California, New York, Illinois, Pennsylvania)', date: '2026-12-31', url: 'https://www.cms.gov/marketplace/resources/data/public-use-files', more_urls: ['https://www.cms.gov/marketplace/resources/data/state-based-public-use-files'], file: null, used_for: 'Names of marketplace networks, typed into the plan table of tools/catalog-plans.cjs. No clinician data. The table is ours and is not presented as CMS data', terms: GOV + '; the state files may not be presented as CMS data once altered'},
  {id: 'community-first', name: 'Community First Health Plans, marketplace provider directory file', date: '2026-12-31', url: 'https://exchange.communityfirsthealthplans.com/cms-data-index.json', file: null, used_for: 'Community First EPO network, San Antonio', terms: 'No restricting clause found: the site has a privacy policy only, and robots.txt allows the file with a crawl delay of 10 s. The file is published under 45 CFR 156.230(c)'},
  {id: 'christus', name: 'CHRISTUS Health Plan, marketplace provider directory file', date: '2026-12-31', url: 'https://chppayment.christushealth.org/workfiles/json/index.json', file: null, used_for: 'CHRISTUS Health Plan Texas HMO network; two of the "not taking new patients" marks', terms: 'No restricting clause found (https://www.christushealthplan.org/privacy-and-patient-rights/terms-of-use; no robots.txt). The file is published under 45 CFR 156.230(c)'},
  {id: 'emi-health', name: 'EMI Health, marketplace dental provider directory files', date: '2026-12-31', url: 'https://emihealth.com/Services/providerdata/cms-data-index.json', file: null, used_for: 'EMI Health Premier and Advantage dental networks in Arizona, Illinois, Pennsylvania and Texas', terms: 'No restricting clause found (https://emihealth.com/Privacy; robots.txt allows the path). The files are published under 45 CFR 156.230(c)'},
  {id: 'zocdoc-2026-12-18', name: 'Zocdoc pages saved in the author\'s own browser session', date: '2026-12-18', url: 'https://www.zocdoc.com', file: 'visitwise-v3/zocdoc-v2/seed-1.json', used_for: '25 Los Angeles providers, unchanged from version 2; the list of specialties and visit reasons', terms: 'As recorded for version 2 in evidence/data/real-data.json'}
];

// Directories and files looked at on 2026-12-31 and not used. No row of theirs is in the catalogue or kept.
const T = (id, name, url, reason) => ({id, name, url, reason});
const LEFT_OUT = [
  T('bcbstx', 'Blue Cross and Blue Shield of Texas', 'https://www.bcbstx.com/legal-and-privacy/terms-of-use-and-privacy-statement', 'Terms: users may not "Copy, reprint, modify, … distribute" the site\'s content'),
  T('bcbsil', 'Blue Cross and Blue Shield of Illinois', 'https://www.bcbsil.com/legal-and-privacy/terms-of-use-and-privacy-statement', 'Terms: users may not "Copy, reprint, modify, … distribute" the site\'s content'),
  T('azblue', 'Blue Cross Blue Shield of Arizona', 'https://www.azblue.com/legal', 'Terms: personal or legitimate business use only; automated collection and republishing are barred'),
  T('molina', 'Molina Healthcare', 'https://www.molinahealthcare.com/terms-privacy', 'Terms: only to learn about Molina\'s plans; no reproduction'),
  T('wellpoint', 'Wellpoint / Elevance Health', 'https://www.elevancehealth.com/legal', 'Terms: own use only, not for any public or commercial purpose'),
  T('community-health-choice', 'Community Health Choice', 'https://www.communityhealthchoice.org/legal-disclaimer/', 'Terms: "Downloads, copies or mirrors of this site are prohibited"'),
  T('delta-dental', 'Delta Dental', 'https://www.deltadental.com/about-us/terms-of-use/', 'Terms: no copying or republishing'),
  T('dentaquest', 'DentaQuest', 'https://www.dentaquest.com/en/policies/terms-of-use', 'Terms: no publishing or reproduction'),
  T('truassure', 'TruAssure', 'https://www.truassure.com/terms-and-conditions.html', 'Terms: only to obtain information about TruAssure'),
  T('antidote', 'Antidote Health', 'https://www.antidotehealth.com/legal/terms-of-use', 'Terms: personal use; harvesting is barred'),
  T('ambetter', 'Ambetter', 'https://www.ambetterhealth.com/terms-conditions.html', 'Terms: non-commercial personal use; no redistribution'),
  T('harbor', 'Harbor Health', 'https://harborhealth.com', 'The site answered 403, so its terms could not be read'),
  T('cigna', 'Cigna provider directory API and file', 'https://developer.cigna.com/legaldisclaimer', 'Terms (v1.0, 2020-11-19): automated access needs written approval; compiling, harvesting and republishing are barred. robots.txt closes the file\'s path'),
  T('unitedhealthcare', 'UnitedHealthcare file and Optum provider directory API', 'https://www.uhc.com', 'The file and the terms page answered 403; the API gives no network in the record'),
  T('oscar', 'Oscar', 'https://www.hioscar.com/robots.txt', 'robots.txt closes the whole site'),
  T('best-life', 'BEST Life', 'https://json.bestlife.com/robots.txt', 'robots.txt bars AI agents'),
  T('aetna', 'Aetna', 'https://www.aetna.com', 'The file is for plan year 2025 (last changed 2025-03-17): out of date'),
  T('guardian', 'Guardian', 'https://www.guardianlife.com', 'The file answered 403'),
  T('humana', 'Humana', 'https://www.humana.com', 'The provider files answered 404 and the API base is a web page'),
  T('baylor-scott-white', 'Baylor Scott & White Health Plan', 'https://www.bswhealthplan.com', 'The file answered 404'),
  T('solstice', 'Solstice', 'https://www.solsticecare.com', 'The file answered 405')
];
module.exports = {SOURCES, LEFT_OUT};
