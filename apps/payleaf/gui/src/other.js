import {read} from './api.js';
import {el, icon, link, avatar, badge, notice, emptyState} from './ui.js';
import {WINDOW_STATES, SET_STATES, SETTING_NAMES, FILING, money, percent, plural, changeValue} from './format.js';

const zoneName = tz => (new Intl.DateTimeFormat('en-US', {timeZone: tz, timeZoneName: 'longGeneric'}).formatToParts(new Date()).find(x => x.type === 'timeZoneName')?.value || tz) + ' (' + tz.split('/').pop().replace(/_/g, ' ') + ')';
const fact = (label, value) => el('div', {}, el('dt', {}, label), el('dd', {}, value));

export async function myInfoPage({office}) {
  const [settings, prefs] = await Promise.all([read('settings.get'), read('preferences.get')]);
  const emp = office.emp, job = emp.employment, rules = emp.employer.rules;
  const years = Math.floor((Date.parse(office.today) - Date.parse(job.start_date)) / (365.25 * 86400000));
  const w = settings.settings.withholding.in_use, r = settings.settings.retirement.in_use;
  const pending = ['withholding', 'retirement'].flatMap(k => [settings.settings[k].waiting, settings.settings[k].locked].filter(Boolean));
  const thisYear = emp.employer.holidays.filter(d => d.startsWith(office.today.slice(0, 4)));
  const holidays = thisYear.length ? thisYear : emp.employer.holidays;
  return {title: 'My info', node: el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('h1', {}, 'My info')),
    el('div', {class: 'card profile'},
      el('aside', {class: 'profile-side'}, avatar(job, 120), el('h2', {}, job.name), el('p', {class: 'muted'}, job.job_title),
        el('dl', {class: 'vitals'},
          fact('Employee number', job.employee_number), fact('Department', job.department), fact('Started', office.day(job.start_date)),
          fact('Time zone', zoneName(prefs.preferences.timezone))),
        el('div', {class: 'manager-row'}, avatar(job.manager, 40), el('div', {}, el('span', {class: 'small muted'}, 'Manager'), el('span', {class: 'strong'}, job.manager.name), el('span', {class: 'small muted'}, job.manager.job_title)))),
      el('div', {class: 'profile-main'},
        el('section', {class: 'job-section profile-section'}, el('h2', {class: 'card-title'}, icon('briefcase'), 'Job'),
          el('dl', {class: 'facts'}, fact('Job title', job.job_title), fact('Department', job.department), fact('Start date', office.day(job.start_date)),
            fact('Years of service', plural(years, 'year')), fact('Pay type', job.pay_type === 'salary' ? 'Salary' : job.pay_type), fact('Yearly salary', money(job.annual_salary)),
            fact('Pay periods each year', String(rules.pay_periods_per_year)), fact('Salary each pay period', money(job.annual_salary / rules.pay_periods_per_year)))),
        el('section', {class: 'settings-section profile-section'}, el('h2', {class: 'card-title'}, icon('landmark'), 'Pay settings in use'),
          el('dl', {class: 'facts'}, fact('Filing status', FILING[w.filing_status]), fact('More than one job', w.multiple_jobs ? 'Yes' : 'No'),
            fact('Dependents amount', money(w.dependents_amount)), fact('Other income', money(w.other_income)), fact('Deductions', money(w.deductions)),
            fact('Extra withholding each pay', money(w.extra_withholding)), fact('Retirement savings', percent(r.percent) + ' of salary'), fact('Most you can save', percent(rules.max_retirement_percent))),
          pending.length ? el('ul', {class: 'change-mini'}, pending.map(c => el('li', {}, el('span', {class: 'strong'}, SETTING_NAMES[c.setting]), ' ', badge(c.state === 'waiting' ? 'Waiting' : 'Locked', c.state === 'waiting' ? 'waiting' : 'locked'),
            el('p', {class: 'small'}, changeValue(c) + (c.applies_to ? ', from the pay of ' + office.day(c.applies_to.pay_date) : ', when a pay run is planned'))))) : null),
        el('section', {class: 'notice-section profile-section'}, el('h2', {class: 'card-title'}, icon('mail'), 'Notices'),
          el('dl', {class: 'facts'}, fact('Email notices', prefs.preferences.email_notices ? 'On' : 'Off'), fact('Time zone of notices', zoneName(prefs.preferences.timezone)))),
        el('section', {class: 'holiday-section profile-section'}, el('h2', {class: 'card-title'}, icon('calendar'), 'Company holidays'),
          el('ul', {class: 'holiday-list'}, holidays.map(d => el('li', {}, office.weekday(d))))),
        el('section', {class: 'rules-section profile-section'}, el('h2', {class: 'card-title'}, icon('info'), 'Company rules'),
          el('dl', {class: 'facts'}, fact('Notice for vacation and personal time', plural(rules.leave_notice_days, 'day')), fact('Sick leave can start back', plural(rules.sick_backdate_days, 'day')),
            fact('Time to ask about a pay stub', plural(rules.inquiry_window_days, 'day'))))))),
  };
}

const PLAN_ICONS = {medical: 'heart', dental: 'tooth', vision: 'eye', fsa: 'piggy'};
function choiceText(plan, choice) {
  if (!choice) return 'Nothing chosen';
  if (choice.no_coverage) return 'No coverage';
  if (choice.yearly_amount != null) return money(choice.yearly_amount) + ' a year';
  const o = plan.options.find(x => x.id === choice.option_id);
  return o ? o.name + ', ' + money(o.per_pay_cost) + ' each pay' : 'Unknown option';
}

export async function benefitsPage({office, query, navigate}) {
  const windows = (await read('benefits.windows')).items;
  if (!windows.length) return {title: 'Benefits', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Benefits')), emptyState('heart', 'No enrollment window yet.'))};
  const chosen = windows.find(w => String(w.plan_year) === query.get('year')) || windows[windows.length - 1];
  const win = (await read('benefits.get', {id: chosen.id})).window;
  const set = win.set;
  const setChoice = id => set?.choices.find(c => c.plan_id === id)?.choice;
  return {title: 'Benefits', node: el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('h1', {}, 'Benefits'),
      el('div', {class: 'field inline'}, el('label', {for: 'filter-plan-year'}, 'Plan year'),
        el('select', {id: 'filter-plan-year', onchange: e => navigate('/benefits?year=' + e.target.value)}, windows.map(w => el('option', {value: w.plan_year, selected: w.id === chosen.id}, String(w.plan_year)))))),
    el('section', {class: 'card window-card'},
      el('div', {class: 'row-between'}, el('h2', {class: 'card-title'}, icon('calendar'), 'Enrollment for ' + win.plan_year), badge(...WINDOW_STATES[win.state])),
      el('dl', {class: 'facts'}, fact('Opens', office.dateTime(win.opens_at)), fact('Closes', office.dateTime(win.closes_at)),
        fact('Your choices', set ? SET_STATES[set.state][0] : win.state === 'closed' ? 'Default choices' : 'Not submitted'),
        fact('Submitted', set?.submitted_at ? office.dateTime(set.submitted_at) : 'Not yet')),
      win.state === 'open' && !set ? notice('info', 'Nothing is submitted for ' + win.plan_year + ' yet. If nothing is submitted by the close, plans that roll over keep their current choice, and the others have no coverage.') : null),
    el('div', {class: 'plan-cards'}, win.plans.map(plan => el('article', {class: 'card plan-card', 'data-plan': plan.id},
      el('div', {class: 'plan-head'}, el('span', {class: 'plan-icon'}, icon(PLAN_ICONS[plan.id] || 'heart')), el('div', {}, el('h2', {}, plan.name), el('span', {class: 'small muted'}, plan.rolls_over ? 'Your choice rolls over each year' : 'Choose again each year'))),
      plan.kind === 'options' ? el('ul', {class: 'option-list'}, plan.options.map(o => {
        const tags = [plan.in_force?.option_id === o.id ? badge('In force now', 'done') : null, (setChoice(plan.id) || plan.saved)?.option_id === o.id ? badge(set ? 'Submitted' : 'Saved', 'good') : null];
        return el('li', {}, el('span', {}, o.name), el('span', {class: 'strong'}, o.per_pay_cost ? money(o.per_pay_cost) + ' each pay' : 'No cost'), el('span', {class: 'tags'}, tags));
      })) : el('p', {}, 'Up to ' + money(plan.yearly_max) + ' a year.'),
      el('dl', {class: 'facts small'}, fact('In force now', choiceText(plan, plan.in_force)), fact(set ? 'Submitted for ' + win.plan_year : 'Saved for ' + win.plan_year, choiceText(plan, setChoice(plan.id) || plan.saved)))))),
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, 'Enrollment windows')),
      el('table', {class: 'table'}, el('thead', {}, el('tr', {}, ['Plan year', 'Open', 'Status', 'Your choices'].map(h => el('th', {}, h)))),
        el('tbody', {}, [...windows].reverse().map(w => el('tr', {}, el('td', {}, link('/benefits?year=' + w.plan_year, String(w.plan_year))), el('td', {}, office.date(w.opens_at) + ' to ' + office.date(w.closes_at)),
          el('td', {}, badge(...WINDOW_STATES[w.state])), el('td', {}, w.set_state ? SET_STATES[w.set_state][0] : w.state === 'closed' ? 'Default choices' : 'Not submitted'))))))),
  };
}
