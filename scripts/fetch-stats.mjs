// Shared server-side collector for live reloads and build-time snapshots.
// Running this file directly writes public/data/stats.json; imports do not fetch or write files.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_FILE = path.join(ROOT, 'public', 'data', 'stats.json');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';
const CALENDAR_DAYS = 371;
const retryAfterByOrigin = new Map();

export async function loadDotEnv() {
  for (const name of ['.env', '.env.local']) {
    const file = path.join(ROOT, name);
    if (!existsSync(file)) continue;
    const text = await readFile(file, 'utf8');
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      // Real environment (CI / Netlify) wins over the file.
      if (process.env[key] === undefined || process.env[key] === '') process.env[key] = value;
    }
  }
}

async function http(url, { json = true, headers = {}, ...init } = {}) {
  const rateKey = `${new URL(url).origin}:${headers.Authorization ? 'authenticated' : 'public'}`;
  if ((retryAfterByOrigin.get(rateKey) || 0) > Date.now()) throw new Error('Upstream rate limit: waiting for reset');
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': UA, ...headers },
    signal: AbortSignal.timeout(6500),
    cache: 'no-store',
  });
  if (!res.ok) {
    if (res.status === 429 || res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
      const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
      const retryAfter = Number(res.headers.get('retry-after'));
      retryAfterByOrigin.set(rateKey, Math.max(Date.now() + (retryAfter || 60) * 1000, reset || 0));
    }
    throw new Error(`${res.status} ${res.statusText} for ${url}`);
  }
  return json ? res.json() : res.text();
}

function dayKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function trimCalendar(calendar, now, timeZone) {
  const cutoff = dayKey(new Date(now.getTime() - CALENDAR_DAYS * 86400000), timeZone);
  return Object.fromEntries(
    Object.entries(calendar)
      .filter(([k, v]) => k >= cutoff && v > 0)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
}

// ---------------------------------------------------------------- LeetCode (unofficial GraphQL)

async function leetcodeQuery(query, variables) {
  const body = await http('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com' },
    body: JSON.stringify({ query, variables }),
  });
  if (body.errors?.length) throw new Error(body.errors[0].message);
  return body.data;
}

async function fetchLeetCode(username, now, previous = {}) {
  if (previous?.username?.toLowerCase() !== username.toLowerCase()) previous = {};
  const v = { username };
  const core = await leetcodeQuery(
    `query($username:String!){
      allQuestionsCount{difficulty count}
      matchedUser(username:$username){ username profile{ranking userAvatar} submitStatsGlobal{acSubmissionNum{difficulty count}} }
    }`,
    v,
  );
  if (!core.matchedUser) throw new Error(`LeetCode user "${username}" not found`);

  // Optional blocks: a failure here should not discard the core numbers.
  const optional = async (query) => {
    try {
      return await leetcodeQuery(query, v);
    } catch (err) {
      console.warn(`  leetcode: optional query failed: ${err.message}`);
      return null;
    }
  };
  const [contest, calendar, extra] = await Promise.all([
    optional(`query($username:String!){
      userContestRanking(username:$username){attendedContestsCount rating globalRanking topPercentage badge{name}}
      userContestRankingHistory(username:$username){attended rating contest{title startTime}}
    }`),
    optional(`query($username:String!){ matchedUser(username:$username){ userCalendar{streak totalActiveDays submissionCalendar} } }`),
    optional(`query($username:String!){
      matchedUser(username:$username){
        badges{displayName icon}
        languageProblemCount{languageName problemsSolved}
        tagProblemCounts{advanced{tagName problemsSolved} intermediate{tagName problemsSolved} fundamental{tagName problemsSolved}}
      }
      recentAcSubmissionList(username:$username,limit:8){title titleSlug timestamp}
    }`),
  ]);

  const byDiff = (list) => Object.fromEntries((list || []).map((d) => [d.difficulty.toLowerCase(), d.count]));
  const solved = byDiff(core.matchedUser.submitStatsGlobal?.acSubmissionNum);
  const totals = byDiff(core.allQuestionsCount);

  const rawCalendar = calendar?.matchedUser?.userCalendar?.submissionCalendar;
  const cal = {};
  if (rawCalendar) {
    // Keys are unix seconds at UTC midnight, so bucket them by UTC date.
    for (const [ts, count] of Object.entries(JSON.parse(rawCalendar))) {
      cal[dayKey(new Date(Number(ts) * 1000), 'UTC')] = Number(count);
    }
  }

  const ranking = contest?.userContestRanking;
  const history = (contest?.userContestRankingHistory || [])
    .filter((h) => h.attended)
    .map((h) => ({ t: h.contest.startTime, rating: Math.round(h.rating), name: h.contest.title }));

  const tagGroups = extra?.matchedUser?.tagProblemCounts;
  const tags = tagGroups
    ? [...tagGroups.advanced, ...tagGroups.intermediate, ...tagGroups.fundamental]
        .sort((a, b) => b.problemsSolved - a.problemsSolved)
        .slice(0, 8)
        .map((t) => ({ name: t.tagName, count: t.problemsSolved }))
    : [];

  const badgeIcon = (icon) => (icon?.startsWith('/') ? `https://leetcode.com${icon}` : icon);

  const result = {
    username,
    profileUrl: `https://leetcode.com/u/${username}/`,
    solved: { total: solved.all ?? 0, easy: solved.easy ?? 0, medium: solved.medium ?? 0, hard: solved.hard ?? 0 },
    available: { total: totals.all ?? 0, easy: totals.easy ?? 0, medium: totals.medium ?? 0, hard: totals.hard ?? 0 },
    ranking: core.matchedUser.profile?.ranking ?? null,
    contest: ranking
      ? {
          rating: Math.round(ranking.rating),
          maxRating: history.length ? Math.max(...history.map((h) => h.rating)) : Math.round(ranking.rating),
          attended: ranking.attendedContestsCount,
          globalRanking: ranking.globalRanking,
          topPercentage: ranking.topPercentage,
          badge: ranking.badge?.name ?? null,
        }
      : null,
    history,
    badges: (extra?.matchedUser?.badges || []).slice(0, 6).map((b) => ({ name: b.displayName, icon: badgeIcon(b.icon) })),
    languages: (extra?.matchedUser?.languageProblemCount || [])
      .sort((a, b) => b.problemsSolved - a.problemsSolved)
      .slice(0, 6)
      .map((l) => ({ name: l.languageName, count: l.problemsSolved })),
    tags,
    recent: (extra?.recentAcSubmissionList || []).map((r) => ({
      title: r.title,
      url: `https://leetcode.com/problems/${r.titleSlug}/`,
      t: Number(r.timestamp),
    })),
    calendar: trimCalendar(cal, now, 'UTC'),
  };
  // An optional upstream query failing must not erase the last successful history/calendar.
  if (!contest) for (const key of ['contest', 'history']) if (previous[key] !== undefined) result[key] = previous[key];
  if (!calendar && previous.calendar) result.calendar = previous.calendar;
  if (!extra) for (const key of ['badges', 'languages', 'tags', 'recent']) if (previous[key] !== undefined) result[key] = previous[key];
  return { ...result, partial: !contest || !calendar || !extra };
}

// ---------------------------------------------------------------- Codeforces (official API)

async function cfApi(method, params) {
  const qs = new URLSearchParams(params).toString();
  const body = await http(`https://codeforces.com/api/${method}?${qs}`);
  if (body.status !== 'OK') throw new Error(body.comment || `Codeforces ${method} failed`);
  return body.result;
}

function normalizeCfLanguage(raw) {
  if (/C\+\+/i.test(raw)) return 'C++';
  if (/py/i.test(raw)) return 'Python';
  if (/kotlin/i.test(raw)) return 'Kotlin';
  if (/java/i.test(raw) && !/script/i.test(raw)) return 'Java';
  if (/rust/i.test(raw)) return 'Rust';
  if (/\bgo\b/i.test(raw)) return 'Go';
  if (/C#|\.NET/i.test(raw)) return 'C#';
  if (/GNU C|\bC11\b/i.test(raw)) return 'C';
  return raw.replace(/\s*\(.*\)$/, '').trim();
}

async function fetchCodeforces(handle, now, timeZone) {
  // Codeforces asks for at most ~1 call per 2s per client; run sequentially.
  const [info] = await cfApi('user.info', { handles: handle });
  await new Promise((r) => setTimeout(r, 2100));
  const rating = await cfApi('user.rating', { handle });
  await new Promise((r) => setTimeout(r, 2100));
  const subs = await cfApi('user.status', { handle });

  const solved = new Map();
  const cal = {};
  const languages = {};
  for (const s of subs) {
    const day = dayKey(new Date(s.creationTimeSeconds * 1000), timeZone);
    cal[day] = (cal[day] || 0) + 1;
    if (s.verdict !== 'OK') continue;
    const key = `${s.problem.contestId ?? s.problem.problemsetName}-${s.problem.index}`;
    if (!solved.has(key)) {
      solved.set(key, s);
      const lang = normalizeCfLanguage(s.programmingLanguage);
      languages[lang] = (languages[lang] || 0) + 1;
    }
  }

  const tagCount = {};
  for (const s of solved.values()) for (const tag of s.problem.tags || []) tagCount[tag] = (tagCount[tag] || 0) + 1;

  const recent = [...solved.values()]
    .sort((a, b) => b.creationTimeSeconds - a.creationTimeSeconds)
    .slice(0, 8)
    .map((s) => ({
      title: `${s.problem.index}. ${s.problem.name}`,
      url: s.problem.contestId ? `https://codeforces.com/problemset/problem/${s.problem.contestId}/${s.problem.index}` : null,
      t: s.creationTimeSeconds,
      rating: s.problem.rating ?? null,
    }));

  const sortDesc = (obj, n) =>
    Object.entries(obj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([name, count]) => ({ name, count }));

  return {
    handle: info.handle,
    profileUrl: `https://codeforces.com/profile/${info.handle}`,
    rating: info.rating ?? null,
    maxRating: info.maxRating ?? null,
    rank: info.rank ?? 'unrated',
    maxRank: info.maxRank ?? 'unrated',
    contests: rating.length,
    solved: solved.size,
    history: rating.map((r) => ({ t: r.ratingUpdateTimeSeconds, rating: r.newRating, name: r.contestName })),
    languages: sortDesc(languages, 6),
    tags: sortDesc(tagCount, 8),
    recent,
    calendar: trimCalendar(cal, now, timeZone),
  };
}

// ---------------------------------------------------------------- CodeChef (HTML scrape — fragile)

async function fetchCodeChef(username, now, timeZone) {
  const html = await http(`https://www.codechef.com/users/${encodeURIComponent(username)}`, { json: false });
  if (!/rating-number/.test(html)) throw new Error(`CodeChef profile "${username}" not found or layout changed`);

  const block = html.match(/id="rating-block-all"([\s\S]*?)<\/small>/)?.[1] ?? html;
  const int = (re, src = html) => {
    const m = src.match(re);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  };

  const ratingHistory = (() => {
    const m = html.match(/var all_rating = (\[[\s\S]*?\]);/);
    if (!m) return [];
    try {
      return JSON.parse(m[1]).map((r) => ({
        t: Math.floor(new Date(r.end_date.replace(' ', 'T') + 'Z').getTime() / 1000),
        rating: Number(r.rating),
        name: r.name,
      }));
    } catch {
      return [];
    }
  })();

  const cal = {};
  const daily = html.match(/userDailySubmissionsStats = (\[[\s\S]*?\]);/);
  if (daily) {
    try {
      for (const d of JSON.parse(daily[1])) {
        const [y, mo, da] = String(d.date).split('-').map(Number);
        cal[`${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`] = Number(d.value);
      }
    } catch {
      /* heatmap unavailable */
    }
  }

  const ranks = html.match(/class="rating-ranks"[\s\S]*?<strong>\s*([\w,]+)\s*<\/strong>[\s\S]*?<strong>\s*([\w,]+)\s*<\/strong>/);
  const toRank = (s) => (s && /^\d[\d,]*$/.test(s) ? Number(s.replace(/,/g, '')) : null);

  return {
    username,
    profileUrl: `https://www.codechef.com/users/${username}`,
    rating: int(/class="rating-number">\s*(\d+)/, block),
    maxRating: int(/Highest Rating\s*(\d+)/, block),
    stars: (block.match(/&#9733;|★/g) || []).length || null,
    division: block.match(/\((Div\s*\d)\)/)?.[1] ?? null,
    globalRank: toRank(ranks?.[1]),
    countryRank: toRank(ranks?.[2]),
    solved: int(/Total Problems Solved:\s*(\d+)/),
    contests: int(/Contests Participated:\s*<b>\s*(\d+)/) ?? ratingHistory.length,
    history: ratingHistory,
    calendar: trimCalendar(cal, now, timeZone),
  };
}

// ---------------------------------------------------------------- GitHub (official API, scrape fallback for calendar)

const LANG_COLORS = {
  Python: '#3572A5', JavaScript: '#f1e05a', TypeScript: '#3178c6', Java: '#b07219', 'C++': '#f34b7d', C: '#555555',
  'Jupyter Notebook': '#DA5B0B', HTML: '#e34c26', CSS: '#663399', Go: '#00ADD8', Rust: '#dea584', Shell: '#89e051',
  Kotlin: '#A97BFF', Swift: '#F05138', Dart: '#00B4AB', 'C#': '#178600', Ruby: '#701516', PHP: '#4F5D95', SQL: '#e38c00',
};

async function fetchGitHubGraphQL(login, token) {
  const body = await http('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query($login:String!){ user(login:$login){
        login name url avatarUrl followers{totalCount}
        repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100, orderBy:{field:STARGAZERS,direction:DESC}){
          totalCount
          nodes{ name description url stargazerCount forkCount pushedAt primaryLanguage{name color}
            languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{name color} } } }
        }
        pinnedItems(first:6, types:REPOSITORY){ nodes{ ... on Repository { name description url stargazerCount forkCount primaryLanguage{name color} } } }
        contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
      } }`,
      variables: { login },
    }),
  });
  if (body.errors?.length) throw new Error(body.errors[0].message);
  const u = body.data.user;
  if (!u) throw new Error(`GitHub user "${login}" not found`);

  const langBytes = {};
  const langColor = {};
  for (const repo of u.repositories.nodes) {
    for (const e of repo.languages.edges) {
      langBytes[e.node.name] = (langBytes[e.node.name] || 0) + e.size;
      langColor[e.node.name] = e.node.color;
    }
  }
  const calendar = {};
  for (const w of u.contributionsCollection.contributionCalendar.weeks)
    for (const d of w.contributionDays) calendar[d.date] = d.contributionCount;

  const mapRepo = (r) => ({
    name: r.name,
    description: r.description,
    url: r.url,
    stars: r.stargazerCount,
    forks: r.forkCount,
    language: r.primaryLanguage?.name ?? null,
    color: r.primaryLanguage?.color ?? null,
  });
  const pinned = u.pinnedItems.nodes.filter(Boolean).map(mapRepo);

  return {
    username: u.login,
    name: u.name,
    profileUrl: u.url,
    avatar: u.avatarUrl,
    publicRepos: u.repositories.totalCount,
    followers: u.followers.totalCount,
    stars: u.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0),
    totalContributions: u.contributionsCollection.contributionCalendar.totalContributions,
    languages: weighLanguages(langBytes, langColor),
    repos: pinned.length ? pinned : u.repositories.nodes.filter((r) => r.name.toLowerCase() !== login.toLowerCase()).slice(0, 6).map(mapRepo),
    reposSource: pinned.length ? 'pinned' : 'top',
    calendar,
  };
}

function weighLanguages(weights, colors) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(weights)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, w]) => ({ name, percent: Math.round((w / total) * 1000) / 10, color: colors[name] || LANG_COLORS[name] || '#8b8b9a' }));
}

async function fetchGitHubCalendarHtml(login) {
  const html = await http(`https://github.com/users/${encodeURIComponent(login)}/contributions`, { json: false });
  const dates = {};
  for (const m of html.matchAll(/<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="([^"]+)"/g)) dates[m[2]] = m[1];
  const calendar = {};
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>\s*(No|\d[\d,]*) contributions?/g)) {
    const date = dates[m[1]];
    if (date) calendar[date] = m[2] === 'No' ? 0 : Number(m[2].replace(/,/g, ''));
  }
  if (!Object.keys(calendar).length) throw new Error('could not parse GitHub contribution calendar');
  return calendar;
}

async function fetchGitHubRest(login, token) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const user = await http(`https://api.github.com/users/${encodeURIComponent(login)}`, { headers });
  const repos = await http(`https://api.github.com/users/${encodeURIComponent(login)}/repos?per_page=100&type=owner&sort=pushed`, { headers });
  // Skip forks and the profile-README repo (<user>/<user>).
  const own = repos.filter((r) => !r.fork && r.name.toLowerCase() !== login.toLowerCase());

  const weights = {};
  for (const r of own) if (r.language) weights[r.language] = (weights[r.language] || 0) + Math.max(r.size, 1);

  let calendar = {};
  let partial = false;
  try {
    calendar = await fetchGitHubCalendarHtml(login);
  } catch (err) {
    partial = true;
    console.warn(`  github: contribution calendar unavailable: ${err.message}`);
  }

  const top = [...own].sort((a, b) => b.stargazers_count - a.stargazers_count || (a.pushed_at < b.pushed_at ? 1 : -1)).slice(0, 6);
  return {
    username: user.login,
    name: user.name,
    profileUrl: user.html_url,
    avatar: user.avatar_url,
    publicRepos: user.public_repos,
    followers: user.followers,
    stars: own.reduce((sum, r) => sum + r.stargazers_count, 0),
    totalContributions: Object.values(calendar).reduce((a, b) => a + b, 0),
    languages: weighLanguages(weights, {}),
    repos: top.map((r) => ({
      name: r.name,
      description: r.description,
      url: r.html_url,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language,
      color: LANG_COLORS[r.language] || null,
    })),
    reposSource: 'top',
    calendar,
    partial,
  };
}

async function fetchGitHub(login, now, timeZone, token, previous = {}) {
  let data;
  if (token) {
    try {
      data = await fetchGitHubGraphQL(login, token);
    } catch (err) {
      console.warn(`  github: GraphQL failed (${err.message}), falling back to REST`);
    }
  }
  data ??= await fetchGitHubRest(login, token);
  if (data.partial && previous?.username?.toLowerCase() === login.toLowerCase()) {
    data.calendar = previous.calendar;
    data.totalContributions = previous.totalContributions;
  }
  return { ...data, calendar: trimCalendar(data.calendar, now, 'UTC') };
}

// ---------------------------------------------------------------- main

export async function collectStats({ previous = {}, configuration = process.env } = {}) {
  const now = new Date();
  const setting = key => (configuration[key] || '').trim();
  // Hosted builds do not load the developer's ignored .env. Missing variables should use
  // the checked-in public profile handles, not overwrite every saved platform with null.
  // An explicitly empty variable still lets the owner disable a platform intentionally.
  const username = (key, platform, field = 'username') =>
    Object.hasOwn(configuration, key) ? setting(key) : (previous[platform]?.[field] || '');
  const timeZone = setting('STATS_TIMEZONE') || 'Asia/Kolkata';

  const jobs = {
    leetcode: [username('LEETCODE_USERNAME', 'leetcode'), (u) => fetchLeetCode(u, now, previous.leetcode)],
    codeforces: [username('CODEFORCES_HANDLE', 'codeforces', 'handle'), (u) => fetchCodeforces(u, now, timeZone)],
    codechef: [username('CODECHEF_USERNAME', 'codechef'), (u) => fetchCodeChef(u, now, timeZone)],
    github: [username('GITHUB_USERNAME', 'github'), (u) => fetchGitHub(u, now, timeZone, setting('GITHUB_TOKEN') || setting('GH_STATS_TOKEN'), previous.github)],
  };

  const out = { generatedAt: now.toISOString(), timezone: timeZone };
  await Promise.all(
    Object.entries(jobs).map(async ([platform, [user, run]]) => {
      if (!user) {
        out[platform] = null;
        console.log(`- ${platform}: skipped (no username configured)`);
        return;
      }
      try {
        const result = await run(user);
        out[platform] = { ...result, fetchedAt: result.partial && previous[platform]?.fetchedAt ? previous[platform].fetchedAt : now.toISOString(), stale: Boolean(result.partial) };
        console.log(`✓ ${platform}: ${user}`);
      } catch (err) {
        const prev = previous[platform];
        const sameUser = prev && [prev.username, prev.handle].some((n) => n?.toLowerCase() === user.toLowerCase());
        out[platform] = sameUser ? { ...prev, stale: true } : null;
        console.warn(`✗ ${platform}: ${err.message}${sameUser ? ' — kept last-known data' : ''}`);
      }
    }),
  );
  return out;
}

async function main() {
  await loadDotEnv();
  let previous = {};
  try { previous = JSON.parse(await readFile(OUT_FILE, 'utf8')); } catch { /* first run */ }
  const out = await collectStats({ previous });

  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(out) + '\n');
  console.log(`Wrote ${path.relative(ROOT, OUT_FILE)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((err) => {
  // Never block a deploy on stats.
  console.error('fetch-stats failed:', err);
  process.exitCode = 0;
});
