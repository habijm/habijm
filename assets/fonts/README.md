# Plus Jakarta Sans Font Files

## Source
Downloaded from [Google Fonts](https://fonts.google.com/specimen/Plus+Jakarta+Sans)

## License
SIL Open Font License (OFL)

## Weights Used
- **500 (Medium)**: Body text, descriptions
- **700 (Bold)**: Small headings, labels
- **800 (ExtraBold)**: Large numbers, main titles

## Files
- `PlusJakartaSans-500.ttf` - 61.92 KB
- `PlusJakartaSans-700.ttf` - 61.85 KB
- `PlusJakartaSans-800.ttf` - 61.89 KB
- `fonts.json` - Base64 encoded fonts for embedding (~247 KB)

## Usage
Fonts are embedded as base64 data URIs in SVG files via `@font-face`.
Total embedded size per SVG: ~247 KB (under 300 KB target).

## Regenerate
```bash
node scripts/prepare-fonts.mjs
```
