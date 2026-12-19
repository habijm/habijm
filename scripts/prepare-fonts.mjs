#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.join(__dirname, '../assets/fonts');

console.log('Converting fonts to base64...\n');

const fonts = [
  { file: 'PlusJakartaSans-500.ttf', weight: 500, name: 'Medium' },
  { file: 'PlusJakartaSans-700.ttf', weight: 700, name: 'Bold' },
  { file: 'PlusJakartaSans-800.ttf', weight: 800, name: 'ExtraBold' },
];

let totalSize = 0;
const fontData = {};

for (const font of fonts) {
  const filePath = path.join(FONTS_DIR, font.file);
  
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ${font.file} not found`);
    continue;
  }
  
  const buffer = fs.readFileSync(filePath);
  const base64 = buffer.toString('base64');
  const sizeKB = buffer.length / 1024;
  const base64KB = base64.length / 1024;
  
  totalSize += base64KB;
  
  fontData[font.weight] = {
    name: font.name,
    base64: `data:font/ttf;base64,${base64}`,
    size: sizeKB.toFixed(2),
    base64Size: base64KB.toFixed(2),
  };
  
  console.log(`✓ ${font.name} (${font.weight}): ${sizeKB.toFixed(2)} KB → ${base64KB.toFixed(2)} KB base64`);
}

console.log(`\nTotal embedded size: ${totalSize.toFixed(2)} KB`);

// Generate CSS
const css = Object.entries(fontData).map(([weight, data]) => `
  @font-face {
    font-family: 'Plus Jakarta Sans';
    font-style: normal;
    font-weight: ${weight};
    font-display: swap;
    src: url('${data.base64}') format('truetype');
  }`).join('');

// Save to file for generator to use
const output = {
  css,
  sizes: Object.fromEntries(
    Object.entries(fontData).map(([w, d]) => [w, `${d.base64Size} KB`])
  ),
  totalKB: totalSize.toFixed(2),
};

fs.writeFileSync(
  path.join(FONTS_DIR, 'fonts.json'),
  JSON.stringify(output, null, 2)
);

console.log(`\n✅ Font data saved to fonts.json`);
console.log(`   Total size per SVG: ~${totalSize.toFixed(2)} KB`);

if (totalSize > 300) {
  console.warn(`\n⚠️  Warning: Total size ${totalSize.toFixed(2)} KB exceeds 300 KB target`);
  console.warn(`   Consider subsetting fonts or using fewer weights`);
}
