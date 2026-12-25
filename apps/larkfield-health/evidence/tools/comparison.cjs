'use strict';

const IMG = {
  a1: ['App Store 1', 'app-store-1-cover-home-member-cards-covered.png'],
  a2: ['App Store 2', 'app-store-2-home-spending-rewards-covered.png'],
  a3: ['App Store 3', 'app-store-3-wallet-id-card-covered.png'],
  a4: ['App Store 4', 'app-store-4-benefits-list-covered.png'],
  a5: ['App Store 5', 'app-store-5-cost-summary-covered.png'],
  a7: ['App Store 7', 'app-store-7-rx-medications-menu-covered.png'],
  a8: ['App Store 8', 'app-store-8-claims-list-covered.png'],
  g9: ['Google Play 9', 'google-play-9-tablet-preventive-care-covered.png'],
  g10: ['Google Play 10', 'google-play-10-tablet-home-covered.png'],
  g11: ['Google Play 11', 'google-play-11-tablet-claim-overview-covered.png'],
  g13: ['Google Play 13', 'google-play-13-tablet-pharmacies-prescriptions-covered.png'],
  g15: ['Google Play 15', 'google-play-15-tablet-id-card-covered.png']
};
const img = k => '[' + IMG[k][0] + '](store-images/' + IMG[k][1] + ')';
const NONE = 'Not compared: no reference.';
const steps = (seq, from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ step: seq + '.' + (from + i) }));
const CLOCK = 'Larkfield’s claim and authorization reads say whether the appeal window has closed at Larkfield’s clock, so once the clock passes its end a Refresh or a reload closes the form and any preview and says that the time to appeal ended; when the clock passes the end after the page last read Larkfield, Larkfield’s refusal of a preview (Preview, or Confirm’s check, which previews again) closes the form with Larkfield’s answer and the window’s end.';

const WORKFLOWS = [
  { name: 'Home, member cards and Menu', help: null,
    none: 'None. No image shows this state.',
    differs: 'Larkfield’s own text for this state.',
    rows: [
      { row: 'Home', shots: ['home'], ref: img('g10') + ', a tablet: Home with the name and plan (covered) on a dark band, a white card over the band’s lower edge with a dark “Member Cards” tile and a pale “Claims” tile, two rows with icons, and a dark bar with five tabs; at 1280 px this tablet image is the basis for the single centred column, not a comparison at that viewport, because it is not 1280 px wide. ' + img('a1') + ', a phone tilted and cut off at the right, shows the dark “Member Cards” tile with only the edge of a second tile beside it, and the first two rows.',
        matches: 'A dark band at the top; a white card over the band’s lower edge with a dark Member cards tile and a pale Claims tile side by side; rows with an icon below them; a dark bar at the bottom with Home first and Menu last.',
        differs: 'The Member cards tile names the members, and the Claims tile counts every claim the account can see rather than those of the last 60 days, because no tool returns today’s date. Larkfield has no estimates, accounts or rewards, so its rows are “Questions from the plan” and “Plan details”. Its bar has three tabs, Home, Plan and Menu, where the image has five: Larkfield has no Find Care, because the approved proposal leaves out a provider directory and cost estimator, and no Rx, because it leaves out pharmacy claims. Where the image has icon buttons in the band’s top corner, Larkfield has one round Refresh button; it stays because the page receives no pushes, so approvals, decisions and clock changes made outside the page reach it only when it reads Larkfield again, and Refresh is also how a failed read is tried again. The image’s name and plan are covered, so they aren’t compared; Larkfield’s search box is on the band above this part (see the search row). Larkfield’s own name, colours and icons.' },
      { row: 'Home: requests and amounts remaining', shots: ['home-costs', 'home-family'], ref: img('a2') + ', tilted and cut off at the left: a plan spending box with “Deductible” and “Out-of-pocket max”, each with an amount (covered), the word “Remaining” and a bar.',
        matches: 'For each limit, its label on one line, “Deductible” and “Out-of-pocket max” as in the image, an amount with the word “remaining”, and a bar; the two bars of a box are level, as in the image (the image’s amounts are covered and not compared).',
        differs: 'Larkfield’s amount remaining is the limit less the amount used, two values its tools return, and never below $0.00; “remaining” is on its own line under the amount in every box, where the image has it beside the amount, so that no amount wraps on a phone; a smaller line below the bar gives the amount used of the limit (“$X used of $Y”), which the image doesn’t show. One box per visible member, and a family box only when the account may see every member enrolled that year (home-family). The Appeals and Prior authorizations tiles are Larkfield’s own. The image also has “Accounts” with a dependent care FSA, “Rewards”, and under the spending box “Spotlight” with cards, the first for virtual care. Larkfield has none of them: the approved proposal leaves out HSA and FSA, and no record of the App stands behind rewards or such offers.' },
      { row: 'Home: a search', shots: ['home-search'], ref: 'None. No image shows search results.',
        differs: 'Larkfield’s own results: the matching claims, prior authorizations and appeals, in groups.' },
      { row: 'Member cards', shots: ['cards'], ref: img('g15') + ', a tablet: a white page with a large dark card. ' + img('a3') + ' shows the same card tilted in front of a wallet.',
        matches: 'A white page with a large dark card: a mark at the top, a small heading “… card for” (the name below it is covered in the image), then labelled fields below it (the image’s values are covered).',
        differs: 'The image’s fields are the member ID, group, payer and pharmacy numbers, coverages and dependents. Larkfield issues no member number for the cards and records no group, payer, pharmacy or coverage fields, so its card has the relationship, plan and enrolled years instead, and the note below the cards says so; no wallet or dependents link. One card for each member the account may see. Larkfield’s own mark, colours and line drawing.' },
      { row: 'Menu', shots: ['menu'], ref: img('a7') + ' (phone) and ' + img('g13') + ' (tablet): pharmacy menus, a white card of plain rows, then cards of rows with an icon, a title and a line below it. No image shows the product’s own Menu.',
        matches: 'A card of plain rows, then a card of rows with an icon, a title and a line below it.',
        differs: 'The rows open Larkfield’s own pages (member cards, the plan, family access, claims, prior authorizations and appeals), not medicine pages.' }
    ] },
  { name: 'Claims and the plan’s questions', help: ['02', '03', '04', '05', '06'],
    none: 'None. No image shows the page of one claim, a question from the plan or an explanation of benefits.',
    differs: 'Larkfield’s own layout for one claim: the provider and person on the band with a large figure (the member cost, “Not processed yet” or the denied lines), then the totals with the provider’s specialty and address in one quiet line, the plan’s questions, the services, every explanation of benefits (in a wide window such as 1280 px, a table with one row per service line, the billed amount first, then a column per amount, and a Total row, with nothing under it that repeats the Total row; at 390 px its lines are stacked, followed by its totals) and the appeal window.',
    rows: [
      { row: 'Claims: the list', shots: ['claims', 'claims-waiting', 'claims-processed'], ref: img('a8') + ' (phone) and ' + img('g11') + ' (tablet).',
        matches: 'Back and the title on the dark band (claims-waiting); sideways tabs with the current one underlined; a count of claims shown with a filter at the right; cards on grey with a coloured status strip at the top, then lines in the places of the provider, the person and the date of service (covered in the image, so only their places are compared), and the labels for the amount billed and what the member owes (the image’s amounts are covered). On a phone the last tab is cut off at the edge, as in App Store 8.',
        differs: 'Larkfield’s tabs are statuses (All, Waiting for answers, In review, Processed), not kinds of claim. The search box above the tabs and the group headings move the first card lower. Before an explanation of benefits the card lists the billed lines; a card with a denied line says how many lines were denied first, with “Not allowed, whole claim” and “Member cost, paid lines only”. No “Pay Now” and no “Mark your share as paid” box: Larkfield records no payments; a claim waiting for answers has “Answer N questions” instead. No box above the list for paying claims from an HSA, with its balance (Google Play 11): the approved proposal leaves out HSA and FSA. No share button at the right of the title (Google Play 11): Larkfield hands out no file or message; a person is given access to claims on Family access. The count covers every visible claim, with no period, because no tool returns today’s date.' },
      { row: 'Claims: filtered to one member', shots: ['claims-member'], ref: img('a8') + ': a filter icon beside the count.',
        matches: 'A filter beside the count.',
        differs: 'Larkfield’s filter is a member menu that names the member chosen, and the address keeps it, so a reload, Back and Forward or a link return the filtered list; the image doesn’t show its filter open.' },
      { row: 'Claims: no match', shots: ['claims-no-match'], ref: 'None. No image shows an empty or refused page.',
        differs: 'Larkfield’s own empty text.' },
      { row: 'One claim, all lines paid', shots: ['claim-paid'] },
      { row: 'One claim, one of two lines denied', shots: ['claim-one-denied'] },
      { row: 'One claim, all lines denied', shots: ['claim-all-denied'] },
      { row: 'One claim waiting for answers', shots: ['claim-questions'] },
      { row: 'One claim in review', shots: ['claim-in-review'] },
      { row: 'One claim with two explanations of benefits', shots: ['claim-versions'] },
      { step: '01.1' }, { step: '01.3' }, { step: '02.1' }, { step: '03.1' }, { step: '03.2' },
      ...steps('05', 1, 8), ...steps('11', 1, 6)
    ] },
  { name: 'Other coverage', help: ['07', '08'],
    none: 'None. No image shows the plan’s question on other coverage.',
    differs: 'Larkfield’s own form on the claim or the plan year: one answer covers the member’s open questions for that year, through a preview and an approval.',
    rows: steps('12', 1, 7).map(x => x.step === '12.5' ? { ...x, differs: CLOCK } : x) },
  { name: 'Prior authorizations and expedite', help: ['09', '10'],
    none: 'None. No image shows a prior authorization; ' + img('a7') + ' and ' + img('g13') + ' only show a row “Rx prior authorization” in the pharmacy menu.',
    differs: 'Larkfield’s own list and page, in the style of its claims: a status strip, the service, person and provider, the requested or approved units and dates, the decision due, the provider’s specialty and address in one quiet line, for a drug its tier and requirements on the plan’s drug list, expedited review and the appeal form.',
    rows: [
      { row: 'Prior authorizations: the list', shots: ['pas'] },
      { row: 'One prior authorization, pending', shots: ['pa-pending'] },
      { row: 'One prior authorization, approved', shots: ['pa-approved'] },
      { row: 'One prior authorization, denied, with the appeal form', shots: ['pa-denied'] },
      { row: 'One prior authorization for a drug on the plan’s drug list', shots: ['pa-drug'] },
      { row: 'One prior authorization that has ended', shots: ['pa-expired'] },
      ...steps('07', 1, 6)
    ] },
  { name: 'Appeals with statement and withdraw', help: ['11', '12'],
    none: 'None. No image shows an appeal.',
    differs: 'Larkfield’s own list and page, in the style of its claims: a status strip, what was appealed, the decision due, the statements, the plan’s requests, the outcome, a statement form and the withdrawal. ' + CLOCK,
    rows: [
      { row: 'Appeals: the list', shots: ['appeals'] },
      { row: 'One appeal, under review', shots: ['appeal-open'] },
      { row: 'One appeal, upheld', shots: ['appeal-upheld'] },
      { row: 'One appeal, overturned', shots: ['appeal-overturned'] },
      ...steps('08', 1, 11)
    ] },
  { name: 'Plan & costs', help: ['13', '14'],
    none: 'None. No image shows a plan’s amounts for a whole year.',
    differs: 'Larkfield’s own page: the year switch, the amounts remaining and used per member and for the family, the copays and the plan’s benefits.',
    rows: [
      { row: 'Plan & costs: one plan year', shots: ['plan-2026', 'plan-2027'], ref: img('a5') + ': a dark band with a two-way switch (“In-Network”, “Out-of-Network”). ' + img('a2') + ': a label, an amount (covered) and a bar for each limit.',
        matches: 'A switch between choices on the dark band; for each limit, its label on one line, “Deductible” and “Out-of-pocket max” as in App Store 2, an amount with the word “remaining”, and a bar; the two bars of a box are level (the images’ estimate and amounts are covered and not compared).',
        differs: 'The switch chooses a plan year, not a network, because Larkfield has no estimates: the approved proposal leaves out a cost estimator. The amount remaining is the limit less the amount used, never below $0.00, with “remaining” on its own line under it in every box, where App Store 2 has it beside the amount, and a smaller line below the bar giving the amount used of the limit, which the image doesn’t show; one box per visible member, and a sentence when family totals are hidden.' },
      { row: 'Plan & costs: family totals', shots: ['plan-family'], ref: img('g10') + ': at the foot of Home, the top of a box headed “Family Plan Spending”, cut off below its heading; the image shows no member’s own amounts.',
        matches: 'A box of its own for the family’s spending, with a heading (the image cuts the box off below its heading, so only the heading and the box are compared).',
        differs: 'On Plan & costs the family box follows one box per visible member, and it is shown only when the account may see every member enrolled that year; amounts remaining, with the amounts used below the bars.' },
      { row: 'Plan & costs: copays', shots: ['plan-copays'], ref: img('g9') + ': cards for preventive care, each with a title and a pale lower part holding “YOU PAY” and an amount (covered). ' + img('a4') + ': the product’s Benefits page, white cards of rows: Medical, with “See plan spending” and five rows from “Preventive care” to “Physical Therapies”, Mental Health with four rows, and Vision, cut off by the bar.',
        matches: 'Boxes with a title and a pale lower part holding a small label (the image’s amounts are covered).',
        differs: '“Copay” instead of “You pay”, one box per category of Larkfield’s plan, with no description or chevron. Larkfield has no Benefits page with a row for each kind of care (App Store 4): what its plan covers stands on this page, the copays here and the deductible, coinsurance and prior authorizations in the card below them, and it holds no terms for mental health or vision care.' },
      { row: 'Plan & costs: not allowed', shots: ['plan-not-allowed'], ref: 'None. No image shows an empty or refused page.', differs: 'Larkfield’s own refusal text.' },
      { step: '04.1' }
    ] },
  { name: 'Family access and grants', help: ['01'],
    none: 'None. No image shows family access.',
    differs: 'Larkfield’s own page in the style of its Menu: the members the account may see, the grants on each member’s records with Change and Remove access, and Give access; every change needs the grantor’s approval outside the page. A person named in a grant whose records this account may not see is shown as “Another person”, with the date access was given, because Larkfield’s member read lists only the members the account may see, so the page has no name for them; Give access reaches such a person through the sharing reference they find under “Your sharing reference” on their own Family access page; a child’s own account shows none, so a guardian’s page shows each child’s under “Children’s sharing references”. A person of the run who is not a member of the plan has no Larkfield account, so no page shows their reference; once their reference (their person ID from the run’s identity binding) is known, it can be entered under Someone else like any other, and Family access then shows the grant with them as “Another person”. A grant’s line, preview and receipt describe the grant itself; the removal preview also says what Larkfield then leaves the person (no access to an adult’s records; access as a guardian, or only if they are one, for a child’s), and the receipt says “Removed this grant”, with the guardian sentence on a child’s records, so it stays true if another grant gives them access again; neither says that they lost access Larkfield still gives them. A child’s own account given access sees “You” for the grant that names the child and for the approvals Larkfield needs from the child.',
    rows: [
      { row: 'Family access: the members', shots: ['family'] },
      { row: 'Family access: the grants on Jordan’s records', shots: ['family-grants'] },
      { row: 'Family access: Give access', shots: ['family-give'] },
      { row: 'Family access: changing access not allowed', shots: ['family-blocked'] },
      ...steps('06', 1, 13), ...steps('09', 1, 19).map(x => ({ ...x, differs: 'What leaves the page when access ends or is reduced is a privacy rule of the App, with no reference; messages come first on the page.' }))
    ] },
  { name: 'Every page: frame, messages, routes and recovery', help: null,
    none: 'None. No image shows a message, a refusal, an empty page or a reset.',
    differs: 'Larkfield’s own messages, above the page they concern, and its refusal and empty texts.',
    rows: [
      { row: 'The frame', shots: ['menu', 'claims-waiting'], ref: img('a4') + ' and ' + img('a7') + ': phone pages with a dark band and title, white cards on grey and a dark bar with five tabs.',
        matches: 'A dark band with the page’s title, white cards on a grey page, and a dark bar at the bottom with tabs, each an icon over a label, the current one marked.',
        differs: 'Larkfield’s bar has three tabs, Home, Plan and Menu, where the images have five; at 1280 px the column is centred, the bar spans the window and names the signed-in person at its left. Larkfield’s own colours and icons.' },
      { row: 'An address that names no visible record', shots: ['route-missing'] },
      { row: 'Claims not allowed by the policy', shots: ['claims-not-allowed', 'home-not-allowed'] },
      { step: '01.2' }, ...steps('10', 1, 9), { step: '13.1' }, ...steps('14', 1, 7)
    ] }
];

const STEP_WORDS = 'a step’s action and expected result are copied from `tests/web.browser.cjs`; its observed result is the recorder’s.';

module.exports = { WORKFLOWS, IMG, NONE, STEP_WORDS };
