// Visitwise GUI controller (served by the PALE Web Host as /app.js). Plain ES modules, no build step.
// Every business read and write goes through the Host's /api/call bridge to the Agent MCP tools.
import {start} from './src/router.js';

start().catch(error => {
  const root = document.getElementById('app');
  root.replaceChildren();
  const box = document.createElement('div');
  box.className = 'fatal';
  const h = document.createElement('h1');
  h.textContent = 'Visitwise could not start';
  const p = document.createElement('p');
  p.textContent = error && error.message ? error.message : 'Unknown error';
  box.append(h, p);
  root.append(box);
  root.setAttribute('aria-busy', 'false');
});
