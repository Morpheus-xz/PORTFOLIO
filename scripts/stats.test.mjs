import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectStats } from './fetch-stats.mjs';
import { refreshStats, statsResponse } from '../server/stats-service.mjs';

const configuration = {
  LEETCODE_USERNAME: 'test-user', CODEFORCES_HANDLE: 'test-user',
  CODECHEF_USERNAME: 'test-user', GITHUB_USERNAME: 'test-user',
};
const json = data => Response.json(data);

function upstream(url, init) {
  const address = new URL(url);
  if (address.hostname === 'leetcode.com') {
    const { query } = JSON.parse(init.body);
    if (query.includes('allQuestionsCount')) return json({ data: {
      allQuestionsCount: [{ difficulty: 'All', count: 3000 }],
      matchedUser: { profile: { ranking: 100 }, submitStatsGlobal: { acSubmissionNum: [{ difficulty: 'All', count: 99 }] } },
    } });
    if (query.includes('userContestRanking')) return json({ data: { userContestRanking: null, userContestRankingHistory: [] } });
    if (query.includes('userCalendar')) return json({ data: { matchedUser: { userCalendar: { submissionCalendar: '{}' } } } });
    return json({ data: { matchedUser: { badges: [], languageProblemCount: [] }, recentAcSubmissionList: [] } });
  }
  if (address.hostname === 'codeforces.com') {
    const result = address.pathname.endsWith('user.info') ? [{ handle: 'test-user', rating: 1500 }]
      : address.pathname.endsWith('user.rating') ? []
      : [{ creationTimeSeconds: Math.floor(Date.now() / 1000), verdict: 'OK', programmingLanguage: 'Python', problem: { contestId: 1, index: 'A', name: 'Example', tags: [] } }];
    return json({ status: 'OK', result });
  }
  if (address.hostname === 'www.codechef.com') return new Response('<div class="rating-number">1234</div><p>Total Problems Solved: 42</p>');
  if (address.hostname === 'api.github.com') return json(address.pathname.endsWith('/repos') ? [] : {
    login: 'test-user', name: 'Test', html_url: 'https://github.com/test-user', avatar_url: '', public_repos: 7, followers: 8,
  });
  if (address.hostname === 'github.com') return new Response('<td data-date="2026-12-03" id="day"></td><tool-tip for="day">5 contributions</tool-tip>');
  throw new Error(`Unexpected upstream: ${address.hostname}`);
}

test('live stats and fallback behavior', async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let fresh;

  await t.test('collects fresh records from all four platforms', async () => {
    globalThis.fetch = async (url, init) => upstream(url, init);
    fresh = await collectStats({ configuration });
    assert.equal(fresh.leetcode.solved.total, 99);
    assert.equal(fresh.codeforces.solved, 1);
    assert.equal(fresh.codechef.solved, 42);
    assert.equal(fresh.github.publicRepos, 7);
    for (const key of ['leetcode', 'codeforces', 'codechef', 'github']) assert.equal(fresh[key].stale, false);
  });

  await t.test('failed requests preserve records and their original timestamps', async () => {
    globalThis.fetch = async () => { throw new Error('upstream unavailable'); };
    const failed = await collectStats({ configuration, previous: fresh });
    for (const key of ['leetcode', 'codeforces', 'codechef', 'github']) {
      assert.equal(failed[key].stale, true);
      assert.equal(failed[key].fetchedAt, fresh[key].fetchedAt);
    }
    assert.equal(failed.leetcode.solved.total, 99);
    assert.equal(failed.github.publicRepos, 7);
  });

  await t.test('never returns a previous account after its handle changes', async () => {
    const changed = Object.fromEntries(Object.keys(configuration).map(key => [key, 'other-user']));
    const result = await collectStats({ configuration: changed, previous: fresh });
    for (const key of ['leetcode', 'codeforces', 'codechef', 'github']) assert.equal(result[key], null);
  });

  await t.test('a hosted build without username variables keeps the saved profile handles', async () => {
    globalThis.fetch = async () => { throw new Error('upstream unavailable'); };
    const result = await collectStats({ configuration: {}, previous: fresh });
    for (const key of ['leetcode', 'codeforces', 'codechef', 'github']) {
      assert.ok(result[key], `${key} should not disappear`);
      assert.equal(result[key].stale, true);
      assert.equal(result[key].fetchedAt, fresh[key].fetchedAt);
    }
  });

  await t.test('explicitly empty usernames still disable a profile', async () => {
    const disabled = Object.fromEntries(Object.keys(configuration).map(key => [key, '']));
    const result = await collectStats({ configuration: disabled, previous: fresh });
    for (const key of ['leetcode', 'codeforces', 'codechef', 'github']) assert.equal(result[key], null);
  });

  await t.test('optional query failure keeps existing LeetCode history', async () => {
    globalThis.fetch = async (url, init) => {
      if (String(url).includes('leetcode') && !JSON.parse(init.body).query.includes('allQuestionsCount')) throw new Error('optional query failed');
      return upstream(url, init);
    };
    const previous = { ...fresh, leetcode: { ...fresh.leetcode, history: [{ t: 1, rating: 1700, name: 'Past contest' }] } };
    const result = await collectStats({ configuration: { LEETCODE_USERNAME: 'test-user', CODEFORCES_HANDLE: '', CODECHEF_USERNAME: '', GITHUB_USERNAME: '' }, previous });
    assert.equal(result.leetcode.solved.total, 99);
    assert.deepEqual(result.leetcode.history, previous.leetcode.history);
    assert.equal(result.leetcode.stale, true);
  });

  await t.test('shares concurrent work but starts a new collection on the next reload', async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error('upstream unavailable'); };
    const first = refreshStats();
    assert.strictEqual(refreshStats(), first);
    await first;
    const firstCalls = calls;
    assert.ok(firstCalls >= 4);
    await refreshStats();
    assert.ok(calls > firstCalls);
  });

  await t.test('endpoint disables caching and rejects mutations', async () => {
    const result = await statsResponse(new Request('http://localhost/api/stats'));
    assert.equal(result.status, 200);
    assert.match(result.headers.get('Cache-Control'), /no-store/);
    const data = await result.json();
    assert.ok(data.generatedAt);
    const post = await statsResponse(new Request('http://localhost/api/stats', { method: 'POST' }));
    assert.equal(post.status, 405);
  });

  await t.test('GitHub REST fallback retains server-side authentication', async () => {
    globalThis.fetch = async (url, init) => {
      if (String(url).endsWith('/graphql')) return new Response(null, { status: 401 });
      if (String(url).startsWith('https://api.github.com/')) assert.equal(init.headers.Authorization, 'Bearer test-token');
      return upstream(url, init);
    };
    const data = await collectStats({ configuration: { GITHUB_USERNAME: 'test-user', GITHUB_TOKEN: 'test-token' } });
    assert.equal(data.github.publicRepos, 7);
    assert.equal(data.github.stale, false);
  });

  await t.test('honors upstream rate-limit backoff instead of retrying on every reload', async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls++; return new Response(null, { status: 429, headers: { 'Retry-After': '60' } }); };
    const config = { CODECHEF_USERNAME: 'test-user' };
    await collectStats({ configuration: config });
    await collectStats({ configuration: config });
    assert.equal(calls, 1);
  });
});
