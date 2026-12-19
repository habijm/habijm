<img src="assets/header.svg" alt="Habi Jiyan Mustaqim - GitHub Wrapped Header" width="830">

<img src="assets/stats.svg" alt="GitHub contribution statistics" width="830">

<img src="assets/heatmap.svg" alt="GitHub contribution calendar heatmap" width="830">

<img src="assets/activity.svg" alt="GitHub activity mix and weekday rhythm" width="830">

<img src="assets/languages.svg" alt="Top programming languages used" width="830">

<img src="assets/repos.svg" alt="Featured repositories" width="830">

---

## About Me

Hi! I'm **Habi Jiyan Mustaqim**, a frontend developer and data analytics enthusiast from Sumatera Selatan, Indonesia. I graduated with a degree in Information Systems from Universitas Mercu Buana Yogyakarta.

**Learn from Curiosity.**

## Tech Stack

**Frontend:** HTML, CSS, JavaScript, React, Next.js, Tailwind CSS, Bootstrap  
**Backend:** PHP, Laravel, Node.js, Express.js  
**Database:** MySQL, Oracle  
**Tools:** Git, Figma, Postman  
**Learning:** Data Analytics, TensorFlow

## Connect

- 🌐 Portfolio: [habijiyanm.framer.website](https://habijiyanm.framer.website/)
- 💼 LinkedIn: [linkedin.com/in/habijiyanm](https://linkedin.com/in/habijiyanm)
- 📷 Instagram: [@habijiyanm](https://instagram.com/habijiyanm)
- 📧 Email: habijiyan111@gmail.com

---

<details>
<summary>🔧 About this README</summary>

This profile uses auto-generated GitHub Wrapped cards that update daily via GitHub Actions. Cards are built with Node.js and rendered as static SVG files.

**How it works:**
- Single GraphQL query fetches public repos, language breakdown, and contribution calendar/mix (`Asia/Jakarta`)
- Cache expires after 48 hours; falls back to valid cache if API fails (never writes fake data)
- Uses `GITHUB_TOKEN` by default (public data) or `GH_STATS_TOKEN` for private contributions
- Renders 6 static SVG cards (`header`, `stats`, `heatmap`, `activity`, `languages`, `repos`) with subsetted embedded Plus Jakarta Sans fonts

**To update locally:**
```bash
export GH_TOKEN="your_github_token"
node scripts/generate.mjs
```
Or preview with demo data (`node scripts/generate.mjs --demo`) or edge-case fixture (`node scripts/generate.mjs --fixture=edge`).

**To include private contributions:**
Add a Personal Access Token with `read:user` scope as repository secret `GH_STATS_TOKEN`. See [SETUP.md](SETUP.md) for details.

</details>
