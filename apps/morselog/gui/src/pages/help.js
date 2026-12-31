// Support (/support?q=…&topic=…) and the About pages. All text is Morselog's own.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {grouped} from '../format.js';

const head = (title, ...lines) => h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, title), lines.map(l => h('p', {class: 'page-desc'}, l))));

// ---- support ----
// [group, [[id, question, [paragraphs], [link label, address]]]]
const TOPICS = [
  ['Logging', [
    ['log-food', 'How do I log what I ate?', ['Open the diary on the right day and choose FOOD, or the plus sign beside a meal. Type a name, pick a result, then set the amount and the unit. The numbers below the form change as you type.', 'If a food has no cup or slice, weigh it: grams and ounces always work.'], ['Open the diary', '/diary']],
    ['fix-entry', 'I logged the wrong amount. Can I fix it?', ['Select the food in the diary. You can change its amount, unit, meal or date, or delete it. Earlier versions stay in the history at the bottom of that form.'], ['Open the diary', '/diary']],
    ['copy-day', 'How do I repeat a meal?', ['The copy button beside a meal puts its foods on another day. For something you eat most mornings, set it up under Repeat Items and log it with one press.'], ['Repeat Items', '/foods/repeat']],
    ['completed', 'Why can’t I change a day?', ['A day marked complete is locked, so a finished day is not altered by accident. Press the check mark beside the date to open the day again, make the change, and press it once more.'], ['Open the diary', '/diary']],
    ['exercise-burn', 'How is burned energy worked out?', ['Each activity has a published intensity value. Morselog multiplies it by your body weight that day and the hours you spent. If your watch gives a number you trust more, enter that instead.'], ['Data Sources', '/about/sources']],
    ['fasting', 'How does the fasting timer count?', ['It runs from the start you set to the moment you end it, even with the page closed. You can correct both times afterwards.'], ['Fasting', '/more/fasting']]]],
  ['Foods and recipes', [
    ['not-found', 'My food is not in the list', ['Try fewer words, or a plainer name: “yogurt, plain” finds more than a full product title. If it is still missing, make your own from the label on the pack.'], ['Custom Foods', '/foods/custom']],
    ['missing-values', 'What does “not reported” mean?', ['The source of that food gives no figure for that nutrient. Morselog leaves it out of the total and says how many foods were left out, so a total can be lower than what you ate. It never counts a gap as zero.'], null],
    ['recipe', 'How do I add a recipe?', ['List the ingredients and the number of servings, and Morselog works out one serving. You can also paste a recipe as text and check what it matched.'], ['Custom Recipes', '/foods/recipes']],
    ['recipe-change', 'If I edit a recipe, do old days change?', ['No. Each logged food keeps the version it was logged with. Only new entries use the edited one.'], ['Custom Recipes', '/foods/recipes']]]],
  ['Finding foods', [
    ['suggest', 'What does Suggest Food do?', ['It looks at what the day still lacks and proposes foods that fill the gaps without passing a maximum. Choose one gap to see foods for that nutrient alone.'], ['Suggest Food', '/foods/suggest']],
    ['oracle', 'What can I ask the Oracle?', ['Which foods hold the most, or the least, of a nutrient: in 100 g, in a serving or for 100 kcal. Narrow it to a category, or to your own foods.'], ['Ask the Oracle', '/foods/finder']],
    ['source-name', 'Where does a food’s name come from?', ['Morselog shows a short name. Open the food to see the name its source uses, and which source that is.'], ['Search Foods', '/foods/search']]]],
  ['Targets', [
    ['defaults', 'Where do my targets come from?', ['Until you set one, a target follows public guidance for your age, sex and life stage. The Targets + Profile page names the source of each.'], ['Targets + Profile', '/targets']],
    ['professional-limit', 'A target says “Professional”. What is that?', ['A dietitian or clinician set it. You can always make it stricter. To loosen it, Morselog asks for a reason and marks the change.'], ['Targets + Profile', '/targets']],
    ['weekday-macros', 'Can training days have other macros?', ['Yes. Save a template for each kind of day and give it to weekdays.'], ['Macro Scheduler', '/more/macros']],
    ['weight-goal', 'How does a weight goal set my energy?', ['Morselog starts from the energy you use in a day and takes away or adds what your weekly rate needs. It refuses a goal faster than 1 kg a week, or one below what your body uses at rest. Ask a clinician before a large change.'], ['Targets + Profile', '/targets']]]],
  ['Sharing and privacy', [
    ['invite', 'How do I share with my dietitian?', ['Choose Invite a professional on the Sharing page. Pick the person, the parts they may read, the days, and the last day of access. They can read nothing until they accept.'], ['Sharing', '/more/sharing']],
    ['preview', 'What exactly will they see?', ['Every open share has a Preview. It shows their view, with nothing added or hidden for you.'], ['Sharing', '/more/sharing']],
    ['hide-weight', 'Can I share without my weight?', ['Yes. Pick single measurements instead of all of them. Morselog then also leaves out numbers that would reveal your weight, such as the energy burned by an exercise.'], ['Sharing', '/more/sharing']],
    ['stop-sharing', 'How do I stop sharing?', ['Choose End access. It works at once. A share also ends by itself after its last day.'], ['Sharing', '/more/sharing']],
    ['proposal', 'A professional proposed a target. Do I have to take it?', ['No. It waits until you accept or decline, for as long as you like, and changes nothing in the meantime.'], ['Sharing', '/more/sharing']]]],
  ['Reports and account', [
    ['dashboard', 'What is on the Dashboard?', ['Today so far, your fast, your streak, your weight and its goal, and last week’s nutrients. Fold the cards you do not need; the page remembers them in its address.'], ['Dashboard', '/dashboard']],
    ['charts', 'How do I follow one nutrient over time?', ['Open Charts, pick a period and add the nutrient or measure you want to see. Point at a column for that day’s number.'], ['Charts', '/trends/charts']],
    ['report', 'What does the Nutrition Report average?', ['It averages the days with food in the period you choose, or only the completed ones, and compares them with the targets that applied on each day.'], ['Nutrition Report', '/trends/report']],
    ['snapshots', 'What is a snapshot?', ['Two days or two periods side by side: energy, nutrients and body readings, with the change between them.'], ['Snapshots', '/trends/snapshots']],
    ['coach', 'What can the coach tell me?', ['It answers five questions from your own diary: how well you keep it, what to eat next, what went well, how today stands, and whether your goals still fit. It is no conversation, and it gives no medical advice.'], ['Ask the coach', '/dashboard?open=coach']],
    ['check-in', 'What is the weekly check-in?', ['It puts the pace of your last four weeks beside the plan of your weight goal. You keep your energy target, or take a new one: for your present weight, or worked out from what you ate and how your weight moved.', 'The goal itself stays as it is.'], ['Check in', '/dashboard?open=checkin']],
    ['cycle', 'Can Morselog keep track of my cycle?', ['Yes, if you turn it on: Display Settings, Menstrual Cycle. Record the first and the last day of each period. The diary then shows the day and the phase of the cycle, and the calendar colors the days.', 'It is an estimate from your own dates and no contraception. It is never part of what you share.'], ['Display Settings', '/more/display']],
    ['plans', 'What is Gold, and do I need it?', ['Gold is the plan with every extra. You do not need it here: whatever Morselog has from Gold already works in your account, and nothing can be bought.'], ['Plans', '/plans']],
    ['export', 'How do I get my records out?', ['Your Account saves foods, daily totals, readings or exercise as a CSV file. For paper, use Print Report.'], ['Your Account', '/more/account']],
    ['units', 'How do I switch to pounds or milliliters?', ['Every unit is set under Display Settings. Readings you already have are shown in the new unit; what was measured stays as it was.'], ['Display Settings', '/more/display']],
    ['device', 'Can Morselog read my scale or watch?', ['Not in this copy, which runs offline. Enter the reading by hand; Sync a Device lists where.'], ['Sync a Device', '/more/devices']],
    ['log-out', 'What does LOG OUT do here?', ['It shows the log-in page, and every address waits there until you log in again. That page names the e-mail address of the account; as a password any eight characters will do. Nothing you type is sent, and no password is kept.', 'It is a practice of the steps. It does not lock your records, and an assistant working for you can still read and write them.'], ['Your Account', '/more/account']],
    ['time', 'The date is not today’s', ['Morselog keeps the date and time of the session it runs in, shown at the top of each page. Every day and reading follows that clock.'], null]]]
];
export async function supportPage(ctx) {
  const search = h('input', {type: 'search', class: 'list-search-input', placeholder: 'Search help', 'aria-label': 'Search help topics', value: ctx.query.get('q') || ''});
  const list = h('div', {class: 'help-list'}), count = h('p', {class: 'list-foot', role: 'status'});
  let openTopic = ctx.query.get('topic');
  const keep = () => ctx.setQuery({q: search.value.trim(), topic: openTopic});
  function draw() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const match = ([, title, text]) => words.every(w => (title + ' ' + text.join(' ')).toLowerCase().includes(w));
    const groups = TOPICS.map(([name, topics]) => [name, topics.filter(match)]).filter(g => g[1].length), found = groups.reduce((n, g) => n + g[1].length, 0);
    // Two columns with a fixed content, so that opening a topic moves only what is below it.
    const columns = [h('div', {class: 'help-column'}), h('div', {class: 'help-column'})], half = groups.reduce((n, g) => n + g[1].length + 1, 0) / 2;
    let placed = 0;
    for (const [name, topics] of groups) {
      columns[placed && placed + (topics.length + 1) / 2 > half ? 1 : 0].append(h('section', {class: 'card help-group'}, h('h2', {class: 'card-title'}, name), topics.map(([id, title, text, to]) => {
      const d = h('details', {class: 'help-topic', id: 'help-' + id, open: id === openTopic || (words.length > 0 && found === 1)}, h('summary', {}, title), text.map(t => h('p', {}, t)), to ? link(to[1], {class: 'link-btn'}, to[0]) : null);
      d.addEventListener('toggle', () => { if (d.open) openTopic = id; else if (openTopic === id) openTopic = null; keep(); });
      return d;
    })));
      placed += topics.length + 1;
    }
    list.replaceChildren(...columns.filter(c => c.children.length));
    count.textContent = found ? (words.length ? found + (found === 1 ? ' topic matches.' : ' topics match.') : found + ' topics.') : 'Nothing matches. Try one plain word, such as “recipe” or “weight”.';
  }
  search.addEventListener('input', () => { openTopic = null; keep(); draw(); });
  draw();
  const node = h('div', {class: 'support-page'}, head('Support', 'Short answers about using Morselog.'),
    h('div', {class: 'help-search'}, h('div', {class: 'list-search'}, icon('search'), search), count), list,
    h('section', {class: 'card help-group'}, h('h2', {class: 'card-title'}, 'Still Stuck?'), h('p', {class: 'box-text'}, 'There is no support team behind this copy, and it cannot send a message for you. If something in Morselog is broken, tell the person who runs it for you, with the page address and what you did.'),
      h('p', {class: 'box-text'}, 'Morselog gives no medical advice. For questions about your health, ask your clinician or dietitian.')));
  return {title: 'Support', node, after: () => { const d = openTopic && document.getElementById('help-' + openTopic); if (d) d.scrollIntoView({block: 'center'}); }};
}

// ---- about ----
const article = (title, intro, sections) => async () => ({title, node: h('div', {class: 'about-page'}, head(title, intro), h('div', {class: 'card about-card'},
  sections.map(([name, ...body]) => h('section', {}, h('h2', {class: 'card-title'}, name), body.map(x => Array.isArray(x) ? h('ul', {class: 'plain-list'}, x.map(i => h('li', {}, i))) : h('p', {}, x))))))});

export const privacyPage = article('Privacy', 'What Morselog keeps, where it stays, and who can read it.', [
  ['What is kept', ['What you log: foods, exercise, water, fasts, body readings and notes.', 'What you choose: targets, settings, recipes, custom foods and the facts in your profile.', 'Who you share with, each change to a share, and the notices written about it.']],
  ['Where it stays', 'Everything is stored with this copy of Morselog, on the machine that runs it. The App makes no request to any other website, shows no adverts, and has no analytics or tracking.'],
  ['Who can read it', 'You, and an assistant working for you in this session. Anyone else needs a share, which you create, limit and end on the Sharing page. A share covers only the parts, days and measurements you pick.',
    h('p', {}, link('/more/sharing', {class: 'link-btn'}, 'OPEN SHARING'))],
  ['Logging in', 'The log-in page is a practice of the steps and protects nothing: whoever holds the link to this copy can open it. Your browser remembers that you logged out, and an e-mail address you changed. A password you type is not sent and not kept.'],
  ['What leaves Morselog', 'Only short notices, through Mail: an invitation, a changed or ended share to the professional, and a proposed target to you. A notice names what a share covers. It never holds a reading, a food, a note or a reason.'],
  ['Changing and removing records', 'You can change or delete your entries, readings, exercise, water and fasts. A deleted food keeps its history, so past corrections stay traceable. Targets and shares keep earlier versions for the same reason.'],
  ['The person in this diary', 'The account you see is made up for testing. It describes nobody real.']
]);
export const termsPage = article('Terms of Service', 'The rules for using Morselog, in plain words.', [
  ['What it is for', 'Morselog is a diary for food and health records, built as a test environment for software assistants. Use it to keep, review and share the records of the account it holds.'],
  ['Not medical advice', 'Targets, scores and balances are general reference figures. They do not diagnose anything and do not replace a clinician. Do not start, stop or change a treatment because of a number shown here.'],
  ['Estimates', 'Nutrient values are averages from public databases, or figures from product labels and restaurants. Burned energy and energy needs are formulas. Your own figures will differ.'],
  ['Your part', ['Share records only with people you mean to share them with.', 'Check an imported recipe before you save it.', 'Do not enter the records of a real person who has not agreed to it.']],
  ['No warranty, no charge', 'Morselog is free software under the MIT licence and comes without a warranty. It sells nothing and takes no payment.'],
  ['Names', 'Product and brand names in the food list belong to their owners, who have no part in Morselog.']
]);
// The reference's About group also leads to a blog, a forum and a help site. Morselog has none of them: each entry says so and
// names the page that answers instead.
export const blogPage = article('Blog', 'Morselog has no blog.', [
  ['Why not', 'A blog lives on a public website, and this copy of Morselog runs without the internet. There are no posts to read here.'],
  ['What is new', 'The megaphone at the top of every page lists what changed in the App.', h('p', {}, link('/support', {class: 'link-btn'}, 'HELP TOPICS'))]
]);
export const forumsPage = article('Forums', 'Morselog has no forum.', [
  ['Why not', 'A forum needs other people online, and this copy of Morselog holds one account and runs without the internet. Nobody would see a post.'],
  ['Where to ask', 'Support answers the usual questions about the App. For questions about your diet, ask a dietitian or clinician, and share your diary with them if you like.', h('p', {}, link('/support', {class: 'link-btn'}, 'HELP TOPICS')), h('p', {}, link('/more/sharing', {class: 'link-btn'}, 'SHARING'))]
]);
export const helpDeskPage = article('Support', 'The help site is not available here.', [
  ['Why not', 'Morselog has no separate help site and no support team to write to: this copy runs without the internet.'],
  ['Help inside the App', 'The Support page has short answers on logging, foods, targets, sharing and reports, with a search.', h('p', {}, link('/support', {class: 'link-btn'}, 'OPEN SUPPORT'))]
]);
export const aboutPage = article('About Us', 'A food diary that shows more than calories.', [
  ['What it does', 'Morselog records what you eat and compares each day with targets for energy, macros, vitamins and minerals. It keeps the history behind every number: which version of a food you logged, who set a target and from when, and who could read what.'],
  ['Why it exists', 'It is an open test environment. Software assistants practise real chores in it, such as logging a dinner within a sodium limit or sharing two weeks of meals with a dietitian, and the outcome can be checked from the records.'],
  ['How it is made', 'Plain web pages over a small set of tools, with no outside service. The person, their diary and their readings are synthetic. Food, target and activity figures come from public sources.', h('p', {}, link('/about/sources', {class: 'link-btn'}, 'DATA SOURCES'))],
  ['Independent', 'Morselog is its own work. It has no link to any nutrition company, health service or public agency, including those whose data it uses.']
]);

const SOURCES = [
  ['Foods and nutrients', 'USDA FoodData Central', 'U.S. Department of Agriculture, Agricultural Research Service', 'https://fdc.nal.usda.gov/', 'Public domain (CC0 1.0)',
    ['Foundation Foods, October 2026', 'SR Legacy, April 2018 (final)', 'Survey Foods (FNDDS 2021–2023), October 2024', 'Branded Foods, October 2026: a sample, from product labels']],
  ['Restaurant foods', 'MenuStat', 'New York City Department of Health and Mental Hygiene, from what U.S. restaurant chains publish', 'https://data.cityofnewyork.us/d/qgc5-ecnb', 'NYC Open Data, no restrictions on use',
    ['January 2018, and January 2017 for items that the later table leaves out', 'Menus change: what a restaurant serves today can differ', 'Where a chain publishes no weight, the food is logged in servings']],
  ['Default targets', 'Dietary Guidelines for Americans', 'U.S. Departments of Agriculture and of Health and Human Services', 'https://www.dietaryguidelines.gov/', 'Public domain',
    ['2020–2025: daily goals by age, sex and life stage, and energy needs', '2025–2030: protein per kilogram of body weight']],
  ['Upper limits and further minimums', 'Fact sheets for health professionals', 'National Institutes of Health, Office of Dietary Supplements', 'https://ods.od.nih.gov/', 'Public domain, unchanged', ['The Targets + Profile page names the sheet behind each figure']],
  ['Exercise intensity', '2024 Adult Compendium of Physical Activities', 'Herrmann SD and others, Journal of Sport and Health Science, 2024;13(1):6–12', 'https://pacompendium.com/', 'Free to use with citation, values unchanged', ['Energy burned = intensity value × body weight × hours']]
];
export async function sourcesPage() {
  const {total} = await read('foods.search', {scope: 'catalog', limit: 1});
  const node = h('div', {class: 'about-page'}, head('Data Sources', 'Morselog’s reference figures come from these public sources. The list ships with the App, so it works offline.'),
    SOURCES.map(([use, name, who, url, terms, parts]) => h('section', {class: 'card source-card'}, h('p', {class: 'mini-title'}, use), h('h2', {class: 'card-title'}, name), h('p', {class: 'box-text'}, who), h('ul', {class: 'plain-list'}, parts.map(p => h('li', {}, p))),
      h('p', {class: 'source-meta'}, url + ' · ' + terms))),
    h('section', {class: 'card source-card'}, h('p', {class: 'mini-title'}, 'In numbers'), h('p', {class: 'box-text'}, grouped(total) + ' foods can be logged from the list, with up to 94 nutrients each. A figure the source does not report is shown as not reported, never as zero.'),
      h('p', {class: 'box-text'}, 'None of these organizations or restaurants has checked or endorsed Morselog.')));
  return {title: 'Data sources', node};
}
