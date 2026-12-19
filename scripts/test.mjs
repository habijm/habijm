#!/usr/bin/env node

import assert from 'assert';
import { estimateWidth, fitFontSize, truncateText, wrapLines, plural } from './lib/text.mjs';
import { computeStreaks, processData, normalizePercentages } from './generate.mjs';

// 1. text.mjs helpers
assert.strictEqual(plural(0, 'active day'), '0 active days');
assert.strictEqual(plural(1, 'active day'), '1 active day');
assert.strictEqual(plural(2, 'active day'), '2 active days');

const fitted = fitFontSize('Habi Jiyan Mustaqim Pratama Wijaya', 580, 40, 20, 800);
assert(fitted >= 20 && fitted < 40, `Expected fitted size in [20, 40), got ${fitted}`);
assert(estimateWidth('Habi Jiyan Mustaqim Pratama Wijaya', fitted, 800) <= 580);

const truncated = truncateText('TypeScriptWithAnExtremelyLongLanguageName', 150, 14, 500);
assert(truncated.endsWith('…'));
assert(estimateWidth(truncated, 14, 500) <= 150);

const wrapped = wrapLines('A'.repeat(20) + ' ' + 'word '.repeat(40), 335, 14, 2, 500);
assert.strictEqual(wrapped.length, 2);
assert(wrapped[1].endsWith('…'));

// 2. computeStreaks (Asia/Jakarta date strings)
{
  const s = computeStreaks(
    { '2026-12-15': 2, '2026-12-16': 1, '2026-12-17': 4, '2026-12-18': 3 },
    '2026-12-19'
  );
  assert.strictEqual(s.currentStreak, 4);
  assert.strictEqual(s.longestStreak, 4);
  assert.strictEqual(s.longestStreakRange, '15 Dec - 18 Dec');
}
{
  const s = computeStreaks({ '2026-12-10': 2 }, '2026-12-19');
  assert.strictEqual(s.currentStreak, 0);
  assert.strictEqual(s.longestStreak, 1);
  assert.strictEqual(s.longestStreakRange, '10 Dec');
}

// 3. processData derived metrics & repo filtering
{
  const mockUser = {
    name: 'Habi Jiyan Mustaqim',
    bio: 'Learn from Curiosity.',
    repositories: {
      totalCount: 3,
      nodes: [
        {
          name: 'habijm',
          description: 'Profile repo',
          stargazerCount: 10,
          pushedAt: '2026-12-19T10:00:00Z',
          updatedAt: '2026-12-19T10:00:00Z',
          primaryLanguage: { name: 'Markdown' },
          repositoryTopics: { nodes: [] },
          languages: { edges: [] },
        },
        {
          name: 'repo-a',
          description: 'Alpha',
          stargazerCount: 0,
          pushedAt: '2026-12-18T10:00:00Z',
          updatedAt: '2026-12-18T10:00:00Z',
          primaryLanguage: { name: 'TypeScript' },
          repositoryTopics: { nodes: [{ topic: { name: 'ts' } }] },
          languages: { edges: [{ size: 2000, node: { name: 'TypeScript' } }] },
        },
      ],
    },
    contributionsCollection: {
      totalCommitContributions: 8,
      totalPullRequestContributions: 2,
      totalIssueContributions: 1,
      totalPullRequestReviewContributions: 1,
      totalRepositoryContributions: 0,
      contributionCalendar: {
        totalContributions: 12,
        weeks: [
          {
            contributionDays: [
              { date: '2026-12-14', contributionCount: 4 },
              { date: '2026-12-18', contributionCount: 8 },
            ],
          },
        ],
      },
    },
  };

  const processed = processData(mockUser, 2026, '2026-12-19');
  assert.strictEqual(processed.contributions.activeDays, 2);
  assert.strictEqual(processed.contributions.avgPerActiveDay, 6);
  assert.strictEqual(processed.contributions.bestMonthPercentage, 100);
  assert.strictEqual(processed.contributions.weekdayDistribution[0], 4);
  assert.strictEqual(processed.contributions.weekdayDistribution[4], 8);
  assert.strictEqual(processed.repos.length, 1);
  assert.strictEqual(processed.repos[0].name, 'repo-a');
}

// 4. normalizePercentages sums to 100.0
{
  const norm = normalizePercentages([
    { name: 'JavaScript', bytes: 333 },
    { name: 'TypeScript', bytes: 333 },
    { name: 'CSS', bytes: 334 },
  ]);
  const sum = Number(norm.reduce((s, l) => s + l.pctNum, 0).toFixed(1));
  assert.strictEqual(sum, 100.0);
}

console.log('✅ All unit tests passed!');
