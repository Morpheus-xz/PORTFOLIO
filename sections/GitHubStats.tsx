import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FaGithub } from 'react-icons/fa';
import SectionHeader from '../components/ui/SectionHeader';
import CountUp from '../components/ui/CountUp';
import StatsSkeleton from './stats/StatsSkeleton';
import { Heatmap, StatTile } from './stats/charts';
import { asOfKey, streaks, useStats } from './stats/data';

const GitHubStats: React.FC = () => {
  const { data, error, refreshing } = useStats();

  if (error) return null; // ProblemSolving already shows the error state
  if (!data) return <StatsSkeleton id="github" compact />;
  const gh = data.github;
  if (!gh) return null;

  const asOf = asOfKey(data);
  const st = streaks(gh.calendar, asOf);
  const hasCalendar = Object.keys(gh.calendar).length > 0;

  const tiles = [
    { label: 'Contributions', value: gh.totalContributions, hint: 'past year' },
    { label: 'Public repos', value: gh.publicRepos },
    { label: 'Stars earned', value: gh.stars },
    { label: 'Followers', value: gh.followers },
  ];

  return (
    <section id="github" aria-labelledby="github-title" className="section">
      <div className="section-inner">
        <SectionHeader
          id="github-title"
          index="06"
          eyebrow="Open Source"
          title="On"
          accent="GitHub"
          description="A record of my work, technical contributions and ongoing development on GitHub."
        />

        <p className="-mt-8 mb-10 text-xs text-white/50" role="status">
          {refreshing ? 'Refreshing GitHub…' : `${gh.stale ? 'Showing last synced GitHub records' : 'GitHub updated'} · ${new Date(gh.fetchedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`}
        </p>

        <div className="grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
          <article data-reveal data-spotlight className="card p-6 md:p-7 lg:col-span-2">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2.5 text-lg font-semibold text-white">
                <FaGithub aria-hidden="true" /> {gh.name || gh.username}
              </h3>
              <a
                href={gh.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/10 px-3 font-mono text-xs text-white/65 transition-colors hover:border-white/30 hover:text-white"
              >
                @{gh.username} <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {tiles.map((t) => (
                <StatTile key={t.label} label={t.label} value={<CountUp value={t.value} />} hint={t.hint} />
              ))}
            </div>

            {hasCalendar && (
              <div className="mt-7">
                <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-white/60">
                  <span>
                    Current streak <span className="font-semibold text-white">{st.current}d</span>
                  </span>
                  <span>
                    Longest streak <span className="font-semibold text-white">{st.longest}d</span>
                  </span>
                  <span>
                    Active days <span className="font-semibold text-white">{st.activeDays}</span>
                  </span>
                </div>
                <Heatmap
                  calendar={gh.calendar}
                  asOf={asOf}
                  unit="contribution"
                  label={`GitHub contributions: ${gh.totalContributions} in the past year across ${st.activeDays} active days. Longest streak ${st.longest} days.`}
                />
              </div>
            )}
          </article>

          <article data-reveal data-spotlight className="card p-6 md:p-7">
            <h3 className="mb-5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/55">Top languages</h3>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]" role="img" aria-label={gh.languages.map((l) => `${l.name} ${l.percent}%`).join(', ')}>
              {gh.languages.map((l) => (
                <div key={l.name} style={{ width: `${l.percent}%`, background: l.color }} />
              ))}
            </div>
            <ul className="mt-5 flex flex-col gap-3">
              {gh.languages.map((l) => (
                <li key={l.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2.5 text-white/80">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} aria-hidden="true" />
                    {l.name}
                  </span>
                  <span className="font-mono text-xs text-white/55">{l.percent}%</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

      </div>
    </section>
  );
};

export default GitHubStats;
