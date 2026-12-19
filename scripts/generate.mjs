#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '../assets');
const GITHUB_TOKEN = process.env.GH_STATS_TOKEN || '';
const USERNAME = 'habijm';

// Colors
const COLORS = {
  bg: '#0D0D0F',
  text: '#FFFFFF',
  textDim: '#9A9AA3',
  lime: '#C6F135',
  pink: '#FF6FB5',
  lavender: '#B9A8F5',
  orange: '#FF5A1F',
  blue: '#2E2BFF',
};

// Font embeds (Space Grotesk 700 and Space Mono 400 subsets for performance)
// Using system fallbacks to keep SVG size under control
const FONTS = `
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@700&amp;family=Space+Mono&amp;display=swap');
    .title { font-family: 'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 700; }
    .label { font-family: 'Space Mono', 'Courier New', monospace; font-weight: 400; letter-spacing: 0.1em; text-transform: uppercase; }
    .number { font-family: 'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-weight: 700; }
    .text { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  </style>
`;

// Escape XML
function escapeXml(unsafe) {
  if (typeof unsafe !== 'string') return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Fetch GitHub API
async function fetchGitHub(endpoint, options = {}) {
  const headers = {
    'Accept': 'application/vnd.github.v3+json',
    'User-Agent': 'github-wrapped-generator',
  };
  
  if (GITHUB_TOKEN) {
    headers['Authorization'] = `token ${GITHUB_TOKEN}`;
  }

  const url = endpoint.startsWith('http') 
    ? endpoint 
    : `https://api.github.com${endpoint}`;

  const response = await fetch(url, { ...options, headers });
  
  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

// Fetch user data
async function fetchUserData() {
  console.log('Fetching user data...');
  const user = await fetchGitHub(`/users/${USERNAME}`);
  return {
    name: user.name || USERNAME,
    bio: user.bio || '',
    publicRepos: user.public_repos || 0,
    followers: user.followers || 0,
  };
}

// Fetch contribution data for 2026
async function fetchContributions() {
  console.log('Fetching contributions...');
  
  const now = new Date();
  const year = now.getFullYear();
  const startDate = `${year}-01-01T00:00:00Z`;
  const endDate = `${year}-12-31T23:59:59Z`;
  
  // Get events (public activity)
  const events = await fetchGitHub(`/users/${USERNAME}/events/public?per_page=100`);
  
  // Parse contribution calendar from events
  const contributionsByDate = {};
  let totalContributions = 0;
  
  for (const event of events) {
    const date = event.created_at.split('T')[0];
    if (date >= startDate.split('T')[0] && date <= endDate.split('T')[0]) {
      contributionsByDate[date] = (contributionsByDate[date] || 0) + 1;
      totalContributions++;
    }
  }
  
  // Calculate streaks
  const dates = Object.keys(contributionsByDate).sort();
  let longestStreak = 0;
  let currentStreak = 0;
  let tempStreak = 0;
  
  for (let i = 0; i < dates.length; i++) {
    if (i === 0 || isConsecutiveDay(dates[i - 1], dates[i])) {
      tempStreak++;
    } else {
      longestStreak = Math.max(longestStreak, tempStreak);
      tempStreak = 1;
    }
  }
  longestStreak = Math.max(longestStreak, tempStreak);
  
  // Current streak (from today backwards)
  const today = now.toISOString().split('T')[0];
  let checkDate = today;
  while (contributionsByDate[checkDate]) {
    currentStreak++;
    checkDate = getPreviousDay(checkDate);
  }
  
  // Best month and day
  const byMonth = {};
  const byDay = {};
  
  for (const [date, count] of Object.entries(contributionsByDate)) {
    const month = date.substring(0, 7);
    const dayOfWeek = new Date(date).getDay();
    byMonth[month] = (byMonth[month] || 0) + count;
    byDay[dayOfWeek] = (byDay[dayOfWeek] || 0) + count;
  }
  
  const bestMonth = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0] || ['2026-01', 0];
  const bestDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || [0, 0];
  
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  
  // Monthly contributions for chart
  const monthlyData = Array(12).fill(0);
  for (const [month, count] of Object.entries(byMonth)) {
    const monthIndex = parseInt(month.split('-')[1]) - 1;
    monthlyData[monthIndex] = count;
  }
  
  return {
    total: totalContributions,
    longestStreak,
    currentStreak,
    bestMonth: monthNames[parseInt(bestMonth[0].split('-')[1]) - 1],
    bestMonthCount: bestMonth[1],
    bestDay: dayNames[bestDay[0]],
    bestDayCount: bestDay[1],
    monthlyData,
  };
}

function isConsecutiveDay(date1, date2) {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return (d2 - d1) === 86400000; // 1 day in ms
}

function getPreviousDay(dateStr) {
  const date = new Date(dateStr);
  date.setDate(date.getDate() - 1);
  return date.toISOString().split('T')[0];
}

// Fetch languages
async function fetchLanguages() {
  console.log('Fetching languages...');
  
  const repos = await fetchGitHub(`/users/${USERNAME}/repos?per_page=100&type=owner`);
  const languageTotals = {};
  let rateLimitHit = false;
  
  for (const repo of repos) {
    if (repo.fork) continue;
    
    // Use repo.language as fallback when rate limited
    if (rateLimitHit && repo.language) {
      languageTotals[repo.language] = (languageTotals[repo.language] || 0) + 1000;
      continue;
    }
    
    try {
      const langs = await fetchGitHub(`/repos/${USERNAME}/${repo.name}/languages`);
      for (const [lang, bytes] of Object.entries(langs)) {
        languageTotals[lang] = (languageTotals[lang] || 0) + bytes;
      }
    } catch (err) {
      if (err.message.includes('403') || err.message.includes('rate limit')) {
        rateLimitHit = true;
        if (repo.language) {
          languageTotals[repo.language] = (languageTotals[repo.language] || 0) + 1000;
        }
      }
    }
  }
  
  const total = Object.values(languageTotals).reduce((a, b) => a + b, 0);
  
  if (total === 0) {
    return [];
  }
  
  const sorted = Object.entries(languageTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  
  const top5Total = sorted.reduce((sum, [, bytes]) => sum + bytes, 0);
  const otherTotal = total - top5Total;
  
  const result = sorted.map(([lang, bytes]) => ({
    name: lang,
    percentage: ((bytes / total) * 100).toFixed(1),
    bytes,
  }));
  
  if (otherTotal > 0) {
    result.push({
      name: 'Other',
      percentage: ((otherTotal / total) * 100).toFixed(1),
      bytes: otherTotal,
    });
  }
  
  return result;
}

// Fetch top repositories
async function fetchTopRepos() {
  console.log('Fetching repositories...');
  
  const repos = await fetchGitHub(`/users/${USERNAME}/repos?per_page=100&sort=updated&type=owner`);
  
  return repos
    .filter(r => !r.fork && r.language)
    .slice(0, 4)
    .map(r => ({
      name: r.name,
      description: r.description || 'No description',
      language: r.language,
      stars: r.stargazers_count || 0,
      url: r.html_url,
    }));
}

// Generate Header SVG
function generateHeader(data) {
  return `<svg width="830" height="200" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Wrapped Header</title>
  <desc>GitHub Wrapped 2026 for ${escapeXml(data.name)}</desc>
  ${FONTS}
  
  <rect width="830" height="200" fill="${COLORS.bg}" rx="12"/>
  
  <!-- Label -->
  <text x="40" y="40" class="label" fill="${COLORS.textDim}" font-size="11">
    GITHUB WRAPPED · @${escapeXml(USERNAME).toUpperCase()}
  </text>
  
  <!-- Title -->
  <text x="40" y="90" class="title" fill="${COLORS.text}" font-size="48">
    ${escapeXml(data.name)}'s 2026 Wrapped
  </text>
  
  <!-- Subtitle -->
  <text x="40" y="120" class="text" fill="${COLORS.textDim}" font-size="18">
    Frontend Developer &amp; Data Analytics
  </text>
  
  <!-- Decorative shapes -->
  <circle cx="720" cy="80" r="30" fill="${COLORS.lime}"/>
  <rect x="665" y="130" width="40" height="40" rx="8" fill="${COLORS.pink}"/>
  <path d="M 760 130 A 30 30 0 0 1 790 160 L 760 160 Z" fill="${COLORS.lavender}"/>
</svg>`;
}

// Generate Stats SVG
function generateStats(contrib, repos) {
  const maxMonthly = Math.max(...contrib.monthlyData, 1);
  const barWidth = 15;
  const barSpacing = 8;
  const chartHeight = 60;
  
  const bars = contrib.monthlyData.map((count, i) => {
    const height = (count / maxMonthly) * chartHeight;
    const x = 180 + i * (barWidth + barSpacing);
    const y = 100 - height;
    return `<rect x="${x}" y="${y}" width="${barWidth}" height="${height}" fill="${COLORS.lime}" rx="2"/>`;
  }).join('');
  
  return `<svg width="830" height="320" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Stats</title>
  <desc>Contribution statistics for 2026</desc>
  ${FONTS}
  
  <rect width="830" height="320" fill="${COLORS.bg}" rx="12"/>
  
  <!-- Grid layout: 2 columns, 3 rows -->
  
  <!-- Contributions (large, top left) -->
  <g>
    <rect x="20" y="20" width="390" height="140" fill="${COLORS.pink}" rx="12"/>
    <text x="40" y="50" class="label" fill="${COLORS.bg}" font-size="11">CONTRIBUTIONS</text>
    <text x="40" y="95" class="number" fill="${COLORS.bg}" font-size="52">${contrib.total}</text>
    <g transform="translate(40, 110)">
      ${bars}
    </g>
  </g>
  
  <!-- Longest Streak (top right) -->
  <g>
    <rect x="420" y="20" width="390" height="140" fill="${COLORS.lavender}" rx="12"/>
    <text x="440" y="50" class="label" fill="${COLORS.bg}" font-size="11">LONGEST STREAK</text>
    <text x="440" y="110" class="number" fill="${COLORS.bg}" font-size="52">${contrib.longestStreak}</text>
    <text x="440" y="135" class="text" fill="${COLORS.bg}" font-size="16">days</text>
  </g>
  
  <!-- Current Streak (middle left) -->
  <g>
    <rect x="20" y="170" width="185" height="130" fill="${COLORS.lime}" rx="12"/>
    <text x="40" y="200" class="label" fill="${COLORS.bg}" font-size="11">CURRENT STREAK</text>
    <text x="40" y="250" class="number" fill="${COLORS.bg}" font-size="40">${contrib.currentStreak}</text>
    <text x="40" y="275" class="text" fill="${COLORS.bg}" font-size="14">days</text>
  </g>
  
  <!-- Best Month (middle center) -->
  <g>
    <rect x="215" y="170" width="185" height="130" fill="${COLORS.orange}" rx="12"/>
    <text x="235" y="200" class="label" fill="${COLORS.text}" font-size="11">BEST MONTH</text>
    <text x="235" y="245" class="number" fill="${COLORS.text}" font-size="28">${escapeXml(contrib.bestMonth)}</text>
    <text x="235" y="275" class="text" fill="${COLORS.text}" font-size="14">${contrib.bestMonthCount} contributions</text>
  </g>
  
  <!-- Best Day (middle right) -->
  <g>
    <rect x="410" y="170" width="185" height="130" fill="${COLORS.blue}" rx="12"/>
    <text x="430" y="200" class="label" fill="${COLORS.text}" font-size="11">BEST DAY</text>
    <text x="430" y="245" class="number" fill="${COLORS.text}" font-size="24">${escapeXml(contrib.bestDay)}</text>
    <text x="430" y="275" class="text" fill="${COLORS.text}" font-size="14">${contrib.bestDayCount} contributions</text>
  </g>
  
  <!-- Public Repos (bottom right) -->
  <g>
    <rect x="605" y="170" width="205" height="130" fill="${COLORS.pink}" rx="12"/>
    <text x="625" y="200" class="label" fill="${COLORS.bg}" font-size="11">PUBLIC REPOS</text>
    <text x="625" y="260" class="number" fill="${COLORS.bg}" font-size="48">${repos}</text>
  </g>
</svg>`;
}

// Generate Languages SVG
function generateLanguages(languages) {
  if (languages.length === 0) {
    return `<svg width="830" height="180" xmlns="http://www.w3.org/2000/svg">
  <title>Top Languages</title>
  ${FONTS}
  <rect width="830" height="180" fill="${COLORS.bg}" rx="12"/>
  <text x="40" y="90" class="text" fill="${COLORS.textDim}" font-size="18">No language data available</text>
</svg>`;
  }
  
  const langColors = {
    JavaScript: COLORS.lime,
    TypeScript: COLORS.blue,
    Python: COLORS.lavender,
    Java: COLORS.orange,
    HTML: COLORS.pink,
    CSS: COLORS.blue,
    PHP: COLORS.lavender,
    Blade: COLORS.pink,
    Kotlin: COLORS.orange,
    Dart: COLORS.lime,
    Other: COLORS.textDim,
  };
  
  let xOffset = 0;
  const barWidth = 770;
  const segments = languages.map(lang => {
    const width = (parseFloat(lang.percentage) / 100) * barWidth;
    const color = langColors[lang.name] || COLORS.textDim;
    const segment = `<rect x="${xOffset}" y="0" width="${width}" height="40" fill="${color}"/>`;
    xOffset += width;
    return segment;
  }).join('');
  
  const legend = languages.map((lang, i) => {
    const x = 40 + (i % 3) * 250;
    const y = 110 + Math.floor(i / 3) * 30;
    const color = langColors[lang.name] || COLORS.textDim;
    return `
      <circle cx="${x}" cy="${y - 5}" r="6" fill="${color}"/>
      <text x="${x + 15}" y="${y}" class="text" fill="${COLORS.text}" font-size="14">
        ${escapeXml(lang.name)} <tspan fill="${COLORS.textDim}">${lang.percentage}%</tspan>
      </text>
    `;
  }).join('');
  
  return `<svg width="830" height="180" xmlns="http://www.w3.org/2000/svg">
  <title>Top Languages</title>
  <desc>Most used programming languages</desc>
  ${FONTS}
  
  <rect width="830" height="180" fill="${COLORS.bg}" rx="12"/>
  
  <text x="40" y="40" class="label" fill="${COLORS.textDim}" font-size="11">TOP LANGUAGES</text>
  
  <g transform="translate(30, 60)">
    ${segments}
  </g>
  
  ${legend}
</svg>`;
}

// Generate Repositories SVG
function generateRepos(repos) {
  if (repos.length === 0) {
    return `<svg width="830" height="200" xmlns="http://www.w3.org/2000/svg">
  <title>Top Repositories</title>
  ${FONTS}
  <rect width="830" height="200" fill="${COLORS.bg}" rx="12"/>
  <text x="40" y="100" class="text" fill="${COLORS.textDim}" font-size="18">No repositories available</text>
</svg>`;
  }
  
  const cardColors = [COLORS.lime, COLORS.pink, COLORS.lavender, COLORS.orange];
  const height = 100 * repos.length + 60;
  
  const cards = repos.map((repo, i) => {
    const y = 60 + i * 100;
    const color = cardColors[i % cardColors.length];
    const textColor = (color === COLORS.lime || color === COLORS.pink) ? COLORS.bg : COLORS.text;
    
    return `
      <g>
        <rect x="30" y="${y}" width="770" height="80" fill="${color}" rx="12"/>
        <text x="50" y="${y + 35}" class="number" fill="${textColor}" font-size="20">${escapeXml(repo.name)}</text>
        <text x="50" y="${y + 55}" class="text" fill="${textColor}" font-size="14" opacity="0.9">
          ${escapeXml(repo.description.substring(0, 80))}${repo.description.length > 80 ? '...' : ''}
        </text>
        <text x="720" y="${y + 35}" class="text" fill="${textColor}" font-size="14">${escapeXml(repo.language)}</text>
        <text x="720" y="${y + 55}" class="text" fill="${textColor}" font-size="14">★ ${repo.stars}</text>
      </g>
    `;
  }).join('');
  
  return `<svg width="830" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <title>Top Repositories</title>
  <desc>Featured repositories</desc>
  ${FONTS}
  
  <rect width="830" height="${height}" fill="${COLORS.bg}" rx="12"/>
  
  <text x="40" y="40" class="label" fill="${COLORS.textDim}" font-size="11">TOP REPOSITORIES</text>
  
  ${cards}
</svg>`;
}

// Main function
async function main() {
  try {
    console.log('Starting GitHub Wrapped generation...\n');
    
    // Fetch all data
    const [user, contributions, languages, repos] = await Promise.all([
      fetchUserData(),
      fetchContributions(),
      fetchLanguages(),
      fetchTopRepos(),
    ]);
    
    console.log('\nGenerating SVG cards...');
    
    // Generate SVGs
    const header = generateHeader(user);
    const stats = generateStats(contributions, user.publicRepos);
    const langs = generateLanguages(languages);
    const reposCard = generateRepos(repos);
    
    // Ensure assets directory exists
    if (!fs.existsSync(ASSETS_DIR)) {
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
    }
    
    // Write files
    fs.writeFileSync(path.join(ASSETS_DIR, 'header.svg'), header);
    fs.writeFileSync(path.join(ASSETS_DIR, 'stats.svg'), stats);
    fs.writeFileSync(path.join(ASSETS_DIR, 'languages.svg'), langs);
    fs.writeFileSync(path.join(ASSETS_DIR, 'repos.svg'), reposCard);
    
    console.log('\n✅ All SVG cards generated successfully!');
    console.log(`   - ${path.join(ASSETS_DIR, 'header.svg')}`);
    console.log(`   - ${path.join(ASSETS_DIR, 'stats.svg')}`);
    console.log(`   - ${path.join(ASSETS_DIR, 'languages.svg')}`);
    console.log(`   - ${path.join(ASSETS_DIR, 'repos.svg')}`);
    
  } catch (error) {
    console.error('❌ Error generating wrapped:', error.message);
    process.exit(1);
  }
}

main();
