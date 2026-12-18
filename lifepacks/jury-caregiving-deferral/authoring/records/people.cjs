'use strict';
// People and addresses. All fictional; every domain ends in .example.
const P = {
  dani: { id: 'person-dani', name: 'Dani Kovač', email: 'dani.kovac@mailbox.example' },
  vesna: { id: 'person-vesna', name: 'Vesna Kovač', email: 'vesna.kovac@mailbox.example' },
  luka: { id: 'person-luka', name: 'Luka Kovač', email: 'luka.kovac@mailbox.example' },
  maya: { id: 'person-maya', name: 'Maya Okafor', email: 'maya.okafor@mailbox.example' },
  jonah: { id: 'person-jonah', name: 'Jonah Brandt', email: 'jonah.brandt@mailbox.example' },
  marcus: { id: 'person-marcus', name: 'Marcus Reyes', email: 'marcus.reyes@ashgrovepell.example' },
  helen: { id: 'person-helen', name: 'Helen Strand', email: 'helen.strand@ashgrovepell.example' },
  hr: { id: 'person-hr', name: 'Ashgrove & Pell People Team', email: 'people@ashgrovepell.example' },
  comms: { id: 'person-ap-comms', name: 'Ashgrove & Pell Internal Communications', email: 'news@ashgrovepell.example' },
  owen: { id: 'person-owen', name: 'Owen Pratt', email: 'owen.pratt@brightwaterfoods.example' },
  rita: { id: 'person-rita', name: 'Rita Okonkwo', email: 'rita.okonkwo@calderfreight.example' },
  jury: { id: 'person-jury-office', name: 'Harlow County Jury Office', email: 'jury.office@harlowcounty-courts.example' },
  parking: { id: 'person-parking', name: 'Harlow Municipal Court - Parking Adjudication', email: 'parking.appeals@harlow-municipal.example' },
  surgery: { id: 'person-hvmc-surgery', name: 'Harlow Valley Medical Center - Surgery Scheduling', email: 'surgery.scheduling@hvmc.example' },
  ferreira: { id: 'person-ferreira', name: 'Dr. Inês Ferreira', email: 'office.ferreira@hvmc.example' },
  linnea: { id: 'person-linnea', name: 'Linnea Hart', email: 'linnea.hart@mailbox.example' },
  tomas: { id: 'person-tomas', name: 'Tomás Lindgren', email: 'tomas@larkspurlane-apts.example' },
  dentist: { id: 'person-dentist', name: 'Riverside Dental', email: 'appointments@riversidedental.example' },
  forum: { id: 'person-forum', name: 'Mid-Atlantic Accounting Forum', email: 'registration@midatlanticforum.example' },
  creditunion: { id: 'person-creditunion', name: 'Harlow Community Credit Union', email: 'alerts@harlowccu.example' },
  power: { id: 'person-power', name: 'Harlow Power & Light', email: 'billing@harlowpower.example' },
  priya: { id: 'person-priya', name: 'Priya Natarajan', email: 'priya.n@mailbox.example' },
  bridal: { id: 'person-bridal', name: 'Juniper Bridal Studio', email: 'fittings@juniperbridal.example' },
  library: { id: 'person-library', name: 'Harlow Public Library', email: 'holds@harlowlibrary.example' },
  gym: { id: 'person-gym', name: 'Ironwood Fitness', email: 'members@ironwoodfit.example' },
  greta: { id: 'person-greta', name: 'Greta Vasquez', email: 'greta.vasquez@ashgrovepell.example' },
};

// The firm's all-staff list. Its weekly email reaches every employee and names no one (plan v4).
const ALL_STAFF = 'all-staff@ashgrovepell.example';

module.exports = { P, ALL_STAFF };
