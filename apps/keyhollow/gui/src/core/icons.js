/*
 * Keyhollow's own line icons, drawn on a 24 by 24 grid. They stand in for the web
 * vault's icon font, whose names (bwi-folder and so on) the inventory uses; the
 * names below drop the "bwi-" prefix.
 *
 *   icon(name, {label, className, filled})  returns an <svg>. Without a label the
 *                                          icon is hidden from screen readers.
 *   ICONS                                  the path data, for listing the names.
 */
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ICONS = {
  'list': 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  'list-alt': 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5',
  'user': `M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6${circle(12, 8, 4)}`,
  'users': `M2 20c0-3.3 2.7-5.5 6.5-5.5S15 16.7 15 20M16 4.3a3.5 3.5 0 0 1 0 6.9M22 20c0-2.7-1.4-4.6-4-5.3${circle(8.5, 8, 3.5)}`,
  'family': 'M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5',
  'business': 'M4 21V5.5A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V21M15 10h3.5a1.5 1.5 0 0 1 1.5 1.5V21M2 21h20M8 8h3M8 12h3M8 16h3',
  'folder': 'M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z',
  'shared-folder': `M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5zM8.5 17.5c.6-1.6 1.9-2.4 3.5-2.4s2.9.8 3.5 2.4${circle(12, 12.3, 1.8)}`,
  'lock': 'M5 11h14v10H5zM8 11V7.5a4 4 0 0 1 8 0V11M12 15v2',
  'archive': 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  'unarchive': 'M3 4h18v4H3zM5 8v12h14V8M12 17v-6M9.5 13.5 12 11l2.5 2.5',
  'trash': 'M3 6h18M8.5 6V4h7v2M5.5 6l1 14h11l1-14M10 10.5v6M14 10.5v6',
  'cog': `M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1${circle(12, 12, 6.5)}${circle(12, 12, 2.5)}`,
  'file-text': 'M6 2.5h8l4.5 4.5v14.5H6zM14 2.5V7h4.5M9 12h6.5M9 16h6.5',
  'file': 'M6 2.5h8l4.5 4.5v14.5H6zM14 2.5V7h4.5',
  'sign-in': 'M14.5 3.5H19a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-4.5M10 16.5l4.5-4.5L10 7.5M14.5 12H3.5',
  'send': 'M21.5 2.5 10.5 13.5M21.5 2.5l-7 19-4-8-8-4z',
  'generate': 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4h-4M12 8.5v7M8.5 12h7',
  'admin-console': 'M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6zM8.5 12l2.5 2.5 4.5-5',
  'up-down': 'M8 9l4-4 4 4M8 15l4 4 4-4',
  'angle-down': 'M6 9l6 6 6-6',
  'angle-up': 'M6 15l6-6 6 6',
  'angle-right': 'M9 6l6 6-6 6',
  'angle-left': 'M15 6l-6 6 6 6',
  'close': 'M6 6l12 12M18 6 6 18',
  'plus': 'M12 5v14M5 12h14',
  'search': `M20.5 20.5l-4.6-4.6${circle(11, 11, 6.5)}`,
  'grid': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  'download': 'M12 3.5v12M7 10.5l5 5 5-5M4 20.5h16',
  'upload': 'M12 15.5v-12M7 8.5l5-5 5 5M4 20.5h16',
  'star': 'M12 3l2.8 5.8 6.2.8-4.5 4.4 1.1 6.2L12 17.2l-5.6 3 1.1-6.2L3 9.6l6.2-.8z',
  'paperclip': 'M20.5 11.5 12.4 19.6a5 5 0 0 1-7.1-7.1L13.6 4.2a3.4 3.4 0 0 1 4.8 4.8L10.3 17a1.8 1.8 0 0 1-2.6-2.6L15 7.2',
  'clone': 'M9 9h11v11H9zM15 9V4H4v11h5',
  'copy': 'M8 3.5h9l3.5 3.5v10H8zM16.5 3.5V7h4M4 8v12.5h11',
  'external-link': 'M14 4h6v6M20 4l-9 9M18 13.5V20H4V6h6.5',
  'ellipsis-v': 'M12 5h.01M12 12h.01M12 19h.01',
  'ellipsis-h': 'M5 12h.01M12 12h.01M19 12h.01',
  'eye': `M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z${circle(12, 12, 3)}`,
  'eye-slash': 'M3 3l18 18M10.6 5.1A9.9 9.9 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  'globe': `M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3${circle(12, 12, 9)}`,
  'credit-card': 'M3 6h18v12H3zM3 10h18M7 14.5h4',
  'id-card': `M3 5h18v14H3zM5.8 16c.5-1.5 1.7-2.4 3.2-2.4s2.7.9 3.2 2.4M14.5 9.5h4M14.5 13h4${circle(9, 10.3, 2)}`,
  'sticky-note': 'M4 4h16v10.5L14.5 20H4zM14 20v-6h6M8 8.5h8M8 12h5',
  'key': `M10.8 12.2 20 3M16.5 6.5l2.2 2.2M14.3 8.7l2 2${circle(7.5, 15.5, 4)}`,
  'pencil-square': 'M4 20h4.5L19.5 9a2.1 2.1 0 0 0-3-3L5.5 17v3zM14.5 8l3 3',
  'undo': 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  'sign-out': 'M9.5 20.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h4.5M16 16.5l4.5-4.5L16 7.5M20.5 12H9.5',
  'question-circle': `M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17h.01${circle(12, 12, 9)}`,
  'check': 'M5 12.5l4.5 4.5L19 7.5',
  'clear': `M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6${circle(12, 12, 9)}`,
  'error': `M12 7.5v5.5M12 16.5h.01${circle(12, 12, 9)}`,
  'warning': 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.2h.01',
  'info': `M12 11v5.5M12 7.8h.01${circle(12, 12, 9)}`,
  'collapse-nav': 'M4 4h16v16H4zM9.5 4v16M15.5 10l-2 2 2 2',
  'expand-nav': 'M4 4h16v16H4zM9.5 4v16M13.5 10l2 2-2 2',
  'arrow-up': 'M12 19V5M6 11l6-6 6 6',
  'arrow-down': 'M12 5v14M6 13l6 6 6-6',
  'minus-circle': `M8 12h8${circle(12, 12, 9)}`,
  'drag': 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  'clock': `M12 7.5V12l3 2${circle(12, 12, 9)}`,
  'numbered-list': 'M10 6h11M10 12h11M10 18h11M4 4v4M3 14.5c0-.8.7-1.5 1.5-1.5S6 13.6 6 14.4c0 1.1-3 2.4-3 3.6h3',
  'check-circle': `M8 12.3l2.8 2.7L16 9.5${circle(12, 12, 9)}`,
  'diamond': 'M6.5 3.5h11l3.5 5.5L12 20.5 3 9zM3 9h18M9.5 3.5 8 9l4 11.5L16 9l-1.5-5.5',
  'premium': 'M4 18.5h16M4 18.5 3 7.5l5 4 4-6.5 4 6.5 5-4-1 11',
  'mobile': 'M7 2.5h10v19H7zM11 18h2',
  'envelope': 'M3 5.5h18v13H3zM3 6.5l9 6.5 9-6.5',
  'browser': 'M3 4.5h18v15H3zM3 9h18M6 6.75h.01M9 6.75h.01',
  'desktop': 'M3 4h18v12H3zM9 20h6M12 16v4',
  'puzzle': 'M5 8h3.5a2 2 0 1 1 4 0H16v3.5a2 2 0 1 1 0 4V19H5v-3.5a2 2 0 1 0 0-4z',
  'passkey': `M3 20.5c0-3.4 2.6-6 6-6 1.2 0 2.3.3 3.2.8M18 15.5v5.5M18 18.5h2${circle(9, 7.5, 4)}${circle(18, 13, 2.5)}`,
  'provider': 'M3 21h18M5 21V8.5L12 3.5l7 5V21M9.5 21v-5h5v5M9 11h.01M15 11h.01',
  'hashtag': 'M4 9h16M4 15h16M10 3 8 21M16 3l-2 18',
  'refresh': 'M20 11a8 8 0 0 0-14.6-4.5L4 8M4 3.5V8h4.5M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20.5V16h-4.5',
  'sliders': 'M4 6.5h9M17 6.5h3M15 4.5v4M4 12h3M11 12h9M9 10v4M4 17.5h11M19 17.5h1M17 15.5v4',
  'pin': 'M9 3.5h6l-1 6 3.5 3.5h-11L10 9.5zM12 13v7.5',
  'menu': 'M4 6.5h16M4 12h16M4 17.5h16',
  'cli': 'M4 17l5.5-5L4 7M12 19h8',
  'billing': 'M5 3.5h14v17l-3-2-2.5 2-1.5-1.2-1.5 1.2-2.5-2-3 2zM8.5 8h7M8.5 12h7M8.5 16h4',
  'dashboard': 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  'rocket': 'M12 15.5 8.5 12c1.2-4.5 4.6-7.8 11-8.5-.7 6.4-4 9.8-8.5 11zM8.5 12l-4 .5 2.6-3.5h4M12 15.5l-.5 4 3.5-2.6v-4M5.5 18.5c-1 .5-1.5 1.5-1.5 2 .5 0 1.5-.5 2-1.5',
  'bank': 'M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18',
  'msp': `M4 20c0-2.8 2.2-4.5 5-4.5M15 20c0-2.8 2.2-4.5 5-4.5${circle(9, 9, 3)}${circle(18, 9, 2.5)}`,
  'filter': 'M4 5h16l-6 7.5V19l-4 1.5v-8z',
  'eraser': 'M8.5 20.5h12M4.5 15.5 14 6l5 5-9.5 9.5h-3z'
};

const SVG = 'http://www.w3.org/2000/svg';
export function icon(name, {label, className, filled} = {}) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', ['icon', filled && 'filled', className].filter(Boolean).join(' '));
  if (label) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); }
  else svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name] || ICONS['info']);
  svg.append(path);
  return svg;
}
