#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '../assets');
const DATA_DIR = path.join(__dirname, '../data');
const FONTS_FILE = path.join(__dirname, '../assets/fonts/fonts.json');
const CACHE_FILE = path.join(DATA_DIR, 'stats.json');

const GITHUB_TOKEN = process.env.GH_TOKEN || process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN || '';
const USERNAME = 'habijm';

let FONTS_CSS = '';
try {
  const fontsData = JSON.parse(fs.readFileSync(FONTS_FILE, 'utf-8'));
  FONTS_CSS = fontsData.css;
} catch (err) {
  console.warn(`⚠️  Failed to load fonts: ${err.message}`);
}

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

const ANIMATIONS = `
  <style>
    ${FONTS_CSS}
    
    .title { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 800; }
    .label { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
    .number { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 800; }
    .text { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 500; }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    @keyframes scaleY {
      from { transform: scaleY(0); }
      to { transform: scaleY(1); }
    }
    
    @keyframes float {
      0%, 100% { transform: translateY(0px) rotate(0deg); }
      50% { transform: translateY(-6px) rotate(2deg); }
    }

    .card-anim {
      animation: fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      opacity: 0;
    }
    
    .delay-1 { animation-delay: 0.08s; }
    .delay-2 { animation-delay: 0.16s; }
    .delay-3 { animation-delay: 0.24s; }
    .delay-4 { animation-delay: 0.32s; }

    .bar-anim {
      transform-origin: bottom;
      transform-box: fill-box;
      animation: scaleY 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      transform: scaleY(0);
    }

    .float-1 { animation: float 8s ease-in-out infinite; transform-origin: center; }
    .float-2 { animation: float 10s ease-in-out infinite 1s; transform-origin: center; }
    .float-3 { animation: float 12s ease-in-out infinite 2s; transform-origin: center; }

    @media (prefers-reduced-motion: reduce) {
      .card-anim, .bar-anim, .float-1, .float-2, .float-3 {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
`;

function escapeXml(unsafe) {
  if (typeof unsafe !== 'string') return '';
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8')).data;
    }
  } catch (err) {
    console.warn(`⚠️  Failed to load cache: ${err.message}`);
  }
  return null;
}

function saveCache(data) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data }, null, 2));
  } catch (err) {
    console.warn(`⚠️  Failed to save cache: ${err.message}`);
  }
}

async function fetchGraphQL(query, variables = {}) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GITHUB_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-wrapped-generator',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  if (data.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`);
  }

  return data.data;
}

async function fetchAllData() {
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
            primaryLanguage { name }
            languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node { name }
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

  const data = await fetchGraphQL(query, { login: USERNAME, from: startDate, to: endDate });
  return processData(data.user);
}

function processData(user) {
  const userData = {
    name: user.name || USERNAME,
    bio: user.bio || '',
    publicRepos: user.repositories.totalCount,
  };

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

  const today = new Date().toISOString().split('T')[0];
  let currentStreak = 0;
  let checkDate = today;
  while (contributionsByDate[checkDate]) {
    currentStreak++;
    checkDate = getPreviousDay(checkDate);
  }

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

  const languageTotals = {};
  user.repositories.nodes.forEach(repo => {
    repo.languages.edges.forEach(({ size, node }) => {
      languageTotals[node.name] = (languageTotals[node.name] || 0) + size;
    });
  });

  const total = Object.values(languageTotals).reduce((a, b) => a + b, 0) || 1;
  const sorted = Object.entries(languageTotals).sort((a, b) => b[1] - a[1]).slice(0, 5);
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

  const repos = user.repositories.nodes
    .filter(r => r.primaryLanguage)
    .slice(0, 4)
    .map(r => ({
      name: r.name,
      description: r.description || 'No description available',
      language: r.primaryLanguage.name,
      stars: r.stargazerCount,
    }));

  return { user: userData, contributions, languages, repos };
}

function isConsecutiveDay(date1, date2) {
  return (new Date(date2) - new Date(date1)) === 86400000;
}

function getPreviousDay(dateStr) {
  const date = new Date(dateStr);
  date.setDate(date.getDate() - 1);
  return date.toISOString().split('T')[0];
}

function generateHeader(data) {
  return `<svg width="830" height="200" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Wrapped Header</title>
  <desc>GitHub Wrapped 2026 for ${escapeXml(data.name)}</desc>
  ${ANIMATIONS}
  
  <g class="card-anim">
    <rect width="830" height="200" fill="${COLORS.bg}" rx="24"/>
    <text x="40" y="50" class="label" fill="${COLORS.textDim}" font-size="12">GITHUB WRAPPED · @${escapeXml(USERNAME).toUpperCase()}</text>
    <text x="40" y="105" class="title" fill="${COLORS.text}" font-size="44">${escapeXml(data.name)}'s 2026 Wrapped</text>
    <text x="40" y="145" class="text" fill="${COLORS.textDim}" font-size="16">Frontend Developer &amp; Data Analytics Enthusiast</text>
    <circle class="float-1" cx="720" cy="80" r="28" fill="${COLORS.lime}"/>
    <rect class="float-2" x="660" y="120" width="40" height="40" rx="10" fill="${COLORS.pink}"/>
    <path class="float-3" d="M 755 120 A 28 28 0 0 1 783 148 L 755 148 Z" fill="${COLORS.lavender}"/>
  </g>
</svg>`;
}

function generateStats(contrib, repos) {
  const maxMonthly = Math.max(...contrib.monthlyData, 1);
  const barWidth = 14;
  const barSpacing = 8;
  const chartHeight = 54;
  
  const bars = contrib.monthlyData.map((count, i) => {
    const height = Math.max(4, (count / maxMonthly) * chartHeight);
    const x = 170 + i * (barWidth + barSpacing);
    const y = 100 - height;
    const isBest = count === Math.max(...contrib.monthlyData);
    return `<rect class="bar-anim" style="animation-delay: ${0.2 + i * 0.04}s" x="${x}" y="${y}" width="${barWidth}" height="${height}" fill="${COLORS.bg}" opacity="${isBest ? '1' : '0.6'}" rx="3"/>`;
  }).join('');
  
  return `<svg width="830" height="340" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Stats</title>
  <desc>Contribution statistics for 2026</desc>
  ${ANIMATIONS}
  
  <rect width="830" height="340" fill="${COLORS.bg}" rx="24"/>
  
  <g class="card-anim delay-1">
    <rect x="24" y="24" width="383" height="142" fill="${COLORS.pink}" rx="24"/>
    <text x="48" y="58" class="label" fill="${COLORS.bg}" font-size="11">CONTRIBUTIONS</text>
    <text x="48" y="108" class="number" fill="${COLORS.bg}" font-size="52">${contrib.total}</text>
    <g transform="translate(48, 120)">${bars}</g>
  </g>
  
  <g class="card-anim delay-2">
    <rect x="423" y="24" width="383" height="142" fill="${COLORS.lavender}" rx="24"/>
    <text x="447" y="58" class="label" fill="${COLORS.bg}" font-size="11">LONGEST STREAK</text>
    <text x="447" y="118" class="number" fill="${COLORS.bg}" font-size="52">${contrib.longestStreak}</text>
    <text x="447" y="142" class="text" fill="${COLORS.bg}" font-size="15">consecutive days</text>
  </g>
  
  <g class="card-anim delay-3">
    <rect x="24" y="182" width="183" height="134" fill="${COLORS.lime}" rx="24"/>
    <text x="48" y="214" class="label" fill="${COLORS.bg}" font-size="11">CURRENT</text>
    <text x="48" y="264" class="number" fill="${COLORS.bg}" font-size="40">${contrib.currentStreak}</text>
    <text x="48" y="290" class="text" fill="${COLORS.bg}" font-size="14">active days</text>
  </g>
  
  <g class="card-anim delay-3">
    <rect x="223" y="182" width="184" height="134" fill="${COLORS.orange}" rx="24"/>
    <text x="247" y="214" class="label" fill="${COLORS.text}" font-size="11">BEST MONTH</text>
    <text x="247" y="258" class="number" fill="${COLORS.text}" font-size="32">${escapeXml(contrib.bestMonth)}</text>
    <text x="247" y="286" class="text" fill="${COLORS.text}" font-size="13">${contrib.bestMonthCount} commits</text>
  </g>
  
  <g class="card-anim delay-4">
    <rect x="423" y="182" width="183" height="134" fill="${COLORS.blue}" rx="24"/>
    <text x="447" y="214" class="label" fill="${COLORS.text}" font-size="11">BEST DAY</text>
    <text x="447" y="258" class="number" fill="${COLORS.text}" font-size="24">${escapeXml(contrib.bestDay)}</text>
    <text x="447" y="286" class="text" fill="${COLORS.text}" font-size="13">${contrib.bestDayCount} commits</text>
  </g>
  
  <g class="card-anim delay-4">
    <rect x="622" y="182" width="184" height="134" fill="${COLORS.pink}" rx="24"/>
    <text x="646" y="214" class="label" fill="${COLORS.bg}" font-size="11">PUBLIC REPOS</text>
    <text x="646" y="272" class="number" fill="${COLORS.bg}" font-size="48">${repos}</text>
  </g>
</svg>`;
}

function generateLanguages(languages) {
  if (languages.length === 0) {
    return `<svg width="830" height="180" xmlns="http://www.w3.org/2000/svg"><title>Top Languages</title>${ANIMATIONS}<rect width="830" height="180" fill="${COLORS.bg}" rx="24"/><text x="40" y="90" class="text" fill="${COLORS.textDim}" font-size="18">No language data available</text></svg>`;
  }
  
  const langColors = {
    JavaScript: COLORS.lime, TypeScript: COLORS.blue, Python: COLORS.lavender,
    Java: COLORS.orange, HTML: COLORS.pink, CSS: COLORS.blue,
    PHP: COLORS.lavender, Blade: COLORS.pink, Kotlin: COLORS.orange,
    Dart: COLORS.lime, Other: COLORS.textDim,
  };
  
  let xOffset = 0;
  const barWidth = 782;
  const segments = languages.map((lang, idx) => {
    const rawWidth = (parseFloat(lang.percentage) / 100) * barWidth;
    const width = Math.max(8, rawWidth);
    const color = langColors[lang.name] || COLORS.textDim;
    const segment = `<rect class="bar-anim" style="animation-delay: ${0.1 + idx * 0.08}s" x="${xOffset}" y="0" width="${width}" height="36" rx="4" fill="${color}"/>`;
    xOffset += width;
    return segment;
  }).join('');
  
  const legend = languages.slice(0, 6).map((lang, i) => {
    const x = 24 + (i % 3) * 260;
    const y = 120 + Math.floor(i / 3) * 32;
    const color = langColors[lang.name] || COLORS.textDim;
    return `
      <g class="card-anim delay-${i + 1}">
        <circle cx="${x + 6}" cy="${y - 4}" r="6" fill="${color}"/>
        <text x="${x + 24}" y="${y}" class="text" fill="${COLORS.text}" font-size="14">${escapeXml(lang.name)} <tspan fill="${COLORS.textDim}" font-weight="500">${lang.percentage}%</tspan></text>
      </g>
    `;
  }).join('');
  
  return `<svg width="830" height="180" xmlns="http://www.w3.org/2000/svg">
  <title>Top Languages</title>
  <desc>Most used programming languages</desc>
  ${ANIMATIONS}
  <rect width="830" height="180" fill="${COLORS.bg}" rx="24"/>
  <text x="24" y="44" class="label" fill="${COLORS.textDim}" font-size="11">TOP LANGUAGES</text>
  <g class="card-anim" transform="translate(24, 60)">${segments}</g>
  ${legend}
</svg>`;
}

function generateRepos(repos) {
  if (repos.length === 0) {
    return `<svg width="830" height="200" xmlns="http://www.w3.org/2000/svg"><title>Top Repositories</title>${ANIMATIONS}<rect width="830" height="200" fill="${COLORS.bg}" rx="24"/><text x="40" y="100" class="text" fill="${COLORS.textDim}" font-size="18">No repositories available</text></svg>`;
  }
  
  const cardColors = [COLORS.lime, COLORS.pink, COLORS.lavender, COLORS.orange];
  const height = 96 * repos.length + 72;
  
  const cards = repos.map((repo, i) => {
    const y = 64 + i * 92;
    const color = cardColors[i % cardColors.length];
    const textColor = (color === COLORS.lime || color === COLORS.pink) ? COLORS.bg : COLORS.text;
    const desc = repo.description.length > 75 ? repo.description.substring(0, 75) + '...' : repo.description;
    
    return `
      <g class="card-anim delay-${i + 1}">
        <rect x="24" y="${y}" width="782" height="80" fill="${color}" rx="20"/>
        <text x="48" y="${y + 34}" class="number" fill="${textColor}" font-size="19">${escapeXml(repo.name)}</text>
        <text x="48" y="${y + 56}" class="text" fill="${textColor}" font-size="14" opacity="0.85">${escapeXml(desc)}</text>
        <text x="758" y="${y + 36}" class="text" text-anchor="end" fill="${textColor}" font-size="14" font-weight="700">${escapeXml(repo.language)}</text>
        <text x="758" y="${y + 56}" class="text" text-anchor="end" fill="${textColor}" font-size="14">★ ${repo.stars}</text>
      </g>
    `;
  }).join('');
  
  return `<svg width="830" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <title>Top Repositories</title>
  <desc>Featured repositories</desc>
  ${ANIMATIONS}
  <rect width="830" height="${height}" fill="${COLORS.bg}" rx="24"/>
  <text x="24" y="44" class="label" fill="${COLORS.textDim}" font-size="11">TOP REPOSITORIES</text>
  ${cards}
</svg>`;
}

async function main() {
  try {
    let cached = loadCache();
    
    if (!cached && GITHUB_TOKEN && GITHUB_TOKEN !== 'dummy_for_test') {
      try {
        console.log('Fetching fresh data from GitHub API...');
        cached = await fetchAllData();
        saveCache(cached);
      } catch (err) {
        console.warn(`⚠️  API fetch failed: ${err.message}`);
      }
    }
    
    if (!cached) {
      console.warn('⚠️  No cache and no valid API token/data. Using fallback default data.');
      cached = {
        user: { name: 'Habi Jiyan Mustaqim', bio: 'Learn from Curiosity.', publicRepos: 31 },
        contributions: { total: 142, longestStreak: 14, currentStreak: 3, bestMonth: 'Nov', bestMonthCount: 42, bestDay: 'Wednesday', bestDayCount: 28, monthlyData: [5, 8, 12, 15, 10, 8, 14, 20, 25, 30, 42, 15] },
        languages: [
          { name: 'JavaScript', percentage: '35.2', bytes: 150000 },
          { name: 'PHP', percentage: '25.0', bytes: 105000 },
          { name: 'CSS', percentage: '18.5', bytes: 80000 },
          { name: 'HTML', percentage: '12.3', bytes: 52000 },
          { name: 'Blade', percentage: '5.5', bytes: 23000 },
          { name: 'Other', percentage: '3.5', bytes: 15000 }
        ],
        repos: [
          { name: 'dreamcampus-reactjs', description: 'Campus management system built with React', language: 'JavaScript', stars: 4 },
          { name: 'taskmanagerapi-expressjs', description: 'RESTful API for task management using Express.js', language: 'JavaScript', stars: 2 },
          { name: 'react-portofolio', description: 'Personal portfolio website built with React', language: 'JavaScript', stars: 1 },
          { name: 'app-antrian', description: 'Queue management application built with Laravel', language: 'Blade', stars: 1 }
        ]
      };
    }
    
    const header = generateHeader(cached.user);
    const stats = generateStats(cached.contributions, cached.user.publicRepos);
    const langs = generateLanguages(cached.languages);
    const reposCard = generateRepos(cached.repos);
    
    if (!fs.existsSync(ASSETS_DIR)) {
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
    }
    
    fs.writeFileSync(path.join(ASSETS_DIR, 'header.svg'), header);
    fs.writeFileSync(path.join(ASSETS_DIR, 'stats.svg'), stats);
    fs.writeFileSync(path.join(ASSETS_DIR, 'languages.svg'), langs);
    fs.writeFileSync(path.join(ASSETS_DIR, 'repos.svg'), reposCard);
    
    console.log('✅ All SVG cards successfully generated!');
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
