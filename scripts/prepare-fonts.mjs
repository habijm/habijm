#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.join(__dirname, '../assets/fonts');

// Basic Latin (space..~) + middle dot, en-dash, em-dash, ellipsis, right arrow, star
const UNICODES = 'U+0020-007E,U+00B7,U+2013,U+2014,U+2026,U+2192,U+2605';

console.log('Subsetting and converting fonts to base64...\n');

const fonts = [
  { file: 'PlusJakartaSans-500.ttf', weight: 500, name: 'Medium' },
  { file: 'PlusJakartaSans-700.ttf', weight: 700, name: 'Bold' },
  { file: 'PlusJakartaSans-800.ttf', weight: 800, name: 'ExtraBold' },
];

let totalSize = 0;
const fontData = {};

function subsetFont(inputPath, outputPath) {
  execFileSync('python', [
    '-m',
    'fontTools.subset',
    inputPath,
    `--unicodes=${UNICODES}`,
    '--layout-features=kern,liga',
    '--no-hinting',
    '--desubroutinize',
    `--output-file=${outputPath}`,
  ], { stdio: 'pipe' });
}

for (const font of fonts) {
  const filePath = path.join(FONTS_DIR, font.file);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ${font.file} not found`);
    continue;
  }

  let targetPath = filePath;
  const subsetPath = path.join(FONTS_DIR, `.subset-${font.file}`);
  try {
    subsetFont(filePath, subsetPath);
    if (fs.existsSync(subsetPath)) {
      targetPath = subsetPath;
    }
  } catch (err) {
    console.warn(`⚠️  Subset failed for ${font.file}, using full font: ${err.message}`);
  }

  const buffer = fs.readFileSync(targetPath);
  if (targetPath === subsetPath) {
    fs.unlinkSync(subsetPath);
  }

  const base64 = buffer.toString('base64');
  const sizeKB = buffer.length / 1024;
  const base64KB = base64.length / 1024;
  totalSize += base64KB;

  const faceCss = `
  @font-face {
    font-family: 'Plus Jakarta Sans';
    font-style: normal;
    font-weight: ${font.weight};
    font-display: swap;
    src: url('data:font/ttf;base64,${base64}') format('truetype');
  }`;

  fontData[font.weight] = {
    name: font.name,
    css: faceCss,
    size: sizeKB.toFixed(2),
    base64Size: base64KB.toFixed(2),
  };

  console.log(`✓ ${font.name} (${font.weight}): ${sizeKB.toFixed(2)} KB → ${base64KB.toFixed(2)} KB base64`);
}

console.log(`\nTotal embedded size (all 3 weights): ${totalSize.toFixed(2)} KB`);

const weightsCss = Object.fromEntries(
  Object.entries(fontData).map(([w, d]) => [w, d.css])
);
const css = Object.values(weightsCss).join('');

const output = {
  css,
  weights: weightsCss,
  unicodes: UNICODES,
  sizes: Object.fromEntries(
    Object.entries(fontData).map(([w, d]) => [w, `${d.base64Size} KB`])
  ),
  totalKB: totalSize.toFixed(2),
};

fs.writeFileSync(
  path.join(FONTS_DIR, 'fonts.json'),
  JSON.stringify(output, null, 2)
);

console.log('\n✅ Subsetted font data saved to assets/fonts/fonts.json');
