import snapshot from '../public/data/stats.json' with { type: 'json' };
import { collectStats } from '../scripts/fetch-stats.mjs';

let previous = snapshot;
let pending = null;

// Only concurrent requests share work. Every subsequent page reload starts a fresh collection.
export function refreshStats() {
  if (!pending) {
    const configuration = { ...process.env };
    const handles = {
      LEETCODE_USERNAME: snapshot.leetcode?.username,
      CODEFORCES_HANDLE: snapshot.codeforces?.handle,
      CODECHEF_USERNAME: snapshot.codechef?.username,
      GITHUB_USERNAME: snapshot.github?.username,
    };
    for (const [key, value] of Object.entries(handles)) {
      if (configuration[key] === undefined && value) configuration[key] = value;
    }
    pending = collectStats({ previous, configuration })
      .then(data => { previous = data; return data; })
      .finally(() => { pending = null; });
  }
  return pending;
}

export async function statsResponse(request) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  try {
    return Response.json(await refreshStats(), { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch {
    return Response.json({ error: 'Stats refresh unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
