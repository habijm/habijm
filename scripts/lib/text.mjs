/**
 * Text measurement, fitting, wrapping, and formatting helpers for SVG cards.
 * Width estimates are calibrated for Plus Jakarta Sans.
 */

/**
 * Estimate rendered text width in pixels for Plus Jakarta Sans.
 * @param {string} text
 * @param {number} fontSize
 * @param {number} [weight=500]
 * @returns {number}
 */
export function estimateWidth(text, fontSize, weight = 500) {
  if (!text) return 0;
  const str = String(text);

  // Average glyph advance ratio for Plus Jakarta Sans
  let baseRatio = 0.55;
  if (weight >= 800) {
    baseRatio = 0.60;
  } else if (weight >= 700) {
    baseRatio = 0.58;
  }

  let totalEm = 0;
  for (const ch of str) {
    if (ch === ' ') {
      totalEm += 0.28;
    } else if ('ilIj1.,:;\'|!'.includes(ch)) {
      totalEm += baseRatio * 0.5;
    } else if ('ftjr()[]{}-'.includes(ch)) {
      totalEm += baseRatio * 0.65;
    } else if ('mwMW@#%&'.includes(ch)) {
      totalEm += baseRatio * 1.45;
    } else if (ch >= 'A' && ch <= 'Z') {
      totalEm += baseRatio * 1.15;
    } else {
      totalEm += baseRatio;
    }
  }

  return totalEm * fontSize;
}

/**
 * Shrink font size from `base` down to `min` until `text` fits within `maxWidth`.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} base
 * @param {number} min
 * @param {number} [weight=800]
 * @returns {number}
 */
export function fitFontSize(text, maxWidth, base, min, weight = 800) {
  let size = base;
  while (size > min && estimateWidth(text, size, weight) > maxWidth) {
    size -= 1;
  }
  return Math.max(min, size);
}

/**
 * Truncate a single line with "…" so it fits within `maxWidth`.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} fontSize
 * @param {number} [weight=500]
 * @returns {string}
 */
export function truncateText(text, maxWidth, fontSize, weight = 500) {
  const str = String(text || '').trim();
  if (!str) return '';
  if (estimateWidth(str, fontSize, weight) <= maxWidth) return str;

  const ellipsis = '…';
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = str.slice(0, mid).trimEnd() + ellipsis;
    if (estimateWidth(candidate, fontSize, weight) <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? str.slice(0, lo).trimEnd() + ellipsis : ellipsis;
}

/**
 * Wrap text into at most `maxLines` lines fitting `maxWidth`, appending "…" if truncated.
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} fontSize
 * @param {number} maxLines
 * @param {number} [weight=500]
 * @returns {string[]}
 */
export function wrapLines(text, maxWidth, fontSize, maxLines, weight = 500) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 0) return [];

  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;

    if (estimateWidth(candidate, fontSize, weight) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (!current) {
      // Single long word that exceeds maxWidth
      if (lines.length === maxLines - 1) {
        lines.push(truncateText(word, maxWidth, fontSize, weight));
        return lines;
      }
      // Split long word cleanly
      let cut = word.length;
      while (cut > 1 && estimateWidth(word.slice(0, cut), fontSize, weight) > maxWidth) {
        cut--;
      }
      lines.push(word.slice(0, cut));
      words.splice(i + 1, 0, word.slice(cut));
      current = '';
      continue;
    }

    if (lines.length === maxLines - 1) {
      const remaining = [current, ...words.slice(i)].join(' ');
      lines.push(truncateText(remaining, maxWidth, fontSize, weight));
      return lines;
    }

    lines.push(current);
    current = word;
  }

  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else if (lines.length > 0) {
      lines[lines.length - 1] = truncateText(
        `${lines[lines.length - 1]} ${current}`,
        maxWidth,
        fontSize,
        weight
      );
    }
  }

  return lines.slice(0, maxLines);
}

/**
 * Format singular/plural count + noun, e.g. plural(1, "active day") -> "1 active day".
 * @param {number} n
 * @param {string} singular
 * @param {string} [pluralForm]
 * @returns {string}
 */
export function plural(n, singular, pluralForm) {
  const form = n === 1 ? singular : (pluralForm || `${singular}s`);
  return `${n} ${form}`;
}
