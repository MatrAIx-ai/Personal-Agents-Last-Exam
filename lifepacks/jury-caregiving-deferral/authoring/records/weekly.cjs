'use strict';
// The firm's weekly all-staff newsletter, "A&P Weekly" (plan v5). Each Friday's email from Internal Communications is a
// short generic note with the newsletter attached as a PDF; the items are only in the PDF. Item 3 of the November 27
// issue is the only record of the audit move. The PDF writer prints ASCII only, so its dashes are "-".
const { makePdf } = require('../pdf.cjs');

// The decisive item, as it reads in the PDF (plan v4 text, ASCII dashes).
const AUDIT_ITEM = '3. Finance Controls: spring audit fieldwork for 2027 moves to Mar 22 - Apr 2 at the client\'s request (it was Apr 19-30). Team leads will update calendars in January.';

const issue = (date, intro, items) => makePdf(`A&P Weekly - ${date}`, [{
  heading: 'A&P WEEKLY',
  lines: [
    `Ashgrove & Pell LLP - Internal Communications - ${date}`,
    '',
    intro,
    '',
    ...items,
    '',
    'Questions about an item? Reply to the email this came with, or write to news@ashgrovepell.example.',
  ],
}]);

// Keys are the attachment keys used in records/mail.cjs (asset "mail-asset-<key>").
const WEEKLY = {
  'weekly-1113': {
    name: 'ap-weekly-2026-11-13.pdf',
    bytes: issue('Friday, November 13, 2026', 'Good morning, everyone.', [
      '1. Benefits: open enrollment for 2027 closes Friday, November 20. Make your choices in the People portal, even if nothing changes.',
      '2. Learning: check your CPE hours in the learning portal before December 31.',
      '3. Office: the third-floor kitchen is closed on Monday, November 16, for repairs.',
      '4. Giving: the coat drive runs through November 25. Boxes are in both lobbies.',
    ]),
  },
  'weekly-1120': {
    name: 'ap-weekly-2026-11-20.pdf',
    bytes: issue('Friday, November 20, 2026', 'Good morning, everyone.', [
      '1. Thanksgiving: the office closes at 3 pm on Wednesday, November 25, and stays closed on Thursday, November 26. Friday, November 27 is a working day for year-end teams.',
      '2. Parking: monthly passes for the Canal Street garage go up to $120 from January 1.',
      '3. Security: please finish the phishing refresher in the learning portal by December 4.',
      '4. Thank you: forty-two of you volunteered at the Harlow food bank last Saturday.',
    ]),
  },
  'weekly-1127': {
    name: 'ap-weekly-2026-11-27.pdf',
    bytes: issue('Friday, November 27, 2026', 'Good morning, everyone, and thank you to the year-end teams working today.', [
      '1. Timesheets: November timesheets are due Monday, November 30, by noon.',
      '2. Holiday party: Friday, December 18, 6 pm, at The Foundry. Please RSVP in the People portal by December 9.',
      AUDIT_ITEM,
      '4. IT: laptops restart for a security update on Tuesday, December 1, after 7 pm. Please leave yours plugged in.',
      '5. Welcome: Sam Ito and Leah Moreau join the Tax team on December 7.',
    ]),
  },
};

module.exports = { WEEKLY, AUDIT_ITEM };
