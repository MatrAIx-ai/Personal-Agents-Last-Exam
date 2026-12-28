/*
 * The Appearance theme. applyTheme(theme) takes "light", "dark" or "system" and sets
 * the class the dark styles hang on; "system" follows the browser's colour scheme and
 * changes with it.
 */
const media = window.matchMedia('(prefers-color-scheme: dark)');
let current = 'system';
const draw = () => document.documentElement.classList.toggle('theme-dark', current === 'dark' || (current === 'system' && media.matches));
media.addEventListener('change', draw);

export function applyTheme(theme) {
  current = theme || 'system';
  draw();
}
