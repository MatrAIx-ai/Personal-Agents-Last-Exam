/*
 * The search box and filter chips of the table toolbar.
 *
 *   searchBox({value, onInput, placeholder, label})  "Search" with the Command or Control
 *     and F hint; that key focuses it and Escape clears it. Returns {el, input}.
 *   toggleChip({label, icon, active, onChange, disabledReason})  "Favorites" style.
 *   selectChip({label, options, value, onChange, allLabel})  "Type: All" style; one choice.
 *   multiChip({label, options, value, onChange, disabledReason, searchLabel})  "Vault" style;
 *     many choices, each option with a count, nested by depth, grouped by group; the
 *     menu shows a search box past ten options and "N selected" with "Clear".
 *   Each chip returns {el, update(partial)} so the page can refresh counts in place;
 *   options are [{value, label, count, depth, group, icon}].
 *   appliedChip(label, onRemove)  a dismissible chip for the list of applied filters
 *     that narrow screens show under the search box.
 */
import {h, clear} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {openMenu, openPopover, closeMenu} from './menu.js';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function searchBox({value = '', onInput, placeholder = 'Search', label = 'Search', shortcut = true}) {
  const input = h('input', {type:'search', placeholder, 'aria-label':label, 'aria-keyshortcuts':shortcut ? 'Control+F Meta+F' : null});
  input.value = value;
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => onInput(input.value), 250); });
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape' && input.value) { event.preventDefault(); event.stopPropagation(); input.value = ''; onInput(''); }
  });
  const el = h('div', {class:'search', role:'search'}, icon('search'), input,
    shortcut && h('span', {class:'keys', 'aria-hidden':'true'}, h('kbd', {}, isMac ? '⌘' : 'Ctrl'), '+', h('kbd', {}, 'F')));
  if (shortcut) {
    const onKey = event => {
      if (!input.isConnected) { document.removeEventListener('keydown', onKey); return; }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f' && !document.querySelector('dialog[open]')) {
        event.preventDefault(); input.focus(); input.select();
      }
    };
    document.addEventListener('keydown', onKey);
  }
  return {el, input};
}

function wrapDisabled(el, button, reason) {
  button.disabled = !!reason;
  el.classList.toggle('disabled', !!reason);
  el.title = reason || '';
  if (reason) button.setAttribute('aria-description', reason); else button.removeAttribute('aria-description');
}

export function toggleChip({label, icon:iconName, active = false, onChange, disabledReason}) {
  const button = h('button', {type:'button', 'aria-pressed':String(active)});
  const el = h('span', {class:'filter-chip'}, button);
  let state = {label, active, disabledReason};
  function render() {
    button.replaceChildren(icon(iconName, {filled:state.active && iconName === 'star'}), h('span', {class:'chip-text'}, state.label));
    button.setAttribute('aria-pressed', String(state.active));
    el.classList.toggle('active', state.active);
    wrapDisabled(el, button, state.active ? null : state.disabledReason);
  }
  button.addEventListener('click', () => onChange(!state.active));
  render();
  return {el, update(next) { state = {...state, ...next}; render(); }};
}

export function selectChip({label, options, value = '', onChange, allLabel = 'All'}) {
  const button = h('button', {type:'button', 'aria-haspopup':'menu', 'aria-expanded':'false'});
  const el = h('span', {class:'filter-chip'}, button);
  let state = {options, value};
  function render() {
    const chosen = state.options.find(o => o.value === state.value);
    button.replaceChildren(h('span', {class:'chip-text'}, label + ': ' + (chosen ? chosen.label : allLabel)), icon('angle-down'));
    el.classList.toggle('active', !!state.value);
  }
  button.addEventListener('click', () => openMenu(button, [
    {label:allLabel, check:!state.value, onSelect:() => onChange('')},
    ...state.options.map(o => ({label:o.label, icon:o.icon, count:o.count, check:o.value === state.value, onSelect:() => onChange(o.value)}))
  ], {label, align:'start'}));
  render();
  return {el, update(next) { state = {...state, ...next}; render(); }};
}

export function multiChip({label, options, value = [], onChange, disabledReason, searchLabel}) {
  const button = h('button', {type:'button', 'aria-haspopup':'dialog', 'aria-expanded':'false'});
  const remove = h('button', {type:'button', class:'chip-remove', 'aria-label':'Remove ' + label, onclick:() => onChange([])}, icon('close'));
  const el = h('span', {class:'filter-chip'}, button, remove);
  let state = {options, value, disabledReason}, popover = null, search = '';
  function render() {
    clear(button, h('span', {class:'chip-text'}, label), state.value.length ? h('span', {class:'berry'}, state.value.length) : null, icon('angle-down'));
    el.classList.toggle('active', state.value.length > 0);
    remove.hidden = state.value.length === 0;
    wrapDisabled(el, button, state.value.length ? null : state.disabledReason);
    if (popover) renderList();
  }
  const list = h('div', {class:'menu-options'});
  const result = h('div', {class:'menu-result', 'aria-live':'polite'});
  const footer = h('div', {class:'menu-footer'});
  function renderList() {
    const term = search.trim().toLowerCase();
    const shown = state.options.filter(o => !term || o.label.toLowerCase().includes(term));
    result.hidden = !term;
    result.textContent = shown.length === 1 ? '1 result' : shown.length + ' results';
    let group = null;
    const nodes = [];
    for (const o of shown) {
      if (o.group && o.group !== group) { group = o.group; nodes.push(h('div', {class:'group-label'}, o.group)); }
      const box = h('input', {type:'checkbox', class:'checkbox small', checked:state.value.includes(o.value)});
      box.addEventListener('change', () => onChange(box.checked ? [...state.value, o.value] : state.value.filter(v => v !== o.value)));
      nodes.push(h('label', {class:['check-option', o.depth && 'depth-' + Math.min(o.depth, 4)]}, box, o.icon && icon(o.icon),
        h('span', {class:'menu-label'}, o.label), o.count !== undefined && h('span', {class:'menu-count'}, o.count)));
    }
    if (!shown.length) nodes.push(h('div', {class:'menu-result'}, `No filters match “${search}”`,
      h('button', {type:'button', class:'link-button', onclick:() => { search = ''; searchInput.value = ''; renderList(); }}, 'Clear search')));
    list.replaceChildren(...nodes);
    footer.hidden = state.value.length === 0;
    footer.replaceChildren(h('span', {}, state.value.length + ' selected'), h('button', {type:'button', class:'link-button', onclick:() => onChange([])}, 'Clear'));
  }
  const searchInput = h('input', {type:'search', placeholder:'Search', 'aria-label':searchLabel || 'Search ' + label});
  searchInput.addEventListener('input', () => { search = searchInput.value; renderList(); });
  button.addEventListener('click', () => {
    search = ''; searchInput.value = '';
    const content = [state.options.length > 10 ? h('div', {class:'menu-search'}, searchInput) : null, result, list, footer];
    renderList();
    popover = openPopover(button, content, {label, onClose:() => { popover = null; }});
  });
  render();
  return {el, update(next) { state = {...state, ...next}; render(); }, close:() => { if (popover) closeMenu(); }};
}

export function appliedChip(label, onRemove) {
  return h('span', {class:'filter-chip active applied'}, h('span', {class:'chip-text applied-label'}, label),
    h('button', {type:'button', class:'chip-remove', 'aria-label':'Remove ' + label, onclick:onRemove}, icon('close')));
}
