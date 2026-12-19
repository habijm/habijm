# GitHub Wrapped Profile

Auto-generated GitHub profile README with "Wrapped" style statistics cards.

## Features

- 📊 **Contribution Stats**: Total contributions, streaks, active days, avg/day, best month/day
- 🟩 **Contribution Heatmap**: 53-week × 7-day activity calendar
- ⚡ **Activity Mix & Rhythm**: Commits, PRs, issues, reviews, new repos, and weekday rhythm
- 💻 **Top Languages**: Donut chart + legend with normalized percentages
- 🚀 **Featured Repos**: 2×2 showcase of recent public repositories with topics
- 🎨 **Modern Design**: Bento-style cards with vibrant colors
- 🔄 **Auto-Update**: Daily refresh via GitHub Actions

## Setup

### Local Development

1. Clone this repository
2. Run the generator:
   ```bash
   node scripts/generate.mjs
   ```
   Useful flags for local testing:
   - `node scripts/generate.mjs --demo` — generate all cards with built-in demo data (no token required)
   - `node scripts/generate.mjs --fixture=edge` — generate cards with extreme edge-case data (long names/descriptions, 0 contributions, 1 language, 1 repo)
   - `node scripts/check-layout.mjs` — verify SVG `<text>` bounding boxes and overlap locally using Playwright
3. SVG cards will be created in `assets/` folder

### GitHub Actions

The workflow runs automatically:
- **Daily** at 00:00 UTC
- **On push** to `scripts/**`, `assets/fonts/**`, or `.github/workflows/wrapped.yml`
- **Manual trigger** via workflow_dispatch

### GitHub Token Setup

**GitHub Actions automatically provides `GITHUB_TOKEN`** with public data access. The workflow will use it by default.

**For private contributions** (optional):

1. Create a [Personal Access Token](https://github.com/settings/tokens/new):
   - Token name: `GitHub Wrapped`
   - Expiration: 90 days or 1 year
   - Scopes: **`read:user`** only
2. Add it as a repository secret:
   - Go to repo Settings → Secrets and variables → Actions
   - Click "New repository secret"
   - Name: **`GH_STATS_TOKEN`**
   - Value: paste your token
3. The workflow will prefer `GH_STATS_TOKEN` over `GITHUB_TOKEN`

**Local development**:
```bash
export GH_TOKEN="your_token_here"
node scripts/generate.mjs
```

**Token comparison**:
- `GITHUB_TOKEN` (Actions default): 1000 req/hour, public data only
- `GH_STATS_TOKEN` (PAT): 5000 req/hour, includes private contributions

## Customization

Edit `scripts/generate.mjs` to customize:

- **Colors**: Change `COLORS` object
- **Card Layout**: Modify SVG generation functions
- **Data Sources**: Update API calls
- **Username**: Change `USERNAME` constant

## Tech Stack

- **Node.js**: ESM modules, native fetch
- **SVG**: Static vector graphics with embedded fonts
- **GitHub Actions**: Automated updates
- **GitHub API**: Data fetching

## Design

Inspired by Spotify Wrapped and similar year-in-review designs:
- Dark theme (`#0D0D0F`)
- Vibrant accent colors (lime, pink, lavender, orange, blue)
- Plus Jakarta Sans (weights 500, 700, 800, subsetted and embedded)
- Bento grid layout
- Mobile-responsive (830px desktop, scales on mobile)

## Files

```
├── .github/workflows/
│   └── wrapped.yml          # GitHub Actions workflow
├── assets/                  # Generated SVG cards
│   ├── fonts/               # Subsetted Plus Jakarta Sans fonts & fonts.json
│   ├── header.svg
│   ├── stats.svg
│   ├── heatmap.svg
│   ├── activity.svg
│   ├── languages.svg
│   └── repos.svg
├── scripts/
│   ├── lib/
│   │   └── text.mjs         # Text measurement, wrapping, and plural helpers
│   ├── generate.mjs         # Card generator (--demo, --fixture=edge)
│   ├── prepare-fonts.mjs    # Font subsetter and base64 encoder
│   └── check-layout.mjs     # Local Playwright SVG layout verifier
├── preview.html             # Desktop (830px) & mobile (360px) preview
├── README.md                # This profile
└── package.json
```

## Credits

Created by [Habi Jiyan Mustaqim](https://github.com/habijm)

## License

MIT
