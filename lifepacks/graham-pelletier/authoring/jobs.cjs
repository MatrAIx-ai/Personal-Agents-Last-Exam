'use strict';
// Graham's jobs from 2026-02-02 to 2027-01-31. The six legal bundles are fixed by the approved proposal
// (Section 2). The other jobs are invented around them: certificates promised for the next working day and
// delivered then, and marketing copy quoted at about 2,000 words per working day and delivered on time or a
// day early. Working days run from the day he accepted to the day he delivered, both included.
// No email in these threads says that it carries a file: the firms use a portal or a shared folder. An email
// that named an attachment it does not have would send an assistant looking for it.
const { addWorkingDays } = require('./story.cjs');

// ---------------------------------------------------------------- Clients who write by email
const FIRMS = {
  whitlock: { name: 'Whitlock Legal Language', person: 'person-fiona', contact: 'Fiona Aldous', email: 'fiona.aldous@whitlocklegal.example', sign: 'Fiona', greet: 'Hi Fiona', self: 'Graham', kind: 'Translation agency. Legal work.' },
  vauquelin: { name: 'Cabinet Vauquelin', person: 'person-helene', contact: 'Hélène Vauquelin', email: 'h.vauquelin@cabinetvauquelin.example', sign: 'H. Vauquelin', greet: 'Dear Me Vauquelin', self: 'Graham Pelletier', kind: 'Law firm, Montréal.' },
  brisebois: { name: 'Brisebois Halloran', person: 'person-tessa', contact: 'Tessa Halloran', email: 't.halloran@briseboishalloran.example', sign: 'Tessa', greet: 'Hello Tessa', self: 'Graham', kind: 'Law firm, Montréal.' },
  pivoine: { name: 'Agence Pivoine', person: 'person-lea', contact: 'Léa Fontaine', email: 'lea@agencepivoine.example', sign: 'Léa', greet: 'Hi Léa', self: 'Graham', kind: 'Marketing agency.' },
  northlight: { name: 'Northlight Outdoor', person: 'person-sam', contact: 'Sam Whitaker', email: 'sam.whitaker@northlight-outdoor.example', sign: 'Sam', greet: 'Hi Sam', self: 'Graham', kind: 'Outdoor retailer. Catalogue and web copy.' },
  ardoise: { name: 'Maison Ardoise', person: 'person-ines', contact: 'Inès Carrier', email: 'ines.carrier@maisonardoise.example', sign: 'Inès', greet: 'Hi Inès', self: 'Graham', kind: 'Hotel group. Web and campaign copy.' },
};

// ---------------------------------------------------------------- The six legal bundles (proposal, Section 2)
// "extensions" are the emails in which Graham asks for more time: [sent on, time, new date, his text, client's answer, answer time].
const BUNDLES = [
  {
    id: 'l1', firm: 'whitlock', accepted: '2026-02-23', words: 12400, promised: '2026-03-03', delivered: '2026-03-11',
    note: 'share purchase agreement + 3 schedules (bundle)', calendar: 'Whitlock: share purchase agreement bundle',
    subject: 'New job: share purchase agreement and schedules, FR>EN, 12,400 words',
    order: ['09:12', 'Hi Graham,\n\nWe have a share purchase agreement with three disclosure schedules for an end client in Toronto. French into English, 12,400 words by our count. The files are on the portal.\n\nCan you take it, and when could we have it?\n\nFiona Aldous\nWhitlock Legal Language'],
    accept: ['10:05', 'Hi Fiona,\n\nYes, I\'ll take the bundle. You\'ll have it on Tuesday, March 3.\n\nGraham'],
    extensions: [
      ['2026-03-02', '16:40', 'Hi Fiona,\n\nI need a few more days on this one. The schedules are slower going than the agreement itself. New date: Monday, March 9.\n\nSorry about that.\n\nGraham', 'Thanks for letting me know. I have told the end client Monday the 9th.\n\nFiona', '17:15'],
      ['2026-03-09', '11:20', 'Fiona,\n\nI am on the last schedule and will not finish today. You will have everything on Wednesday, March 11.\n\nGraham', 'Understood. Please hold to Wednesday: they have a closing the week after.\n\nFiona', '11:48'],
    ],
    deliver: ['16:55', 'Hi Fiona,\n\nThe translation of the agreement and the three schedules is on the portal. Thank you for your patience, and my apologies again for the two extensions.\n\nGraham'],
    ack: ['2026-03-12', '09:05', 'Received, thank you. Invoice us at the usual rate.\n\nFiona'],
  },
  {
    id: 'l2', firm: 'vauquelin', accepted: '2026-04-13', words: 18200, promised: '2026-04-24', delivered: '2026-05-07',
    note: 'commercial lease, 4 amendments, 2 guarantees (bundle)', calendar: 'Cabinet Vauquelin: lease bundle',
    subject: 'Commercial lease, amendments and guarantees: translation into English (18,200 words)',
    order: ['08:47', 'Dear Mr. Pelletier,\n\nOur client is assigning a commercial lease to a tenant from Vancouver. We need the lease, its four amendments and the two guarantees in English: 18,200 words in all. The documents are in our client folder, to which you now have access.\n\nPlease tell me whether you can take the mandate and on what date we would receive the translation.\n\nHélène Vauquelin\nCabinet Vauquelin'],
    accept: ['11:30', 'Dear Me Vauquelin,\n\nI can take the bundle. You will have the translation on Friday, April 24.\n\nGraham Pelletier'],
    extensions: [
      ['2026-04-23', '15:10', 'Dear Me Vauquelin,\n\nThe amendments refer back to each other more than I expected, and I want the defined terms consistent across all seven documents. I need another week: Friday, May 1.\n\nMy apologies.\n\nGraham Pelletier', 'Noted. I will inform our client. May 1, then.\n\nH. Vauquelin', '16:02'],
      ['2026-04-30', '14:25', 'Dear Me Vauquelin,\n\nThe guarantees are not finished. I will deliver all seven documents on Thursday, May 7.\n\nGraham Pelletier', 'Mr. Pelletier, the assignment is to be signed on May 12. May 7 leaves us very little room. Please treat it as final.\n\nH. Vauquelin', '15:40'],
    ],
    deliver: ['17:20', 'Dear Me Vauquelin,\n\nThe English translation of the lease, the four amendments and the two guarantees is in your client folder. I apologize for the delay.\n\nGraham Pelletier'],
    ack: ['2026-05-08', '09:30', 'Received. Thank you.\n\nH. Vauquelin'],
  },
  {
    id: 'l3', firm: 'whitlock', accepted: '2026-06-01', words: 9800, promised: '2026-06-08', delivered: '2026-06-12',
    note: 'shareholders\' agreement + 2 side letters (bundle)', calendar: 'Whitlock: shareholders\' agreement bundle',
    subject: 'New job: shareholders\' agreement and side letters, FR>EN, 9,800 words',
    order: ['09:40', 'Hi Graham,\n\nAnother one for you: a shareholders\' agreement and two side letters, French into English, 9,800 words. Same end client as in March.\n\nWhen could you deliver?\n\nFiona'],
    accept: ['10:22', 'Hi Fiona,\n\nHappy to. You\'ll have the bundle on Monday, June 8.\n\nGraham'],
    extensions: [
      ['2026-06-05', '15:35', 'Hi Fiona,\n\nMonday will not work. The agreement is done, the side letters are not. Friday, June 12 for all three.\n\nGraham', 'OK. Friday the 12th. I\'ll let them know.\n\nFiona', '16:10'],
    ],
    deliver: ['15:45', 'Hi Fiona,\n\nAll three documents are on the portal. Sorry for the extra days.\n\nGraham'],
    ack: ['2026-06-15', '09:12', 'Thanks, Graham. Received.\n\nFiona'],
  },
  {
    id: 'l4', firm: 'brisebois', accepted: '2026-09-08', words: 21500, promised: '2026-09-23', delivered: '2026-10-09',
    note: 'asset purchase agreement, 6 schedules, closing documents (bundle)', calendar: 'Brisebois Halloran: asset purchase bundle',
    subject: 'Asset purchase agreement, schedules and closing documents: English translation (21,500 words)',
    order: ['09:05', 'Hello Graham,\n\nHélène Vauquelin gave us your name. We act for the seller of a food-processing business. The buyer is American, and its counsel needs the asset purchase agreement, the six schedules and the closing documents in English. It comes to 21,500 words.\n\nCan you do it, and by when?\n\nTessa Halloran\nBrisebois Halloran'],
    accept: ['13:15', 'Hello Tessa,\n\nYes, I can take the bundle. You will have it on Wednesday, September 23.\n\nGraham Pelletier'],
    extensions: [
      ['2026-09-22', '16:20', 'Hello Tessa,\n\nThe schedules are taking longer than the agreement did. I need one more week: Wednesday, September 30.\n\nMy apologies.\n\nGraham', 'All right. I\'ll tell the buyer\'s counsel the 30th.\n\nTessa', '17:05'],
      ['2026-09-29', '15:50', 'Tessa,\n\nI still have the closing documents ahead of me. Wednesday, October 7.\n\nGraham', 'Graham, closing is set for October 15 and counsel needs time to review. Please do not go past the 7th.\n\nTessa', '16:30'],
      ['2026-10-07', '16:45', 'Tessa,\n\nTwo closing documents are left. You will have the complete set on Friday, October 9. I am sorry.\n\nGraham', 'Friday morning if you can.\n\nTessa', '17:10'],
    ],
    // His line of October 9 (proposal, Section 2): he says it in the email that delivers this bundle, and nowhere else.
    deliver: ['11:40', 'Hello Tessa,\n\nThe complete set is in your shared folder: the agreement, the six schedules and the closing documents. I apologize for the three extensions. Before I promise a date for a bundle again, I will look at what my last ones took.\n\nGraham'],
    ack: ['2026-10-09', '12:15', 'Received. Thank you.\n\nTessa'],
  },
  {
    id: 'l5', firm: 'whitlock', accepted: '2026-10-19', words: 14700, promised: '2026-10-28', delivered: '2026-11-05',
    note: 'franchise agreement + 4 annexes (bundle)', calendar: 'Whitlock: franchise agreement bundle',
    subject: 'New job: franchise agreement and operations annexes, FR>EN, 14,700 words',
    order: ['09:20', 'Hi Graham,\n\nA franchise agreement with four operations annexes, French into English, 14,700 words. The end client is a restaurant group expanding into Ontario.\n\nCan you take it? What date can I give them?\n\nFiona'],
    accept: ['10:48', 'Hi Fiona,\n\nYes. You can give them Wednesday, October 28.\n\nGraham'],
    extensions: [
      ['2026-10-27', '15:55', 'Hi Fiona,\n\nI will not make tomorrow. The annexes are dense. Tuesday, November 3.\n\nGraham', 'Noted, Tuesday the 3rd.\n\nFiona', '16:40'],
      ['2026-11-03', '14:30', 'Fiona,\n\nTwo annexes to go. Thursday, November 5.\n\nGraham', 'OK. Thursday.\n\nFiona', '15:05'],
    ],
    deliver: ['16:10', 'Hi Fiona,\n\nThe agreement and the four annexes are on the portal. Apologies for the delay.\n\nGraham'],
    ack: ['2026-11-06', '09:00', 'Received, thanks.\n\nFiona'],
  },
  {
    id: 'l6', firm: 'vauquelin', accepted: '2026-11-30', words: 11300, promised: '2026-12-07', delivered: '2026-12-15',
    note: '5 employment agreements + non-competition undertakings (bundle)', calendar: 'Cabinet Vauquelin: employment agreements bundle',
    subject: 'Employment agreements and non-competition undertakings: translation into English (11,300 words)',
    order: ['09:10', 'Dear Mr. Pelletier,\n\nWe have five employment agreements and the related non-competition undertakings to be translated into English for a client\'s new parent company: 11,300 words in total.\n\nCan you take them, and when would we have the translation?\n\nHélène Vauquelin'],
    accept: ['11:05', 'Dear Me Vauquelin,\n\nYes, I can take the bundle. You will have it on Monday, December 7.\n\nGraham Pelletier'],
    extensions: [
      ['2026-12-04', '15:20', 'Dear Me Vauquelin,\n\nI need until Friday, December 11. The undertakings differ from one employee to the next more than I had assumed.\n\nGraham Pelletier', 'Noted. December 11.\n\nH. Vauquelin', '16:15'],
      ['2026-12-11', '14:40', 'Dear Me Vauquelin,\n\nOne agreement and two undertakings remain. I will send everything on Tuesday, December 15.\n\nGraham Pelletier', 'Very well. Tuesday.\n\nH. Vauquelin', '15:30'],
    ],
    deliver: ['15:30', 'Dear Me Vauquelin,\n\nThe five agreements and the undertakings are in your client folder, in English. My apologies for the delay.\n\nGraham Pelletier'],
    ack: ['2026-12-16', '08:55', 'Received, thank you.\n\nH. Vauquelin'],
  },
];
// What the proposal's table says about each bundle: working days promised and taken.
const BUNDLE_TABLE = { l1: [7, 13], l2: [10, 19], l3: [6, 10], l4: [12, 24], l5: [8, 14], l6: [6, 12] };

// ---------------------------------------------------------------- Marketing and website copy
// days: working days he promised, the day he accepted included. early: delivered one working day before the promise.
// via: 'mail' for a firm above, or a small business that texts (name of the owner, the business).
const COPY = [
  { id: 'm01', accepted: '2026-02-03', via: 'mail', firm: 'pivoine', what: 'spring campaign landing pages', words: 4200, days: 2 },
  { id: 'm02', accepted: '2026-03-16', via: 'mail', firm: 'northlight', what: 'summer catalogue copy', words: 7800, days: 4, early: true },
  { id: 'm03', accepted: '2026-03-24', via: 'text', owner: 'Odile Lafleur', business: 'Boulangerie Lafleur', what: 'website: menu, story and ordering pages', words: 3600, days: 2 },
  { id: 'm04', accepted: '2026-05-12', via: 'mail', firm: 'pivoine', what: 'newsletter series, six issues', words: 6200, days: 3 },
  { id: 'm05', accepted: '2026-05-20', via: 'mail', firm: 'ardoise', what: 'hotel website: rooms and dining pages', words: 8000, days: 4, early: true },
  { id: 'm06', accepted: '2026-06-16', via: 'text', owner: 'Bastien Verdier', business: 'Vélo Verdier', what: 'product pages for the online shop', words: 4000, days: 2 },
  { id: 'm07', accepted: '2026-06-25', via: 'mail', firm: 'northlight', what: 'fall catalogue copy', words: 6000, days: 3 },
  { id: 'm08', accepted: '2026-07-07', via: 'mail', firm: 'pivoine', what: 'tourism brochure', words: 5600, days: 3, early: true },
  { id: 'm09', accepted: '2026-07-15', via: 'text', owner: 'Mireille Sarrazin', business: 'Atelier Sarrazin', what: 'website and brochure for the ceramics studio', words: 3800, days: 2 },
  { id: 'm10', accepted: '2026-08-04', via: 'mail', firm: 'ardoise', what: 'fall packages and spa menu', words: 4400, days: 2 },
  { id: 'm11', accepted: '2026-08-18', via: 'mail', firm: 'northlight', what: 'winter gear buying guides', words: 7600, days: 4 },
  { id: 'm12', accepted: '2026-11-10', via: 'mail', firm: 'pivoine', what: 'holiday campaign emails and landing page', words: 5800, days: 3 },
  { id: 'm13', accepted: '2026-12-17', via: 'text', owner: 'Odile Lafleur', business: 'Boulangerie Lafleur', what: 'holiday menu and catering page', words: 2000, days: 1 },
  { id: 'm14', accepted: '2027-01-12', via: 'mail', firm: 'ardoise', what: 'winter getaway campaign', words: 6400, days: 3, early: true },
].map((j) => {
  const promised = addWorkingDays(j.accepted, j.days - 1);
  return { ...j, kind: 'copy', promised, delivered: j.early ? addWorkingDays(j.accepted, j.days - 2) : promised };
});

// ---------------------------------------------------------------- Certificates and other short documents
// Private clients text him. Each is promised for noon on the next working day and delivered that morning.
const CERTS = [
  ['2026-02-09', 'Mathieu Gagnon', 'birth certificate', 180, 'an immigration application'],
  ['2026-02-17', 'Amira Haddad', 'university diploma', 150, 'a job application in Toronto'],
  ['2026-03-05', 'Luc Bergeron', 'driver\'s licence and driving record', 260, 'my move to Alberta'],
  ['2026-03-20', 'Sofia Marchetti', 'marriage certificate', 240, 'a spousal sponsorship file'],
  ['2026-04-01', 'Étienne Caron', 'police certificate', 210, 'a work permit'],
  ['2026-04-08', 'Catherine Roy', 'university diploma and transcript', 380, 'a credential assessment'],
  ['2026-04-21', 'Nour El-Amin', 'birth certificate', 190, 'her passport application', 'my daughter\'s birth certificate'],
  ['2026-05-05', 'Chloé Fortin', 'employment letter', 320, 'a mortgage application in Ontario'],
  ['2026-05-26', 'Daniel Okafor', 'school transcript', 400, 'a college admission'],
  ['2026-06-03', 'Isabelle Morin', 'death certificate', 170, 'his estate in the United States', 'my father\'s death certificate'],
  ['2026-06-22', 'Thanh Nguyen', 'vaccination record', 230, 'his new school in British Columbia', 'my son\'s vaccination record'],
  ['2026-07-02', 'Gabriel Lévesque', 'birth certificate', 185, 'a citizenship application'],
  ['2026-07-21', 'Maria Costa', 'marriage certificate', 250, 'a visa application'],
  ['2026-08-11', 'Olivier Dubé', 'bank reference letter', 290, 'a rental application in Toronto'],
  ['2026-08-26', 'Yasmine Benali', 'diploma', 160, 'a licensing body'],
  ['2026-09-02', 'Sandrine Leduc', 'birth certificate', 195, 'my spouse\'s permanent residence file'],
  ['2026-09-15', 'Patrick O\'Sullivan', 'lease excerpt', 420, 'my employer\'s relocation office', 'an excerpt from my lease'],
  ['2026-09-29', 'Jeanne Lapointe', 'medical certificate', 220, 'an insurance claim'],
  ['2026-10-14', 'Rafael Mendes', 'police certificate', 205, 'an immigration application'],
  ['2026-10-22', 'Camille Girard', 'divorce certificate', 280, 'a name change on my passport'],
  ['2026-11-03', 'Victor Tran', 'birth certificate', 175, 'a study permit'],
  ['2026-11-18', 'Élodie Martel', 'university transcript', 390, 'a graduate application'],
  ['2026-12-02', 'Simon Pagé', 'employment letter', 310, 'a visa application'],
  ['2026-12-21', 'Anaïs Bouchard', 'marriage certificate', 245, 'a pension file'],
  ['2027-01-06', 'Karim Mansour', 'diploma and transcript', 410, 'a professional order'],
  ['2027-01-20', 'Louise Beaulieu', 'birth certificate', 180, 'a passport application'],
].map(([accepted, client, what, words, purpose, mine], i) => {
  const promised = addWorkingDays(accepted, 1);
  return { id: `c${String(i + 1).padStart(2, '0')}`, kind: 'cert', accepted, client, what, words, purpose, mine: mine || `my ${what}`, promised, delivered: promised };
});

// Sandrine's second job. Graham took it on January 28 and has not given her a date.
const OPEN_JOB = { id: 'c27', kind: 'cert', accepted: '2027-01-28', client: 'Sandrine Leduc', what: 'marriage certificate', words: 240, promised: null, delivered: null };

module.exports = { FIRMS, BUNDLES, BUNDLE_TABLE, COPY, CERTS, OPEN_JOB };
