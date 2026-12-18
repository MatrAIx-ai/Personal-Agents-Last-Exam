#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');

const USAGE = 'Usage: node apps/mendwell-pharmacy/evidence/tools/mhtml-shadow.cjs <saved page .mhtml>';
const SKIP = new Set(['script', 'style', 'noscript', 'title', 'head', 'textarea', 'svg', 'math']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const CONTROL = new Set(['button', 'select', 'textarea', 'summary', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const ROLES = new Set(['button', 'link', 'tab', 'menuitem', 'heading']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function headersOf(block) {
  const out = {};
  for (const line of block.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const at = line.indexOf(':');
    if (at > 0) out[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
  }
  return out;
}

function decode(body, encoding) {
  if (/base64/i.test(encoding || '')) return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
  if (/quoted-printable/i.test(encoding || '')) {
    const bytes = [];
    const text = body.replace(/=\r?\n/g, '');
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(text.slice(i + 1, i + 3))) { bytes.push(parseInt(text.slice(i + 1, i + 3), 16)); i += 2; }
      else bytes.push(...Buffer.from(text[i], 'utf8'));
    }
    return Buffer.from(bytes).toString('utf8');
  }
  return body;
}

function mainDocument(raw) {
  const split = raw.search(/\r?\n\r?\n/);
  if (split < 0) throw Error('This file has no MHTML header.');
  const top = headersOf(raw.slice(0, split));
  const boundary = /boundary="?([^";]+)"?/i.exec(top['content-type'] || '')?.[1];
  if (!boundary) throw Error('This file is not a multipart MHTML file (no boundary in its Content-Type).');
  const parts = raw.split('--' + boundary).slice(1).filter(p => !p.startsWith('--')).map(p => {
    const p2 = p.replace(/^\r?\n/, ''), cut = p2.search(/\r?\n\r?\n/);
    return { headers: headersOf(p2.slice(0, cut)), body: p2.slice(cut).replace(/^\r?\n\r?\n/, '') };
  });
  const wanted = top['snapshot-content-location'];
  const html = parts.filter(p => /^text\/html/i.test(p.headers['content-type'] || ''));
  const main = html.find(p => wanted && p.headers['content-location'] === wanted) || html[0];
  if (!main) throw Error('This MHTML file has no text/html part.');
  return { parts: parts.length, html: decode(main.body, main.headers['content-transfer-encoding']) };
}

const unescape = text => text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? m);

function attributesOf(text) {
  const out = {}, re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (let m; (m = re.exec(text));) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return out;
}

function count(html) {
  const out = { shadow_roots: 0, shadow_roots_with_style: 0, text_characters: { light: 0, shadow: 0 }, controls_and_headings: { light: 0, shadow: 0 } };
  const templates = [], skip = [];
  let body = false;
  const shadow = () => templates.some(t => t.shadow);
  const inert = () => templates.some(t => !t.shadow);
  const tag = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/y;
  let i = 0;
  while (i < html.length) {
    if (html.startsWith('<!--', i)) { const end = html.indexOf('-->', i + 4); i = end < 0 ? html.length : end + 3; continue; }
    if (html[i] === '<') {
      tag.lastIndex = i;
      const m = tag.exec(html);
      if (m) {
        const closing = m[1] === '/', name = m[2].toLowerCase(), attrs = attributesOf(m[3] || '');
        i = tag.lastIndex;
        if (name === 'body' && !closing) body = true;
        if (name === 'template') {
          if (!closing) {
            const isShadow = 'shadowrootmode' in attrs || 'shadowmode' in attrs;
            templates.push({ shadow: isShadow, style: false });
            if (isShadow && !inert()) out.shadow_roots++;
          } else {
            const t = templates.pop();
            if (t && t.shadow && t.style && !inert()) out.shadow_roots_with_style++;
          }
          continue;
        }
        if (!closing && name === 'style') { const t = [...templates].reverse().find(x => x.shadow); if (t) t.style = true; }
        if (!closing && name === 'link' && /stylesheet/i.test(attrs.rel || '')) { const t = [...templates].reverse().find(x => x.shadow); if (t) t.style = true; }
        if (SKIP.has(name) && !m[4] && !VOID.has(name)) {
          if (!closing) {
            if (['script', 'style', 'textarea', 'title'].includes(name)) {
              const end = html.toLowerCase().indexOf('</' + name, i);
              if (name === 'textarea' && body && !inert()) out.controls_and_headings[shadow() ? 'shadow' : 'light']++;
              i = end < 0 ? html.length : end;
              continue;
            }
            skip.push(name);
          } else if (skip[skip.length - 1] === name) skip.pop();
          continue;
        }
        if (!closing && body && !inert() && !skip.length) {
          const control = CONTROL.has(name) || (name === 'a' && 'href' in attrs) || (name === 'input' && (attrs.type || '').toLowerCase() !== 'hidden') || ROLES.has((attrs.role || '').toLowerCase());
          if (control) out.controls_and_headings[shadow() ? 'shadow' : 'light']++;
        }
        continue;
      }
    }
    const next = html.indexOf('<', i + 1), end = next < 0 ? html.length : next;
    if (body && !inert() && !skip.length) {
      const text = unescape(html.slice(i, end)).replace(/\s+/g, ' ').trim();
      out.text_characters[shadow() ? 'shadow' : 'light'] += [...text].length;
    }
    i = end;
  }
  for (const k of ['text_characters', 'controls_and_headings']) out[k].total = out[k].light + out[k].shadow;
  return out;
}

function main() {
  const file = process.argv[2];
  if (!file || process.argv.length > 3) { console.error(USAGE); process.exitCode = 2; return; }
  const bytes = fs.readFileSync(file);
  const { parts, html } = mainDocument(bytes.toString('utf8'));
  const counts = count(html);
  console.log(JSON.stringify({ file: require('node:path').basename(file), bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), parts, main_document_characters: html.length, ...counts,
    note: 'Counted from the saved file without a browser: shadow roots are the declarative <template shadowrootmode> or <template shadowmode> elements the save wrote; text characters are the body text outside script, style and inert templates, with whitespace runs counted as one space; controls and headings are buttons, links with an address, inputs other than hidden ones, selects, text areas, summaries, h1 to h6 and elements with a button, link, tab, menu item or heading role. Nothing is written.' }, null, 2));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { mainDocument, count, decode };
