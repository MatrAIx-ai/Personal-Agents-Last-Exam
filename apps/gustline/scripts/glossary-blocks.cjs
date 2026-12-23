'use strict';
// The NWS glossary's definitions with their structure, read from the saved glossary pages (GUSTLINE_RAW/glossary/
// glossary-*.html): paragraphs of text runs (bold where the page is bold), bulleted lists and tables, as data, not
// HTML, so a page can draw them as text. Used by scripts/real-reference.cjs; returns [{term, blocks}] in site order.
const fs = require('node:fs'), path = require('node:path');

const decode = s => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&deg;/g, '°');
const flat = s => decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ');
// Text runs of an inline fragment: bold kept, line breaks as "\n", other tags dropped.
function runs(html) {
  const out = [];
  const push = (text, b) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && !!last.b === !!b) last.text += text; else out.push(b ? {text, b: true} : {text});
  };
  for (const part of html.split(/(<b\b[^>]*>[\s\S]*?<\/b>|<strong\b[^>]*>[\s\S]*?<\/strong>|<br\s*\/?>)/i)) {
    if (/^<br/i.test(part)) push('\n', false);
    else if (/^<(b|strong)\b/i.test(part)) push(flat(part), true);
    else push(flat(part), false);
  }
  // Collapse spaces around line breaks and at the ends.
  for (const r of out) r.text = r.text.replace(/ *\n */g, '\n');
  if (out.length) { out[0].text = out[0].text.replace(/^\s+/, ''); out[out.length - 1].text = out[out.length - 1].text.replace(/\s+$/, ''); }
  return out.filter(r => r.text);
}
// A definition's blocks: paragraphs between lists and tables.
function blocks(dd) {
  const out = [];
  for (const piece of dd.split(/(<ul\b[\s\S]*?<\/ul>|<ol\b[\s\S]*?<\/ol>|<table\b[\s\S]*?<\/table>)/i)) {
    if (/^<(ul|ol)\b/i.test(piece)) {
      const items = [...piece.matchAll(/<li\b[^>]*>([\s\S]*?)(?=<li\b|<\/ul>|<\/ol>)/gi)].map(m => runs(m[1])).filter(r => r.length);
      if (items.length) out.push({list: items});
    } else if (/^<table\b/i.test(piece)) {
      const rows = [...piece.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => [...m[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(c => flat(c[1]).trim()));
      if (rows.length) out.push({table: rows.filter(r => r.length)});
    } else {
      for (const para of piece.split(/<\/?p\b[^>]*>/i)) { const r = runs(para); if (r.length) out.push({text: r}); }
    }
  }
  return out;
}
function glossaryBlocks(raw) {
  const dir = path.join(raw, 'glossary'), out = [];
  const pages = ['number', ...'abcdefghijklmnopqrstuvwxyz'].map(l => path.join(dir, `glossary-${l}.html`)).filter(f => fs.existsSync(f));
  for (const f of pages) {
    const html = fs.readFileSync(f, 'utf8');
    for (const m of html.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/gi)) out.push({term: flat(m[1]).trim(), blocks: blocks(m[2])});
  }
  return out;
}
module.exports = {glossaryBlocks};
