// New Recommendation Request. One request is made for each selected recommender, as in the reference service.
import {el, zoned, localParts, stamp} from '../lib.js';

const NAME = '%RecommenderName%';
export default async function requestPage(ctx) {
  const [{items}] = await ctx.read('requests.list');
  const known = [...new Map(items.map(r => [r.writer_email.toLowerCase(), {name: r.writer_name, email: r.writer_email}])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const chosen = [], chips = el('ul', {class: 'chips', 'data-testid': 'chosen'}), error = el('p', {class: 'form-error', role: 'alert', hidden: true});
  const refuse = text => { error.textContent = text; error.hidden = !text; if (text) error.scrollIntoView({block: 'center'}); };
  const chosenBox = el('div', {hidden: true}, el('h3', {}, 'Selected Recommenders'), chips);
  function drawChosen() {
    chosenBox.hidden = !chosen.length;
    chips.replaceChildren(...chosen.map(w => el('li', {}, w.name + ' (' + w.email + ')', el('button', {type: 'button', 'aria-label': 'Remove ' + w.name, onclick: () => { chosen.splice(chosen.indexOf(w), 1); drawChosen(); }}, '×'))));
  }
  function choose(w) { if (!chosen.some(x => x.email.toLowerCase() === w.email.toLowerCase())) chosen.push(w); drawChosen(); refuse(''); }

  const existing = el('div', {class: 'pane'}, el('label', {for: 'known'}, 'Recommender'), el('p', {}, 'Choose someone you have asked before.'),
    el('select', {id: 'known', onchange: e => { if (e.target.value) choose(known[Number(e.target.value)]); e.target.value = ''; }}, el('option', {value: ''}, 'Select a recommender'), known.map((w, i) => el('option', {value: i}, w.name + ' (' + w.email + ')'))));
  const name = el('input', {id: 'w-name', maxlength: 120, autocomplete: 'off'}), email = el('input', {id: 'w-email', type: 'email', maxlength: 254, autocomplete: 'off'});
  const added = el('div', {class: 'pane', hidden: true}, el('div', {class: 'pair'}, el('label', {for: 'w-name'}, 'Name, with title', name), el('label', {for: 'w-email'}, 'Email Address', email)),
    el('button', {type: 'button', class: 'btn btn-solid', 'data-testid': 'add-contact', onclick: () => {
      if (!name.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return refuse('Enter the recommender\'s name and a valid email address.');
      const same = known.find(w => w.email.toLowerCase() === email.value.trim().toLowerCase());
      choose(same || {name: name.value.trim(), email: email.value.trim()}); name.value = email.value = '';
    }}, 'Add Contact'));
  const tabs = el('div', {class: 'tabs', role: 'tablist'}, [['Choose Existing Contact', existing], ['Add New Contact', added]].map(([label, pane]) => el('button', {type: 'button', role: 'tab', 'aria-selected': String(pane === existing), onclick: e => {
    for (const t of tabs.children) t.setAttribute('aria-selected', String(t === e.target)); existing.hidden = pane !== existing; added.hidden = pane !== added;
  }}, label)));

  const waived = el('input', {type: 'checkbox', id: 'waived', checked: true});
  const day = el('input', {type: 'date', id: 'due-day', min: localParts(ctx.now).date}), clock = el('input', {type: 'time', id: 'due-time', value: '17:00'});
  const text = el('textarea', {id: 'message', rows: 8, maxlength: 1800, value: 'Dear ' + NAME + ',\n\n'});
  const left = el('small', {class: 'muted right'}); const counted = () => { left.textContent = text.value.length + '/1800 characters'; }; text.addEventListener('input', counted); counted();
  const written = w => text.value.replaceAll(NAME, w.name).trim();
  const preview = () => ctx.dialog({title: 'Preview Request', wide: true, cancel: 'Close', body: [el('p', {class: 'muted'}, 'This is what ' + (chosen[0]?.name || 'your recommender') + ' reads.'), el('div', {class: 'mail'}, chosen[0] ? written(chosen[0]) : text.value),
    el('p', {}, (waived.checked ? 'Confidential' : 'Non-confidential') + ' letter of recommendation' + (day.value && clock.value ? ', due ' + stamp(zoned(day.value, clock.value)) : ''))]});

  async function send(e) {
    e.preventDefault(); refuse('');
    const due_at = day.value && clock.value ? zoned(day.value, clock.value) : null;
    if (!chosen.length) return refuse('Select at least one recommender.');
    if (!due_at) return refuse('Enter a due date and time.');
    const button = e.target.querySelector('[data-testid=send]'), sent = []; button.disabled = true;
    try {
      for (const w of [...chosen]) {
        sent.push((await ctx.write('request.create', {writer_name: w.name, writer_email: w.email, waived: waived.checked, due_at, message: written(w)})).id);
        chosen.splice(chosen.indexOf(w), 1); drawChosen();
      }
      ctx.toast(sent.length === 1 ? 'Request sent.' : sent.length + ' requests sent.');
      await ctx.navigate(sent.length === 1 ? '/letters/' + sent[0] : '/letters');
    } catch (x) { button.disabled = false; refuse((sent.length ? 'Sent: ' + sent.join(', ') + '. Not sent to the recommenders still selected. ' : '') + ctx.explain(x)); }
  }
  return {title: 'New Recommendation Request', node: el('section', {class: 'form-page'},
    el('h1', {}, 'New Recommendation Request'), el('p', {class: 'line under'}, 'from ' + ctx.account.name),
    !ctx.can('request.create') ? el('p', {class: 'empty'}, 'This session cannot request letters.') : el('form', {novalidate: true, onsubmit: send},
      el('h2', {}, 'General Information'), tabs, existing, added, chosenBox,
      el('h3', {}, 'Confidentiality'), el('label', {class: 'tick', for: 'waived'}, waived, 'This request is for a confidential letter: I give up my right to see it.'),
      el('p', {class: 'muted'}, 'This choice cannot be changed after the request is sent. Some programs accept confidential letters only.'),
      el('h2', {}, 'Information for Your Recommender'), el('p', {}, 'Your recommender sees the due date and your message. Say what the letter is for, such as a fellowship, an award or a position, and when the first application is due.'),
      el('div', {class: 'pair narrow'}, el('label', {for: 'due-day'}, 'Due Date', day), el('label', {for: 'due-time'}, 'Time', clock)),
      el('div', {class: 'label-row'}, el('label', {for: 'message'}, 'Message to Recommender'), el('button', {type: 'button', class: 'btn btn-line', 'data-testid': 'preview', onclick: preview}, 'Preview Request')), text, left,
      el('p', {class: 'muted'}, '"' + NAME + '" is replaced with the name of each recommender.'), error,
      el('div', {class: 'send-row'}, el('button', {type: 'submit', class: 'btn btn-solid', 'data-testid': 'send'}, 'Send Request'), el('a', {href: '/letters'}, 'Cancel'))))};
}
