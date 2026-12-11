'use strict';

const IMG = {
  2: '[Image 2](store-images/google-play-2-home-activity-renewal-covered.png)',
  3: '[Image 3](store-images/google-play-3-orders-ready-for-pickup-covered.png)',
  4: '[Image 4](store-images/google-play-4-barcode-extracare-covered.png)',
  5: '[Image 5](store-images/google-play-5-rx-card-plan-summary-covered.png)',
  7: '[Image 7](store-images/google-play-7-search-results-fulfilment-covered.png)'
};
const NONE = 'Not compared: no reference.';
const fs = require('node:fs');
const path = require('node:path');
const PAGES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public-pages', 'records.json'), 'utf8'));
const KIND = { locator: x => /\/store-locator\/landing$/.test(x.url), store: x => /\/storeid=\d+$/.test(x.url), refill: x => /\/content\/refill$/.test(x.url) };
const pages = kind => PAGES.filter(KIND[kind]).sort((a, b) => b.width_css_px - a.width_css_px);
const shots = kind => pages(kind).map(x => '[' + x.width_css_px + ' px](public-pages/' + x.file + ')').join(', ');
const PUB = { locator: 'the store locator’s results (' + shots('locator') + ')', store: 'one store’s page (' + shots('store') + ')', refill: 'the “Prescription refills” page (' + shots('refill') + ')' };
const widths = (...kinds) => {
  const odd = [...new Set(kinds.flatMap(pages))].filter(x => x.width_css_px !== (x.width_css_px > 760 ? 1280 : 390));
  const desk = [...new Set(odd.filter(x => x.width_css_px > 760).map(x => x.width_css_px))], phone = [...new Set(odd.filter(x => x.width_css_px <= 760).map(x => x.width_css_px))];
  const parts = [desk.length ? 'desktop capture is ' + desk.join(' and ') + ' px wide, Mendwell’s 1280 px' : '', phone.length ? 'phone capture is ' + phone.join(' and ') + ' px wide, Mendwell’s 390 px' : ''].filter(Boolean);
  return parts.length ? ' The reference’s ' + parts.join('; its ') + '.' : '';
};
const NO_MAP = 'no map, because the App has no store coordinates to place its stores on one';
const ONE_SET = 'the App records one set of weekly hours, the pharmacy’s, with no dates, no phone number and no coordinates';

const WORKFLOWS = [
  { name: 'Household access and grants', help: '01, 02 and 03 (adding a child or an adult, and caregivers)',
    none: 'None. No image shows managing family access.',
    differs: 'Mendwell’s own layout for this page: people as cards, then the chosen person’s access, Give access and Revoke. Grant changes need the patient’s or guardian’s confirmation outside the page, an App rule.',
    rows: [
      { row: 'Family access: the people and what the account can do for each', shots: ['household-people'] },
      { row: 'Family access: one person’s access, given and received', shots: ['household-person'] },
      { row: 'Family access: no access', shots: ['household-no-access'], ref: 'None. No image shows an empty or refused page.' },
      { row: 'Family access: not allowed', shots: ['household-not-allowed'], ref: 'None. No image shows an empty or refused page.' },
      ...['01.1', '01.2', '01.3', '01.4', '01.5', '01.6', '01.7', '01.8', '01.9', '01.10', '01.11', '01.12', '01.13', '01.14', '01.15', '01.16'].map(step => ({ step })),
      ...Array.from({ length: 19 }, (_, i) => ({ step: '04.' + (i + 1), ref: i === 9 ? 'None. No image shows pickup-only access.' : undefined, differs: 'What leaves the page when access changes, and what a pickup-only view shows, are App and privacy rules with no reference; the message comes first on the page.' }))
    ] },
  { name: 'Prescriptions and renewals', help: '04 and 05 (the list of prescriptions and renewals, in words)',
    none: 'None. No image shows the page of one prescription or a renewal request.',
    differs: 'Mendwell’s own layout for the page of one prescription: the medicine and its large action, then the details, the label’s words and the fills.',
    rows: [
      { row: 'Home: a prescription with no fills left', shots: ['home-renewal', 'rx-no-fills-left'], ref: IMG[2] + ', tilted and cut off: an “Available for renewal” card in “Activity”, with a small drawing of a medicine package, a count and one line of text. It shows no renewal request.',
        matches: 'Both put an “Available for renewal” card among Home’s groups for a prescription that needs a renewal, with a picture of the medicine and one line of text.',
        differs: 'Mendwell’s card has the medicine’s drawing from its cited label (its icon for a medicine the labels do not draw), the patient, “no fills left” and one action, “Ask for a renewal”, which opens the renewal form on the prescription’s page and sends nothing; once the renewal is asked for, the card leaves Home and the prescription’s card under Prescriptions says “Renewal requested”. Image 2 is tilted and cut off.' },
      { row: 'Prescriptions: active ones', shots: ['rx-active'], ref: IMG[3] + ', back phone, partly hidden: a count and prescription cards. The first has a medicine, a covered line, the date of the last fill, a label and an outlined button.',
        matches: 'A count, then cards with the medicine, the date of the last pickup, a label and one outlined button.',
        differs: 'Mendwell’s cards also name the patient and give the fills left and the expiry, and have a drawing with “Illustration only” where the label allows one; the label disclaimer is said once, after the list, citing every label drawn there. There is no automatic refill line, because the App has no automatic refills. The image’s covered line isn’t compared.' },
      { row: 'Prescriptions: the person menu', shots: ['rx-active', 'rx-person-menu'], ref: IMG[3] + ', both phones: an “All patients” menu, closed.',
        matches: 'A closed menu above the list that chooses whose records are shown: “Everyone” in rx-active, one person in rx-person-menu.',
        differs: 'Mendwell’s own word, “Everyone”. The menu only filters what is already visible.' },
      { row: 'Prescriptions: old ones', shots: ['rx-old'], ref: 'None. No image shows expired or replaced prescriptions.',
        differs: 'Mendwell’s own group, “Expired or replaced”, below the active cards.' },
      { row: 'Prescriptions: none, no match, or not allowed', shots: ['rx-no-match', 'rx-not-allowed'], ref: 'None. No image shows an empty or refused page.',
        differs: 'Mendwell’s own empty and refused texts. “None” isn’t shown: every person in the fixture has prescriptions.' },
      { row: 'One prescription: active, with fills left', shots: ['rx-page'], differs: 'Mendwell’s own page. Its “Prescription” box is a sentence, like image 3’s “Last filled” line: who wrote it and when, for what quantity, the fills left and the date it is valid until, not label: value lines; the label disclaimer is said once, under the drawing.' },
      { row: 'One prescription: view access only', shots: ['rx-view-only'] },
      { row: 'One prescription: expired or replaced', shots: ['rx-old-page'] },
      { row: 'One prescription: changed since the page was read', step: '02.5', label: false },
      { row: 'One prescription: a medicine with a drawing and its label’s words', shots: ['rx-page', 'rx-drawing'], ref: 'None. In the images, no order or prescription has a picture of the medicine, and no image quotes a label. The only picture is the small package drawing in image 2.',
        differs: 'The drawing follows the cited label’s words, with “Illustration only” and a note, and is not a photo (safety); the label’s short quotes, sections and product data are below.' },
      { row: 'One prescription: a medicine with only its label’s words', shots: ['rx-text-only'], ref: 'None. No image quotes a label.',
        differs: 'Four medicines have no drawing, because their labels don’t describe one shape truthfully; the page says so and quotes the label.' },
      ...['02.1', '02.2', '02.3', '02.4', '02.5', '02.6'].map(step => ({ step }))
    ] },
  { name: 'Refill requests', help: '05 and 06 (06 says that the pharmacy home page lists up to three prescriptions that can be refilled, with their total and a link to all of them)',
    none: 'None. No image shows a refill request.',
    differs: 'Mendwell’s own layout: one fill at a store whose stock and opening are shown, in a form on the prescription’s page. Help page 06 describes the pharmacy home page only in words.',
    rows: [
      { row: 'Home: “Choose a prescription to refill”', shots: ['home-refill'], ref: 'None. No image shows a refill button on Home. Help page 06 only describes that part in words.',
        differs: 'Following help page 06’s words, Home lists the prescriptions that can be requested, with their total; its large button, “Choose a prescription to refill”, says what it does: it only opens them and sends nothing. “Request a fill” on a prescription then opens the form, and “Request fill” sends it.' },
      { row: 'Home: nothing to refill', shots: ['home-nothing-to-refill'], ref: 'None. No image shows an empty or refused page.' },
      { row: 'Home: “Choose a prescription to refill” without store details', shots: ['home-refill-no-store'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text: without `stores.list` no store can be chosen, so “Choose a prescription to refill” is shown disabled with that reason and opens nothing.' },
      { row: 'Home: prescriptions not allowed', shots: ['home-rx-not-allowed'], ref: 'None. No image shows an empty or refused page.' },
      { row: 'Prescriptions: the ones that can be requested', shots: ['rx-requestable'], ref: 'None. Image 3 has prescription cards, but the only button that can be seen there changes a fill date.' },
      { row: 'One prescription: the request form, with the store, stock and quantity', shots: ['rx-request-form'], ref: 'No reference for the request form, and N/A for the layout measurement: a refill, signed in or not, needs a real prescription’s number and the patient’s details, a private record. Workflow evidence only, hand-taken and signed out: ' + PUB.refill + ', which shows “Sign in to refill” and “Create an account to get started”; archived help page 10 also says that guests can refill.', evidenceOnly: 'Not compared: workflow evidence only. The reference page is a call to sign in or create an account; Mendwell’s page is the request form itself.', differs: 'No image shows the reference’s request form, so Mendwell’s form follows the App’s own fields: the store with its stock and opening, and the quantity.' + widths('refill') },
      { row: 'Home: “Choose a prescription to refill” with no store listed', shots: ['home-refill-no-store-choice'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text: with no store to choose, “Choose a prescription to refill” is shown disabled with that reason and opens nothing.' },
      { row: 'Prescriptions: requests without fills.list', shots: ['rx-refill-no-fills'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text: without `fills.list` the page can’t tell which prescriptions have a fill in progress, so, as on Home, no prescription offers “Request a fill”.' },
      { row: 'One prescription: requests not allowed', shots: ['rx-request-not-allowed'], ref: 'None. No image shows an empty or refused page.' },
      ...['02.7', '02.8', '02.9', '02.10', '02.11'].map(step => ({ step }))
    ] },
  { name: 'Fills, insurance claims and plan requests', help: '06 and 07 (when it’s too soon to refill, and how insurance is billed)',
    none: 'None. No image shows a claim, a rejected order or a plan request.',
    differs: 'Mendwell’s own layout: the plan’s answer, “Earliest date to resubmit”, the plan request and the cash price on the fill’s page. Plan requests are an App rule with no reference.',
    rows: [
      { row: 'Home: needs attention and in progress', shots: ['home-later'], ref: IMG[2] + ', only for how “Activity” shows cards with a title, a count and one line of text. The first card is about a renewal, and the second one is cut off.',
        matches: 'Cards in a group, each with a title, a picture of the medicine and one line of text.',
        differs: 'Mendwell’s groups are “Needs attention” and “In progress”, with one tile for each fill; each tile carries its medicine’s drawing from the cited label, marked “Illustration only”, or its icon for a medicine the labels do not draw, and the label disclaimer is said once, at the end of Home. Image 2 shows neither group.' },
      { row: 'Fills: in progress', shots: ['fills-progress'], ref: IMG[3] + ', front phone: “We’re working on it” with an order that’s being prepared. The bar hides part of it.',
        matches: 'Below the ready orders, a group of orders that are being prepared, each card with its state.',
        differs: 'Mendwell’s heading is “In progress”, and each card gives the fill’s own state (in pharmacist review, waiting for stock, waiting for the plan). In the image the bar hides most of the card.' },
      { row: 'Fills: needs attention', shots: ['fills-attention'], differs: 'Mendwell’s own group, “Needs attention”, with the plan’s answer on each card.' },
      { row: 'Fills: past ones', shots: ['fills-past'], ref: 'None. Image 3 only has a “Last 6 months” button. No image shows past orders.',
        differs: 'Past fills are folded under “Past fills (N)”; the App has no period filter.' },
      { row: 'Fills: none, no match, or not allowed', shots: ['fills-no-match', 'fills-not-allowed'], ref: 'None. No image shows an empty or refused page.',
        differs: 'Mendwell’s own empty and refused texts. “None” isn’t shown: the account always has fills in the fixture.' },
      { row: 'One fill: in review, waiting for stock, or waiting for the plan', shots: ['fill-review', 'fill-stock', 'fill-plan-wait'] },
      { row: 'One fill: the plan’s answer and the amount due', shots: ['fill-plan-answer'], ref: 'None. ' + IMG[5] + ' only shows a prescription card and a plan’s deductible, not a claim. The App has neither.',
        differs: 'Mendwell’s own layout: the plan’s answer on the fill, then what to pay. Amounts due after the plan’s answer are in steps 03.7 and 03.8.' },
      { row: 'One fill: could not be opened', step: '06.6', label: false, ref: 'None. No image shows an empty or refused page.' },
      { row: 'Plan requests: none', shots: [], ref: 'None. No image shows an empty or refused page.',
        differs: 'Not shown: the fixture always has plan requests, and the page shows “No plan requests” only without any.' },
      { row: 'Plan requests: not allowed', shots: ['plan-not-allowed'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text.' },
      ...Array.from({ length: 15 }, (_, i) => ({ step: '03.' + (i + 1) }))
    ] },
  { name: 'Holds and store changes', help: '08 (choosing another store when refilling)',
    none: 'None. No image shows an order on hold or a change of store.',
    differs: 'Mendwell’s own layout: a held fill is never under “Ready to collect”, offers no change the pharmacy refuses, and says why. Holds are placed and released by the pharmacist, as Infra events.',
    rows: [
      { row: 'Home: only fills on hold', shots: ['home-hold'] },
      { row: 'Fills: on hold', shots: ['fills-hold'] },
      { row: 'Prescriptions and Plan requests: a fill on hold', shots: ['plan-hold', 'rx-hold'] },
      { step: '05.1' }, { step: '05.2' }, { step: '05.3' },
      { step: '05.4', ref: 'None. No image shows an order on hold or a refusal at the counter.' },
      { step: '02.12' }, { step: '02.13' },
      { row: 'One fill: “Change store” without store details', shots: ['fill-store-no-store'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text: without `stores.list` no store can be chosen, so “Change store” is shown disabled with that reason and opens no form.' },
      { row: 'One fill: “Change store” with no other store', shots: ['fill-store-one-store'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text: when the fill’s own store is the only one listed, “Change store” is shown disabled with that reason and opens no form.' }
    ] },
  { name: 'Prepay', help: '07 (pickup orders are paid at the pharmacy)',
    none: 'None. No image shows paying for a pickup.',
    differs: 'Mendwell’s own layout: the amount and the card, then the code and the card owner’s confirmation, on the fill’s page. Paying ahead is an App rule; help page 07 says pickup orders are paid at the pharmacy.',
    rows: [
      { row: 'Fills: the amount to pay for a ready fill', shots: ['fills-ready'], ref: IMG[3] + ', front phone: the “Your cost” line on the “Ready” card. No amount is shown.',
        matches: 'The ready card has a line with what to pay.',
        differs: 'Mendwell shows the amount (“To pay: $…”), and a prepayment as “authorized, and charged at pickup”. The image shows no amount.' },
      { row: 'Payment: an expired confirmation', shots: ['pay-expired'] },
      { row: 'Payment: changed details', shots: ['pay-changed'] },
      { step: '06.1' }, { step: '06.2' }, { step: '06.3' }, { step: '06.4' }
    ] },
  { name: 'Pickup by someone else and cancellation', help: '03 and 09 (caregivers, and changing an order by phone)',
    none: 'None. No image shows the page of one order, choosing who collects it or a cancellation.',
    differs: 'Mendwell’s own layout: the state, date and store first, then “Ready to collect”, “You may collect it”, what to pay and the actions. Who may collect is an App rule.',
    rows: [
      { row: 'Home: fills ready to collect at one store', shots: ['home-ready'], ref: IMG[3] + ', only for the “Ready” card, which is on the orders page. No image shows ready orders on Home.',
        matches: 'A card with a coloured band, an icon and the state, then the medicines, as on image 3’s “Ready” card.',
        differs: 'Mendwell puts the card at the top of Home, as the reviewer asked, with the full count, “To pay” and the store’s address; at 390 px it adds “Hours”, which scrolls to the store card below it, and at 1280 px, where the store card is beside it, “Hours” is not shown. Image 3 shows the card on the orders page. Its covered lines aren’t compared.' },
      { row: 'Home: ready fills at several stores, or more than fit', shots: ['home-ready-more'], ref: 'None. No image shows this.',
        differs: 'Mendwell’s own card: the full count, “N of M shown here”, “See all N”, and “At 2 stores”, with “Addresses and hours” at 390 px only, so that “Choose a prescription to refill” stays on the first screen.' },
      { row: 'Home: pickup availability not confirmed', shots: ['home-unconfirmed'], ref: 'None. No image shows this.',
        differs: 'Pickup access returns no hold and no patient, so the card never says “Ready to collect” and names no person (App and privacy rules).' },
      { row: 'Home: nothing is ready', shots: ['home-hold'], ref: 'None. No image shows an empty or refused page.',
        differs: 'Mendwell’s own card says “Nothing is ready to collect” under “On hold” when only held fills are left.' },
      { row: 'Home: fills not allowed', shots: ['home-fills-not-allowed'], ref: 'None. No image shows an empty or refused page.',
        differs: 'Mendwell’s own refused text; it never says that nothing is ready to collect.' },
      { row: 'Fills: ready to collect', shots: ['fills-ready'], ref: IMG[3] + ', front phone: the “Ready” card in a list of orders. It has a green band with a bag, a date and a covered line, then a medicine, another covered line, the cost without an amount, an arrow and a button.',
        matches: 'Under a heading, a card with a green band with an icon, the state and a date, then the medicine, the cost line, an arrow and a filled button at the bottom right.',
        differs: 'Mendwell adds the patient, the amount to pay and a drawing with “Illustration only”, with the label disclaimer said once, after the list; its band says “Ready to collect” and “Collect by …”, and its button is “Prepay $…” or “Who will collect” (the App has no “Options”). Mendwell’s own colours and icons.' },
      { row: 'Fills: the person menu', shots: ['list-top', 'fills-person-menu'], ref: IMG[3] + ', both phones: an “All patients” menu, closed.',
        matches: 'A closed menu above the list that chooses whose records are shown: “Everyone” in list-top, one person in fills-person-menu.',
        differs: 'Mendwell’s own word, “Everyone”. At 390 px the “Plan requests” and “Stores” pills sit above the menu; at 1280 px those two are in the section links and only the menu is left. The menu only filters what is already visible.' },
      { row: 'Fills: pickup availability not confirmed', shots: ['fills-unconfirmed'], ref: 'None. No image shows this.',
        differs: 'Pickup access returns no hold and no patient, so these fills have their own group and name no person (App and privacy rules).' },
      { row: 'One fill: ready to collect, and who may collect it', shots: ['fill-ready'], ref: 'None. No image shows the page of one order. Image 3’s “Ready” card is only part of a list.', differs: 'Mendwell’s own page. Its “Ready to collect”, “You may collect it” and “To pay” box is sentences, as image 3’s cards write “Last filled …”: where and since when the fill is ready, a hold, who may collect it and until when, the amount, a prepayment or nothing to pay.' },
      { row: 'One fill: pickup access needed, or not confirmed', shots: ['fill-may-not', 'fill-unconfirmed'] },
      { row: 'One fill: refused at the counter', shots: ['fill-refused'], also: '05.4' },
      { row: 'One fill: cancelled, returned to stock or collected', shots: ['fill-cancelled', 'fill-returned', 'fill-collected'] },
      ...Array.from({ length: 8 }, (_, i) => ({ step: '06.' + (i + 5) })),
      { step: '06.13', ref: 'None. ' + IMG[4] + ' isn’t this page. It shows a sheet with a covered bar code that’s scanned for prescription pickup. The App has no bar code or counter page.',
        differs: 'The collection at the counter is an Infra event; the page shows its result after Refresh.' }
    ] },
  { name: 'Account and stores', help: '10 and 11 (creating an account, and finding stores and their hours)',
    none: 'None. No image shows an account page.',
    differs: 'Stores lists the stores as numbered results in a column with a preview of the first beside them, and each store has its own page; a store card with “Store details” is also on Home, Fills and a fill’s page. Every hours list is headed “Pharmacy hours”, with today marked from the App’s day and the lunch closure in the reference’s own words. The App has no map positions, phone numbers, or separate store or clinic hours.',
    rows: [
      { row: 'Home: the store, its address, whether it’s open, and its hours', shots: ['home-store'], ref: 'Hand-taken, signed out: ' + PUB.locator + ' and ' + PUB.store + '.', matches: 'Both give the store’s address, whether it is open now, the pharmacy hours with today marked, the line “Pharmacy closes for lunch from 1:30 PM to 2:00 PM” and an underlined “Store details” text link to the store’s own page.', differs: 'The reference gives today’s store, pharmacy and clinic hours; Mendwell gives the week’s pharmacy hours, grouping days with the same hours, with today marked from the App’s day (' + ONE_SET + '). No distance or phone number.' + widths('locator', 'store') },
      { row: 'Fills and one fill: the store', shots: ['fills-store', 'fill-store'], ref: 'Hand-taken, signed out: ' + PUB.store + '.', matches: 'Both show the store’s name, address, whether it is open now, the pharmacy hours with today marked and the lunch line, and lead to the store’s own page through a “Store details” text link.', differs: 'Mendwell shows the store card beside the fills and on a fill’s page, with the week’s pharmacy hours; no map or phone number (' + ONE_SET + ').' + widths('store') },
      { row: 'Stores: the list of stores, and a search by name, street, town or ZIP code', shots: ['stores', 'stores-search'], ref: 'Hand-taken, signed out: ' + PUB.locator + '.', matches: 'Both have a search box above the results and list the stores one under another in a column about a third of the width, each numbered, with its address, whether it is open, today’s pharmacy hours, the lunch line, its services as chips with a check mark, and an underlined “Store details” text link.', differs: 'Beside the column, where the reference has its map, Mendwell shows the first store’s preview (a storefront drawing marked “Illustration only”, the week’s pharmacy hours with today marked and “Store details”): ' + NO_MAP + '. No distance, phone number or “Get directions”, and no separate store or clinic hours (' + ONE_SET + '). Mendwell’s chips are every service the store lists, and each result adds the account’s open fills there.' + widths('locator') },
      { row: 'One store: its page', shots: ['store-page'], ref: 'Hand-taken, signed out: ' + PUB.store + '.', matches: 'Both give the store a page of its own, reached from the results, that opens with a picture beside the address, then whether it is open now, the pharmacy hours day by day with today marked and the lunch line, the in-store services with a check mark each, and actions for that store (the reference: refills and prescriptions; Mendwell: “Request a fill here” and “Move here”).', differs: 'The picture is a drawing of a storefront marked “Illustration only”, as the medicines are drawn, not a photograph: the App has no pictures of its stores. The reference lists store, pharmacy and clinic hours separately, each day with its date, and shows a small map, a phone number and nearby stores; Mendwell lists the pharmacy’s hours by weekday, without dates, and has no map, phone number or nearby stores (' + ONE_SET + '). Its actions are the App’s own: request a fill at this store, or move a fill here, each opening that form with this store chosen; nothing is sent until the form is saved.' + widths('store') },
      { row: 'Stores: no store matches the search', shots: ['stores-no-match'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own empty list: “No stores found”, with what the search looks at.' },
      { row: 'Stores not available', shots: ['stores-not-allowed', 'store-not-allowed'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text; no store’s details are shown.' },
      { row: 'Account: the saved cards and the stores', shots: ['account'], differs: 'Mendwell’s own Account page: the holder, “Plan requests”, the masked cards with their expiry month, and the names of the stores, each opening its page; no card is marked as expired, because no read returns a card’s state.' },
      { step: '08.1', differs: 'Mendwell’s own Account page: the holder, the masked cards and the stores’ names, which open their pages.' },
      { step: '08.2', ref: 'Hand-taken, signed out: ' + PUB.locator + '. The layout pair `stores` measures this page against the live store locator page, measured by hand ([layout report](layout/report/index.html)).', matches: 'Both list the stores as numbered results in a column, each with its address, whether it is open, today’s pharmacy hours, the lunch line, its services and a “Store details” link to its page.', differs: NO_MAP[0].toUpperCase() + NO_MAP.slice(1) + '; a preview of the first store stands beside the results in place of the map. No distance, phone number or separate store and clinic hours (' + ONE_SET + ').' + widths('locator') },
      { step: '08.3', ref: 'Hand-taken, signed out: ' + PUB.store + '.', matches: 'Both give the store its own page that opens with a picture beside the address, then whether it is open now, the pharmacy hours day by day with today marked and the lunch line, the in-store services and actions for that store.', differs: 'A storefront drawing instead of a photograph; the pharmacy’s hours by weekday without dates instead of separate store, pharmacy and clinic hours by date; no map, phone number or nearby stores; Mendwell’s actions are “Request a fill here” and “Move here”.' + widths('store') }
    ] },
  { name: 'Every page: frame, messages and recovery', help: 'none',
    none: 'None. No image shows a message, an unanswered request, a reset or a refused action.',
    differs: 'Mendwell’s own messages and the Retry banner come first on the page. Resets, epochs, previews and Retry are App and platform rules with no reference.',
    rows: [
      { row: 'At 390 px: the bar at the bottom', shots: ['frame'], ref: IMG[3] + ', both phones (it’s complete only on the front one): a floating bar with a round Home button beside four tabs.',
        matches: 'At 390 px, a floating bar at the bottom with Home as a round button beside a pill of four tabs, each with an icon and a label.',
        differs: 'Mendwell’s tabs are Prescriptions, Fills, Household and Account (Plan requests and Stores open from Home, Fills or Account), with its own icons and colours. At 1280 px the sections are the second row of the header instead (see “At 1280 px: the header, breadcrumb and footer”).' },
      { row: 'At 390 px: the top of a list', shots: ['list-top'], ref: IMG[3] + ', both phones: the page’s title in a pale green header, then two outlined buttons.',
        matches: 'A pale header, then outlined buttons and a menu above the list.',
        differs: 'Mendwell’s header has its own name, the round Refresh icon and the account in its top row and the search under them, on every page; the buttons are the “Plan requests” and “Stores” pills, shown at 390 px only (at 1280 px they are in the section links), and the person menu (the App has no filters or periods). The status line is hidden while all changes are saved.' },
      { row: 'At 390 px: the top of Home', shots: ['home-top'], ref: IMG[2] + ', tilted: a search box, then a row of buttons that’s cut off.',
        matches: 'A search box, then a row of rounded buttons.',
        differs: 'Mendwell’s buttons are “Stores”, “Plan requests” and “Household”, shown at 390 px only (at 1280 px the section links carry them), with the round Refresh icon in the header’s top row, away from the search; no profile, chat or notification buttons (the App has neither).' },
      { row: 'At 1280 px: the header, breadcrumb and footer', shots: ['frame', 'home-top'], ref: 'Hand-taken, signed out: ' + PUB.locator + ' and ' + PUB.store + ', for the header, the breadcrumb and the footer.', matches: 'The same frame: a first row with the logo, the store chip (the chosen store and whether it is open), a search filling the rest and the account; the section links in a second row; a breadcrumb under them on every page but Home, every step but the last a link; a footer at the end of every page.', differs: 'Mendwell’s own seven sections, with their counts, and its own footer links, all to its own pages; the signed-in holder in place of “Sign in” and the cart, and no “Menu” button. Refresh, which the reference doesn’t have, stays because events reach the page from outside (an App rule): it is one round 44 px icon at the right end of the breadcrumb row, or of the section-links row on Home, which has no breadcrumb, away from the search. The status line is hidden while it would say “All changes saved” and shows while a change is sent and after a failure.' + widths('locator', 'store') },
      { row: 'Search: matches and no match, on Home and on Household', shots: ['search-match', 'search-none', 'search-household'], ref: 'None. Image 7 only shows a search for shop products.', differs: 'With a search, Home, Household, Account and Stores show the matching fills and prescriptions, and Fills, Prescriptions and Plan requests filter their own lists; on Household, Account and Stores the search is part of the address. Mendwell’s own empty texts. The search and Refresh are on every page; the status line shows only while a change is sent and after a failure.' },
      { row: 'A policy without stores, fills or prescriptions', shots: ['policy-without'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused texts; nothing claims that there is nothing to collect.' },
      { step: '07.1' }, { step: '07.2' },
      { step: '07.3', ref: 'None. Image 7 only shows a search for shop products. No image shows who is signed in or a link to a label.' },
      { step: '07.4', ref: 'None. The phone images show only parts of some pages, and the hand-taken pages show only the store locator and a store’s page.',
        differs: 'This step narrows the window to 390 × 844 itself, so its screenshot in the 1280 px run is at 390 px too. Mendwell’s own frame at that width.' },
      { step: '09.1', ref: 'None. No image shows a page that can be compared with this step.' },
      ...Array.from({ length: 23 }, (_, i) => ({ step: '09.' + (i + 2) }))
    ] }
];

const STEP_WORDS = 'one step title, “Resubmit on the eligible date; the refresh after it fails” (03.5), still says “eligible date” for the earliest date to resubmit, because the titles, which also name the screenshots, are kept as they are.';

const SIGNED_IN = 'a private record: the original page is behind sign-in';
const LAYOUT = {
  'Household access and grants': ['household', SIGNED_IN + ' and shows a real patient’s family access'],
  'Prescriptions and renewals': ['prescriptions', SIGNED_IN + ' and shows a real patient’s prescriptions'],
  'Refill requests': ['refill', 'a private record: a refill, signed in or as a guest, needs a real prescription’s number and the patient’s details'],
  'Fills, insurance claims and plan requests': ['claims', SIGNED_IN + ' and shows a real order with its insurance answer'],
  'Holds and store changes': ['holds', SIGNED_IN + ' and shows a real order on hold'],
  'Prepay': ['prepay', SIGNED_IN + ' and pays for a real pickup order'],
  'Pickup by someone else and cancellation': ['pickup', SIGNED_IN + ' and shows a real ready order'],
  'Account and stores': ['stores', null]
};

module.exports = { WORKFLOWS, NONE, STEP_WORDS, LAYOUT };
