// Text is always inserted as text; no App data becomes HTML.
export function h(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const n = document.createElement(name || 'div');
  if (classes.length) n.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = (n.className ? n.className + ' ' : '') + v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
export const link = (href, attrs, ...children) => h('a', {href, 'data-link': '', ...attrs}, ...children);
export function clear(node, ...children) { node.replaceChildren(...children.flat(Infinity).filter(c => c != null && c !== false)); return node; }

// Inline confirmation in place of window.confirm: a question with a confirm and a cancel button,
// shown inside `slot`. The question and the outcome stay on the page.
export function ask(slot, question, yesLabel, onYes) {
  clear(slot, h('div.confirm-box', {role: 'alertdialog', 'aria-label': question},
    h('p', {}, question),
    h('button.button.danger-fill', {type: 'button', onclick: () => { clear(slot); onYes(); }}, yesLabel),
    h('button.button.button-empty', {type: 'button', onclick: () => clear(slot)}, 'Cancel')));
}
