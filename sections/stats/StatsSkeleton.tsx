import React from 'react';

const Block: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.03] ${className}`} />
);

/** Reserves roughly the final height so the page doesn't jump when stats arrive. */
const StatsSkeleton: React.FC<{ id: string; compact?: boolean }> = ({ id, compact }) => (
  <section id={id} className="section" aria-busy="true" aria-label="Loading stats">
    <div className="section-inner">
      <Block className="mb-12 h-28 max-w-xl" />
      {compact ? (
        <div className="grid gap-5 md:grid-cols-4">
          <Block className="h-28" />
          <Block className="h-28" />
          <Block className="h-28" />
          <Block className="h-28" />
          <Block className="h-56 md:col-span-4" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <Block className="h-60 lg:col-span-2" />
          <Block className="h-60" />
          <Block className="h-96" />
          <Block className="h-96" />
          <Block className="h-96" />
        </div>
      )}
    </div>
  </section>
);

export default StatsSkeleton;
