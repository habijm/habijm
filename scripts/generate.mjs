#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '../assets');
const DATA_DIR = path.join(__dirname, '../data');
const FONTS_FILE = path.join(__dirname, '../assets/fonts/fonts.json');
const CACHE_FILE = path.join(DATA_DIR, 'stats.json');
const CACHE_TTL = 48 * 60 * 60 * 1000; // 48 hours

const GITHUB_TOKEN = process.env.GH_TOKEN || process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN || '';
const USERNAME = 'habijm';

if (!GITHUB_TOKEN) {
  console.error('❌ No GitHub token found!');
  console.error('   Set GH_TOKEN, GH_STATS_TOKEN, or GITHUB_TOKEN environment variable.');
  console.error('   For private contributions, use a Personal Access Token with read:user scope.');
  process.exit(1);
}

// Load embedded fonts
let FONTS_CSS = '';
try {
  const fontsData = JSON.parse(fs.readFileSync(FONTS_FILE, 'utf-8'));
  FONTS_CSS = fontsData.css;
  console.log(`📝 Loaded Plus Jakarta Sans fonts (~${fontsData.totalKB} KB)`);
} catch (err) {
  console.warn(`⚠️  Failed to load fonts: ${err.message}`);
  console.warn('   Falling back to system fonts');
  FONTS_CSS = '';
}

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

// Font embeds (Plus Jakarta Sans embedded base64)
const FONTS = `
  <style>
    ${FONTS_CSS}
    .title { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 800; }
    .label { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
    .number { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 800; }
    .text { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 500; }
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

// Fetch GitHub GraphQL API with retry
async function fetchGraphQL(query, variables = {}) {
  const maxRetries = 3;
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GITHUB_TOKEN}`,
          'Content-Type': 'application/json',
          'User-Agent': 'github-wrapped-generator',
        },
        body: JSON.stringify({ query, variables }),
      });

      const remaining = response.headers.get('x-ratelimit-remaining');
      const reset = response.headers.get('x-ratelimit-reset');
      const resource = response.headers.get('x-ratelimit-resource') || 'graphql';

      console.log(`Rate limit: ${remaining} requests remaining (${resource})`);

      if (!response.ok) {
        if (response.status === 403 || response.status === 429) {
          const resetTime = reset ? new Date(parseInt(reset) * 1000) : null;
          const waitSeconds = resetTime ? Math.ceil((resetTime - Date.now()) / 1000) : 60;
          
          console.warn(`⚠️  Rate limit hit (${response.status}). Reset at ${resetTime?.toISOString() || 'unknown'}`);
          
          if (attempt < maxRetries && waitSeconds < 300) {
            console.log(`   Waiting ${waitSeconds}s before retry ${attempt}/${maxRetries}...`);
            await sleep(waitSeconds * 1000);
            continue;
          }
        }

        if (response.status >= 500) {
          const backoff = Math.min(2 ** attempt * 1000, 10000);
          console.warn(`⚠️  Server error ${response.status}. Retry ${attempt}/${maxRetries} after ${backoff}ms...`);
          await sleep(backoff);
          continue;
        }

        throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.errors) {
        throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`);
      }

      return data.data;
      
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) break;
      
      const backoff = Math.min(2 ** attempt * 1000, 10000);
      console.warn(`⚠️  Attempt ${attempt}/${maxRetries} failed: ${error.message}`);
      console.log(`   Retrying in ${backoff}ms...`);
      await sleep(backoff);
    }
  }

  throw lastError;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Load cached data
function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const cached = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
      const age = Date.now() - cached.timestamp;
      
      if (age < CACHE_TTL) {
        console.log(`📦 Cache valid (${Math.round(age / 3600000)}h old)`);
        return cached.data;
      }
      
      console.log(`📦 Cache expired (${Math.round(age / 3600000)}h old)`);
    }
  } catch (err) {
    console.warn(`⚠️  Failed to load cache: ${err.message}`);
  }
  return null;
}

// Save cache
function saveCache(data) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify({
      timestamp: Date.now(),
      data,
    }, null, 2));
    console.log('💾 Cache saved');
  } catch (err) {
    console.warn(`⚠️  Failed to save cache: ${err.message}`);
  }
}

// Fetch all data with single GraphQL query
async function fetchAllData() {
  console.log('Fetching GitHub data via GraphQL...');

  const now = new Date();
  const year = now.getFullYear();
  const startDate = `${year}-01-01T00:00:00Z`;
  const endDate = `${year}-12-31T23:59:59Z`;

  const query = `
    query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        name
        bio
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: UPDATED_AT, direction: DESC}) {
          totalCount
          nodes {
            name
            description
            stargazerCount
            primaryLanguage {
              name
              color
            }
            languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
        contributionsCollection(from: $from, to: $to) {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                contributionCount
                date
              }
            }
          }
        }
      }
    }
  `;

  const data = await fetchGraphQL(query, {
    login: USERNAME,
    from: startDate,
    to: endDate,
  });

  return processData(data.user);
}

// Process GraphQL response
function processData(user) {
  // User info
  const userData = {
    name: user.name || USERNAME,
    bio: user.bio || '',
    publicRepos: user.repositories.totalCount,
  };

  // Contributions
  const calendar = user.contributionsCollection.contributionCalendar;
  const contributionsByDate = {};
  
  calendar.weeks.forEach(week => {
    week.contributionDays.forEach(day => {
      if (day.contributionCount > 0) {
        contributionsByDate[day.date] = day.contributionCount;
      }
    });
  });

  const dates = Object.keys(contributionsByDate).sort();
  
  // Calculate streaks
  let longestStreak = 0;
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
  const today = new Date().toISOString().split('T')[0];
  let currentStreak = 0;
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

  const contributions = {
    total: calendar.totalContributions,
    longestStreak,
    currentStreak,
    bestMonth: monthNames[parseInt(bestMonth[0].split('-')[1]) - 1],
    bestMonthCount: bestMonth[1],
    bestDay: dayNames[bestDay[0]],
    bestDayCount: bestDay[1],
    monthlyData,
  };

  // Languages (aggregate from all repos)
  const languageTotals = {};
  user.repositories.nodes.forEach(repo => {
    repo.languages.edges.forEach(({ size, node }) => {
      languageTotals[node.name] = (languageTotals[node.name] || 0) + size;
    });
  });

  const total = Object.values(languageTotals).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(languageTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const top5Total = sorted.reduce((sum, [, bytes]) => sum + bytes, 0);
  const otherTotal = total - top5Total;

  const languages = sorted.map(([lang, bytes]) => ({
    name: lang,
    percentage: ((bytes / total) * 100).toFixed(1),
    bytes,
  }));

  if (otherTotal > 0) {
    languages.push({
      name: 'Other',
      percentage: ((otherTotal / total) * 100).toFixed(1),
      bytes: otherTotal,
    });
  }

  // Top repositories
  const repos = user.repositories.nodes
    .filter(r => r.primaryLanguage)
    .slice(0, 4)
    .map(r => ({
      name: r.name,
      description: r.description || 'No description',
      language: r.primaryLanguage.name,
      stars: r.stargazerCount,
    }));

  return { user: userData, contributions, languages, repos };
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
    const width = Math.max(4, (parseFloat(lang.percentage) / 100) * barWidth); // Min 4px
    const color = langColors[lang.name] || COLORS.textDim;
    const segment = `<rect x="${xOffset}" y="0" width="${width}" height="40" fill="${color}"/>`;
    xOffset += width;
    return segment;
  }).join('');
  
  const legend = languages.slice(0, 5).map((lang, i) => {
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
    
    // Truncate description to fit
    const maxDescLength = 70;
    const desc = repo.description.length > maxDescLength 
      ? repo.description.substring(0, maxDescLength) + '...'
      : repo.description;
    
    return `
      <g>
        <rect x="30" y="${y}" width="770" height="80" fill="${color}" rx="12"/>
        <text x="50" y="${y + 35}" class="number" fill="${textColor}" font-size="20">${escapeXml(repo.name)}</text>
        <text x="50" y="${y + 55}" class="text" fill="${textColor}" font-size="14" opacity="0.9">
          ${escapeXml(desc)}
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
  let allData;
  
  try {
    console.log('Starting GitHub Wrapped generation...\n');
    
    // Check cache first if token might be invalid
    const hasValidToken = GITHUB_TOKEN && GITHUB_TOKEN !== 'dummy_for_test' && GITHUB_TOKEN.length > 10;
    
    if (!hasValidToken) {
      console.warn('⚠️  Using cache (no valid token)');
      const cached = loadCache();
      if (cached) {
        allData = cached;
      } else {
        console.error('❌ No valid token and no cache available');
        process.exit(1);
      }
    } else {
      // Try to fetch fresh data
      try {
        allData = await fetchAllData();
        saveCache(allData);
      } catch (error) {
        console.error(`❌ Failed to fetch data: ${error.message}`);
        
        // Try to use cache
        const cached = loadCache();
        if (cached) {
          console.warn('⚠️  Using cached data due to API failure');
          allData = cached;
        } else {
          console.error('❌ No cache available, cannot generate cards');
          process.exit(1);
        }
      }
    }
    
    console.log('\nGenerating SVG cards...');
    
    // Generate SVGs
    const header = generateHeader(allData.user);
    const stats = generateStats(allData.contributions, allData.user.publicRepos);
    const langs = generateLanguages(allData.languages);
    const reposCard = generateRepos(allData.repos);
    
    // Ensure assets directory exists
    if (!fs.existsSync(ASSETS_DIR)) {
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
    }
    
    // Write files only if content changed
    const files = [
      { name: 'header.svg', content: header },
      { name: 'stats.svg', content: stats },
      { name: 'languages.svg', content: langs },
      { name: 'repos.svg', content: reposCard },
    ];
    
    let changed = false;
    for (const file of files) {
      const filePath = path.join(ASSETS_DIR, file.name);
      const existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : '';
      
      if (existing !== file.content) {
        fs.writeFileSync(filePath, file.content);
        console.log(`   ✓ ${file.name} updated`);
        changed = true;
      } else {
        console.log(`   - ${file.name} unchanged`);
      }
    }
    
    if (changed) {
      console.log('\n✅ SVG cards generated successfully!');
    } else {
      console.log('\n✅ All cards up to date');
    }
    
  } catch (error) {
    console.error('❌ Error generating wrapped:', error.message);
    process.exit(1);
  }
}

main();
