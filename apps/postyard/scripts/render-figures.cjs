#!/usr/bin/env node
'use strict';
// Build-time rasterizer for article figures, called by scripts/article_figures.py.
// Reads a JSON list of jobs on stdin and writes one PNG per job. Needs Playwright and Chrome,
// and for diagrams the mermaid browser bundle (MERMAID_JS=.../mermaid/dist/mermaid.min.js).
// The App itself never loads mermaid or remote files.
const fs = require('node:fs');
const { chromium } = require('playwright');

(async () => {
  const jobs = JSON.parse(fs.readFileSync(0, 'utf8'));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 2 });
  await page.route('**/*', (route) => (route.request().url().startsWith('data:') ? route.continue() : route.abort()));
  const results = [];
  try {
    for (const job of jobs) {
      const background = job.background || '#ffffff';
      await page.setContent('<!doctype html><body style="margin:0;background:' + background + '"><div id="f" style="display:inline-block;line-height:0"></div></body>');
      let size;
      if (job.kind === 'mermaid') {
        await page.addScriptTag({ path: process.env.MERMAID_JS });
        size = await page.evaluate(async (source) => {
          window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' });
          const { svg } = await window.mermaid.render('diagram', source);
          const box = document.getElementById('f');
          box.style.padding = '12px';
          box.innerHTML = svg;
          const el = box.querySelector('svg');
          const { width, height } = el.viewBox.baseVal;
          el.removeAttribute('style');
          el.setAttribute('width', width);
          el.setAttribute('height', height);
          return { width: Math.ceil(width) + 24, height: Math.ceil(height) + 24 };
        }, job.source);
      } else {
        const svg = fs.readFileSync(job.input, 'utf8');
        size = await page.evaluate(async ({ svg, limit }) => {
          const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
          const fixed = (name) => (/^[\d.]+(px)?$/.test(root.getAttribute(name) || '') ? parseFloat(root.getAttribute(name)) : 0);
          const view = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
          let width = fixed('width'), height = fixed('height');
          if ((!width || !height) && view.length === 4) {
            // An SVG without a fixed size fills the column on the original site.
            width = Math.max(view[2], 640);
            height = (width * view[3]) / view[2];
          }
          const img = new Image();
          if (width && height) {
            if (view.length !== 4) root.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
            root.setAttribute('width', width);
            root.setAttribute('height', height);
          }
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root));
          await img.decode();
          width = width || img.naturalWidth;
          height = height || img.naturalHeight;
          const scale = Math.min(1, limit / width);
          img.width = Math.round(width * scale);
          img.height = Math.round(height * scale);
          document.getElementById('f').append(img);
          return { width: img.width, height: img.height };
        }, { svg, limit: job.limit || 1200 });
      }
      await page.locator('#f').screenshot({ path: job.output });
      results.push(size);
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(results));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
