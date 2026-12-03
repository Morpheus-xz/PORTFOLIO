import React, { useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { type Calendar, type RatingPoint, formatDate, fromKey, toKey } from './data';

export function useInView<T extends Element>(options: IntersectionObserverInit = { threshold: 0.3 }) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        io.disconnect();
      }
    }, options);
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [ref, inView] as const;
}

// ------------------------------------------------------------------ Donut

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export const Donut: React.FC<{ segments: DonutSegment[]; size?: number; center: React.ReactNode; label: string }> = ({
  segments,
  size = 168,
  center,
  label,
}) => {
  const [ref, inView] = useInView<HTMLDivElement>();
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const gap = segments.filter((s) => s.value > 0).length > 1 ? 4 : 0;

  let offset = 0;
  return (
    <div ref={ref} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={label} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} />
        {segments.map((s) => {
          const len = Math.max(0, (s.value / total) * c - gap);
          const el = (
            <circle
              key={s.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={stroke}
              strokeLinecap="butt"
              strokeDasharray={`${inView ? len : 0} ${c}`}
              strokeDashoffset={-offset}
              style={{ transition: 'stroke-dasharray 1.2s cubic-bezier(0.22,1,0.36,1)' }}
            />
          );
          offset += (s.value / total) * c;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>
    </div>
  );
};

// ------------------------------------------------------------------ Horizontal bars

export const BarList: React.FC<{ items: { name: string; value: number; color?: string; hint?: string }[]; max?: number; valueFormat?: (n: number) => string }> = ({
  items,
  max,
  valueFormat = (n) => n.toLocaleString('en-US'),
}) => {
  const [ref, inView] = useInView<HTMLUListElement>();
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul ref={ref} className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={item.name}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-white/80">{item.name}</span>
            <span className="shrink-0 font-mono text-xs text-white/60">
              {valueFormat(item.value)}
              {item.hint && <span className="ml-1.5 text-white/40">{item.hint}</span>}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full origin-left rounded-full"
              style={{
                background: item.color ?? 'linear-gradient(90deg, var(--violet), var(--cyan))',
                transform: `scaleX(${inView ? item.value / top : 0})`,
                transition: `transform 1s cubic-bezier(0.22,1,0.36,1) ${i * 60}ms`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
};

// ------------------------------------------------------------------ Rating line chart

export const RatingChart: React.FC<{ points: RatingPoint[]; color: string; label: string; height?: number }> = ({
  points,
  color,
  label,
  height = 150,
}) => {
  const W = 600;
  const H = height;
  const pad = { t: 12, b: 8 };
  const [hover, setHover] = useState<number | null>(null);
  const [ref, inView] = useInView<HTMLDivElement>();
  const gradId = useMemo(() => `rg-${Math.random().toString(36).slice(2, 8)}`, []);

  if (points.length < 2) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-white/45">
        {points.length === 1 ? `One rated contest so far (${points[0].rating})` : 'No rated contests yet'}
      </div>
    );
  }

  const ratings = points.map((p) => p.rating);
  const lo = Math.min(...ratings);
  const hi = Math.max(...ratings);
  const span = Math.max(hi - lo, 50);
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const x = (t: number) => ((t - t0) / Math.max(t1 - t0, 1)) * W;
  const y = (r: number) => pad.t + (1 - (r - lo) / span) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.rating).toFixed(1)}`).join('');
  const area = `${line}L${W},${H}L0,${H}Z`;
  const peak = points.reduce((a, b) => (b.rating > a.rating ? b : a));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - box.left) / box.width) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(points[i].t - t) < Math.abs(points[best].t - t)) best = i;
    setHover(best);
  };

  const active = hover !== null ? points[hover] : null;
  return (
    <div ref={ref} className="relative">
      <div className="mb-2 flex justify-between font-mono text-[11px] text-white/45">
        <span>{hi}</span>
        <span>
          {formatDate(t0, { month: 'short', year: 'numeric' })} – {formatDate(t1, { month: 'short', year: 'numeric' })}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-[150px] w-full touch-pan-y overflow-visible"
        role="img"
        aria-label={`${label}: ${points.length} rated contests, from ${points[0].rating} to ${points[points.length - 1].rating}, peak ${peak.rating}.`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradId})`} style={{ opacity: inView ? 1 : 0, transition: 'opacity 1s ease 0.4s' }} />
        <path
          d={line}
          fill="none"
          stroke={color}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={inView ? 0 : 1}
          style={{ transition: 'stroke-dashoffset 1.6s cubic-bezier(0.22,1,0.36,1)' }}
        />
        {active && (
          <line x1={x(active.t)} x2={x(active.t)} y1={0} y2={H} stroke="rgba(255,255,255,0.25)" vectorEffect="non-scaling-stroke" strokeDasharray="3 3" />
        )}
      </svg>
      {active && (
        <div
          className="pointer-events-none absolute top-6 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-[#0c0c14]/95 px-3 py-2 text-xs shadow-xl"
          style={{ left: `clamp(70px, ${(x(active.t) / W) * 100}%, calc(100% - 70px))` }}
        >
          <div className="font-semibold text-white">{active.rating}</div>
          <div className="max-w-[200px] truncate text-white/60">{active.name}</div>
          <div className="text-white/40">{formatDate(active.t)}</div>
        </div>
      )}
      <div className="mt-2 font-mono text-[11px] text-white/45">{lo}</div>
    </div>
  );
};

// ------------------------------------------------------------------ Activity heatmap

const CELL = 11;
const GAP = 3;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const Heatmap: React.FC<{ calendar: Calendar; asOf: string; unit: string; label: string }> = ({ calendar, asOf, unit, label }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  const { weeks, months, thresholds } = useMemo(() => {
    const end = fromKey(asOf);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 52 * 7 - end.getUTCDay());
    const weeks: { key: string; count: number; future: boolean }[][] = [];
    const months: { col: number; label: string }[] = [];
    const cursor = new Date(start);
    let col = 0;
    while (cursor <= end) {
      const week: { key: string; count: number; future: boolean }[] = [];
      for (let d = 0; d < 7; d++) {
        const key = toKey(cursor);
        if (d === 0 && cursor.getUTCDate() <= 7) months.push({ col, label: MONTHS[cursor.getUTCMonth()] });
        week.push({ key, count: calendar[key] || 0, future: cursor > end });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      weeks.push(week);
      col++;
    }
    // Quartiles of active days, like GitHub, so one huge day doesn't wash out the rest.
    const values = Object.values(calendar).filter((v) => v > 0).sort((a, b) => a - b);
    const q = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))] ?? 1;
    return { weeks, months, thresholds: [q(0.25), q(0.5), q(0.75)] };
  }, [calendar, asOf]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth; // most recent weeks first on narrow screens
  }, [weeks]);

  const level = (n: number) => (n <= 0 ? 0 : n <= thresholds[0] ? 1 : n <= thresholds[1] ? 2 : n <= thresholds[2] ? 3 : 4);
  const left = 28;
  const top = 16;
  const width = left + weeks.length * (CELL + GAP);
  const height = top + 7 * (CELL + GAP);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as SVGElement;
    const key = target.getAttribute('data-key');
    if (!key) return setTip(null);
    const count = Number(target.getAttribute('data-count'));
    const box = (target as SVGRectElement).getBoundingClientRect();
    const host = scrollRef.current!.parentElement!.getBoundingClientRect();
    setTip({
      x: box.left - host.left + box.width / 2,
      y: box.top - host.top,
      text: `${count ? count : 'No'} ${unit}${count === 1 ? '' : 's'} on ${formatDate(key, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}`,
    });
  };

  return (
    <div className="relative">
      <div ref={scrollRef} data-lenis-prevent className="overflow-x-auto pb-2 [scrollbar-width:thin]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[640px]"
          role="img"
          aria-label={label}
          onPointerMove={onMove}
          onPointerLeave={() => setTip(null)}
        >
          {months.map((m, i) =>
            i > 0 && m.col - months[i - 1].col < 3 ? null : (
              <text key={`${m.label}-${m.col}`} x={left + m.col * (CELL + GAP)} y={10} fontSize={9} fill="rgba(255,255,255,0.45)">
                {m.label}
              </text>
            ),
          )}
          {['Mon', 'Wed', 'Fri'].map((d, i) => (
            <text key={d} x={0} y={top + (i * 2 + 1) * (CELL + GAP) + 9} fontSize={9} fill="rgba(255,255,255,0.4)">
              {d}
            </text>
          ))}
          {weeks.map((week, wi) =>
            week.map((day, di) =>
              day.future ? null : (
                <rect
                  key={day.key}
                  data-key={day.key}
                  data-count={day.count}
                  x={left + wi * (CELL + GAP)}
                  y={top + di * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx={2.5}
                  fill={`var(--heat-${level(day.count)})`}
                />
              ),
            ),
          )}
        </svg>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-white/45">
        Less
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="h-[11px] w-[11px] rounded-[2.5px]" style={{ background: `var(--heat-${l})` }} />
        ))}
        More
      </div>
      {tip && (
        <div
          role="presentation"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-white/10 bg-[#0c0c14]/95 px-2.5 py-1.5 text-xs text-white shadow-xl"
          style={{ left: tip.x, top: tip.y - 6 }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ Small building blocks

export const StatTile: React.FC<{ label: string; value: React.ReactNode; hint?: React.ReactNode; accent?: string }> = ({ label, value, hint, accent }) => (
  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3 sm:p-4">
    <div className="text-[11px] font-medium uppercase tracking-[0.1em] sm:tracking-[0.18em] text-white/50">{label}</div>
    <div className="mt-1.5 text-2xl font-semibold tabular-nums text-white" style={accent ? { color: accent } : undefined}>
      {value}
    </div>
    {hint && <div className="mt-1 text-xs text-white/50">{hint}</div>}
  </div>
);

export const PlatformHeader: React.FC<{ name: string; color: string; url: string; handle: string; stale?: boolean; fetchedAt?: string }> = ({
  name,
  color,
  url,
  handle,
  stale,
  fetchedAt,
}) => (
  <div className="mb-6 flex items-start justify-between gap-3">
    <div>
      <div className="flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} aria-hidden="true" />
        <h3 className="text-lg font-semibold text-white">{name}</h3>
      </div>
      {stale && fetchedAt && (
        <p className="mt-1 text-xs text-amber-300/80">Showing last synced data ({formatDate(fetchedAt.slice(0, 10))})</p>
      )}
    </div>
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[36px] items-center rounded-full border border-white/10 px-3 font-mono text-xs text-white/65 transition-colors hover:border-white/30 hover:text-white"
    >
      @{handle}
      <span className="sr-only"> on {name} (opens in a new tab)</span>
    </a>
  </div>
);
