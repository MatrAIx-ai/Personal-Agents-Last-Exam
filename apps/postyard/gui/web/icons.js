const shapes = {
  home: 'M3 11l9-8 9 8v10h-6v-7H9v7H3z',
  notes: 'M3 4h18v13H9l-6 4z M7 9h10 M7 13h6',
  dashboard: 'M3 3h7v9H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 16h7v5H3z',
  bell: 'M4 17h16l-2-3V9a6 6 0 00-12 0v5z M10 20q2 3 4 0',
  profile: 'M16 7a4 4 0 11-8 0 4 4 0 018 0 M4 21a8 8 0 0116 0',
  check: 'M4 4h16v16H4z M7 12l3 3 6-7',
  search: 'M16 10a6 6 0 11-12 0 6 6 0 0112 0 M15 15l6 6',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  pen: 'M4 16L16 4l4 4L8 20H4z M13 7l4 4',
  down: 'M6 9l6 6 6-6',
  reach: 'M4 20v-6 M10 20V9 M16 20V4',
  reply: 'M3 4h18v13H9l-6 4z',
  clock: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0 M12 6v6l4 2',
  repost: 'M2 8l4-4 4 4 M6 5v10a3 3 0 003 3h3 M22 16l-4 4-4-4 M18 19V9a3 3 0 00-3-3h-3',
  arrow: 'M4 12h15 M14 6l6 6-6 6',
  hash: 'M9 3L6 21 M17 3l-3 18 M3 9h18 M2 15h18',
  trash: 'M4 6h16 M9 6V3h6v3 M6 7l1 14h10l1-14',
  back: 'M20 12H4 M10 6l-6 6 6 6',
  link: 'M9 15l6-6 M7 13l-2 2a3 3 0 004 4l3-3 M12 8l3-3a3 3 0 014 4l-2 2',
};
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    p = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', shapes[name]);
  svg.append(p);
  return svg;
}
