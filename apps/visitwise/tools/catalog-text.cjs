'use strict';
// Recasing for the v3 catalogue. CMS and NPPES publish names and addresses in capitals; these functions change only
// letter case and spacing (and drop the dots of a credential), never the words.
const collapse = s => String(s || '').replace(/\s+/g, ' ').trim();
const isCaps = s => s === s.toUpperCase();

// ---- people -----------------------------------------------------------------------------------------------------
const capWord = w => w.toLowerCase().replace(/(^|['\u2019-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/(^|-)Mc(\p{L})/gu, (m, a, b) => a + 'Mc' + b.toUpperCase()).replace(/['\u2019]S$/u, m => m.toLowerCase());
function personName(s) {
  const t = collapse(s).replace(/^[^\p{L}]+|[^\p{L}.]+$/gu, '');
  if (!t) return null;
  if (!isCaps(t)) return t;
  return t.split(' ').map(w => (/^[A-Z]\.?$/.test(w) ? w : capWord(w))).join(' ');
}
const SUFFIX = {JR: 'Jr.', SR: 'Sr.', II: 'II', III: 'III', IV: 'IV', V: 'V'};
const suffixOf = s => SUFFIX[collapse(s).toUpperCase().replace(/\./g, '')] || null;

// Credentials a card shows. Anything else in the free-text field (job titles, certificate numbers) is left out.
const CRED = Object.fromEntries(['MD', 'DO', 'DDS', 'DMD', 'DPM', 'OD', 'DC', 'PhD', 'PsyD', 'EdD', 'DPT', 'PT', 'MPT', 'MSPT', 'OTR', 'AuD', 'CCC-SLP', 'CCC-A', 'SLP', 'NP', 'FNP', 'FNP-C', 'FNP-BC', 'DNP', 'APRN', 'ARNP',
  'ANP', 'ANP-BC', 'AGNP', 'AGNP-C', 'AGPCNP-BC', 'CRNP', 'PNP', 'CPNP', 'CPNP-PC', 'PMHNP', 'PMHNP-BC', 'WHNP', 'WHNP-BC', 'GNP', 'NP-C', 'CNM', 'CM', 'LM', 'CPM', 'PA', 'PA-C', 'MSN', 'RN', 'LCSW', 'LCSW-R', 'LCSW-S', 'LICSW', 'LMSW', 'LSW',
  'MSW', 'ACSW', 'LMFT', 'MFT', 'LPC', 'LPC-S', 'LCPC', 'LMHC', 'LPCC', 'NCC', 'LISAC', 'LMT', 'CMT', 'ND', 'NMD', 'RD', 'RDN', 'LD', 'LDN', 'CDN', 'CDE', 'CNS', 'MPH', 'MBA', 'MHA', 'MS', 'MA', 'MEd', 'FACP', 'FACC', 'FACS', 'FAAP', 'FACOG',
  'FAAFP', 'FAAD', 'FAAO', 'FACE', 'FACR', 'FASN', 'MBBS', 'MBChB', 'DAOM', 'LAc', 'MSOM', 'CNP', 'ACNP', 'DSW', 'BCBA', 'HIS', 'DACM', 'CDCES', 'OTD', 'ScD', 'BDS', 'MSD', 'MPAS'].map(c => [c.toUpperCase().replace(/[^A-Z]/g, ''), c]));
function credentialsOf(text, {counselor = false} = {}) {
  const out = [];
  for (const part of collapse(text).toUpperCase().replace(/\bPH\.? ?D\b/g, 'PHD').replace(/\bPSY\.? ?D\b/g, 'PSYD').split(/[,;/&]| - |\s+/)) {
    const k = part.replace(/[^A-Z]/g, '');
    const c = k === 'LAC' ? (counselor ? 'LAC' : 'LAc') : CRED[k];   // LAC: licensed acupuncturist, or associate counselor
    if (c && !out.includes(c)) out.push(c);
  }
  return out.slice(0, 4);
}
// One of each: the specific form of a licence replaces the general one (PA-C for PA, FNP-C for NP), degrees go last.
const DEGREE = new Set(['MS', 'MA', 'MSN', 'RN', 'MPH', 'MBA', 'MHA', 'MEd', 'MSW', 'BDS', 'MPAS']);
function tidyCredentials(list) {
  const u = [...new Set(list)], has = re => u.some(c => re.test(c));
  const drop = c => (c === 'PA' && has(/^PA-C$/)) || (c === 'NP' && has(/NP-?|^APRN$|^DNP$/) && u.some(x => x !== 'NP' && /NP/.test(x))) || (c === 'FNP' && has(/^FNP-/)) || (c === 'PMHNP' && has(/^PMHNP-/)) || (c === 'LCSW' && has(/^LCSW-/)) || (c === 'LPC' && has(/^LPC-/)) || (c === 'RD' && has(/^RDN$/));
  const kept = u.filter(c => !drop(c));
  return [...kept.filter(c => !DEGREE.has(c)), ...kept.filter(c => DEGREE.has(c))].slice(0, 4);
}
const DOCTORAL = new Set(['MD', 'DO', 'DDS', 'DMD', 'DPM', 'OD', 'DC', 'PhD', 'PsyD', 'EdD', 'AuD', 'ND', 'NMD', 'MBBS', 'MBChB']);

// ---- organisations ------------------------------------------------------------------------------------------------
const UPPER = new Set(('LLC LLP LP PC APC PLLC PLC PLLP PSC MD DO DDS DMD OD DC DPM PA NP PT OT SLP ENT OBGYN OB GYN MRI CT PET II III IV VI USA US UCLA USC UCSD UCSF UT UTMB UTHSC USMD NYU NYC NY CA TX AZ IL PA NJ SW NW NE SE ' +
  'IPA MSO PHO CHW HCA BSW TMC JPS HHC SUNY CUNY VA DBA PM ER ICU TMJ IVF ABA EMG GI HIV AIDS YMCA LGBT LGBTQ AMG RMG UPMC CHOP FQHC SAPC SC WMC UIC UHS UHC EMS DMG IMG MDVIP USPI TPMG AA ABC LAC PIH AAA AEG AKDHC AMB APMC ARS ATI CCCA CEP CSI ECS FACC FACS FPA HSC ICGH IDD IEMS ILMFC IPC IPS LIJ MHAR NLUC NYNJ OBHG ODR OSF OSSP PAM RCI RIC SMI UC UCI UCM UCP UVC USACS XXIII AHMC CHI CHSLI AMITA CHRISTUS WRS HBH SECVA DHEW WSTN MS MA SA AG AP CHE').split(' '));
// Names their owners write with inner capitals; capitals in the source hide where they are.
const BRAND = {HONORHEALTH: 'HonorHealth', MEMORIALCARE: 'MemorialCare', BRONXCARE: 'BronxCare', CENTRASTATE: 'CentraState', MACNEAL: 'MacNeal', OAKBEND: 'OakBend', HEALTHSYSTEM: 'HealthSystem', ADVENTHEALTH: 'AdventHealth', UCHICAGO: 'UChicago',
  DUPAGE: 'DuPage', NEXTCARE: 'NextCare', FASTMED: 'FastMed', CARENOW: 'CareNow', CITYMD: 'CityMD', REDICLINIC: 'RediClinic', MINUTECLINIC: 'MinuteClinic', SIMONMED: 'SimonMed', HEALTHTEXAS: 'HealthTexas', CLEARSKY: 'ClearSky', MYMD: 'MyMD', SCANX: 'ScanX', OPENMRI: 'OpenMRI',
  ADVANTAGECARE: 'AdvantageCare', CAREPOINT: 'CarePoint', CAREWELL: 'CareWell', CENTERWELL: 'CenterWell', CITYDOC: 'CityDoc', CEPAMERICA: 'CEPAmerica', EMCARE: 'EmCare', FYIDOCTORS: 'FYidoctors', HEARTPLACE: 'HeartPlace', IMAGDENT: 'iMagDent',
  MEDEXPRESS: 'MedExpress', MYEYEDR: 'MyEyeDr', MYDOC: 'MyDoc', NUVOAIR: 'NuvoAir', ORTHOLONESTAR: 'OrthoLoneStar', ORTHOMIDWEST: 'OrthoMidwest', PARCARE: 'ParCare', PRIMECARE: 'PrimeCare', PROHEALTH: 'ProHealth', PROPATH: 'ProPath',
  SOKYAHEALTH: 'SokyaHealth', SONDERMIND: 'SonderMind', UROPARTNERS: 'UroPartners', VITALSKIN: 'VitalSkin', WELLMED: 'WellMed', LASERMD: 'LaserMD', EINFECTIONMD: 'EinfectionMD', REEKESHRPATELMD: 'ReekeshRPatelMD', DEGROOTE: 'DeGroote', DEBUSK: 'DeBusk'};
// What may follow the article in a company's name ("... MD a Medical Corporation"); before anything else an A is somebody's initial.
const ARTICLE = /^(CALIFORNIA|PROFESSIONAL|MEDICAL|NURSING|DENTAL|GENERAL|PSYCHOLOGICAL|CORPORATION|PARTNERSHIP|OPTOMETRIC|PODIATRIC)$/;
const LOWER = new Set(['of', 'and', 'the', 'for', 'at', 'in', 'on', 'a', 'an', 'by', 'to', 'de', 'del', 'y', 'with', 'dba']);
const WORDS = {ST: 'St', DR: 'Dr', DRS: 'Drs', MT: 'Mt', FT: 'Ft', INC: 'Inc', CO: 'Co', CORP: 'Corp', LTD: 'Ltd', DEPT: 'Dept', CTR: 'Ctr', HLTH: 'Hlth', SVCS: 'Svcs', GRP: 'Grp', PHYS: 'Phys', MGMT: 'Mgmt',
  HTS: 'Hts', PKWY: 'Pkwy', BLVD: 'Blvd', MR: 'Mr', MRS: 'Mrs', JR: 'Jr', SR: 'Sr', RX: 'Rx', RD: 'Rd', PHD: 'PhD', PSYD: 'PsyD'};
const capAll = w => w.toLowerCase().replace(/(^|[^\p{L}'\u2019])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\bMc(\p{L})/gu, (m, a) => 'Mc' + a.toUpperCase()).replace(/\bO(['\u2019])(\p{L})/gu, (m, a, b) => 'O' + a + b.toUpperCase());
function orgName(s) {
  const t = collapse(s).replace(/\s+,/g, ',').replace(/,(?=[^\s\d])/g, ', ').replace(/(\w)- /g, '$1 - ').replace(/\.\.$/, '.').replace(/[,;]+$/, '').replace(/\s+-$/, '');
  if (!t || !isCaps(t)) return t || null;
  return t.split(/(\s+|-|\/|\()/).map((w, i, all) => {
    const bare = w.replace(/[^A-Z0-9&']/g, '');
    if (!/[A-Z]/.test(bare)) return w;
    if (BRAND[bare]) return w.replace(bare, BRAND[bare]);
    if (w === 'A' && (/^P$/.test(all[i - 2] || '') || all[i + 2] === '&' || /^DR\.?$/.test(all[i - 4] || ''))) return w;                            // "M D P A", "Texas A & M", "Dr Kelly A Cross"
    if (w === 'A' && i > 0 && !ARTICLE.test((all[i + 2] || '').replace(/[^A-Z]/g, ''))) return w;                                                   // "Joel A Rodriguez MD PLLC"
    if (w === 'TO' && /^(MD|DO|OD|DDS|DMD|DPM|DC)\b/.test(all[i + 2] || '')) return 'To';                                                          // the surname
    if (w === 'DE' && /^(LLC|INC|PC|PLLC)\b/.test(all[i + 2] || '')) return w;                                                                     // Delaware
    if (WORDS[bare]) return w.replace(bare, WORDS[bare]);
    if (bare === 'LA' && i > 0 && i === all.length - 1) return w;                       // "... of West LA"
    if (UPPER.has(bare) || /^(\w\.){2,}\w?,?$/.test(w)) return w;                       // LLC, P.A., M.D.
    if (/^\d+(ST|ND|RD|TH)$/.test(bare)) return w.toLowerCase();
    if ((!/[AEIOUY]/.test(bare) && bare.length <= 5 && /^[A-Z]+$/.test(bare)) || /^[A-Z]&[A-Z]$/.test(bare) || /^[A-Z]$/.test(bare)) return i > 0 && w === 'A' ? 'a' : w;   // no vowel: an abbreviation
    if (i > 0 && LOWER.has(w.toLowerCase()) && all[i - 1] !== '-' && all[i + 1] !== '-') return w.toLowerCase();
    return capAll(w);
  }).join('').replace(/\b(Luke's|Methodist|at) the (Woodlands|Vintage)\b/g, '$1 The $2').replace(/ - the /g, ' - The ').replace(/^LA (MRI|Imaging|Urgent)\b|^La (?=MRI\b)/, m => m.toUpperCase());
}

// ---- hospitals and schools: abbreviations written out ----------------------------------------------------------------
// CMS cuts hospital names at 50 characters and abbreviates words. The words are written out from this table and each
// change goes into data/catalog-report.json with the published name; nothing is renamed to a current brand. Three names have
// a slip in the file itself, corrected here and listed the same way: "UT OF TEXAS SOUTHWESTERN", "CEDAR-SINAI" and, among the
// schools, "UNIVERISTY".
const LONG = {HLTH: 'HEALTH', MED: 'MEDICAL', CTR: 'CENTER', MEM: 'MEMORIAL', HOSP: 'HOSPITAL', UNIV: 'UNIVERSITY', HLTHCR: 'HEALTHCARE', MT: 'MOUNT'};
const HOSPITAL = {                                              // by CMS facility number: names the rules cannot reach
  '450779': 'TEXAS HEALTH HARRIS METHODIST HOSPITAL SOUTHWEST FORT WORTH', '450889': 'TEXAS INSTITUTE FOR SURGERY AT PRESBYTERIAN HOSPITAL', '450891': 'TEXAS HEALTH CENTER FOR DIAGNOSTICS & SURGERY PLANO',
  '670335': 'UT HEALTH SAN ANTONIO MULTISPECIALTY & RESEARCH HOSPITAL', '050078': 'PROVIDENCE LITTLE COMPANY OF MARY MEDICAL CENTER SAN PEDRO', '450872': 'USMD HOSPITAL AT ARLINGTON LP', '450076': 'UNIVERSITY OF TEXAS M D ANDERSON CANCER CENTER, THE',
  '050763': 'LA DOWNTOWN MEDICAL CENTER', '450044': 'UT SOUTHWESTERN UNIVERSITY HOSPITAL - WILLIAM P. CLEMENTS JR.', '050740': 'CEDARS-SINAI MARINA DEL REY HOSPITAL'
};
const HOSPITAL_CASE = {'030093': 'Banner Del E. Webb Medical Center', '670025': 'Baylor Scott & White The Heart Hospital Plano', '670347': 'Baylor Scott and White The Heart Hospital Corinth', '050763': 'L A Downtown Medical Center', '140010': 'NorthShore University HealthSystem - Evanston Hospital',
  '050236': 'Adventist Health Simi Valley', '670102': 'AD Hospital East, LLC', '450076': 'University of Texas M D Anderson Cancer Center, The'};
// "BAYLOR SCOTT AND WHITE MEDICAL CENTER FRISCO AT PG" is cut off too; the rest of it is in no source here, so it stays as published.
function hospitalName(ccn, published) {
  const p = collapse(published), long = (HOSPITAL[ccn] || p).split(/(\s+|-|\/|,)/).map(w => LONG[w] || w).join(''), name = HOSPITAL_CASE[ccn] || orgName(long);
  return {name, published: p, written_out: name.toUpperCase().replace(/[^A-Z0-9]+/g, '') !== p.toUpperCase().replace(/[^A-Z0-9]+/g, '')};
}
// A group whose published name is all abbreviations, by its CMS group number (PAC).
const PRACTICE = {'1759290901': 'DHEW Indian Health Service, Health Services and Mental Health Administration'};
const practiceName = (pac, published) => PRACTICE[pac] || orgName(published);
const SCHOOL = [[/\bUNIVERISTY\b/, 'UNIVERSITY'], [/\bMED SCHOOL\b/, 'MEDICAL SCHOOL'], [/\bCLVLND\b/, 'CLEVELAND'], [/\bWSTN RSV\b/, 'WESTERN RESERVE'], [/\bUNIFORMED SERVICES UHS FE\b/, 'UNIFORMED SERVICES UNIVERSITY OF THE HEALTH SCIENCES, F. EDWARD'], [/ \((CHI|KC|CAM)\/[^)]*\)/, ''], [/\bPACIFIC NW UN OF HS\b/, 'PACIFIC NORTHWEST UNIVERSITY OF HEALTH SCIENCES'],
  [/\bOF MED & SCI\b/, 'OF MEDICINE & SCIENCE'], [/\bCOL\b/g, 'COLLEGE'], [/\bUNI?V?\b/g, 'UNIVERSITY'], [/\bHLTH\b/g, 'HEALTH'], [/\bOSTEO\b/g, 'OSTEOPATHIC'], [/\bMED\b/g, 'MEDICINE'], [/\bCALIF\b/, 'CALIFORNIA'], [/\bMEM\b/, 'MEMORIAL'], [/\bHSC\b/, 'HEALTH SCIENCE CENTER'], [/^AT STILL\b/, 'A.T. STILL'], [/\bR W JOHNSON\b/, 'ROBERT WOOD JOHNSON']];
function schoolName(published) {
  const p = collapse(published);
  let t = p;
  for (const [re, to] of SCHOOL) t = t.replace(re, to);
  return {name: orgName(t), published: p, written_out: t !== p};
}

// ---- addresses ----------------------------------------------------------------------------------------------------
const DIR = new Set(['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW', 'US', 'FM', 'IH', 'TX', 'PO', 'JFK', 'MLK', 'II', 'III']);
function streetName(s) {
  const t = collapse(s).replace(/[.,;]+$/, '');
  if (!t || !isCaps(t)) return t || null;
  return t.split(/(\s+|-|\/)/).map(w => {
    const b = w.replace(/[^A-Z0-9]/g, '');
    if (DIR.has(b) || /^[A-Z]$/.test(b) || /^\d+[A-Z]$/.test(b) || /^[A-Z]+\d+[A-Z]?$/.test(b) || !/[A-Z]/.test(b)) return w;
    return /^\d+(ST|ND|RD|TH)$/.test(b) ? w.toLowerCase() : capAll(w);
  }).join('');
}
const phone = s => { const d = String(s || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : null; };
// "18444 N 25th Ave Ste 210" to its street and its suite, when the file put both on the first line.
const TAIL = /^(.*?\S)[\s,]+((?:SUITES?|STE|UNIT|RM|ROOM|FL|FLOOR|BLDG|BUILDING)\b\.?\s*\S.*|#\s*\S.*|\d+(?:ST|ND|RD|TH) (?:FL|FLOOR))$/i;
const SUITE_WORDS = {NMCSD: 'NMCSD', BAMC: 'BAMC', HSS: 'HSS', HUP: 'HUP', PAH: 'PAH', ENT: 'ENT', OB: 'OB', GYN: 'GYN', MD: 'MD', WELLMED: 'WellMed', SIMONMED: 'SimonMed', ALPHAHEALTH: 'AlphaHealth', DAVITA: 'DaVita', HLTH: 'Health', CTR: 'Center', MYDOC: 'MyDoc'};
function suiteName(s) {
  const caps = isCaps(collapse(s)), t = streetName(s);
  return t && caps ? t.replace(/[A-Za-z]+/g, (w, i) => SUITE_WORDS[w.toUpperCase()] || (i > 0 && /^(of|and|to|for|at|the|with)$/i.test(w) ? w.toLowerCase() : w)) : t;
}
function splitStreet(a1, a2) {
  const one = collapse(a1).replace(/[.,;]+$/, ''), two = collapse(a2), m = two ? null : TAIL.exec(one);
  return m && m[2].length <= 40 ? {street: streetName(m[1]), suite: suiteName(m[2])} : {street: streetName(one), suite: two ? suiteName(two) : null};
}
// The two address lines as the source has them, without what is not part of an address: the city, state and ZIP repeated on
// the street line, a suite given on both lines, a ZIP or a mail-routing line in the suite's place, and a unit word left at
// the end of the street line whose number starts the next. `notes` has each such change for the report.
const MAIL = /\bATTN\b|\bC\/O\b|CREDENTIAL|\(CREDS\)|MEDICAL STAFF SERV|MAIL ?STOP|^MC [A-Z]?\d[\d.]*$/i, DANGLING = /^(.*\S)\s+(FL|FLOOR|STE|SUITE|UNIT|RM|ROOM|BLDG)$/i;
const reg = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function addressLines({a1, a2, city, state, zip}) {
  let one = collapse(a1), two = collapse(a2);
  const notes = [], bare = t => t.toUpperCase().replace(/\bSUITE\b/g, 'STE').replace(/[^A-Z0-9]/g, '');
  const tail = new RegExp(',?\\s+' + reg(city) + ',?\\s+' + state + '(,?\\s+' + zip + ')?$', 'i');
  if (tail.test(one)) { one = one.replace(tail, ''); notes.push('the city and state were repeated on the street line'); }
  if (two && bare(one).endsWith(bare(two)) && /^(SUITE|STE|#|UNIT)/i.test(two)) { const m = TAIL.exec(one); if (m && bare(m[2]) === bare(two)) { one = m[1]; notes.push('the suite was on both lines'); } }
  const kept = two.replace(/^[\s:]+/, '').split(',').map(t => t.trim()).filter(t => t && !MAIL.test(t)), was = two.replace(/^[\s:]+/, '').split(',').map(t => t.trim()).filter(Boolean);
  if (kept.length < was.length) { two = kept.join(', '); notes.push('a mail-routing line is not part of the address'); }
  const own = two ? null : TAIL.exec(one);
  if (own && own[2].replace(/^(SUITE|STE|#)\s*/i, '') === zip) { one = own[1]; notes.push('the ZIP code stood in the suite\'s place'); }
  if (two && two.replace(/^(SUITE|STE|#)\s*/i, '') === zip) { two = ''; notes.push('the ZIP code stood in the suite\'s place'); }
  if (/^\d{6,}$/.test(two) && TAIL.test(one)) { two = ''; notes.push('a number that is no suite, beside the suite'); }
  const d = DANGLING.exec(one);
  if (d && /^\d/.test(two)) { one = d[1]; two = d[2] + ' ' + two; notes.push('the unit word stood on the street line, its number on the next'); }
  return {...splitStreet(one, two), notes};
}
// The street line the geocoder gets: everything from a unit word on is dropped.
const UNIT = /\s*(?:[,#]|\b(?:SUITE|SUITES|STE|SUIT|RM|ROOM|UNIT|FLOOR|FLR|FL|BLDG|BUILDING|DEPT|APT|LEVEL|LOWR|LBBY|MEZZ|OFC|OFFICE|PMB|BOX|TOWER|PAVILION|WING|SPC)\b)[\s\S]*$/i;
const geocodeStreet = s => collapse(s).toUpperCase().replace(UNIT, '').replace(/\s+\d+(ST|ND|RD|TH)\s+FL.*$/, '').replace(/[.,]/g, '').trim();
module.exports = {collapse, personName, suffixOf, credentialsOf, tidyCredentials, DEGREE, splitStreet, addressLines, DOCTORAL, orgName, hospitalName, schoolName, practiceName, PRACTICE, streetName, phone, geocodeStreet};
