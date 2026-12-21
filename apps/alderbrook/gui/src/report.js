import {read, write, can, ClaimsError} from './api.js';
import {el, icon, link, notice, errorNotice, errorTitle, field, fieldError, clearOnEdit, setBusy, fill} from './ui.js';
import {COVERAGES, money, claimNumber, vehicleName, policyTitle} from './format.js';
import {vehicleArt, propertyArt, typeIcon} from './art.js';

function carry(ctx) {
  const q = new URLSearchParams();
  for (const k of ['kind', 'policy']) if (ctx.query.get(k)) q.set(k, ctx.query.get(k));
  return q.toString() ? '?' + q : '';
}

export async function reportIntroPage(ctx) {
  const off = !can('claims.file');
  const node = el('div', {class: 'page report-intro'},
    el('p', {class: 'crumbs'}, link('/claims', icon('back'), 'Claims')),
    el('h1', {}, 'Start a new claim'),
    el('section', {class: 'expect'}, el('h2', {}, 'Here is what to expect'),
      el('ol', {}, el('li', {}, 'Tell us which policy, what happened and to which car or home.'), el('li', {}, 'Check your coverage: see your deductible, the last day to file and any problem, before anything is saved.'),
        el('li', {}, 'File the claim and get your claim number at once.'), el('li', {}, 'Answer the questions of your adjuster and add evidence from the claim page.')),
      el('h2', {}, 'Have these ready'),
      el('ul', {class: 'ready-list'}, el('li', {}, 'The day and the time of the loss, even if it is a guess.'), el('li', {}, 'The car or the home that was damaged, or what was taken.'),
        el('li', {}, 'What happened, in your own words.'), el('li', {}, 'The police report number, if the police came.'), el('li', {}, 'For a car: who was driving.'))),
    el('p', {}, link('/claims', 'See the claims you already reported')),
    el('div', {class: 'info-band'}, icon('info'), el('p', {}, 'Report a loss soon: the coverage check shows the last day to file it. An adjuster may ask for more information after you file. Times are in ' + ctx.clock.zoneName + '.')),
    off ? notice('info', 'Filing is turned off for this view-only account.') : null,
    el('div', {class: 'actions-right'}, off ? null : el('a', {href: '/claims/new/loss' + carry(ctx), 'data-link': '', class: 'button primary big'}, 'Start claim')));
  return {title: 'Start a new claim', node};
}

const FAILURES = {
  invalid_window: () => 'The loss time is in the future. Enter the day and time when it happened.',
  not_in_force: (ctx, p) => 'This policy term did not cover that time. It runs from ' + ctx.clock.date(p.term.start) + ' to ' + ctx.clock.date(p.term.end) + '.',
  not_covered: (ctx, p, cov) => 'Your ' + policyTitle(p).toLowerCase() + ' has no ' + COVERAGES[cov].name.toLowerCase() + ' coverage for ' + (p.kind === 'auto' ? 'a car' : 'this address') + '.' + (cov === 'personal_property' && p.kind === 'auto' ? ' Belongings in a car are covered by a renters policy.' : ''),
  too_late: (ctx, p, cov, last) => 'The last day to file this loss was ' + ctx.clock.day(last) + '.',
  duplicate_claim: () => 'You already have an open claim for this loss: the same coverage, the same car or home and the same day.',
};

export async function reportLossPage(ctx) {
  if (!can('claims.file')) return {title: 'Report a claim', node: el('div', {class: 'page narrow'}, el('h1', {}, 'Report a claim'), notice('info', 'Filing is turned off for this view-only account. ', link('/claims', 'Go to your claims')))};
  const version = ctx.version, openClaims = (await read('claims.list', {state: 'open'})).items;
  const usable = [...ctx.policies].sort((a, b) => (b.in_force - a.in_force) || b.term.start.localeCompare(a.term.start));
  const kind = ctx.query.get('kind'), wanted = ctx.policyOf(ctx.query.get('policy') || '');
  const preset = wanted || usable.find(p => p.in_force && (!kind || p.kind === kind)) || null;

  const policySelect = el('select', {name: 'policy', id: 'loss-policy'}, el('option', {value: ''}, 'Choose a policy'),
    el('optgroup', {label: 'In force'}, usable.filter(p => p.in_force).map(p => el('option', {value: p.id}, policyTitle(p) + ' ' + p.number + ' (' + ctx.clock.date(p.term.start) + ' to ' + ctx.clock.date(p.term.end) + ')'))),
    el('optgroup', {label: 'Ended terms'}, usable.filter(p => !p.in_force).map(p => el('option', {value: p.id}, policyTitle(p) + ' ' + p.number + ' (' + ctx.clock.date(p.term.start) + ' to ' + ctx.clock.date(p.term.end) + ')'))));
  if (preset) policySelect.value = preset.id;
  const coverageBox = el('fieldset', {class: 'choice-list'}, el('legend', {}, 'What happened?'),
    Object.entries(COVERAGES).map(([type, c]) => el('label', {class: 'choice'}, el('input', {type: 'radio', name: 'coverage', value: type}), typeIcon(type, 'sm'),
      el('span', {}, el('strong', {}, c.name), el('span', {class: 'sub'}, c.about)))));
  const subjectBox = el('fieldset', {class: 'item-choices'});
  const day = el('input', {type: 'date', name: 'day', max: ctx.clock.today, min: '1970-01-01'});
  const hour = el('input', {type: 'time', name: 'hour', value: ''});
  const amount = el('input', {type: 'text', name: 'amount', inputmode: 'decimal', placeholder: 'For example 1,250.00'});
  const description = el('textarea', {name: 'description', rows: 4, maxlength: 2000, placeholder: 'Where it happened, what was damaged or taken, and who was there.'});
  const police = el('input', {type: 'text', name: 'police', maxlength: 80});
  const driver = el('select', {name: 'driver'});
  const otherName = el('input', {type: 'text', name: 'other', maxlength: 200});
  const otherField = field('Name of the driver', otherName), driverField = field('Who was driving?', driver);
  const checkPanel = el('div', {class: 'check-panel', 'aria-live': 'polite'});
  const message = el('div', {class: 'form-message'});
  const idle = () => fill(checkPanel, el('h2', {}, icon('shield'), 'Coverage check'), el('p', {class: 'muted'}, 'Fill in the policy, what happened, the car or home and the loss time, then press Check coverage. Nothing is saved by a check.'));
  idle();

  const policy = () => ctx.policyOf(policySelect.value);
  function drawSubjects() {
    const p = policy();
    const keep = subjectBox.querySelector('input:checked')?.value;
    fill(subjectBox, el('legend', {}, p && p.kind === 'renters' ? 'Which home?' : 'Which car?'),
      !p ? el('p', {class: 'muted'}, 'Choose a policy first.') :
        el('div', {class: 'item-choice-grid'}, (p.kind === 'auto' ? p.vehicles.map(v => [v.id, vehicleName(v), vehicleArt(v, 'sm')]) : [[p.insured_address.id, p.insured_address.line, propertyArt(p.insured_address, 'sm')]])
          .map(([id, name, art]) => el('label', {class: 'item-choice'}, el('input', {type: 'radio', name: 'subject', value: id, checked: id === keep || (p.kind === 'renters')}), art, el('span', {}, name)))));
    fill(driver, el('option', {value: ''}, 'Not given'), p ? p.listed_people.map(x => el('option', {value: x.person_id}, x.name)) : null, el('option', {value: 'other'}, 'Someone not on the policy'));
    driverField.hidden = !p || p.kind !== 'auto';
    otherField.hidden = driverField.hidden || driver.value !== 'other';
  }
  policySelect.addEventListener('change', drawSubjects);
  driver.addEventListener('change', () => { otherField.hidden = driver.value !== 'other'; });
  drawSubjects();

  const form = el('form', {class: 'loss-form', novalidate: true},
    el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, el('span', {class: 'step-no'}, '1'), 'Policy and loss'),
      field('Policy', policySelect), coverageBox, subjectBox,
      el('div', {class: 'two-fields'}, field('Day of the loss', day), field('Time of the loss', hour, ctx.clock.zoneName))),
    el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, el('span', {class: 'step-no'}, '2'), 'Details'),
      field('Describe what happened', description), field('Estimated damage in dollars', amount, 'Optional. The check then shows what Alderbrook Mutual may pay after your deductible.'),
      field('Police report number', police, 'Optional.'), driverField, otherField),
    message,
    el('div', {class: 'form-actions'}, el('a', {href: '/claims/new' + carry(ctx), 'data-link': '', class: 'button'}, 'Back'), el('span', {class: 'grow'}),
      el('button', {type: 'button', class: 'button', 'data-action': 'check'}, icon('shield'), 'Check coverage'), el('button', {type: 'submit', class: 'button primary'}, 'File claim')));
  clearOnEdit(form, message);
  form.addEventListener('input', idle); form.addEventListener('change', idle);

  // Checks the fields against the tool's input rules, so a user never sees a schema error.
  function values(filing) {
    const p = policy(), cov = form.querySelector('input[name=coverage]:checked'), subject = form.querySelector('input[name=subject]:checked');
    let bad = false;
    const stop = (node, text) => { fieldError(node, text); bad = true; };
    if (!p) stop(policySelect, 'Choose a policy.');
    if (!cov) stop(coverageBox.querySelector('legend'), 'Choose what happened.');
    if (p && !subject) stop(subjectBox.querySelector('legend'), p.kind === 'auto' ? 'Choose the car.' : 'Choose the home.');
    if (!day.value) stop(day, 'Enter the day of the loss.');
    else if (!/^(19[7-9]\d|2\d{3})-\d{2}-\d{2}$/.test(day.value)) stop(day, 'Enter the full date, with a four-digit year.');
    if (!hour.value) stop(hour, 'Enter the time of the loss. A guess is fine.');
    let estimated;
    const a = amount.value.replace(/[$,\s]/g, '');
    if (a) {
      if (!/^\d+(\.\d{1,2})?$/.test(a) || Number(a) < 0.01 || Number(a) > 100000000) stop(amount, 'Enter an amount in dollars, like 1250 or 1,250.50, from 0.01 to 100,000,000.');
      else estimated = Number(a);
    }
    if (filing) {
      if (!description.value.trim()) stop(description, 'Tell us what happened.');
      else if (description.value.trim().length > 2000) stop(description, 'Use at most 2,000 characters.');
      if (police.value.trim().length > 80) stop(police, 'Use at most 80 characters.');
      if (p?.kind === 'auto' && driver.value === 'other' && !otherName.value.trim()) stop(otherName, 'Enter the name of the driver.');
    }
    if (bad) { form.querySelector('[aria-invalid]')?.focus(); return null; }
    const args = {id: p.id, coverage: cov.value, subject_id: subject.value, loss_at: ctx.clock.toIso(day.value, hour.value)};
    return {args, estimated, p};
  }

  function failureList(p, cov, out) {
    return el('ul', {class: 'failures'}, out.failures.map(f => el('li', {'data-failure': f}, icon('warn'), el('span', {}, el('strong', {}, errorTitle(f)), ' ', FAILURES[f](ctx, p, cov, out.last_day_to_file),
      f === 'duplicate_claim' ? dupLink(p, cov) : null))));
  }
  function dupLink(p, cov) {
    const c = openClaims.find(k => k.policy_id === p.id && k.coverage === cov && k.subject_id === form.querySelector('input[name=subject]:checked')?.value && ctx.clock.dayOf(k.loss_at) === day.value);
    return c ? [' ', link('/claims/' + c.id, 'Open claim ' + claimNumber(c.id))] : null;
  }

  form.querySelector('[data-action=check]').addEventListener('click', async () => {
    message.replaceChildren();
    const v = values(false);
    if (!v) return;
    setBusy(true);
    try {
      const out = await read('coverage.check', v.estimated === undefined ? v.args : {...v.args, estimated_amount: v.estimated});
      setBusy(false);
      fill(checkPanel, el('h2', {}, icon('shield'), 'Coverage check'),
        out.covered ? notice('success', el('strong', {}, 'Covered. '), 'You can file this claim.') : notice('error', el('strong', {}, 'This loss cannot be filed as it is. '), 'Fix the problems below, or call us.'),
        el('dl', {class: 'money'},
          el('div', {class: 'money-row'}, el('dt', {}, 'Coverage'), el('dd', {}, COVERAGES[v.args.coverage].name + (out.coverage ? '' : ': not on this policy'))),
          out.coverage ? el('div', {class: 'money-row'}, el('dt', {}, 'Your deductible'), el('dd', {}, money(out.coverage.deductible))) : null,
          out.coverage?.limit ? el('div', {class: 'money-row'}, el('dt', {}, 'Coverage limit'), el('dd', {}, money(out.coverage.limit))) : null,
          el('div', {class: 'money-row'}, el('dt', {}, 'Last day to file'), el('dd', {}, ctx.clock.day(out.last_day_to_file))),
          out.expected_payment !== null ? el('div', {class: 'money-row strong'}, el('dt', {}, 'Alderbrook Mutual may pay'), el('dd', {}, money(out.expected_payment))) : null),
        out.flags.includes('under_deductible') ? notice('info', 'The estimate is not more than your deductible, so Alderbrook Mutual would pay nothing on it.') : null,
        out.failures.length ? failureList(v.p, v.args.coverage, out) : null);
      checkPanel.scrollIntoView({block: 'nearest'});
    } catch (e) { setBusy(false); fill(message, errorNotice(e)); }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.replaceChildren();
    const v = values(true);
    if (!v) return;
    const args = {...v.args, description: description.value.trim()};
    if (police.value.trim()) args.police_report_number = police.value.trim();
    if (v.p.kind === 'auto' && driver.value) args.driver = driver.value === 'other' ? {kind: 'other', name: otherName.value.trim()} : {kind: 'listed', person_id: driver.value};
    const button = form.querySelector('button[type=submit]');
    button.disabled = true; setBusy(true);
    try {
      const out = await write('claims.file', args, version);
      setBusy(false);
      ctx.navigate('/claims/' + out.id, 'Claim filed. Your claim number is ' + claimNumber(out.id) + '. Keep it for your records.', true);
    } catch (e) {
      setBusy(false); button.disabled = false;
      const plain = e.code === 'too_late' ? new ClaimsError(e.code, 'The last day to file this loss has passed. Press Check coverage to see the date.') : FAILURES[e.code] ? new ClaimsError(e.code, FAILURES[e.code](ctx, v.p, args.coverage)) : e;
      fill(message, errorNotice(plain));
      const target = {invalid_window: hour, too_late: day, not_in_force: policySelect, not_covered: coverageBox.querySelector('legend'), duplicate_claim: subjectBox.querySelector('legend')}[e.code];
      if (target) fieldError(target, errorTitle(e.code) + ' See the message below.');
      message.scrollIntoView({block: 'nearest'});
    }
  });

  const node = el('div', {class: 'page report-loss'},
    el('p', {class: 'crumbs'}, link('/claims/new' + carry(ctx), icon('back'), 'Start a new claim')),
    el('h1', {}, 'Report a claim'),
    el('p', {class: 'lead'}, 'Tell us about the loss. Check your coverage first if you like: a check saves nothing.'),
    el('div', {class: 'report-grid'}, form, el('aside', {class: 'report-side'}, checkPanel)));
  return {title: 'Report a claim', node};
}
