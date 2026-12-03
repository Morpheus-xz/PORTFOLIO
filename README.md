# Vedansh Agarwal Portfolio

Personal portfolio website built with **React + Vite + TypeScript**, with premium interactive visuals and smooth section-based storytelling.

## Live Website

https://portthefolio.netlify.app/

## Tech Stack

- React 19
- Vite
- TypeScript
- Tailwind CSS
- GSAP + ScrollTrigger
- Three.js / React Three Fiber / Drei / Rapier

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Coding Stats (LeetCode / Codeforces / CodeChef / GitHub)

Every full page load requests `/api/stats` to refresh LeetCode, Codeforces, CodeChef and GitHub.
The request starts alongside the intro, and both stats sections share its result. A saved snapshot
from `public/data/stats.json` appears while it loads; unavailable platforms keep their last records
and are labelled as last synced. Responses bypass browser/CDN caches. Concurrent requests share
in-flight work, and the next reload starts a fresh collection.

`npm run dev` serves the API through Vite middleware. Netlify uses `netlify/functions/stats.mjs`;
set the same usernames and optional GitHub token in Netlify's **Functions** environment scope.
Absent usernames default to the public handles in the bundled snapshot; explicitly empty values
hide the platform. Tokens are read only on the server. CodeChef/LeetCode can reject automated
requests, so a fresh request cannot guarantee that every upstream platform will respond.

`npm run preview` is a static preview and does not serve the API. It displays the saved snapshot
with a last-synced label. Use `npm run dev` to test live refresh locally.

1. Copy `.env.example` to `.env` and fill in `LEETCODE_USERNAME`, `CODEFORCES_HANDLE`, `CODECHEF_USERNAME`, `GITHUB_USERNAME`
   (optional: `GITHUB_TOKEN`, `STATS_TIMEZONE`).
2. Run `npm run stats` to refresh the snapshot locally. It also runs automatically before every `npm run build`.
3. Daily refresh: `.github/workflows/refresh-stats.yml` runs at 06:00 IST and commits the new snapshot,
   which triggers a Netlify redeploy. Set these in GitHub → Settings → Secrets and variables → Actions:
   - Variables: `LEETCODE_USERNAME`, `CODEFORCES_HANDLE`, `CODECHEF_USERNAME`, `GH_USERNAME`, `STATS_TIMEZONE`
   - Secret (optional): `GH_STATS_TOKEN`
4. On Netlify, add the same usernames as environment variables so builds there fetch fresh data too.

If a platform fails to respond, its last-known data is kept (and labelled as such), so the section never breaks.
A platform explicitly configured with an empty username is hidden.

Run `node --test scripts/stats.test.mjs` for collector, stale-data and refresh lifecycle checks.

## Achievements

Edit `data/achievements.ts` (rendered oldest first). Add a URL to an item's `link` field to make its title clickable,
and fill in `date` to show a date chip.

## Visual layers

- `components/AmbientBackground.tsx` — fixed page-wide background (CSS glows, dot grid, scroll progress).
- `components/AmbientScene.ts` — lazy-loaded three.js wireframe/particle field. Off for reduced motion, Save-Data and
  very low-end devices; a lighter version on mobile; pauses on hidden tabs and over the hero; falls back to the CSS
  background automatically if the GPU can't keep ~30fps.
- `components/MagicBento.jsx` — React Bits MagicBento (JS-CSS) used by the Tech Stack section; effects are disabled
  on touch devices and for reduced motion.

## Resume Download

Place the resume file here for in-site download buttons:

`public/Vedansh_Agarwal_Resume.pdf`

## Deployment (Netlify / Vercel)

Build command:

`npm run build`

Publish directory:

`dist`

