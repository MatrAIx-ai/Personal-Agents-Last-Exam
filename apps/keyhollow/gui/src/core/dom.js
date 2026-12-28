/*
 * DOM helpers used by every module.
 *
 *   h(tag, props, ...children)  builds an element. props: class (string or list),
 *                               text, on<event> handlers, dataset, value, checked,
 *                               and any attribute (false, null and undefined are skipped).
 *   append(node, children)      appends nodes or text; text is never parsed as HTML.
 *   clear(node, ...children)    replaces a node's children.
 *   uniqueId(prefix)            a fresh element id for label and description links.
 *   withReason(control, reason) wraps a disabled control so its reason shows as a
 *                               tooltip and is read as the control's description.
 *   cssVar(node, name, value)   sets one custom property through the CSS object model,
 *                               because the Host's policy forbids style attributes in markup.
 */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = Array.isArray(value) ? value.filter(Boolean).join(' ') : value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (['value', 'checked', 'indeterminate', 'selected', 'multiple'].includes(key)) node[key] = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  return append(node, children);
}

export function append(node, children) {
  for (const child of [children].flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node, ...children) {
  node.replaceChildren();
  return append(node, children);
}

let counter = 0;
export const uniqueId = (prefix = 'kh') => prefix + '-' + (++counter);

export function withReason(control, reason, {block = false} = {}) {
  const id = uniqueId('reason');
  control.setAttribute('aria-describedby', id);
  control.disabled = true;
  return h('span', {class:['has-reason', block && 'block'], title:reason}, control, h('span', {id, class:'sr-only'}, reason));
}

export function cssVar(node, name, value) {
  node.style.setProperty(name, value);
  return node;
}

