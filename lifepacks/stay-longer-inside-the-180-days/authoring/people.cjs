'use strict';
// Everyone in Nilufar Rashidova's records, and her contact cards. All of them are invented, and so are the clinic,
// the travel agency, the law firm and every other business named here. Chicago numbers are from the 555-01xx range
// kept for fiction; the Uzbek numbers use 555 as well and belong to nobody. Every mail domain ends in .example.
const { at, seeded } = require('./lib.cjs');

const OWNER = 'person-nilufar-rashidova';
const NILUFAR_ADDRESS = 'nilufar.rashidova@prairiemail.example';
const HOME_ADDRESS = '6214 North Washtenaw Avenue, Apt 3B, Chicago, IL 60659';

// The travel agency on Devon Avenue. Dilnoza writes from her own address.
const AGENCY = {
  name: 'Silk Road Travel', domain: 'silkroadtravel.example',
  street: '2734 West Devon Avenue, Chicago, IL 60659',
  dilnoza: { name: 'Dilnoza Karimova', email: 'dilnoza@silkroadtravel.example', phone: '(773) 555-0162' },
  office: { email: 'office@silkroadtravel.example', phone: '(773) 555-0161' },
  news: 'news@silkroadtravel.example',
};
// Her lawyer. The letterhead and her card give the same address. Nothing on the card says what she does.
const HADLEY = {
  name: 'Rebecca Hadley', firm: 'Hadley & Price', email: 'rebecca.hadley@hadleyprice.example', phone: '(312) 555-0148',
  office: '35 East Wacker Drive, Suite 1210, Chicago, IL 60601',
};
const CLINIC = { name: 'Clark Street Dental Care', domain: 'clarkstreetdental.example', street: '5230 North Clark Street, Chicago, IL 60640' };

const person = (key, name, email, phone, organization, note, extra = {}) => ({ key, id: `person-${name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')}`, name, email, phone, organization, note, ...extra });
const P = Object.fromEntries([
  { key: 'nilufar', id: OWNER, name: 'Nilufar Rashidova', email: NILUFAR_ADDRESS, phone: '(773) 555-0101', organization: CLINIC.name, note: '' },
  // Family
  person('mama', 'Mavluda Rashidova', '', '+998 66 555 0102', '', 'Mama. Home: Bogishamol Street 14, Samarkand.', { display: 'Mama', group: 'Family', since: '2025-01-02' }),
  person('dilbar', 'Dilbar Usmanova', 'dilbar.usmanova@tashmail.example', '+998 90 555 0103', '', 'My sister. Tashkent.', { group: 'Family', since: '2025-01-02' }),
  person('bakhtiyor', 'Bakhtiyor Usmanov', 'bakhtiyor.usmanov@tashmail.example', '+998 90 555 0104', '', "Dilbar's husband.", { group: 'Family', since: '2025-01-02' }),
  person('timur', 'Timur Usmanov', '', '+998 90 555 0105', '', "Dilbar's son. Birthday 4 August.", { group: 'Family', since: '2025-01-02' }),
  person('saodat', 'Saodat Nurmatova', '', '+998 66 555 0106', '', "Mama's sister. Samarkand.", { display: 'Aunt Saodat', group: 'Family', since: '2025-01-02' }),
  person('jasur', 'Jasur Nurmatov', 'jasur.nurmatov@samarkandnet.example', '+998 90 555 0107', '', "Aunt Saodat's son. Has a car.", { group: 'Family', since: '2025-01-02' }),
  // Samarkand: the people who look after Mama
  person('gulnora', 'Gulnora Saidova', '', '+998 90 555 0111', '', 'Nurse. With Mama mornings, Monday to Saturday, 8 to 2.', { group: 'Samarkand', since: '2025-08-30' }),
  person('malika', 'Malika Yusupova', '', '+998 90 555 0112', '', "Mama's neighbour at number 16. Sits with her in the afternoons.", { group: 'Samarkand', since: '2025-01-02' }),
  person('nazarov', 'Farrukh Nazarov', 'f.nazarov@registanmedical.example', '+998 66 555 0113', 'Registan Medical Centre', 'Neurologist. Sees Mama every two months.', { display: 'Dr Farrukh Nazarov', group: 'Samarkand', since: '2025-08-15' }),
  person('kamola', 'Kamola Ergasheva', '', '+998 90 555 0114', 'Registan Medical Centre', 'Physiotherapist. Tuesdays and Fridays.', { group: 'Samarkand', since: '2025-09-24' }),
  // The clinic in Chicago
  person('teresa', 'Teresa Kowalczyk', `teresa.kowalczyk@${CLINIC.domain}`, '(773) 555-0121', CLINIC.name, 'Office manager. Does the rota and the leave.', { group: 'Clinic', since: '2025-01-02' }),
  person('priya', 'Priya Raman', `priya.raman@${CLINIC.domain}`, '(773) 555-0122', CLINIC.name, 'Hygienist. Swaps Saturdays.', { group: 'Clinic', since: '2025-01-02' }),
  person('rosa', 'Rosa Delgado', `rosa.delgado@${CLINIC.domain}`, '(773) 555-0123', CLINIC.name, 'Dental assistant.', { group: 'Clinic', since: '2025-01-02' }),
  person('bell', 'Marcus Bell', `marcus.bell@${CLINIC.domain}`, '(773) 555-0124', CLINIC.name, 'Dentist. The practice is his.', { display: 'Dr Marcus Bell', group: 'Clinic', since: '2025-01-02' }),
  person('kevin', 'Kevin Ortiz', `kevin.ortiz@${CLINIC.domain}`, '(773) 555-0125', CLINIC.name, 'Front desk.', { group: 'Clinic', since: '2025-01-02' }),
  // Friends in Chicago
  person('sevara', 'Sevara Alimova', 'sevara.alimova@prairiemail.example', '(773) 555-0131', '', 'Has my spare key. Lives on Rockwell.', { group: 'Friends', since: '2025-01-02' }),
  // The agency and the lawyer
  person('dilnoza', AGENCY.dilnoza.name, AGENCY.dilnoza.email, AGENCY.dilnoza.phone, AGENCY.name, `${AGENCY.street.split(',')[0]}, Chicago.`, { group: 'Chicago', since: '2025-01-02' }),
  person('hadley', HADLEY.name, HADLEY.email, HADLEY.phone, HADLEY.firm, `${HADLEY.office}.`, { group: '', since: '2025-06-24' }),
].map((p) => [p.key, p]));

// The nine people she writes with in Messages, one thread each.
const THREADS = ['dilbar', 'mama', 'gulnora', 'malika', 'teresa', 'priya', 'rosa', 'sevara', 'timur', 'dilnoza'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => P[key].display || P[key].name;

// The cards. The people above first, then the rest of her address book.
const card = (id, display_name, person_id, emails, phones, organization, groups, notes, since) => ({
  id, account_id: 'contacts-nilufar', ...seeded(at(since, '21:10')), display_name, person_id, emails, phones, organization, groups, notes, archived: false,
});
const OTHERS = [
  // [id, display name, email, phone, organization, group, note, since]
  ['contact-silk-road-travel', 'Silk Road Travel', AGENCY.office.email, AGENCY.office.phone, AGENCY.name, 'Chicago', 'Devon Avenue. Open Monday to Saturday, 10 to 7.', '2025-01-02'],
  ['contact-clark-street-dental', 'Clark Street Dental Care (front desk)', `frontdesk@${CLINIC.domain}`, '(773) 555-0120', CLINIC.name, 'Clinic', '5230 North Clark Street.', '2025-01-02'],
  ['contact-hannah-lindqvist', 'Dr Hannah Lindqvist', `hannah.lindqvist@${CLINIC.domain}`, '(773) 555-0126', CLINIC.name, 'Clinic', 'Dentist, Tuesdays to Fridays.', '2025-01-02'],
  ['contact-monique-carter', 'Monique Carter', `monique.carter@${CLINIC.domain}`, '(773) 555-0127', CLINIC.name, 'Clinic', 'Hygienist, part-time. Mondays and Wednesdays.', '2025-01-02'],
  ['contact-dwayne-price', 'Dwayne Price', `dwayne.price@${CLINIC.domain}`, '(773) 555-0128', CLINIC.name, 'Clinic', 'Sterilization and supplies.', '2025-01-02'],
  ['contact-jenna-morales', 'Jenna Morales', 'jenna.morales@lakemail.example', '(773) 555-0132', '', 'Friends', 'Across the hall, 3A.', '2025-01-02'],
  ['contact-olga-petrenko', 'Olga Petrenko', 'olga.petrenko@lakemail.example', '(773) 555-0133', '', 'Friends', 'From the English class at Truman, years ago.', '2025-01-02'],
  ['contact-laila-hashimi', 'Laila Hashimi', 'laila.hashimi@prairiemail.example', '(773) 555-0134', '', 'Friends', 'Book club. Brings the best tea.', '2025-01-02'],
  ['contact-aziz-alimov', 'Aziz Alimov', 'aziz.alimov@prairiemail.example', '(773) 555-0135', '', 'Friends', "Sevara's husband.", '2025-01-02'],
  ['contact-nodira-tursunova', 'Nodira Tursunova', 'nodira.tursunova@lakemail.example', '(773) 555-0136', 'Central Asian Community Center', 'Friends', 'Runs the Navruz party.', '2025-01-02'],
  ['contact-daniel-kim', 'Daniel Kim', 'daniel.kim@lakemail.example', '(773) 555-0137', '', 'Friends', 'Book club, first Thursday of the month.', '2025-01-02'],
  ['contact-fatima-sheikh', 'Fatima Sheikh', 'fatima.sheikh@lakemail.example', '(773) 555-0138', '', 'Friends', 'Book club.', '2025-01-02'],
  ['contact-ruth-goldberg', 'Ruth Goldberg', 'ruth.goldberg@lakemail.example', '(773) 555-0139', '', 'Friends', 'Book club. Retired teacher.', '2025-01-02'],
  ['contact-megan-obrien', "Megan O'Brien", 'megan.obrien@prairiefitness.example', '(773) 555-0140', 'Prairie Fitness', 'Friends', 'Tuesday yoga.', '2025-01-02'],
  ['contact-shirin-akhmedova', 'Shirin Akhmedova', 'shirin.akhmedova@lakemail.example', '(773) 555-0141', '', 'Friends', 'Sevara\'s cousin. Sews.', '2025-01-02'],
  ['contact-yulia-boyko', 'Yulia Boyko', 'yulia.boyko@lakemail.example', '(773) 555-0142', '', 'Friends', 'Old flatmate. Now in Evanston.', '2025-01-02'],
  ['contact-grace-adeyemi', 'Grace Adeyemi', 'grace.adeyemi@lakemail.example', '(773) 555-0143', '', 'Friends', 'Hygiene school, class of 2014.', '2025-01-02'],
  ['contact-carmen-ruiz', 'Carmen Ruiz', 'carmen.ruiz@lakemail.example', '(773) 555-0144', '', 'Friends', 'Hygiene school. Works in Oak Park.', '2025-01-02'],
  ['contact-anna-weiss', 'Anna Weiss', 'anna.weiss@lakemail.example', '(773) 555-0145', '', 'Friends', 'Upstairs, 4B. Has a cat called Biscuit.', '2025-01-02'],
  ['contact-ridge-property', 'Ridge Property Management', 'tenants@ridgeproperty.example', '(773) 555-0150', 'Ridge Property Management', 'Home', 'Rent on the first. Repairs through the portal.', '2025-01-02'],
  ['contact-mark-doyle', 'Mark Doyle', 'mark.doyle@ridgeproperty.example', '(773) 555-0151', 'Ridge Property Management', 'Home', 'Property manager for the building.', '2025-01-02'],
  ['contact-luis-herrera', 'Luis Herrera', 'luis.herrera@ridgeproperty.example', '(773) 555-0152', 'Ridge Property Management', 'Home', 'Building super. Text first.', '2025-01-02'],
  ['contact-lakeshore-energy', 'Lakeshore Energy', 'billing@lakeshoreenergy.example', '(312) 555-0153', 'Lakeshore Energy', 'Home', 'Electricity. Autopay from the credit union.', '2025-01-02'],
  ['contact-ridgeline-fiber', 'Ridgeline Fiber', 'support@ridgelinefiber.example', '(312) 555-0154', 'Ridgeline Fiber', 'Home', 'Internet.', '2025-01-02'],
  ['contact-lark-mobile', 'Lark Mobile', 'help@larkmobile.example', '(312) 555-0155', 'Lark Mobile', 'Home', 'Phone plan, with the international add-on.', '2025-01-02'],
  ['contact-midwest-federal', 'Midwest Federal Credit Union', 'members@midwestfederal.example', '(312) 555-0156', 'Midwest Federal Credit Union', 'Money', 'Checking, savings and the card.', '2025-01-02'],
  ['contact-midway-mutual', 'Midway Mutual (Carla Jensen)', 'carla.jensen@midwaymutual.example', '(773) 555-0157', 'Midway Mutual Insurance', 'Money', 'Car and renters insurance.', '2025-01-02'],
  ['contact-kedzie-auto', 'Kedzie Auto Care', 'service@kedzieauto.example', '(773) 555-0158', 'Kedzie Auto Care', 'Car', 'Ask for Tom. Saturdays from 8.', '2025-01-02'],
  ['contact-tom-novak', 'Tom Novak', 'tom.novak@kedzieauto.example', '(773) 555-0159', 'Kedzie Auto Care', 'Car', 'Service manager.', '2025-01-02'],
  ['contact-corner-pharmacy', 'Corner Pharmacy on Western', 'refills@cornerpharmacy.example', '(773) 555-0163', 'Corner Pharmacy', 'Health', 'Refills by text.', '2025-01-02'],
  ['contact-susan-patel', 'Dr Susan Patel', 'office@patelfamilymedicine.example', '(773) 555-0164', 'Patel Family Medicine', 'Health', 'My doctor. Physical every spring.', '2025-01-02'],
  ['contact-northwest-eye', 'Northwest Eye Care', 'appointments@northwesteye.example', '(773) 555-0165', 'Northwest Eye Care', 'Health', 'Glasses. Check every two years.', '2025-01-02'],
  ['contact-ridge-library', 'Ridge Avenue Library', 'holds@ridgelibrary.example', '(773) 555-0166', 'Ridge Avenue Library', 'Chicago', 'Holds wait seven days.', '2025-01-02'],
  ['contact-prairie-fitness', 'Prairie Fitness', 'front@prairiefitness.example', '(773) 555-0167', 'Prairie Fitness', 'Chicago', 'Membership can be frozen. Ask at the desk.', '2025-01-02'],
  ['contact-lakeshore-hygiene', 'Lakeshore Dental Hygiene Society', 'courses@lakeshorehygiene.example', '(312) 555-0168', 'Lakeshore Dental Hygiene Society', 'Clinic', 'Courses and certificates.', '2025-01-02'],
  ['contact-licensing-portal', 'Prairie State Licensing Portal (help desk)', 'help@prairielicensing.example', '(312) 555-0169', 'Prairie State Licensing Portal', 'Clinic', 'Hygienist licence. Number on the certificate.', '2025-01-02'],
  ['contact-yusuf-ahmed', 'Yusuf Ahmed (taxes)', 'yusuf@ahmedtax.example', '(773) 555-0170', 'Ahmed Tax Services', 'Money', 'Does my taxes. Bring the W-2 by March.', '2025-01-02'],
  ['contact-community-center', 'Central Asian Community Center', 'hello@cacenter.example', '(773) 555-0171', 'Central Asian Community Center', 'Chicago', 'Navruz party in March. Uzbek school on Saturdays.', '2025-01-02'],
  ['contact-elena-alterations', "Elena's Alterations", 'elena@elenasalterations.example', '(773) 555-0172', '', 'Chicago', 'Hems in a week.', '2025-01-02'],
  ['contact-studio-nine', 'Studio Nine (hair)', 'book@studionine.example', '(773) 555-0173', 'Studio Nine', 'Chicago', 'Ask for Dana.', '2025-01-02'],
  ['contact-golden-crust', 'Golden Crust Bakery', 'orders@goldencrust.example', '(773) 555-0174', 'Golden Crust Bakery', 'Chicago', 'Non and samsa on Fridays. Order the day before.', '2025-01-02'],
  ['contact-sport-house', 'Sport House (online)', 'orders@sporthouse.example', '(312) 555-0175', 'Sport House', 'Chicago', 'Ships abroad.', '2025-07-16'],
  ['contact-registan-medical', 'Registan Medical Centre (neurology)', 'neurology@registanmedical.example', '+998 66 555 0115', 'Registan Medical Centre', 'Samarkand', 'Reception, 8 to 4.', '2025-08-15'],
  ['contact-shifo-pharmacy', 'Shifo Pharmacy', '', '+998 66 555 0116', 'Shifo Pharmacy', 'Samarkand', 'Corner of Bogishamol Street. Has the blood thinner.', '2025-09-22'],
  ['contact-anvar-taxi', 'Anvar (taxi)', '', '+998 90 555 0117', '', 'Samarkand', 'Clean car, careful driver. Good for Mama.', '2025-09-23'],
  ['contact-gul-florist', 'Gul Florist, Samarkand', 'orders@gulflorist.example', '+998 66 555 0118', 'Gul Florist', 'Samarkand', 'Delivers the same day.', '2025-03-01'],
  ['contact-kamila-nurmatova', 'Kamila Nurmatova', '', '+998 90 555 0119', '', 'Family', "Jasur's wife.", '2025-01-02'],
  ['contact-sardor-nurmatov', 'Sardor Nurmatov', '', '+998 90 555 0120', '', 'Family', "Jasur's brother. Wedding in October.", '2025-01-02'],
  ['contact-feruza-rashidova', 'Feruza Rashidova', 'feruza.rashidova@tashmail.example', '+998 71 555 0121', '', 'Family', "Papa's cousin. Tashkent.", '2025-01-02'],
  ['contact-dilshod-handyman', 'Dilshod (Mama\'s building)', '', '+998 90 555 0122', '', 'Samarkand', 'Fixes things. Water heater, locks.', '2025-01-02'],
  ['contact-zarina-mamas-friend', 'Zarina (Mama\'s friend)', '', '+998 66 555 0123', '', 'Samarkand', 'From Mama\'s old school. Visits on Thursdays.', '2025-01-02'],
  ['contact-sherzod-yuldashev', 'Sherzod Yuldashev', '', '+998 90 555 0124', '', 'Samarkand', 'Pharmacist at Shifo. Speaks English.', '2025-10-02'],
  ['contact-hotel-registan', 'Registan Guest House', 'stay@registanguesthouse.example', '+998 66 555 0125', 'Registan Guest House', 'Samarkand', 'Where Dilbar stays when the flat is full.', '2025-09-26'],
  ['contact-samarkand-medtech', 'MedTech Samarkand (equipment)', 'rent@medtechsamarkand.example', '+998 66 555 0126', 'MedTech Samarkand', 'Samarkand', 'Walking frame and the shower chair. Rental.', '2025-09-25'],
  ['contact-andrew-cho', 'Andrew Cho', 'andrew.cho@lakemail.example', '(773) 555-0176', '', 'Friends', 'Jenna\'s partner.', '2025-01-02'],
  ['contact-maria-santos', 'Maria Santos', 'maria.santos@lakemail.example', '(773) 555-0177', '', 'Friends', 'Yoga. Car pool on Tuesdays.', '2025-01-02'],
  ['contact-hiroshi-tanaka', 'Hiroshi Tanaka', 'hiroshi.tanaka@lakemail.example', '(773) 555-0178', '', 'Friends', 'Book club. Lends good books.', '2025-01-02'],
  ['contact-bilal-qureshi', 'Bilal Qureshi', 'bilal.qureshi@lakemail.example', '(773) 555-0179', '', 'Chicago', 'Mechanic friend of Aziz. Second opinions.', '2025-01-02'],
  ['contact-teacher-emily-ross', 'Emily Ross', 'emily.ross@lakemail.example', '(773) 555-0180', '', 'Friends', 'Used to teach the English class. Christmas card.', '2025-01-02'],
  ['contact-darnell-washington', 'Darnell Washington', 'darnell.washington@lakemail.example', '(773) 555-0181', '', 'Chicago', 'Dog walker on the block. Knows everyone.', '2025-01-02'],
  ['contact-patricia-lowe', 'Patricia Lowe', `patricia.lowe@${CLINIC.domain}`, '(773) 555-0182', CLINIC.name, 'Clinic', 'Billing, Thursdays.', '2025-01-02'],
  ['contact-janet-hughes', 'Janet Hughes', 'janet.hughes@lakeshorehygiene.example', '(312) 555-0183', 'Lakeshore Dental Hygiene Society', 'Clinic', 'Course coordinator.', '2025-01-02'],
  ['contact-marlon-james', 'Marlon James', 'marlon.james@lakemail.example', '(773) 555-0184', '', 'Chicago', 'Moved my sofa. Has a van.', '2025-01-02'],
  ['contact-ivana-novak', 'Ivana Novak', 'ivana.novak@lakemail.example', '(773) 555-0185', '', 'Friends', "Tom's wife. Met at the Christmas party.", '2025-01-02'],
  ['contact-lola-uzbek-school', 'Lola (Uzbek school)', 'lola.teacher@cacenter.example', '(773) 555-0186', 'Central Asian Community Center', 'Chicago', 'Teaches the children on Saturdays. Asks for volunteers.', '2025-01-02'],
  ['contact-otabek-rakhimov', 'Otabek Rakhimov', 'otabek.rakhimov@prairiemail.example', '(773) 555-0187', '', 'Chicago', 'Golden Crust. Sevara\'s brother-in-law.', '2025-01-02'],
  ['contact-sunita-iyer', 'Sunita Iyer', 'sunita.iyer@lakemail.example', '(773) 555-0188', '', 'Friends', "Priya's sister. Wedding henna.", '2025-01-02'],
  ['contact-dr-oleg-markov', 'Dr Oleg Markov', 'oleg.markov@northwesteye.example', '(773) 555-0189', 'Northwest Eye Care', 'Health', 'Optometrist.', '2025-01-02'],
  ['contact-west-ridge-post', 'Post office, Devon Avenue', '', '(773) 555-0190', '', 'Chicago', 'Hold mail form at the counter, up to 30 days.', '2025-01-02'],
  ['contact-city-sticker', 'City vehicle sticker (help line)', 'stickers@chicagoclerk.example', '(312) 555-0191', '', 'Car', 'Renew by 30 June.', '2025-01-02'],
  ['contact-alex-morgan', 'Alex Morgan', 'alex.morgan@lakemail.example', '(773) 555-0192', '', 'Friends', 'Book club. Leaves early.', '2025-01-02'],
  ['contact-gulya-tashkent', 'Gulya (Dilbar\'s friend)', '', '+998 71 555 0127', '', 'Family', 'Has the paint shop in Tashkent.', '2025-04-05'],
  ['contact-akmal-repair', 'Akmal (Tashkent builder)', '', '+998 71 555 0128', '', 'Family', "Doing Dilbar's second room.", '2025-04-12'],
];
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));
const contacts = [
  ...Object.values(P).filter((p) => p.key !== 'nilufar').map((p) => card(
    `contact-${p.id.replace(/^person-/, '')}`, p.display ? (p.display === 'Mama' ? `Mama (${p.name})` : p.display) : p.name, p.id,
    p.email ? [p.email] : [], [p.phone], p.organization, p.group ? [p.group] : [], p.note, p.since,
  )),
  ...OTHERS.map(([id, display, email, phone, organization, group, note, since]) => card(id, display, null, email ? [email] : [], [phone], organization, group ? [group] : [], note, since)),
];
contacts.sort((a, b) => (a.display_name.toLowerCase() < b.display_name.toLowerCase() ? -1 : 1));

module.exports = { P, OWNER, NILUFAR_ADDRESS, HOME_ADDRESS, AGENCY, HADLEY, CLINIC, THREADS, convId, convTitle, people, contacts };
