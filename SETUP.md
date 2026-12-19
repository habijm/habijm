# GitHub Wrapped Profile

Auto-generated GitHub profile README with "Wrapped" style statistics cards.

## Features

- 📊 **Contribution Stats**: Total contributions, streaks, best month/day
- 💻 **Top Languages**: Language usage breakdown with visual bars
- 🚀 **Featured Repos**: Showcase of recent active repositories
- 🎨 **Modern Design**: Bento-style cards with vibrant colors
- 🔄 **Auto-Update**: Daily refresh via GitHub Actions

## Setup

### Local Development

1. Clone this repository
2. Run the generator:
   ```bash
   node scripts/generate.mjs
   ```
3. SVG cards will be created in `assets/` folder

### GitHub Actions

The workflow runs automatically:
- **Daily** at 00:00 UTC
- **On push** to `scripts/generate.mjs` or workflow file
- **Manual trigger** via workflow_dispatch

### Private Contributions (Optional)

To include private repository contributions:

1. Create a [Personal Access Token](https://github.com/settings/tokens/new) with `read:user` scope
2. Add it as a repository secret named `GH_STATS_TOKEN`:
   - Go to your repo Settings → Secrets and variables → Actions
   - Click "New repository secret"
   - Name: `GH_STATS_TOKEN`
   - Value: your token

Without the token, only public contributions are counted.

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
- Space Grotesk (bold titles) + Space Mono (labels)
- Bento grid layout
- Mobile-responsive (830px desktop, scales on mobile)

## Files

```
├── .github/workflows/
│   └── wrapped.yml          # GitHub Actions workflow
├── assets/                  # Generated SVG cards
│   ├── header.svg
│   ├── stats.svg
│   ├── languages.svg
│   └── repos.svg
├── scripts/
│   └── generate.mjs         # Card generator
├── README.md                # This profile
└── package.json
```

## Credits

Created by [Habi Jiyan Mustaqim](https://github.com/habijm)

## License

MIT
