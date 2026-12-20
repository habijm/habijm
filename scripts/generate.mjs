#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { estimateWidth, fitFontSize, truncateText, wrapLines, plural } from './lib/text.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, '../assets');
const DATA_DIR = path.join(__dirname, '../data');
const FONTS_FILE = path.join(__dirname, '../assets/fonts/fonts.json');
const CACHE_FILE = path.join(DATA_DIR, 'stats.json');

const GITHUB_TOKEN = process.env.GH_TOKEN || process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN || '';
const USERNAME = 'habijm';
const TZ = 'Asia/Jakarta';
const CACHE_TTL_MS = 48 * 60 * 60 * 1000;
const WRAPPED_YEAR = process.env.WRAPPED_YEAR ? parseInt(process.env.WRAPPED_YEAR, 10) : null;
const RANGE = process.env.RANGE === 'rolling' ? 'rolling' : 'calendar';
const FEATURED_REPOS = [];

let FONTS_CSS = '';
let FONT_WEIGHTS = {};
try {
  const fontsData = JSON.parse(fs.readFileSync(FONTS_FILE, 'utf-8'));
  FONTS_CSS = fontsData.css || '';
  FONT_WEIGHTS = fontsData.weights || {};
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

function styles(weights = [500, 700, 800]) {
  const fontCss = weights.every(w => FONT_WEIGHTS[w])
    ? weights.map(w => FONT_WEIGHTS[w]).join('')
    : FONTS_CSS;
  return `
  <style>
    ${fontCss}
    
    .title { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 800; }
    .label { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
    .number { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 800; }
    .text { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; font-weight: 500; }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(12px); }
    }
    
    @keyframes scaleY {
      from { transform: scaleY(0); }
    }

    @keyframes scaleX {
      from { transform: scaleX(0); }
    }

    @keyframes drawArc {
      from { stroke-dashoffset: var(--arc-len, 1); }
    }

    @keyframes heatCell {
      from { opacity: 0; transform: scale(0.75); }
    }
    
    @keyframes float {
      0%, 100% { transform: translateY(0px) rotate(0deg); }
      50% { transform: translateY(-6px) rotate(2deg); }
    }

    @keyframes pulseDot {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(1.25); }
    }

    @keyframes shimmer {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.65; }
    }

    @keyframes flameOuter {
      0%, 100% { transform: scaleY(1) scaleX(1) skewX(0deg); }
      25% { transform: scaleY(1.06) scaleX(0.96) skewX(-2deg); }
      50% { transform: scaleY(0.95) scaleX(1.03) skewX(1.5deg); }
      75% { transform: scaleY(1.04) scaleX(0.97) skewX(-1deg); }
    }

    @keyframes flameInner {
      0%, 100% { transform: scaleY(1) scaleX(1) skewX(0deg); }
      30% { transform: scaleY(0.92) scaleX(1.05) skewX(2.5deg); }
      60% { transform: scaleY(1.08) scaleX(0.94) skewX(-2deg); }
    }

    @keyframes flameCore {
      0%, 100% { transform: scale(1); opacity: 0.95; }
      50% { transform: scale(1.1, 0.92); opacity: 1; }
    }

    @keyframes emberRise {
      0% { transform: translateY(0px) translateX(0px) scale(1); opacity: 0; }
      20% { opacity: 0.9; }
      100% { transform: translateY(-28px) translateX(4px) scale(0.3); opacity: 0; }
    }

    .card-anim {
      animation: fadeIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .num-anim {
      animation: fadeIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    
    .delay-1 { animation-delay: 0.06s; }
    .delay-2 { animation-delay: 0.12s; }
    .delay-3 { animation-delay: 0.18s; }
    .delay-4 { animation-delay: 0.24s; }
    .delay-5 { animation-delay: 0.30s; }
    .delay-6 { animation-delay: 0.36s; }

    .bar-anim {
      transform-origin: bottom;
      transform-box: fill-box;
      animation: scaleY 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .bar-x-anim {
      transform-origin: left;
      transform-box: fill-box;
      animation: scaleX 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .arc-anim {
      animation: drawArc 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .heat-cell {
      transform-origin: center;
      transform-box: fill-box;
      animation: heatCell 0.32s cubic-bezier(0.16, 1, 0.3, 1) both;
    }

    .float-1 { animation: float 8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    .float-2 { animation: float 10s ease-in-out infinite 1s; transform-box: fill-box; transform-origin: center; }
    .pulse-dot { animation: pulseDot 6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    .shimmer-bar { animation: shimmer 6s ease-in-out infinite; }

    .flame-outer {
      transform-box: fill-box;
      transform-origin: bottom center;
      animation: flameOuter 1.8s ease-in-out infinite;
    }

    .flame-inner {
      transform-box: fill-box;
      transform-origin: bottom center;
      animation: flameInner 1.4s ease-in-out infinite;
    }

    .flame-core {
      transform-box: fill-box;
      transform-origin: bottom center;
      animation: flameCore 1.1s ease-in-out infinite;
    }

    .flame-ember-1 {
      transform-box: fill-box;
      transform-origin: center;
      animation: emberRise 2.2s ease-out infinite;
    }

    .flame-ember-2 {
      transform-box: fill-box;
      transform-origin: center;
      animation: emberRise 2.6s ease-out infinite 0.9s;
    }

    .flame-ember-3 {
      transform-box: fill-box;
      transform-origin: center;
      animation: emberRise 2.0s ease-out infinite 1.5s;
    }

    @media (prefers-reduced-motion: reduce) {
      .card-anim, .num-anim, .bar-anim, .bar-x-anim, .arc-anim, .heat-cell,
      .float-1, .float-2, .pulse-dot, .shimmer-bar,
      .flame-outer, .flame-inner, .flame-core, .flame-ember-1, .flame-ember-2, .flame-ember-3 {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>
`;
}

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
      const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
      if (!parsed.timestamp || Date.now() - parsed.timestamp > CACHE_TTL_MS) {
        console.warn('⚠️  Cache expired (older than 48 hours).');
        return null;
      }
      return parsed.data;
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

function getTodayInTZ(tz = TZ) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function shiftDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().split('T')[0];
}

function getDateRange() {
  const todayStr = getTodayInTZ(TZ);
  if (RANGE === 'rolling') {
    const startStr = shiftDate(todayStr, -364);
    const year = WRAPPED_YEAR || parseInt(todayStr.slice(0, 4), 10);
    return {
      year,
      from: `${startStr}T00:00:00+07:00`,
      to: `${todayStr}T23:59:59+07:00`,
    };
  }
  const year = WRAPPED_YEAR || parseInt(todayStr.slice(0, 4), 10);
  return {
    year,
    from: `${year}-01-01T00:00:00+07:00`,
    to: `${year}-12-31T23:59:59+07:00`,
  };
}

async function fetchAllData() {
  const { year, from: startDate, to: endDate } = getDateRange();

  const query = `
    query($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        name
        bio
        repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
          totalCount
          nodes {
            name
            description
            stargazerCount
            pushedAt
            updatedAt
            primaryLanguage { name }
            repositoryTopics(first: 3) {
              nodes {
                topic { name }
              }
            }
            languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node { name }
              }
            }
          }
        }
        contributionsCollection(from: $from, to: $to) {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalPullRequestReviewContributions
          totalRepositoryContributions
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
  return processData(data.user, year);
}

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(`${dateStr}T00:00:00Z`);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}

function formatStreakRange(start, end) {
  if (!start || !end) return '';
  if (start === end) return formatShortDate(start);
  return `${formatShortDate(start)} - ${formatShortDate(end)}`;
}

function formatTimeAgo(isoDate) {
  if (!isoDate) return 'recently';
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const days = Math.floor(diffMs / 86400000);
  if (days === 0) return 'today';
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

export function computeStreaks(contributionsByDate, todayStr = getTodayInTZ(TZ)) {
  const dates = Object.keys(contributionsByDate)
    .filter(d => contributionsByDate[d] > 0)
    .sort();

  let longestStreak = 0;
  let longestStart = '';
  let longestEnd = '';
  let tempStreak = 0;
  let tempStart = '';

  for (let i = 0; i < dates.length; i++) {
    if (i === 0 || !isConsecutiveDay(dates[i - 1], dates[i])) {
      tempStreak = 1;
      tempStart = dates[i];
    } else {
      tempStreak++;
    }
    if (tempStreak > longestStreak) {
      longestStreak = tempStreak;
      longestStart = tempStart;
      longestEnd = dates[i];
    }
  }

  let currentStreak = 0;
  let checkDate = todayStr;
  if (!contributionsByDate[checkDate]) {
    const yesterday = getPreviousDay(todayStr);
    if (contributionsByDate[yesterday]) {
      checkDate = yesterday;
    }
  }
  while (contributionsByDate[checkDate] > 0) {
    currentStreak++;
    checkDate = getPreviousDay(checkDate);
  }

  return {
    longestStreak,
    longestStart,
    longestEnd,
    longestStreakRange: formatStreakRange(longestStart, longestEnd),
    currentStreak,
  };
}

export function processData(user, year = parseInt(getTodayInTZ(TZ).slice(0, 4), 10), todayStr = getTodayInTZ(TZ)) {
  const userData = {
    name: user.name || USERNAME,
    bio: user.bio || '',
    publicRepos: user.repositories.totalCount,
  };

  const cc = user.contributionsCollection;
  const calendar = cc.contributionCalendar;
  const contributionsByDate = {};
  const heatmap = [];

  calendar.weeks.forEach(week => {
    week.contributionDays.forEach(day => {
      heatmap.push({ date: day.date, count: day.contributionCount });
      if (day.contributionCount > 0) {
        contributionsByDate[day.date] = day.contributionCount;
      }
    });
  });

  const { longestStreak, longestStreakRange, currentStreak } = computeStreaks(contributionsByDate, todayStr);

  const byMonth = {};
  const byDay = {};
  // Mon=0 .. Sun=6
  const weekdayDistribution = Array(7).fill(0);
  let activeDays = 0;

  for (const [date, count] of Object.entries(contributionsByDate)) {
    if (count > 0) activeDays++;
    const month = date.substring(0, 7);
    const [y, m, d] = date.split('-').map(Number);
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
    const monFirstIndex = (dayOfWeek + 6) % 7;
    byMonth[month] = (byMonth[month] || 0) + count;
    byDay[dayOfWeek] = (byDay[dayOfWeek] || 0) + count;
    weekdayDistribution[monFirstIndex] += count;
  }

  const bestMonth = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0] || [`${year}-01`, 0];
  const bestDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || [0, 0];

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const monthlyData = Array(12).fill(0);
  for (const [month, count] of Object.entries(byMonth)) {
    const monthIndex = parseInt(month.split('-')[1], 10) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      monthlyData[monthIndex] += count;
    }
  }

  const totalContributions = calendar.totalContributions;
  const avgPerActiveDay = activeDays > 0 ? Number((totalContributions / activeDays).toFixed(1)) : 0;
  const bestMonthPercentage = totalContributions > 0 ? Math.round((bestMonth[1] / totalContributions) * 100) : 0;

  const contributions = {
    year,
    range: RANGE,
    total: totalContributions,
    activeDays,
    avgPerActiveDay,
    longestStreak,
    longestStreakRange,
    currentStreak,
    bestMonth: totalContributions > 0 ? monthNames[parseInt(bestMonth[0].split('-')[1], 10) - 1] : '—',
    bestMonthCount: bestMonth[1],
    bestMonthPercentage,
    bestDay: totalContributions > 0 ? dayNames[bestDay[0]] : '—',
    bestDayCount: bestDay[1],
    monthlyData,
    weekdayDistribution,
    heatmap,
    activityMix: {
      commits: cc.totalCommitContributions || 0,
      pullRequests: cc.totalPullRequestContributions || 0,
      issues: cc.totalIssueContributions || 0,
      reviews: cc.totalPullRequestReviewContributions || 0,
      newRepos: cc.totalRepositoryContributions || 0,
    },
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

  const eligibleRepos = user.repositories.nodes
    .filter(r => r.name && r.name.toLowerCase() !== USERNAME.toLowerCase())
    .sort((a, b) => new Date(b.pushedAt || b.updatedAt || 0) - new Date(a.pushedAt || a.updatedAt || 0));

  let selectedRepos = eligibleRepos;
  if (FEATURED_REPOS.length > 0) {
    const byName = new Map(eligibleRepos.map(r => [r.name.toLowerCase(), r]));
    const featured = FEATURED_REPOS.map(n => byName.get(n.toLowerCase())).filter(Boolean);
    if (featured.length > 0) {
      selectedRepos = featured;
    }
  }

  const repos = selectedRepos
    .slice(0, 4)
    .map(r => ({
      name: r.name,
      description: r.description || '',
      language: r.primaryLanguage ? r.primaryLanguage.name : 'Other',
      stars: r.stargazerCount,
      pushedAt: r.pushedAt || r.updatedAt || '',
      topics: (r.repositoryTopics?.nodes || []).map(n => n.topic.name).slice(0, 3),
    }));

  return { user: userData, contributions, languages, repos };
}

function isConsecutiveDay(date1, date2) {
  const [y1, m1, d1] = date1.split('-').map(Number);
  const [y2, m2, d2] = date2.split('-').map(Number);
  return Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1) === 86400000;
}

function getPreviousDay(dateStr) {
  return shiftDate(dateStr, -1);
}

function generateHeader(data, year = new Date().getFullYear()) {
  const displayName = data.name || USERNAME;
  const rawBio = (data.bio || '').trim();
  const subtitle = truncateText(rawBio || 'Frontend Developer & Data Analytics Enthusiast', 580, 16, 500);
  // Decorative shapes sit at x >= 644; keep at least 24px gap from text starting at x = 40
  const maxTextWidth = 580;
  const nameSize = fitFontSize(displayName, maxTextWidth, 40, 20, 800);
  const wrappedTitle = `${year} Wrapped`;
  const wrappedSize = fitFontSize(wrappedTitle, maxTextWidth, 34, 20, 800);

  return `<svg width="830" height="210" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Wrapped Header</title>
  <desc>GitHub Wrapped ${year} for ${escapeXml(displayName)}</desc>
  ${styles()}
  
  <rect width="830" height="210" fill="${COLORS.bg}" rx="24"/>
  <g class="card-anim">
    <text x="40" y="42" class="label" fill="${COLORS.textDim}" font-size="12">GITHUB WRAPPED · @${escapeXml(USERNAME).toUpperCase()}</text>
    <text x="40" y="92" class="title" fill="${COLORS.text}" font-size="${nameSize}">${escapeXml(displayName)}</text>
    <text x="40" y="142" class="title" fill="${COLORS.lime}" font-size="${wrappedSize}">${escapeXml(wrappedTitle)}</text>
    <text x="40" y="180" class="text" fill="${COLORS.textDim}" font-size="16">${escapeXml(subtitle)}</text>
    <circle class="float-1" cx="732" cy="72" r="28" fill="${COLORS.lime}"/>
    <rect class="float-2" x="644" y="114" width="42" height="42" rx="10" fill="${COLORS.pink}"/>
    <path d="M 738 118 A 30 30 0 0 1 768 148 L 738 148 Z" fill="${COLORS.lavender}"/>
  </g>
</svg>`;
}

function getDaysElapsed(year, range = 'calendar') {
  if (range === 'rolling') return 365;
  const todayStr = getTodayInTZ(TZ);
  const currentYear = parseInt(todayStr.slice(0, 4), 10);
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (year < currentYear) return isLeap ? 366 : 365;
  if (year > currentYear) return 0;
  const [y, m, d] = todayStr.split('-').map(Number);
  const startUtc = Date.UTC(y, 0, 1);
  const todayUtc = Date.UTC(y, m - 1, d);
  return Math.floor((todayUtc - startUtc) / 86400000) + 1;
}

function generateStats(contrib, repos) {
  const year = contrib.year || new Date().getFullYear();
  const maxMonthly = Math.max(...contrib.monthlyData, 0);
  const barWidth = 11;
  const barSpacing = 7;
  const chartLeft = 172;
  const chartBottom = 132;
  const chartHeight = 62;
  const monthInitials = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

  const bars = contrib.monthlyData.map((count, i) => {
    const height = maxMonthly > 0 ? Math.max(4, Math.round((count / maxMonthly) * chartHeight)) : 4;
    const x = chartLeft + i * (barWidth + barSpacing);
    const y = chartBottom - height;
    const isBest = maxMonthly > 0 && count === maxMonthly;
    const labelX = x + barWidth / 2;
    return `<rect class="bar-anim" style="animation-delay: ${0.2 + i * 0.04}s" x="${x}" y="${y}" width="${barWidth}" height="${height}" fill="${COLORS.bg}" opacity="${isBest ? '1' : '0.35'}" rx="3"/>` +
      `<text x="${labelX}" y="152" class="label" text-anchor="middle" fill="${COLORS.bg}" font-size="12" opacity="${isBest ? '1' : '0.75'}">${monthInitials[i]}</text>`;
  }).join('');

  const activeDays = contrib.activeDays ?? 0;
  const avgPerActiveDay = contrib.avgPerActiveDay ?? 0;
  const daysElapsed = Math.max(activeDays, getDaysElapsed(year, contrib.range));

  const totalStr = String(contrib.total);
  const totalSize = fitFontSize(totalStr, 112, 48, 40, 800);
  const longestStr = String(contrib.longestStreak);
  const longestSize = fitFontSize(longestStr, 240, 42, 40, 800);
  const currentStr = String(contrib.currentStreak);
  const currentSize = fitFontSize(currentStr, 135, 44, 40, 800);
  const reposStr = String(repos);
  const reposSize = fitFontSize(reposStr, 136, 48, 40, 800);
  const activeStr = String(activeDays);
  const activeSize = fitFontSize(activeStr, 135, 44, 40, 800);
  const avgStr = String(avgPerActiveDay);
  const avgSize = fitFontSize(avgStr, 135, 44, 40, 800);

  const bestMonthLabel = contrib.bestMonth || '—';
  const bestMonthSize = fitFontSize(bestMonthLabel, 136, 32, 22, 800);
  const bestDayLabel = contrib.bestDay || '—';
  const bestDaySize = fitFontSize(bestDayLabel, 135, 24, 18, 800);

  const streakRangeText = contrib.longestStreak > 0
    ? (contrib.longestStreakRange || 'Active streak')
    : 'No active streak';

  return `<svg width="830" height="480" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Stats (${year})</title>
  <desc>${contrib.total} total contributions, ${contrib.longestStreak} day longest streak, ${contrib.currentStreak} day current streak, ${activeDays} of ${daysElapsed} active days, ${avgPerActiveDay} average per active day, best month ${escapeXml(bestMonthLabel)} (${contrib.bestMonthCount}), best day ${escapeXml(bestDayLabel)} (${contrib.bestDayCount}), ${repos} public repositories.</desc>
  ${styles()}
  
  <rect width="830" height="480" fill="${COLORS.bg}" rx="24"/>
  
  <g class="card-anim delay-1">
    <rect x="24" y="24" width="383" height="142" fill="${COLORS.pink}" rx="24"/>
    <text x="48" y="54" class="label" fill="${COLORS.bg}" font-size="12">CONTRIBUTIONS</text>
    <text x="48" y="116" class="number num-anim delay-2" fill="${COLORS.bg}" font-size="${totalSize}">${escapeXml(totalStr)}</text>
    ${bars}
  </g>
  
  <g class="card-anim delay-2">
    <rect x="423" y="24" width="383" height="142" fill="${COLORS.lavender}" rx="24"/>
    <text x="447" y="48" class="label" fill="${COLORS.bg}" font-size="12">LONGEST STREAK</text>
    <text x="447" y="100" class="number num-anim delay-3" fill="${COLORS.bg}" font-size="${longestSize}">${escapeXml(longestStr)}</text>
    <text x="447" y="128" class="text" fill="${COLORS.bg}" font-size="14">consecutive days</text>
    <text x="447" y="150" class="text" fill="${COLORS.bg}" font-size="14" opacity="0.8">${escapeXml(streakRangeText)}</text>
    <g transform="translate(744, 134)" opacity="${contrib.longestStreak > 0 ? '1' : '0.35'}">
      <ellipse cx="0" cy="4" rx="22" ry="5" fill="${COLORS.bg}" opacity="0.16"/>
      <path class="flame-outer" d="M 0 -76 C 8 -58, 28 -44, 28 -22 C 28 -5, 16 0, 0 0 C -16 0, -28 -5, -28 -22 C -28 -38, -18 -50, -14 -58 C -12 -46, -6 -44, -4 -52 C -2 -62, -4 -70, 0 -76 Z" fill="${COLORS.orange}"/>
      <path class="flame-inner" d="M 0 -52 C 7 -38, 18 -28, 18 -15 C 18 -4, 10 0, 0 0 C -10 0, -18 -4, -18 -15 C -18 -27, -9 -37, 0 -52 Z" fill="#FFB800"/>
      <path class="flame-core" d="M 0 -28 C 4 -20, 9 -14, 9 -7 C 9 -2, 5 0, 0 0 C -5 0, -9 -2, -9 -7 C -9 -14, -4 -20, 0 -28 Z" fill="#FFF3B0"/>
      <circle class="flame-ember-1" cx="-10" cy="-56" r="2.2" fill="#FFB800"/>
      <circle class="flame-ember-2" cx="12" cy="-50" r="1.8" fill="${COLORS.orange}"/>
      <circle class="flame-ember-3" cx="2" cy="-68" r="1.6" fill="#FFF3B0"/>
    </g>
  </g>
  
  <g class="card-anim delay-3">
    <rect x="24" y="182" width="183" height="134" fill="${COLORS.lime}" rx="24"/>
    <text x="48" y="214" class="label" fill="${COLORS.bg}" font-size="12">CURRENT</text>
    <circle class="pulse-dot" cx="182" cy="210" r="4" fill="${COLORS.bg}"/>
    <text x="48" y="264" class="number num-anim delay-4" fill="${COLORS.bg}" font-size="${currentSize}">${escapeXml(currentStr)}</text>
    <text x="48" y="292" class="text" fill="${COLORS.bg}" font-size="14">${escapeXml(plural(contrib.currentStreak, 'active day'))}</text>
  </g>
  
  <g class="card-anim delay-3">
    <rect x="223" y="182" width="184" height="134" fill="${COLORS.orange}" rx="24"/>
    <text x="247" y="214" class="label" fill="${COLORS.bg}" font-size="12">BEST MONTH</text>
    <text x="247" y="260" class="number num-anim delay-4" fill="${COLORS.text}" font-size="${bestMonthSize}">${escapeXml(bestMonthLabel)}</text>
    <text x="247" y="292" class="text" fill="${COLORS.bg}" font-size="14">${escapeXml(plural(contrib.bestMonthCount, 'contribution'))}</text>
  </g>
  
  <g class="card-anim delay-4">
    <rect x="423" y="182" width="183" height="134" fill="${COLORS.blue}" rx="24"/>
    <text x="447" y="214" class="label" fill="${COLORS.text}" font-size="12">BEST DAY</text>
    <text x="447" y="260" class="number num-anim delay-5" fill="${COLORS.text}" font-size="${bestDaySize}">${escapeXml(bestDayLabel)}</text>
    <text x="447" y="292" class="text" fill="${COLORS.text}" font-size="14">${escapeXml(plural(contrib.bestDayCount, 'contribution'))}</text>
  </g>
  
  <g class="card-anim delay-4">
    <rect x="622" y="182" width="184" height="134" fill="${COLORS.pink}" rx="24"/>
    <text x="646" y="214" class="label" fill="${COLORS.bg}" font-size="12">PUBLIC REPOS</text>
    <text x="646" y="272" class="number num-anim delay-5" fill="${COLORS.bg}" font-size="${reposSize}">${escapeXml(reposStr)}</text>
  </g>

  <g class="card-anim delay-5">
    <rect x="24" y="332" width="383" height="124" fill="${COLORS.blue}" rx="24"/>
    <text x="48" y="362" class="label" fill="${COLORS.text}" font-size="12">ACTIVE DAYS</text>
    <text x="48" y="422" class="number num-anim delay-6" fill="${COLORS.text}" font-size="${activeSize}">${escapeXml(activeStr)}</text>
    <text x="190" y="418" class="text" fill="${COLORS.text}" font-size="15" opacity="0.88">of ${daysElapsed} days</text>
  </g>

  <g class="card-anim delay-6">
    <rect x="423" y="332" width="383" height="124" fill="${COLORS.lime}" rx="24"/>
    <text x="447" y="362" class="label" fill="${COLORS.bg}" font-size="12">AVG / ACTIVE DAY</text>
    <text x="447" y="422" class="number num-anim delay-6" fill="${COLORS.bg}" font-size="${avgSize}">${escapeXml(avgStr)}</text>
    <text x="589" y="418" class="text" fill="${COLORS.bg}" font-size="15" opacity="0.85">contributions / day</text>
  </g>
</svg>`;
}

function generateHeatmap(contrib) {
  const year = contrib.year || new Date().getFullYear();
  const levelColors = ['#1A1A1F', '#2E3D14', '#56781B', '#87B527', '#C6F135'];

  // Build 53x7 grid
  const countMap = new Map();
  let firstDateStr = `${year}-01-01`;
  if (Array.isArray(contrib.heatmap) && contrib.heatmap.length > 0) {
    contrib.heatmap.forEach(d => countMap.set(d.date, d.count));
    firstDateStr = contrib.heatmap[0].date;
  }

  const [fy, fm, fd] = firstDateStr.split('-').map(Number);
  const firstDateUtc = new Date(Date.UTC(fy, fm - 1, fd));
  const startDow = firstDateUtc.getUTCDay();
  const gridStartStr = shiftDate(firstDateStr, -startDow);

  const cells = [];
  const monthStarts = [];
  let lastMonth = -1;
  let lastLabelCol = -10;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let maxCount = 0;
  for (let w = 0; w < 53; w++) {
    for (let d = 0; d < 7; d++) {
      const dateStr = shiftDate(gridStartStr, w * 7 + d);
      const c = countMap.get(dateStr) || 0;
      if (c > maxCount) maxCount = c;
    }
  }

  const gridX = 64;
  const gridY = 108;
  const cellSize = 11;
  const cellGap = 3;
  const pitch = cellSize + cellGap;

  for (let w = 0; w < 53; w++) {
    for (let d = 0; d < 7; d++) {
      const dateStr = shiftDate(gridStartStr, w * 7 + d);
      const [cy, cm] = dateStr.split('-').map(Number);
      if (d === 0 && cm - 1 !== lastMonth) {
        lastMonth = cm - 1;
        if (w - lastLabelCol >= 3 && (cy === year || contrib.range === 'rolling')) {
          monthStarts.push({ col: w, label: monthNames[lastMonth] });
          lastLabelCol = w;
        }
      }

      const count = countMap.get(dateStr) || 0;
      let level = 0;
      if (count > 0 && maxCount > 0) {
        const ratio = count / maxCount;
        if (ratio <= 0.25) level = 1;
        else if (ratio <= 0.5) level = 2;
        else if (ratio <= 0.75) level = 3;
        else level = 4;
      }

      const x = gridX + w * pitch;
      const y = gridY + d * pitch;
      cells.push(`<rect class="heat-cell" style="animation-delay: ${w * 12}ms" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3" fill="${levelColors[level]}"/>`);
    }
  }

  const monthLabels = monthStarts.map(m =>
    `<text x="${gridX + m.col * pitch}" y="96" class="text" fill="${COLORS.textDim}" font-size="12">${m.label}</text>`
  ).join('');

  const legendCells = levelColors.map((col, i) =>
    `<rect x="${702 + i * 15}" y="53" width="11" height="11" rx="3" fill="${col}"/>`
  ).join('');

  const titleText = `${contrib.total} contributions in ${year}`;

  return `<svg width="830" height="236" xmlns="http://www.w3.org/2000/svg">
  <title>${escapeXml(titleText)}</title>
  <desc>${contrib.total} contributions across ${contrib.activeDays ?? 0} active days in ${year}</desc>
  ${styles()}
  <rect width="830" height="236" fill="${COLORS.bg}" rx="24"/>
  <g class="card-anim">
    <text x="24" y="38" class="label" fill="${COLORS.textDim}" font-size="12">CONTRIBUTION CALENDAR</text>
    <text x="24" y="68" class="title" fill="${COLORS.text}" font-size="22">${escapeXml(titleText)}</text>
    <text x="694" y="63" class="text" text-anchor="end" fill="${COLORS.textDim}" font-size="12">Less</text>
    ${legendCells}
    <text x="782" y="63" class="text" fill="${COLORS.textDim}" font-size="12">More</text>
    ${monthLabels}
    <text x="24" y="${gridY + 1 * pitch + 9}" class="text" fill="${COLORS.textDim}" font-size="12">Mon</text>
    <text x="24" y="${gridY + 3 * pitch + 9}" class="text" fill="${COLORS.textDim}" font-size="12">Wed</text>
    <text x="24" y="${gridY + 5 * pitch + 9}" class="text" fill="${COLORS.textDim}" font-size="12">Fri</text>
    ${cells.join('')}
  </g>
</svg>`;
}

function generateActivity(contrib) {
  const year = contrib.year || new Date().getFullYear();
  const mix = contrib.activityMix || { commits: 0, pullRequests: 0, issues: 0, reviews: 0, newRepos: 0 };
  const items = [
    { label: 'Commits', count: mix.commits || 0, color: COLORS.lime },
    { label: 'Pull requests', count: mix.pullRequests || 0, color: COLORS.pink },
    { label: 'Issues', count: mix.issues || 0, color: COLORS.lavender },
    { label: 'Reviews', count: mix.reviews || 0, color: COLORS.orange },
    { label: 'New repos', count: mix.newRepos || 0, color: COLORS.blue },
  ];

  const mixSum = items.reduce((s, it) => s + it.count, 0);
  if (contrib.total > mixSum) {
    items.push({ label: 'Other', count: contrib.total - mixSum, color: COLORS.textDim });
  }

  const totalMix = items.reduce((s, it) => s + it.count, 0);
  let barSvg = '';
  if (totalMix === 0) {
    barSvg = `<rect x="44" y="72" width="343" height="16" rx="6" fill="#1A1A1F"/>`;
  } else {
    const activeItems = items.filter(it => it.count > 0);
    const barWidth = 343;
    const minW = 6;
    const remaining = Math.max(0, barWidth - activeItems.length * minW);
    const widths = activeItems.map(it => Math.round(minW + (it.count / totalMix) * remaining));
    const diff = barWidth - widths.reduce((a, b) => a + b, 0);
    if (widths.length > 0) widths[0] += diff;

    let xOff = 44;
    barSvg = activeItems.map((it, idx) => {
      const w = widths[idx];
      const seg = `<rect class="bar-x-anim" style="animation-delay: ${0.12 + idx * 0.06}s" x="${xOff}" y="72" width="${w}" height="16" rx="3" fill="${it.color}"/>`;
      xOff += w;
      return seg;
    }).join('');
  }

  const mixRows = items.slice(0, 6).map((it, idx) => {
    const y = 114 + idx * 24;
    return `
      <circle cx="50" cy="${y - 4}" r="5" fill="${it.color}"/>
      <text x="64" y="${y}" class="text" fill="${COLORS.text}" font-size="14">${escapeXml(it.label)}</text>
      <text x="387" y="${y}" class="text" text-anchor="end" fill="${COLORS.text}" font-size="14" font-weight="700">${it.count}</text>
    `;
  }).join('');

  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dist = Array.isArray(contrib.weekdayDistribution) && contrib.weekdayDistribution.length === 7
    ? contrib.weekdayDistribution
    : Array(7).fill(0);
  const maxWeekday = Math.max(...dist, 0);

  const weekdayRows = weekdays.map((day, idx) => {
    const count = dist[idx];
    const y = 80 + idx * 25;
    const isBest = maxWeekday > 0 && count === maxWeekday;
    const barW = maxWeekday > 0 ? Math.max(6, Math.round((count / maxWeekday) * 238)) : 6;
    return `
      <text x="443" y="${y}" class="text" fill="${isBest ? COLORS.lime : COLORS.textDim}" font-size="12" font-weight="${isBest ? '700' : '500'}">${day}</text>
      <rect x="488" y="${y - 10}" width="238" height="10" rx="4" fill="#1A1A1F"/>
      <rect class="bar-x-anim" style="animation-delay: ${0.18 + idx * 0.05}s" x="488" y="${y - 10}" width="${barW}" height="10" rx="4" fill="${isBest ? COLORS.lime : COLORS.lavender}" opacity="${isBest ? '1' : '0.55'}"/>
      <text x="786" y="${y}" class="text" text-anchor="end" fill="${isBest ? COLORS.lime : COLORS.text}" font-size="12" font-weight="${isBest ? '700' : '500'}">${count}</text>
    `;
  }).join('');

  const fullMonths = {
    Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April',
    May: 'May', Jun: 'June', Jul: 'July', Aug: 'August',
    Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
  };
  const hasInsight = contrib.total > 0 && contrib.bestMonthCount > 0 && contrib.bestMonthPercentage > 0;
  const insightText = hasInsight
    ? `${contrib.bestMonthPercentage}% of your ${year} contributions landed in ${fullMonths[contrib.bestMonth] || contrib.bestMonth}`
    : '';
  const height = hasInsight ? 320 : 288;

  return `<svg width="830" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <title>GitHub Activity (${year})</title>
  <desc>Activity mix: ${mix.commits || 0} commits, ${mix.pullRequests || 0} pull requests, ${mix.issues || 0} issues, ${mix.reviews || 0} reviews, ${mix.newRepos || 0} new repos. Best weekday: ${escapeXml(contrib.bestDay || '—')}.</desc>
  ${styles([500, 700])}
  <rect width="830" height="${height}" fill="${COLORS.bg}" rx="24"/>
  <g class="card-anim delay-1">
    <rect x="24" y="24" width="383" height="240" rx="20" fill="#151519" stroke="#25252D"/>
    <text x="44" y="52" class="label" fill="${COLORS.textDim}" font-size="12">ACTIVITY MIX</text>
    ${barSvg}
    ${mixRows}
  </g>
  <g class="card-anim delay-2">
    <rect x="423" y="24" width="383" height="240" rx="20" fill="#151519" stroke="#25252D"/>
    <text x="443" y="52" class="label" fill="${COLORS.textDim}" font-size="12">WEEKDAY RHYTHM</text>
    ${weekdayRows}
  </g>
  ${hasInsight ? `<text x="415" y="296" class="text" text-anchor="middle" fill="${COLORS.text}" font-size="14">${escapeXml(insightText)}</text>` : ''}
</svg>`;
}

function normalizeSegmentWidths(languages, totalWidth = 782, minWidth = 8) {
  const count = languages.length;
  if (count === 0) return [];
  if (count * minWidth >= totalWidth) {
    const base = Math.floor(totalWidth / count);
    const widths = Array(count).fill(base);
    widths[count - 1] += totalWidth - base * count;
    return widths;
  }

  const remaining = totalWidth - count * minWidth;
  const weights = languages.map(l => Math.max(0, parseFloat(l.percentage) || 0));
  const weightSum = weights.reduce((a, b) => a + b, 0);

  const raw = weights.map(w =>
    minWidth + (weightSum > 0 ? (w / weightSum) * remaining : remaining / count)
  );
  const widths = raw.map(w => Math.round(w));
  const diff = totalWidth - widths.reduce((a, b) => a + b, 0);

  // Adjust the widest segment so total width is exact
  let maxIdx = 0;
  for (let i = 1; i < widths.length; i++) {
    if (widths[i] > widths[maxIdx]) maxIdx = i;
  }
  widths[maxIdx] += diff;
  return widths;
}

export function normalizePercentages(languages) {
  if (!languages || languages.length === 0) return [];
  const items = languages.slice(0, 6);
  const totalBytes = items.reduce((s, l) => s + (l.bytes || 0), 0);
  const rawTenths = items.map(l => {
    const pct = totalBytes > 0 ? (l.bytes / totalBytes) * 100 : (parseFloat(l.percentage) || 0);
    return pct * 10;
  });
  const floored = rawTenths.map(v => Math.floor(v));
  let remainder = 1000 - floored.reduce((a, b) => a + b, 0);
  const order = rawTenths
    .map((v, i) => ({ i, frac: v - floored[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && remainder > 0; k++) {
    floored[order[k].i] += 1;
    remainder -= 1;
  }
  return items.map((l, i) => ({
    ...l,
    pctNum: floored[i] / 10,
    percentage: (floored[i] / 10).toFixed(1),
  }));
}

function generateLanguages(languages) {
  if (languages.length === 0) {
    return `<svg width="830" height="200" xmlns="http://www.w3.org/2000/svg"><title>Top Languages (0)</title><desc>No language data available</desc>${styles()}<rect width="830" height="200" fill="${COLORS.bg}" rx="24"/><text x="24" y="42" class="label" fill="${COLORS.textDim}" font-size="12">TOP LANGUAGES</text><text x="40" y="116" class="text" fill="${COLORS.textDim}" font-size="16">No language data available</text></svg>`;
  }

  const langColors = {
    JavaScript: COLORS.lime, TypeScript: COLORS.blue, Python: COLORS.lavender,
    Java: COLORS.orange, HTML: COLORS.pink, CSS: COLORS.blue,
    PHP: COLORS.lavender, Blade: COLORS.pink, Kotlin: COLORS.orange,
    Dart: COLORS.lime, Other: COLORS.textDim,
  };

  const normalized = normalizePercentages(languages);
  const cx = 136;
  const cy = 152;
  const r = 64;
  let cumulative = 0;

  const slices = normalized.map((lang, i) => {
    const frac = lang.pctNum / 100;
    const color = langColors[lang.name] || COLORS.textDim;
    const angle = -90 + cumulative * 360;
    cumulative += frac;
    return `<g transform="rotate(${angle} ${cx} ${cy})"><circle class="arc-anim" style="--arc-len: ${frac}; animation-delay: ${0.1 + i * 0.08}s" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="24" pathLength="1" stroke-dasharray="${frac} 1" stroke-dashoffset="0"/></g>`;
  }).join('');

  const legend = normalized.map((lang, i) => {
    const y = 76 + i * 32;
    const color = langColors[lang.name] || COLORS.textDim;
    const pctText = `${lang.percentage}%`;
    const displayName = truncateText(lang.name, 420, 14, 500);
    const barMax = 526;
    const barFill = Math.max(4, Math.round((lang.pctNum / 100) * barMax));
    const barRect = `<rect class="bar-x-anim" style="animation-delay: ${0.14 + i * 0.06}s" x="280" y="${y + 7}" width="${barFill}" height="4" rx="2" fill="${color}"/>`;
    const barWrapped = i === 0 ? `<g class="shimmer-bar">${barRect}</g>` : barRect;
    return `
      <g class="card-anim delay-${Math.min(6, i + 1)}">
        <circle cx="286" cy="${y - 4}" r="5" fill="${color}"/>
        <text x="300" y="${y}" class="text" fill="${COLORS.text}" font-size="14">${escapeXml(displayName)}</text>
        <text x="806" y="${y}" class="text" text-anchor="end" fill="${COLORS.textDim}" font-size="14" font-weight="700">${escapeXml(pctText)}</text>
        <rect x="280" y="${y + 7}" width="${barMax}" height="4" rx="2" fill="#1A1A1F"/>
        ${barWrapped}
      </g>
    `;
  }).join('');

  const descSummary = normalized.map(l => `${l.name} ${l.percentage}%`).join(', ');
  const height = Math.max(256, 76 + normalized.length * 32 + 16);

  return `<svg width="830" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <title>Top Languages (${normalized.length})</title>
  <desc>Programming language breakdown: ${escapeXml(descSummary)}</desc>
  ${styles()}
  <rect width="830" height="${height}" fill="${COLORS.bg}" rx="24"/>
  <text x="24" y="42" class="label" fill="${COLORS.textDim}" font-size="12">TOP LANGUAGES</text>
  <g class="card-anim">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1A1A1F" stroke-width="24"/>
    ${slices}
    <text x="${cx}" y="${cy + 4}" class="number num-anim delay-2" text-anchor="middle" fill="${COLORS.text}" font-size="26">${normalized.length}</text>
    <text x="${cx}" y="${cy + 22}" class="text" text-anchor="middle" fill="${COLORS.textDim}" font-size="12">${normalized.length === 1 ? 'language' : 'languages'}</text>
  </g>
  ${legend}
</svg>`;
}

function generateRepos(repos) {
  const filteredRepos = repos
    .filter(r => r.name && r.name.toLowerCase() !== USERNAME.toLowerCase())
    .slice(0, 4);

  if (filteredRepos.length === 0) {
    return `<svg width="830" height="200" xmlns="http://www.w3.org/2000/svg"><title>Top Repositories (0)</title><desc>No repositories available</desc>${styles()}<rect width="830" height="200" fill="${COLORS.bg}" rx="24"/><text x="24" y="42" class="label" fill="${COLORS.textDim}" font-size="12">TOP REPOSITORIES</text><text x="40" y="116" class="text" fill="${COLORS.textDim}" font-size="16">No repositories available</text></svg>`;
  }

  const cardColors = [COLORS.lime, COLORS.pink, COLORS.lavender, COLORS.orange];
  const cardWidth = 383;
  const cardHeight = 172;
  const colGap = 16;
  const rowGap = 16;
  const rows = Math.ceil(filteredRepos.length / 2);
  const height = 64 + rows * cardHeight + (rows - 1) * rowGap + 24;

  const cards = filteredRepos.map((repo, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 24 + col * (cardWidth + colGap);
    const y = 64 + row * (cardHeight + rowGap);

    const color = cardColors[i % cardColors.length];
    const bodyColor = COLORS.bg;
    const repoName = truncateText(repo.name, 335, 18, 800);

    const rawDesc = (repo.description || '').trim();
    const updatedAgo = formatTimeAgo(repo.pushedAt);
    const descSource = rawDesc || `${repo.language ? `${repo.language} project` : 'Project'} · updated ${updatedAgo}`;
    const descLines = wrapLines(descSource, 335, 14, 2, 500);
    const descSvg = descLines.map((line, lineIdx) =>
      `<text x="${x + 24}" y="${y + 56 + lineIdx * 20}" class="text" fill="${bodyColor}" font-size="14" opacity="0.88">${escapeXml(line)}</text>`
    ).join('');

    // Language chip + up to 2 topic chips
    const rawChips = [repo.language || 'Other', ...((repo.topics || []).slice(0, 2))];
    let chipX = x + 24;
    const chipY = y + 104;
    const maxChipRight = x + cardWidth - 24;
    const chipsSvg = rawChips.map((label, cIdx) => {
      const chipText = truncateText(label, 110, 12, 700);
      const textW = estimateWidth(chipText, 12, 700);
      const chipW = Math.ceil(textW + 18);
      if (chipX + chipW > maxChipRight) return '';
      const isPrimary = cIdx === 0;
      const chipFill = isPrimary ? COLORS.bg : 'rgba(13, 13, 15, 0.14)';
      const chipTextFill = isPrimary ? COLORS.text : COLORS.bg;
      const el = `<rect x="${chipX}" y="${chipY}" width="${chipW}" height="24" rx="12" fill="${chipFill}"/><text x="${chipX + chipW / 2}" y="${chipY + 16}" class="text" text-anchor="middle" fill="${chipTextFill}" font-size="12" font-weight="700">${escapeXml(chipText)}</text>`;
      chipX += chipW + 6;
      return el;
    }).join('');

    const starsText = repo.stars > 0 ? `★ ${repo.stars}` : '';

    return `
      <g class="card-anim delay-${Math.min(4, i + 1)}">
        <rect x="${x}" y="${y}" width="${cardWidth}" height="${cardHeight}" fill="${color}" rx="20"/>
        <text x="${x + 24}" y="${y + 32}" class="number" fill="${bodyColor}" font-size="18">${escapeXml(repoName)}</text>
        ${descSvg}
        ${chipsSvg}
        <text x="${x + 24}" y="${y + 152}" class="text" fill="${bodyColor}" font-size="12" opacity="0.85">Updated ${escapeXml(updatedAgo)}</text>
        ${starsText ? `<text x="${x + cardWidth - 24}" y="${y + 152}" class="text" text-anchor="end" fill="${bodyColor}" font-size="12" font-weight="700">${escapeXml(starsText)}</text>` : ''}
      </g>
    `;
  }).join('');

  const descSummary = filteredRepos.map(r => `${r.name} (${r.language})`).join(', ');

  return `<svg width="830" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <title>Top Repositories (${filteredRepos.length})</title>
  <desc>Featured public repositories: ${escapeXml(descSummary)}</desc>
  ${styles()}
  <rect width="830" height="${height}" fill="${COLORS.bg}" rx="24"/>
  <text x="24" y="42" class="label" fill="${COLORS.textDim}" font-size="12">TOP REPOSITORIES</text>
  ${cards}
</svg>`;
}

function getEdgeFixture() {
  const longDesc = 'Building an end-to-end analytics dashboard with real-time streaming pipelines, automated anomaly detection, interactive cohort breakdowns, and responsive SVG visualizations for developer productivity metrics.';
  return {
    user: {
      name: 'Habi Jiyan Mustaqim Pratama Wijaya',
      bio: 'Frontend Developer & Data Analytics Enthusiast',
      publicRepos: 1,
    },
    contributions: {
      year: new Date().getFullYear(),
      total: 0,
      longestStreak: 0,
      longestStreakRange: '',
      currentStreak: 0,
      bestMonth: '—',
      bestMonthCount: 0,
      bestDay: '—',
      bestDayCount: 0,
      monthlyData: Array(12).fill(0),
    },
    languages: [
      { name: 'TypeScriptWithAnExtremelyLongLanguageName', percentage: '100.0', bytes: 50000 },
    ],
    repos: [
      {
        name: 'super-long-repository-name-for-edge-case-testing',
        description: longDesc.slice(0, 200),
        language: 'TypeScript',
        stars: 0,
        pushedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
    ],
  };
}

function getDemoData() {
  const year = WRAPPED_YEAR || parseInt(getTodayInTZ(TZ).slice(0, 4), 10);
  const demoHeatmap = [];
  for (let i = 0; i < 365; i++) {
    const date = shiftDate(`${year}-01-01`, i);
    if (!date.startsWith(String(year))) break;
    const count = (i % 7 === 0 || i % 11 === 0) ? 0 : ((i * 3) % 7);
    demoHeatmap.push({ date, count });
  }
  return {
    user: { name: 'Habi Jiyan Mustaqim', bio: 'Learn from Curiosity.', publicRepos: 31 },
    contributions: {
      year,
      range: RANGE,
      total: 142,
      activeDays: 42,
      avgPerActiveDay: 3.4,
      longestStreak: 14,
      longestStreakRange: '5 Nov - 18 Nov',
      currentStreak: 3,
      bestMonth: 'Nov',
      bestMonthCount: 42,
      bestMonthPercentage: 30,
      bestDay: 'Wednesday',
      bestDayCount: 28,
      monthlyData: [5, 8, 12, 15, 10, 8, 14, 20, 25, 30, 42, 15],
      weekdayDistribution: [20, 18, 28, 22, 24, 16, 14],
      heatmap: demoHeatmap,
      activityMix: { commits: 118, pullRequests: 10, issues: 6, reviews: 4, newRepos: 4 },
    },
    languages: [
      { name: 'JavaScript', percentage: '35.2', bytes: 150000 },
      { name: 'PHP', percentage: '25.0', bytes: 105000 },
      { name: 'CSS', percentage: '18.5', bytes: 80000 },
      { name: 'HTML', percentage: '12.3', bytes: 52000 },
      { name: 'Blade', percentage: '5.5', bytes: 23000 },
      { name: 'Other', percentage: '3.5', bytes: 15000 },
    ],
    repos: [
      { name: 'dreamcampus-reactjs', description: 'Campus management system built with React', language: 'JavaScript', stars: 4, pushedAt: new Date(Date.now() - 2 * 86400000).toISOString(), topics: ['react', 'tailwindcss'] },
      { name: 'taskmanagerapi-expressjs', description: 'RESTful API for task management using Express.js', language: 'JavaScript', stars: 2, pushedAt: new Date(Date.now() - 7 * 86400000).toISOString(), topics: ['nodejs', 'express'] },
      { name: 'react-portofolio', description: 'Personal portfolio website built with React', language: 'JavaScript', stars: 1, pushedAt: new Date(Date.now() - 14 * 86400000).toISOString(), topics: ['react', 'portfolio'] },
      { name: 'app-antrian', description: 'Queue management application built with Laravel', language: 'Blade', stars: 1, pushedAt: new Date(Date.now() - 30 * 86400000).toISOString(), topics: ['laravel', 'php'] },
    ],
  };
}

async function main() {
  try {
    const isEdgeFixture = process.argv.includes('--fixture=edge');
    const isDemo = process.argv.includes('--demo');
    let data = null;

    if (isEdgeFixture) {
      console.log('🧪 Using edge-case test fixture...');
      data = getEdgeFixture();
    } else if (isDemo) {
      console.log('🎭 Using demo data (--demo)...');
      data = getDemoData();
    } else if (GITHUB_TOKEN && GITHUB_TOKEN !== 'dummy_for_test') {
      try {
        console.log('Fetching fresh data from GitHub API...');
        data = await fetchAllData();
        saveCache(data);
      } catch (err) {
        console.warn(`⚠️  API fetch failed: ${err.message}`);
        data = loadCache();
        if (!data) {
          throw new Error(`API fetch failed (${err.message}) and no valid cache (< 48h) available.`);
        }
        console.log('📦 Using cached data (< 48h).');
      }
    } else {
      data = loadCache();
      if (!data) {
        throw new Error('No GitHub token provided and no valid cache (< 48h) available. Set GH_TOKEN/GH_STATS_TOKEN or run with --demo.');
      }
      console.log('📦 Using cached data (< 48h).');
    }

    const header = generateHeader(data.user, data.contributions.year || new Date().getFullYear());
    const stats = generateStats(data.contributions, data.user.publicRepos);
    const heatmap = generateHeatmap(data.contributions);
    const activity = generateActivity(data.contributions);
    const langs = generateLanguages(data.languages);
    const reposCard = generateRepos(data.repos);
    
    if (!fs.existsSync(ASSETS_DIR)) {
      fs.mkdirSync(ASSETS_DIR, { recursive: true });
    }
    
    fs.writeFileSync(path.join(ASSETS_DIR, 'header.svg'), header);
    fs.writeFileSync(path.join(ASSETS_DIR, 'stats.svg'), stats);
    fs.writeFileSync(path.join(ASSETS_DIR, 'heatmap.svg'), heatmap);
    fs.writeFileSync(path.join(ASSETS_DIR, 'activity.svg'), activity);
    fs.writeFileSync(path.join(ASSETS_DIR, 'languages.svg'), langs);
    fs.writeFileSync(path.join(ASSETS_DIR, 'repos.svg'), reposCard);
    
    console.log('✅ All SVG cards successfully generated!');
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
