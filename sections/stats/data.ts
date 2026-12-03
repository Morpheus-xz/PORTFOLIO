import { useEffect, useState } from 'react';

export type Calendar = Record<string, number>;
export interface RatingPoint { t: number; rating: number; name: string }
export interface Named { name: string; count: number }
export interface RecentItem { title: string; url: string | null; t: number }

interface PlatformBase {
  profileUrl: string;
  fetchedAt: string;
  stale: boolean;
  calendar: Calendar;
}

export interface LeetCodeStats extends PlatformBase {
  username: string;
  solved: { total: number; easy: number; medium: number; hard: number };
  available: { total: number; easy: number; medium: number; hard: number };
  ranking: number | null;
  contest: { rating: number; maxRating: number; attended: number; globalRanking: number; topPercentage: number; badge: string | null } | null;
  history: RatingPoint[];
  badges: { name: string; icon: string }[];
  languages: Named[];
  tags: Named[];
  recent: RecentItem[];
}

export interface CodeforcesStats extends PlatformBase {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  rank: string;
  maxRank: string;
  contests: number;
  solved: number;
  history: RatingPoint[];
  languages: Named[];
  tags: Named[];
  recent: RecentItem[];
}

export interface CodeChefStats extends PlatformBase {
  username: string;
  rating: number | null;
  maxRating: number | null;
  stars: number | null;
  division: string | null;
  globalRank: number | null;
  countryRank: number | null;
  solved: number | null;
  contests: number | null;
  history: RatingPoint[];
}

export interface GitHubStats extends PlatformBase {
  username: string;
  name: string | null;
  avatar: string;
  publicRepos: number;
  followers: number;
  stars: number;
  totalContributions: number;
  languages: { name: string; percent: number; color: string }[];
  repos: { name: string; description: string | null; url: string; stars: number; forks: number; language: string | null; color: string | null }[];
  reposSource: 'pinned' | 'top';
}

export interface StatsSnapshot {
  generatedAt: string;
  timezone: string;
  leetcode: LeetCodeStats | null;
  codeforces: CodeforcesStats | null;
  codechef: CodeChefStats | null;
  github: GitHubStats | null;
}

export const PLATFORM = {
  leetcode: { label: 'LeetCode', color: '#FFA116' },
  codeforces: { label: 'Codeforces', color: '#3B9BE0' },
  codechef: { label: 'CodeChef', color: '#E07A5F' },
} as const;
export type CodingPlatform = keyof typeof PLATFORM;

// ------------------------------------------------------------------ loading (one request shared by both sections)

let snapshotRequest: Promise<StatsSnapshot> | null = null;
let liveRequest: Promise<StatsSnapshot> | null = null;

async function readStats(url: string): Promise<StatsSnapshot> {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(35000) });
  if (!response.ok) throw new Error(`Stats ${response.status}`);
  const data = await response.json();
  if (!data.generatedAt || !data.timezone || !['leetcode', 'codeforces', 'codechef', 'github'].every(key => key in data)) {
    throw new Error('Invalid stats response');
  }
  return data;
}

function loadSnapshot() {
  snapshotRequest ??= readStats('/data/stats.json');
  return snapshotRequest;
}

export function preloadStats() {
  // One live request per document load, shared by Coding and GitHub. No localStorage or HTTP cache.
  liveRequest ??= readStats('/api/stats').catch(async () => {
    const saved = await loadSnapshot();
    const stale = { ...saved };
    for (const key of ['leetcode', 'codeforces', 'codechef', 'github'] as const) {
      if (saved[key]) (stale[key] as PlatformBase) = { ...saved[key], stale: true };
    }
    return stale;
  });
  return liveRequest;
}

export function useStats() {
  const [state, setState] = useState<{ data: StatsSnapshot | null; error: boolean; refreshing: boolean }>({ data: null, error: false, refreshing: true });
  useEffect(() => {
    let alive = true;
    let settled = false;
    loadSnapshot().then(data => {
      if (alive && !settled) setState({ data, error: false, refreshing: true });
    }).catch(() => {});
    preloadStats().then(
      (data) => { settled = true; if (alive) setState({ data, error: false, refreshing: false }); },
      () => { settled = true; if (alive) setState({ data: null, error: true, refreshing: false }); },
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// ------------------------------------------------------------------ calendar math

const DAY = 86400000;

export const toKey = (d: Date) => d.toISOString().slice(0, 10);
export const fromKey = (k: string) => new Date(`${k}T00:00:00Z`);

/** The snapshot's "today" in the configured timezone, so streaks are judged as of the sync time. */
export function asOfKey(snapshot: StatsSnapshot) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: snapshot.timezone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(snapshot.generatedAt));
}

export function mergeCalendars(...calendars: (Calendar | undefined)[]): Calendar {
  const out: Calendar = {};
  for (const cal of calendars) {
    if (!cal) continue;
    for (const [k, v] of Object.entries(cal)) out[k] = (out[k] || 0) + v;
  }
  return out;
}

export function streaks(calendar: Calendar, asOf: string) {
  const active = Object.keys(calendar)
    .filter((k) => calendar[k] > 0 && k <= asOf)
    .sort();
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of active) {
    const t = fromKey(k).getTime();
    run = prev !== null && t - prev === DAY ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = t;
  }

  // A streak is still "current" if the last active day is today or yesterday.
  let current = 0;
  let cursor = fromKey(asOf).getTime();
  if (!calendar[asOf]) cursor -= DAY;
  while (calendar[toKey(new Date(cursor))] > 0) {
    current++;
    cursor -= DAY;
  }

  const total = active.reduce((s, k) => s + calendar[k], 0);
  return { current, longest, activeDays: active.length, total };
}

export function formatDate(t: number | string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const d = typeof t === 'number' ? new Date(t * 1000) : fromKey(t);
  return d.toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
}

export function relativeTime(epochSeconds: number, now = Date.now()) {
  const diff = Math.max(0, now / 1000 - epochSeconds);
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [31536000, 'year'],
    [2592000, 'month'],
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
  ];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [secs, unit] of units) if (diff >= secs) return rtf.format(-Math.floor(diff / secs), unit);
  return 'just now';
}

// ------------------------------------------------------------------ rank colours (lifted for contrast on black)

export function codeforcesRankColor(rank: string) {
  const r = rank.toLowerCase();
  if (r.includes('legendary') || r === 'grandmaster' || r.includes('international grandmaster')) return '#FF4D4D';
  if (r.includes('master')) return r.includes('candidate') ? '#C65BD8' : '#FF9F1C';
  if (r.includes('expert')) return '#6E8BFF';
  if (r.includes('specialist')) return '#03B3A8';
  if (r.includes('pupil')) return '#4CC74C';
  if (r.includes('newbie')) return '#A3A3A3';
  return '#A3A3A3';
}

export function codechefStarColor(stars: number | null) {
  return ['#A3A3A3', '#A3A3A3', '#3FA34D', '#5B8DEF', '#A070B0', '#FFBF00', '#FF7F00', '#E5303F'][stars ?? 0] ?? '#A3A3A3';
}
