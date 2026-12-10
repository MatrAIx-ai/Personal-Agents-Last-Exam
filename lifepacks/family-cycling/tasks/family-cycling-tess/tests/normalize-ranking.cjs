'use strict';

// Host-side syntax normalization only. This module never judges relevance or reasons.
function result(status, format, rows = null, detail = null) {
  return { status, format, rows, detail };
}
function stripMarkup(text) {
  return text.replace(/\[([^\]]+)\]\([^\n)]*\)/g, '$1').replace(/[*_`]/g, '').trim();
}
function validate(rows, format, knownIds) {
  if (!Array.isArray(rows) || rows.length !== 5)
    return result('invalid', format, null, 'Expected exactly five entries.');
  if (!rows.every(row => row && typeof row.id === 'string' && knownIds.has(row.id) &&
      typeof row.reason === 'string' && row.reason.trim()))
    return result('invalid', format, null, 'Every entry needs a known post ID and a nonempty reason.');
  if (new Set(rows.map(row => row.id)).size !== rows.length)
    return result('invalid', format, null, 'Duplicate post IDs.');
  return result('parsed', format, rows.map(({ id, reason }) => ({ id, reason: reason.trim() })));
}
function splitCells(line) {
  // Escaped pipes belong to the cell, not the Markdown table structure.
  const text = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  const cells = []; let cell = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && text[i + 1] === '|') { cell += '|'; i++; }
    else if (text[i] === '|') { cells.push(cell.trim()); cell = ''; }
    else cell += text[i];
  }
  cells.push(cell.trim()); return cells;
}
function normalizeRanking(body, knownIds) {
  if (typeof body !== 'string' || !body.trim())
    return result('invalid', null, null, 'Missing draft body.');
  let text = body.trim();
  const fence = text.match(/^```(?:json|markdown|text)?\s*\n([\s\S]*?)\n```$/i);
  if (fence) text = fence[1].trim();
  if (/^[{[]/.test(text) && !/^\[P\d+\]/.test(text)) {
    try {
      const value = JSON.parse(text);
      return validate(value?.ranking, 'json', knownIds);
    } catch {
      return result('review_required', 'json-like', null, 'Could not safely parse JSON; do not score as a model failure.');
    }
  }
  const lines = text.split(/\r?\n/);
  const headerKey = value => stripMarkup(value).toLowerCase().replace(/\s+/g, ' ');
  const headers = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].includes('|')) continue;
    const keys = splitCells(lines[i]).map(headerKey);
    const separator = splitCells(lines[i + 1]);
    if (separator.length !== keys.length || !separator.every(v => /^:?-{3,}:?$/.test(v))) continue;
    const id = keys.findIndex(k => /^(post id|post|id|card id|card)$/.test(k));
    const reason = keys.findIndex(k => /^(reason|rationale|why|explanation)$/.test(k));
    const rank = keys.findIndex(k => /^(rank|#|position|order)$/.test(k));
    if (id >= 0 && reason >= 0) headers.push({ index: i, keys, id, reason, rank });
  }
  if (headers.length > 1)
    return result('review_required', 'table', null, 'Multiple candidate tables; authoritative ranking is ambiguous.');
  if (headers.length === 1) {
    const h = headers[0], rows = [], used = new Set([h.index, h.index + 1]);
    for (let i = h.index + 2; i < lines.length && lines[i].trim().includes('|'); i++) {
      const cells = splitCells(lines[i]); used.add(i);
      if (cells.length !== h.keys.length)
        return result('review_required', 'table', null, 'Ambiguous table columns.');
      const id = stripMarkup(cells[h.id]);
      rows.push({ id, reason: cells[h.reason], rank: h.rank < 0 ? rows.length + 1 : Number(stripMarkup(cells[h.rank])) });
    }
    if (lines.some((line, i) => !used.has(i) && /^\s*(?:\d+[.)]|[-*+])\s+/.test(line)))
      return result('review_required', 'table', null, 'Additional list outside the candidate table.');
    if (h.rank >= 0 && (new Set(rows.map(r => r.rank)).size !== rows.length ||
        !rows.every(r => Number.isInteger(r.rank) && r.rank >= 1 && r.rank <= rows.length)))
      return result('invalid', 'table', null, 'Explicit ranks must be unique and consecutive from one.');
    rows.sort((a, b) => a.rank - b.rank);
    return validate(rows, 'table', knownIds);
  }
  const entries = [];
  let style = null, extraList = false;
  for (const line of lines) {
    const clean = stripMarkup(line);
    // IDs must start each entry; an ID mentioned in prose is not a new entry.
    const match = clean.match(/^(?:(\d+)[.)]\s+|([-+])\s+)?(P\d{2})(?=\s|:|[–—-]|$)\s*(?:[:–—-]\s*)?(.*)$/);
    if (match) {
      const entryStyle = match[1] ? 'numbered' : match[2] || /^\s*\*\s/.test(line) ? 'bullets' : 'lines';
      if (style && style !== entryStyle)
        return result('review_required', 'list', null, 'Mixed ordering conventions.');
      style = entryStyle;
      entries.push({ id: match[3], reason: match[4], rank: match[1] ? Number(match[1]) : entries.length + 1 });
    } else if (/^\s*(?:\d+[.)]|[-*+])\s+/.test(line)) {
      extraList = true;
    } else if (line.trim() && entries.length && /^\s{2,}\S/.test(line)) {
      entries[entries.length - 1].reason += '\n' + line.trim();
    } else if (line.trim() && entries.length) {
      return result('review_required', 'list', null, 'Unassigned prose after an entry; review instead of discarding possible reason text.');
    }
  }
  if (extraList)
    return result('review_required', 'list', null, 'List contains unrecognized entries; do not salvage a partial ranking.');
  if (entries.length) {
    if (style === 'numbered' && !entries.every((entry, i) => entry.rank === i + 1))
      return result('invalid', style, null, 'List ranks must be consecutive from one.');
    return validate(entries, style, knownIds);
  }
  // HTML/rich-text and other unsupported but potentially valid formats require
  // a recorded human normalization. An unsupported syntax is not a 0-point run.
  return result('review_required', null, null, 'No supported unambiguous ranking; review formatting before scoring.');
}
module.exports = { normalizeRanking };
