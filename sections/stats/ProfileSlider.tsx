import React, { useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Code2, Trophy } from 'lucide-react';
import { SiCodeforces, SiLeetcode } from 'react-icons/si';
import { BarList, Donut, RatingChart, StatTile } from './charts';
import { type StatsSnapshot, PLATFORM, codeforcesRankColor, formatDate } from './data';

type Profile = 'leetcode' | 'codeforces';

/** A native view of synced profile data. Platform pages reject cross-origin framing. */
export default function ProfileSlider({ data }: { data: StatsSnapshot }) {
  const platforms = (['leetcode', 'codeforces'] as const).filter((id) => data[id]);
  const [selected, setSelected] = useState<Profile>(platforms[0] ?? 'leetcode');
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const current = platforms.includes(selected) ? selected : platforms[0];
  if (!current) return null;

  const move = (direction: number, focus = false) => {
    const index = (platforms.indexOf(current) + direction + platforms.length) % platforms.length;
    setSelected(platforms[index]);
    if (focus) refs.current[index]?.focus();
  };

  return (
    <div className="coding-showcase" style={{ '--platform-color': PLATFORM[current].color } as React.CSSProperties}>
      <div className="coding-showcase-heading">
        <div>
          <p className="eyebrow">The practice behind the projects</p>
          <h3>My coding profiles<span>.</span></h3>
        </div>
        <div className="coding-tabs" role="tablist" aria-label="Coding profile">
          <span className="coding-tab-indicator" aria-hidden="true" style={{ width: `calc((100% - 8px) / ${platforms.length})`, transform: `translateX(${platforms.indexOf(current) * 100}%)` }} />
          {platforms.map((id, i) => {
            const TabIcon = id === 'leetcode' ? SiLeetcode : SiCodeforces;
            return <button key={id} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`profile-tab-${id}`} aria-selected={current === id} aria-controls={`coding-profile-panel-${id}`} tabIndex={current === id ? 0 : -1} onClick={() => setSelected(id)} onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1, true); }
              if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const index = e.key === 'Home' ? 0 : platforms.length - 1; setSelected(platforms[index]); refs.current[index]?.focus(); }
            }}><TabIcon aria-hidden="true" />{PLATFORM[id].label}</button>;
          })}
        </div>
      </div>

      <div className="coding-carousel" role="region" aria-roledescription="carousel" aria-label="Coding profiles">
        <div className="coding-card-viewport" onTouchStart={(e) => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
        }}>
          <div className="coding-card-track" style={{ transform: `translateX(calc(-${platforms.indexOf(current) * 100}% - ${platforms.indexOf(current) * 24}px))` }}>
            {platforms.map((id, index) => <article key={id} id={`coding-profile-panel-${id}`} role="tabpanel" aria-labelledby={`profile-tab-${id}`} tabIndex={id === current ? 0 : -1} aria-hidden={id !== current} inert={id !== current} className={`coding-profile-card ${id === current ? 'is-active' : ''}`} style={{ '--platform-color': PLATFORM[id].color } as React.CSSProperties}>
              <div className="coding-card-heading"><span>{String(index + 1).padStart(2, '0')} / COMPETITIVE PROGRAMMING</span><span>{PLATFORM[id].label}</span></div>
              <ProfileCard data={data} current={id} />
            </article>)}
          </div>
        </div>
        <div className="coding-carousel-controls"><span className="coding-slide-dots">{platforms.map((id) => <button key={id} type="button" className={current === id ? 'is-active' : ''} onClick={() => setSelected(id)} aria-label={`Show ${PLATFORM[id].label} profile`} aria-pressed={current === id} />)}</span><div><button type="button" onClick={() => move(-1)} disabled={platforms.length < 2} aria-label="Previous coding profile"><ChevronLeft size={17} /></button><button type="button" onClick={() => move(1)} disabled={platforms.length < 2} aria-label="Next coding profile"><ChevronRight size={17} /></button></div></div>
      </div>
    </div>
  );
}

function ProfileCard({ data, current }: { data: StatsSnapshot; current: Profile }) {
  const lc = current === 'leetcode' ? data.leetcode : null;
  const cf = current === 'codeforces' ? data.codeforces : null;
  const profile = lc ?? cf!;
  const name = PLATFORM[current].label;
  const color = PLATFORM[current].color;
  const Icon = lc ? SiLeetcode : SiCodeforces;
  const handle = lc ? lc.username : cf!.handle;
  const solved = lc ? lc.solved.total : cf!.solved;
  const rating = lc ? lc.contest?.rating : cf!.rating;
  const peak = lc ? lc.contest?.maxRating : cf!.maxRating;
  const contests = lc ? lc.contest?.attended ?? lc.history.length : cf!.contests;
  const rank = lc ? lc.contest?.badge ?? (lc.ranking ? `Profile rank #${lc.ranking.toLocaleString('en-US')}` : 'Problem solver') : cf!.rank;
  const rankColor = cf ? codeforcesRankColor(cf.rank) : color;
  const history = profile.history;
  const languages = profile.languages;
  const recent = profile.recent.slice(0, 4);
  const old = profile.stale || Date.now() - Date.parse(profile.fetchedAt) > 48 * 60 * 60 * 1000;

  return (
          <div className="coding-profile-layout">
            <aside className="coding-identity">
              <span className="coding-platform-icon"><Icon aria-hidden="true" /></span>
              <p className="coding-platform-name">{name}</p>
              <h4>{handle}</h4>
              <p className="coding-rank" style={{ color: rankColor }}>{rank || 'Unrated'}</p>
              <a className="coding-profile-link" href={profile.profileUrl} target="_blank" rel="noopener noreferrer">Open full profile <ArrowUpRight size={15} aria-hidden="true" /></a>
              <div className="coding-sync"><span className={old ? 'is-old' : ''} />{old ? 'Last synced' : 'Synced'} {formatDate(profile.fetchedAt.slice(0, 10))}</div>
              <p className="coding-preview-note">Profile preview from synced public data.</p>
              {lc && lc.badges.length > 0 && <div className="coding-badges">{lc.badges.slice(0, 3).map((b) => <img key={b.name} src={b.icon} alt={b.name} title={b.name} width={42} height={42} loading="lazy" />)}</div>}
            </aside>

            <div className="coding-profile-content">
              <div className="coding-profile-metrics">
                <StatTile label="Problems solved" value={solved.toLocaleString('en-US')} accent={color} />
                <StatTile label="Contest rating" value={rating ?? 'Unrated'} hint={peak != null ? `Personal best ${peak}` : 'No rated contests yet'} />
                <StatTile label="Contests" value={contests} hint={lc?.contest ? `Top ${lc.contest.topPercentage}%` : cf?.maxRank || undefined} />
              </div>

              <div className="coding-profile-charts">
                <div className="coding-detail-block">
                  <h5>{lc ? 'Solved by difficulty' : 'Languages used'}</h5>
                  {lc ? <div className="coding-difficulty"><Donut size={140} segments={[{ label: 'Easy', value: lc.solved.easy, color: '#1CBABA' }, { label: 'Medium', value: lc.solved.medium, color: '#FFB700' }, { label: 'Hard', value: lc.solved.hard, color: '#F63737' }]} center={<><strong className="text-2xl text-white">{solved}</strong><span className="text-xs text-white/50">solved</span></>} label={`Solved ${lc.solved.easy} easy, ${lc.solved.medium} medium and ${lc.solved.hard} hard problems`} /><ul>{(['easy', 'medium', 'hard'] as const).map((level, i) => <li key={level}><span style={{ color: ['#1CBABA', '#FFB700', '#F63737'][i] }}>{level}</span><strong>{lc.solved[level]}<small> / {lc.available[level]}</small></strong></li>)}</ul></div> : languages.length ? <BarList items={languages.slice(0, 4).map((l) => ({ name: l.name, value: l.count, color }))} /> : <p className="coding-empty">Language data is not available yet.</p>}
                </div>
                <div className="coding-detail-block">
                  <h5><Trophy size={14} aria-hidden="true" />Rating progress</h5>
                  <RatingChart points={history} color={color} label={`${name} rating history`} />
                </div>
              </div>

              <div className="coding-recent">
                <h5><Code2 size={15} aria-hidden="true" />Recent accepted problems</h5>
                {recent.length ? <ul>{recent.map((item, i) => <li key={`${item.t}-${i}`}><Check size={14} aria-hidden="true" /><span>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<ArrowUpRight size={12} aria-hidden="true" /></a> : item.title}</span><time dateTime={new Date(item.t * 1000).toISOString()}>{formatDate(item.t, { month: 'short', day: 'numeric' })}</time></li>)}</ul> : <p className="coding-empty">No recent submissions in this snapshot.</p>}
              </div>
            </div>
          </div>
  );
}
