'use strict';
// Checks that the text of an imported article and the pictures shown with it agree.

const STRONG = '(?:screenshots?|screen ?shots?|diagrams?|flowcharts?|figures?|illustrations?|infographics?|charts?|plots?)';
const ANY = '(?:' + STRONG + '|graphs?|pictures?|photos?|photographs?|images?|matrix|animations?|visuali[sz]ations?|heatmaps?)';
const ADJ = '(?:(?!(?:and|or|of|to|in|on|for|with|is|are|that)\\b)[\\w-]+\\s+){0,2}';
const REFERENCES = [
  ['below', new RegExp('\\b' + ANY + '\\s+below\\b', 'gi')],
  ['below', new RegExp('\\b(?:following|below)\\s+' + ADJ + ANY + '\\b', 'gi')],
  ['above', new RegExp('\\b' + ANY + '\\s+above\\b', 'gi')],
  ['above', new RegExp('\\b(?:above|preceding)\\s+' + ADJ + ANY + '\\b', 'gi')],
  ['either', new RegExp('\\b(?:this|these|the|accompanying)\\s+' + ADJ + STRONG + '\\b(?!\\s+out\\b)', 'gi')],
  ['either', /\b(?:seen|shown|see|illustrated|depicted)\s+in\s+(?:the|this|these)\s+(?:[\w-]+\s+)?(?:graphs?|images?|pictures?|photos?|matrix)\b/gi],
  ['either', /\b(?:figure|fig\.)\s*\d+\b/gi],
];
const LEFTOVER = /(?<![#\w])!\[[^\]\n]*\][([]|<img\b|<figure\b|<figcaption\b|\{\{[<%]?\s*(?:figure|image|mermaid)\b/i;
const DIAGRAM = /\bsequenceDiagram\b|\b(?:stateDiagram(?:-v2)?|classDiagram|erDiagram|gitGraph)\b|^\s*(?:graph|flowchart)\s+(?:LR|RL|TB|TD|BT)\b|^\s*(?:`{3,}|~{3,})\s*(?:mermaid|plantuml|graphviz|dot)\b|@startuml|\bdigraph\s+\w*\s*\{|\bparticipant\s+\w+\s+as\s/m;

// Prose lines with their index, skipping fenced and indented code and inline code spans.
function proseLines(body) {
  const out = [];
  let close = null;
  let indented = false;
  const lines = body.split('\n');
  lines.forEach((line, i) => {
    if (close) {
      if (close.test(line)) close = null;
      return;
    }
    const fence = line.match(/^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})/);
    if (fence) {
      close = new RegExp('^[ \\t]*(?:>[ \\t]*)*' + fence[1][0] + '{' + fence[1].length + ',}\\s*$');
      return;
    }
    if (!line.trim()) return;
    const deep = /^(?: {4}|\t)/.test(line);
    indented = deep && (indented || (!lines[i - 1]?.trim() && !/^\s*(?:[-+*]|\d+[.)])\s/.test(line)));
    if (indented) return;
    out.push([i, line.replace(/(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)/g, '').replace(/https?:\/\/\S+/g, '')]);
  });
  return out;
}

// figures: [{line}] where line is the body line the picture stands before.
function figureProblems(body, figures = []) {
  const problems = [];
  const diagram = body.match(DIAGRAM);
  if (diagram) problems.push('raw diagram source: ' + diagram[0].trim());
  for (const [i, line] of proseLines(body)) {
    const left = line.match(LEFTOVER);
    if (left) problems.push('leftover image markup: ' + left[0]);
    const above = figures.some(f => f.line <= i);
    const below = figures.some(f => f.line > i);
    for (const [side, pattern] of REFERENCES) {
      for (const [phrase] of line.matchAll(pattern)) {
        const ok = side === 'above' ? above : side === 'below' ? below : above || below;
        if (!ok) problems.push('no picture for "' + phrase + '"');
      }
    }
  }
  return problems;
}

module.exports = {figureProblems};
