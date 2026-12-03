import React, { useMemo, useRef, useState } from 'react';
import { Flame, RefreshCw, Star } from 'lucide-react';
import './ProblemSolving.css';
import SectionHeader from '../components/ui/SectionHeader';
import CountUp from '../components/ui/CountUp';
import StatsSkeleton from './stats/StatsSkeleton';
import ProfileSlider from './stats/ProfileSlider';
import { Heatmap, PlatformHeader, StatTile } from './stats/charts';
import {
  type CodeChefStats,
  type CodingPlatform,
  type StatsSnapshot,
  PLATFORM,
  asOfKey,
  codechefStarColor,
  formatDate,
  mergeCalendars,
  streaks,
  useStats,
} from './stats/data';

// ------------------------------------------------------------------ cards

const card = 'card p-6 md:p-7';

const CodeChefCard: React.FC<{ s: CodeChefStats }> = ({ s }) => {
  const color = codechefStarColor(s.stars);
  return (
    <article data-reveal data-spotlight className={card}>
      <PlatformHeader name="CodeChef" color={PLATFORM.codechef.color} url={s.profileUrl} handle={s.username} stale={s.stale} fetchedAt={s.fetchedAt} />
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Current rating</div>
          <div className="mt-1 text-5xl font-semibold tabular-nums" style={{ color }}>
            {s.rating ?? '—'}
          </div>
          {s.stars ? (
            <div className="mt-1.5 flex items-center gap-0.5" aria-label={`${s.stars} star${s.stars > 1 ? 's' : ''}`}>
              {Array.from({ length: s.stars }, (_, i) => (
                <Star key={i} size={14} fill={color} stroke="none" aria-hidden="true" />
              ))}
              {s.division && <span className="ml-2 text-xs text-white/55">{s.division}</span>}
            </div>
          ) : null}
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase tracking-[0.18em] text-white/50">Max rating</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-white">{s.maxRating ?? '—'}</div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <StatTile label="Problems solved" value={s.solved?.toLocaleString('en-US') ?? '—'} />
        <StatTile label="Contests" value={s.contests ?? '—'} />
        {(s.globalRank || s.countryRank) && (
          <>
            <StatTile label="Global rank" value={s.globalRank?.toLocaleString('en-US') ?? '—'} />
            <StatTile label="Country rank" value={s.countryRank?.toLocaleString('en-US') ?? '—'} />
          </>
        )}
      </div>

    </article>
  );
};

// ------------------------------------------------------------------ activity

type Tab = 'all' | CodingPlatform;

const Activity: React.FC<{ data: StatsSnapshot }> = ({ data }) => {
  const asOf = asOfKey(data);
  const tabs = useMemo(() => {
    const list: { id: Tab; label: string; calendar: Record<string, number> }[] = [];
    const present = (['leetcode', 'codeforces', 'codechef'] as const).filter((p) => data[p]);
    if (present.length > 1) list.push({ id: 'all', label: 'All platforms', calendar: mergeCalendars(...present.map((p) => data[p]!.calendar)) });
    for (const p of present) list.push({ id: p, label: PLATFORM[p].label, calendar: data[p]!.calendar });
    return list;
  }, [data]);
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? 'all');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];
  if (!current) return null;
  const st = streaks(current.calendar, asOf);

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <article data-reveal className={`${card} ${data.codechef ? "lg:col-span-2" : "lg:col-span-3"}`}>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Daily activity</h3>
          <p className="text-sm text-white/55">Submissions per day over the past year</p>
        </div>
        {tabs.length > 1 && (
          <div role="tablist" aria-label="Activity source" className="flex flex-wrap gap-1 rounded-full border border-white/[0.08] bg-white/[0.02] p-1">
            {tabs.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                role="tab"
                type="button"
                id={`activity-tab-${t.id}`}
                aria-selected={t.id === current.id}
                aria-controls="activity-panel"
                tabIndex={t.id === current.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={`min-h-[36px] rounded-full px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                  t.id === current.id ? 'bg-white text-black' : 'text-white/65 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div id="activity-panel" role="tabpanel" aria-labelledby={`activity-tab-${current.id}`}>
        <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatTile
            label="Current streak"
            value={
              <span className="inline-flex items-center gap-1.5">
                <Flame size={20} className={st.current ? 'text-orange-400' : 'text-white/30'} aria-hidden="true" />
                {st.current} {st.current === 1 ? 'day' : 'days'}
              </span>
            }
          />
          <StatTile label="Longest streak" value={`${st.longest} ${st.longest === 1 ? 'day' : 'days'}`} />
          <StatTile label="Active days" value={st.activeDays} hint="past year" />
          <StatTile label="Submissions" value={st.total.toLocaleString('en-US')} hint="past year" />
        </div>
        <Heatmap
          calendar={current.calendar}
          asOf={asOf}
          unit="submission"
          label={`${current.label} activity heatmap: ${st.total} submissions on ${st.activeDays} days in the past year. Current streak ${st.current} days, longest ${st.longest} days.`}
        />
      </div>
    </article>
  );
};

// ------------------------------------------------------------------ section

const ProblemSolving: React.FC = () => {
  const { data, error, refreshing } = useStats();

  const derived = useMemo(() => {
    if (!data) return null;
    const { leetcode: lc, codeforces: cf, codechef: cc } = data;

    const breakdown = [
      lc && { id: 'leetcode' as const, value: lc.solved.total },
      cf && { id: 'codeforces' as const, value: cf.solved },
      cc && { id: 'codechef' as const, value: cc.solved ?? 0 },
    ].filter(Boolean) as { id: CodingPlatform; value: number }[];
    const total = breakdown.reduce((s, b) => s + b.value, 0);

    const contests = (lc?.contest?.attended ?? lc?.history.length ?? 0) + (cf?.contests ?? 0) + (cc?.contests ?? 0);
    const year = streaks(mergeCalendars(lc?.calendar, cf?.calendar, cc?.calendar), asOfKey(data));

    return { breakdown, total, contests, year };
  }, [data]);

  if (error) {
    return (
      <section id="problem-solving" className="section">
        <div className="section-inner">
          <div className="card p-8 text-center text-white/60">Live coding stats couldn&apos;t be loaded right now. Please check back soon.</div>
        </div>
      </section>
    );
  }
  if (!data || !derived) return <StatsSkeleton id="problem-solving" />;

  const { leetcode: lc, codeforces: cf, codechef: cc } = data;
  if (!lc && !cf && !cc) {
    if (!import.meta.env.DEV) return (
      <section id="problem-solving" aria-labelledby="problem-solving-title" className="section">
        <div className="section-inner">
          <SectionHeader id="problem-solving-title" index="05" eyebrow="Problem Solving" title="Problem" accent="Solving" />
          <p className="card p-8 text-center text-white/60" role="status">Coding profiles are temporarily unavailable. Please check back soon.</p>
        </div>
      </section>
    );
    return (
      <section id="problem-solving" className="section">
        <div className="section-inner">
          <div className="card border-dashed p-8 text-center text-white/60">
            Dev note: add <code className="text-violet">LEETCODE_USERNAME</code>, <code className="text-violet">CODEFORCES_HANDLE</code> or{' '}
            <code className="text-violet">CODECHEF_USERNAME</code> to <code>.env</code>, then run <code>npm run stats</code>.
          </div>
        </div>
      </section>
    );
  }

  const { breakdown, total, contests, year } = derived;


  return (
    <section id="problem-solving" aria-labelledby="problem-solving-title" className="section">
      <div className="section-inner">
        <SectionHeader
          id="problem-solving-title"
          index="05"
          eyebrow="Problem Solving"
          title="Problem"
          accent="Solving"
          description="My progress in data structures, algorithms and competitive programming across various coding platforms."
        />
        <p data-reveal className="-mt-8 mb-10 flex items-center gap-2 text-xs text-white/50">
          <RefreshCw size={13} aria-hidden="true" />
          {refreshing ? 'Refreshing coding profiles…' : [lc, cf, cc].some(p => p?.stale) ? 'Some profiles could not refresh · showing last synced records' : `Updated ${new Date(data.generatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`}
        </p>

        <ProfileSlider data={data} />

        <div className="grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
          <div className="coding-overview lg:col-span-3" aria-label="Combined coding statistics">
            <StatTile label="Problems solved" value={<CountUp value={total} />}/>
            <StatTile label="Contests entered" value={<CountUp value={contests} />} />
            <StatTile label="Active days" value={<CountUp value={year.activeDays} />}/>
            <StatTile label="Longest streak" value={`${year.longest} days`}/>
          </div>
          <Activity data={data} />

          {cc && <CodeChefCard s={cc} />}


        </div>
      </div>
    </section>
  );
};

export default ProblemSolving;
