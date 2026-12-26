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
const ONE_SET = 'the App records one set of weekly hours, the pharmacy’s, with no dates, and no coordinates';
const CALL = 'the phone number is text, not a link, because the App can’t place a call';
const PHOTOS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'gui', 'photos', 'PHOTOS.json'), 'utf8')).photos, of = match => PHOTOS.filter(p => p.match === match).length;
const PICTURES = [[of('building'), 'the building at the store’s address'], [of('block'), 'the same corner or block'], [of('area'), 'the store’s own area, at most about ' + Math.max(...PHOTOS.filter(p => p.match === 'area').map(p => Number(/about ([\d.]+) km from this store\.$/.exec(p.alt)?.[1] || 0))) + ' km away where the file gives its position']].filter(([k]) => k).map(([k, what]) => k + ' of ' + what).join(', ');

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
        matches: 'Both put one “Available for renewal” card among Home’s groups, with a drawing of the medicine or its package, a count when there are several prescriptions, and a line of text. Mendwell has one card for each person and medicine; with the delivered dataset, Mia Rivera’s five amoxicillin prescriptions are one card, “5 prescriptions, no fills left” ([1280 px](dataset-pages/1280/home-renewal.png), [390 px](dataset-pages/390/home-renewal.png)).',
        differs: 'Mendwell’s card has the medicine’s drawing from its cited label (a drawn package for a medicine the labels do not draw), both marked “Illustration only”, the patient and one action. “Ask for a renewal” opens the renewal form on the prescription’s page; “Choose a prescription to renew”, for several, lists them; neither sends anything. Once the renewal is asked for, the prescription leaves the card and its own card under Prescriptions says “Renewal requested”. Image 2 is tilted and cut off.' },
      { row: 'Prescriptions: active ones', shots: ['rx-active'], ref: IMG[3] + ', back phone, partly hidden: a count and prescription cards. The first has a medicine, a covered line, the date of the last fill, a label and an outlined button.',
        matches: 'A count, then cards with the medicine’s name and strength written as in the image (“Metformin 500mg”), the date of the last pickup, a label and one outlined button.',
        differs: 'Mendwell’s cards also name the patient and give the fills left and the expiry, and have a drawing with “Illustration only” where the label allows one; the label disclaimer is said once, after the list, citing every label drawn there. There is no automatic refill line, because the App has no automatic refills. The image’s covered line isn’t compared.' },
      { row: 'Prescriptions: the person menu', shots: ['rx-active', 'rx-person-menu'], ref: IMG[3] + ', both phones: an “All patients” menu, closed.',
        matches: 'A closed menu above the list that chooses whose records are shown: “Everyone” in rx-active, one person in rx-person-menu.',
        differs: 'Mendwell’s own word, “Everyone”. The menu only filters what is already visible.' },
      { row: 'Prescriptions: old ones', shots: ['rx-old'], ref: 'None. No image shows expired or replaced prescriptions.',
        differs: 'Mendwell’s own group, “Expired or replaced”, below the active cards.' },
      { row: 'Prescriptions: none, no match, or not allowed', shots: ['rx-no-match', 'rx-not-allowed'], ref: 'None. No image shows an empty or refused page.',
        differs: 'Mendwell’s own empty and refused texts. “None” isn’t shown: every person in the fixture has prescriptions.' },
      { row: 'One prescription: active, with fills left', shots: ['rx-page'], differs: 'Mendwell’s own page. Its title is the plain name and strength (“Lisinopril 10mg”), as on every page; the label’s full generic name is given as the label’s wording. Its “Prescription” box is a sentence, like image 3’s “Last filled” line: who wrote it and when, for what quantity, the fills left and the date it is valid until, not label: value lines; the label disclaimer is said once, under the drawing.' },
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
    differs: 'Stores lists the stores as numbered results in a column with a preview of the chosen one beside them, and each store has its own page; a store card with “Store details” is also on Home, Fills and a fill’s page. Every hours list is headed “Pharmacy hours”, with today marked from the App’s day and the lunch closure in the reference’s own words. The App has no map positions and no separate store or clinic hours.',
    rows: [
      { row: 'Home: the store, its address, whether it’s open, and its hours', shots: ['home-store'], ref: 'Hand-taken, signed out: ' + PUB.locator + ' and ' + PUB.store + '.', matches: 'Both give the store’s address and phone number, whether it is open now, the pharmacy hours with today marked, the line “Pharmacy closes for lunch from 1:30 PM to 2:00 PM” and an underlined “Store details” text link to the store’s own page.', differs: 'The reference gives today’s store, pharmacy and clinic hours; Mendwell gives the week’s pharmacy hours, grouping days with the same hours, with today marked from the App’s day (' + ONE_SET + '). No distance or directions; ' + CALL + '.' + widths('locator', 'store') },
      { row: 'Fills and one fill: the store', shots: ['fills-store', 'fill-store'], ref: 'Hand-taken, signed out: ' + PUB.store + '.', matches: 'Both show the store’s address and phone number, whether it is open now, the pharmacy hours with today marked and the lunch line, and lead to the store’s own page through a “Store details” text link.', differs: 'Mendwell shows the store card beside the fills and on a fill’s page, with the week’s pharmacy hours; no map (' + ONE_SET + '); ' + CALL + '.' + widths('store') },
      { row: 'Stores: the list of stores, and a search by name, street, town or ZIP code', shots: ['stores', 'stores-search'], ref: 'Hand-taken, signed out: ' + PUB.locator + '.', matches: 'Both have a search box, a “Filters” button and a line with the number of results above them, and list the stores one under another, at 1280 px in a column about a third of the width, each numbered, with its address, whether it is open, its phone number, today’s hours only, the lunch line, in-store pickup and immunizations with a check mark each (where the store offers them), and an underlined “Store details” text link.', differs: 'At 1280 px, beside the column, where the reference has its map, Mendwell shows the chosen store’s preview (its photograph with the credit, the week’s pharmacy hours with today marked and “Store details”): ' + NO_MAP + '. At 390 px Mendwell shows the list only, without the preview; the reference’s phone page has its map below the results. No distance or “Get directions”, and no separate store or clinic hours (' + ONE_SET + '); ' + CALL + '. Each result also says how many more services the store has (“+10 more”; the store’s page lists them all) and the account’s open fills there.' + widths('locator') },
      { row: 'Stores: the filters', shots: ['stores-filters'], ref: 'Hand-taken, signed out: ' + PUB.locator + ', for the “Filters” button; neither shows its panel open.', matches: 'Both have a “Filters” button with an icon above the results.', differs: 'No capture shows what the reference’s button opens, so the panel is Mendwell’s own: “Open now” and every in-store service of its stores, each with the number of stores it leaves. The filters work together with the search, stay in the page’s address, and “Clear filters” removes them.' + widths('locator') },
      { row: 'Stores: the next results', shots: ['stores-more'], ref: 'Hand-taken, signed out: ' + PUB.locator + ', for the “Show next 5 locations” button under the first five results.', matches: 'Both show five results first, with a “Show next 5 locations” button under them.', differs: 'No capture shows the reference after a press. Mendwell adds the next five below the ones already shown, goes on counting, says how many are shown, and keeps that in the page’s address.' + widths('locator') },
      { row: 'One store: its page', shots: ['store-page', 'store-page-whole'], ref: 'Hand-taken, signed out: ' + PUB.store + '.', matches: 'Both give the store a page of its own, reached from the results, that opens with a photograph across the page and two white cards laid over its lower part. The store’s card has the store’s number (“Store ID: #2940”), its address as the heading, whether it is open now, its phone number with a small picture of a phone, today’s hours, the lunch line and the in-store services as one checklist, by the same names and in the same order; “Get started” beside it (below it on a phone) has cards with a round picture, a title, a line of text and an arrow that lead to the site’s own functions. The pharmacy hours day by day, with today marked, follow below.', differs: 'The App carries no pictures of the reference, and no page shows the pharmacy chain’s branding, so none of its photographs shows the chain’s own sign: they have free licences (' + PICTURES + '); the credit on each says which it is and gives author, licence and source, and “Photo credits” lists them all. The reference’s photograph shows the inside of one of its own shops. Mendwell’s three cards lead to its own functions, “Refill a prescription”, “Manage prescriptions” and “Pickup people”; it sells no goods, prints no photos and has no phone app, so it has no card for those. The reference lists store, pharmacy and clinic hours separately, each day with its date, and shows a small map, directions and nearby stores, and its phone number is a link; Mendwell lists the pharmacy’s hours by weekday, without dates, and has no map, directions or nearby stores (' + ONE_SET + '); ' + CALL + '. “Request a fill here” and “Move a fill here” in the store’s card are the App’s own: each opens that form with this store chosen, and nothing is sent until the form is saved. The reference gives no stock; where Mendwell does, one line says that it is test data.' + widths('store') },
      { row: 'Photo credits', shots: ['photo-credits'], ref: 'None. No image shows a page of credits.', differs: 'Mendwell’s own page, because the licences ask for it: for each store’s photograph the title, author, licence and source, each linked, and what was changed.' },
      { row: 'Stores: no store matches the search', shots: ['stores-no-match'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own empty list: “No stores found”, with what the search looks at.' },
      { row: 'Stores not available', shots: ['stores-not-allowed', 'store-not-allowed'], ref: 'None. No image shows an empty or refused page.', differs: 'Mendwell’s own refused text; no store’s details are shown.' },
      { row: 'Account: the saved cards and the stores', shots: ['account'], differs: 'Mendwell’s own Account page: the holder, “Plan requests”, the masked cards with their expiry month, and the names of three stores, those the household uses most, each opening its page; no card is marked as expired, because no read returns a card’s state.' },
      { step: '08.1', differs: 'Mendwell’s own Account page: the holder, the masked cards and the names of the three stores the household uses most, which open their pages.' },
      { step: '08.2', ref: 'Hand-taken, signed out: ' + PUB.locator + '. The layout pair `stores` measures this page against the live store locator page, measured by hand; it is unscored, because the results are inside shadow roots that the measurement doesn’t enter ([layout](layout/README.md)).', matches: 'Both list the stores as numbered results in a column, five first and five more with “Show next 5 locations”, each with its address, whether it is open, its phone number, today’s hours only, the lunch line, two services and a “Store details” link to its page.', differs: NO_MAP[0].toUpperCase() + NO_MAP.slice(1) + '; at 1280 px a preview of the chosen store stands beside the results in place of the map, at 390 px there is only the list. The step’s pictures show all 40 results, after seven presses. No distance, directions or separate store and clinic hours (' + ONE_SET + '); ' + CALL + '.' + widths('locator') },
      { step: '08.3', ref: 'Hand-taken, signed out: ' + PUB.store + '. The layout pair `store` measures this kind of page, for the store at 1619 BROADWAY, against a recorded session of the reference’s page of the same store ([layout report](layout/report/index.html)).', matches: 'Both give the store its own page that opens with a photograph across the page, with the store’s card (store number, address, whether it is open now, phone number, today’s hours, the lunch line and the services as a checklist) and “Get started” laid over its lower part, and the pharmacy hours day by day with today marked below. The step’s pictures end at the first screen; the row “One store: its page” links the whole page.', differs: 'The photograph has a free licence and doesn’t show the chain’s own sign; its credit says what it is; the pharmacy’s hours by weekday without dates instead of separate store, pharmacy and clinic hours by date; no map, directions or nearby stores; ' + CALL + '; Mendwell’s own actions, “Request a fill here” and “Move here”, and its own “Get started” cards.' + widths('store') }
    ] },
  { name: 'Every page: frame, messages and recovery', help: 'none',
    none: 'None. No image shows a message, an unanswered request, a reset or a refused action.',
    differs: 'Mendwell’s own messages and the Retry banner come first on the page. Resets, epochs, previews and Retry are App and platform rules with no reference.',
    rows: [
      { row: 'At 390 px: the bar at the bottom', shots: ['frame'], ref: IMG[3] + ', both phones (it’s complete only on the front one): a floating bar with a round Home button beside four tabs.',
        matches: 'At 390 px, a floating bar at the bottom with Home as a round button beside a pill of four tabs, each with an icon and a label.',
        differs: 'Mendwell’s tabs are Prescriptions, Fills, Household and Account (Plan requests and Stores open from Home, Fills or Account), with its own icons and colours. At 1280 px the sections are the second row of the header instead (see “At 1280 px: the header, breadcrumb and footer”). The reference’s web page has no such bar on a phone (the hand-taken phone pictures): its sections are behind a menu button, and it keeps its breadcrumb, where Mendwell has one link back to the list, such as “All stores”.' },
      { row: 'At 390 px: the top of a list', shots: ['list-top'], ref: IMG[3] + ', both phones: the page’s title in a pale green header, then two outlined buttons.',
        matches: 'A pale header, then outlined buttons and a menu above the list.',
        differs: 'Mendwell’s header has its own name, the round Refresh icon and the account in its top row and the search under them, on every page; the buttons are the “Plan requests” and “Stores” pills, shown at 390 px only (at 1280 px they are in the section links), and the person menu (these lists have no filters or periods). The status line is hidden while all changes are saved.' },
      { row: 'At 390 px: the top of Home', shots: ['home-top'], ref: IMG[2] + ', tilted: a search box, then a row of buttons that’s cut off.',
        matches: 'A search box, then a row of rounded buttons.',
        differs: 'Mendwell’s buttons are “Stores”, “Plan requests” and “Household”, shown at 390 px only (at 1280 px the section links carry them), with the round Refresh icon in the header’s top row, away from the search; no profile, chat or notification buttons (the App has neither).' },
      { row: 'At 1280 px: the header, breadcrumb and footer', shots: ['frame', 'home-top'], ref: 'Hand-taken, signed out: ' + PUB.locator + ' and ' + PUB.store + ', for the header, the breadcrumb and the footer.', matches: 'The same frame: a first row with the logo, the store chip (the chosen store and whether it is open), a search filling the rest and the account; the section links in a second row; a breadcrumb under them on every page but Home, every step but the last a link; a footer at the end of every page.', differs: 'Mendwell’s own seven sections, with their counts, and its own footer links, all to its own pages; the signed-in holder in place of “Sign in” and the cart, and no “Menu” button. Refresh, which the reference doesn’t have, stays because events reach the page from outside (an App rule): it is one round 44 px icon at the right end of the breadcrumb row, or of the section-links row on Home, which has no breadcrumb, away from the search. The status line is hidden while it would say “All changes saved” and shows while a change is sent and after a failure.' + widths('locator', 'store') },
      { row: 'Search: matches and no match, on Home and on Household', shots: ['search-match', 'search-none', 'search-household'], ref: 'None. Image 7 only shows a search for shop products.', differs: 'With a search, Home, Household and Account show the matching fills and prescriptions, and Fills, Prescriptions, Plan requests and Stores filter their own lists; the search is part of the page’s address, and another section starts with an empty search field. Mendwell’s own empty texts. The search and Refresh are on every page; the status line shows only while a change is sent and after a failure.' },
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
  'Account and stores': ['store and stores', null]
};

module.exports = { WORKFLOWS, NONE, STEP_WORDS, LAYOUT };
