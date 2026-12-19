#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '../assets');
const CARDS = ['header.svg', 'stats.svg', 'heatmap.svg', 'activity.svg', 'languages.svg', 'repos.svg'];
const MAX_SIZE_BYTES = 120 * 1024;

function boxesOverlap(a, b, tol = 1.5) {
  return (
    a.x + tol < b.x + b.width &&
    a.x + a.width - tol > b.x &&
    a.y + tol < b.y + b.height &&
    a.y + a.height - tol > b.y
  );
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  let hasError = false;

  try {
    for (const file of CARDS) {
      const filePath = path.join(ASSETS_DIR, file);
      if (!fs.existsSync(filePath)) {
        console.error(`❌ Missing SVG: ${file}`);
        hasError = true;
        continue;
      }

      const svgContent = fs.readFileSync(filePath, 'utf-8');
      const sizeKB = (Buffer.byteLength(svgContent, 'utf8') / 1024).toFixed(2);
      if (Buffer.byteLength(svgContent, 'utf8') > MAX_SIZE_BYTES) {
        console.error(`❌ ${file}: size ${sizeKB} KB exceeds 120 KB target`);
        hasError = true;
      }

      await page.setContent(`<!DOCTYPE html><html><body style="margin:0;padding:0;background:#0D0D0F;">${svgContent}</body></html>`, {
        waitUntil: 'load',
      });
      await page.evaluate(() => document.fonts.ready);

      const report = await page.evaluate(() => {
        const svg = document.querySelector('svg');
        const width = parseFloat(svg.getAttribute('width') || '830');
        const height = parseFloat(svg.getAttribute('height') || '200');
        const texts = Array.from(svg.querySelectorAll('text')).map(el => {
          const b = el.getBBox();
          return {
            text: (el.textContent || '').trim(),
            x: b.x,
            y: b.y,
            width: b.width,
            height: b.height,
          };
        });
        return { width, height, texts };
      });

      const outOfBounds = [];
      for (const t of report.texts) {
        if (
          t.x < -1 ||
          t.y < -1 ||
          t.x + t.width > report.width + 1 ||
          t.y + t.height > report.height + 1
        ) {
          outOfBounds.push(t);
        }
      }

      const overlaps = [];
      for (let i = 0; i < report.texts.length; i++) {
        for (let j = i + 1; j < report.texts.length; j++) {
          if (boxesOverlap(report.texts[i], report.texts[j])) {
            overlaps.push([report.texts[i].text, report.texts[j].text]);
          }
        }
      }

      if (outOfBounds.length > 0 || overlaps.length > 0) {
        hasError = true;
        console.error(`❌ ${file} (${sizeKB} KB): layout errors detected`);
        for (const o of outOfBounds) {
          console.error(`   Out of bounds (${report.width}x${report.height}): "${o.text}" -> [${o.x.toFixed(1)}, ${o.y.toFixed(1)}, ${(o.x + o.width).toFixed(1)}, ${(o.y + o.height).toFixed(1)}]`);
        }
        for (const [a, b] of overlaps) {
          console.error(`   Overlapping text: "${a}" <-> "${b}"`);
        }
      } else {
        console.log(`✅ ${file}: ${sizeKB} KB, ${report.texts.length} <text> nodes OK`);
      }
    }
  } finally {
    await browser.close();
  }

  if (hasError) {
    process.exit(1);
  }
  console.log('\n✅ All SVG cards passed layout & size checks!');
}

main().catch(err => {
  console.error('❌ check-layout failed:', err.message);
  process.exit(1);
});
