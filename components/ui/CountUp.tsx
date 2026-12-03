import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { prefersReducedMotion } from '../../lib/motion';

interface CountUpProps {
  value: number;
  duration?: number;
  decimals?: number;
  suffix?: string;
  className?: string;
  style?: React.CSSProperties;
  /** Thousands separators (off for ratings). */
  group?: boolean;
}

const format = (n: number, decimals: number, group = true) =>
  n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: group });

// Writes straight to the DOM so counting never re-renders React. Screen readers get the final value.
const CountUp: React.FC<CountUpProps> = ({ value, duration = 1.6, decimals = 0, suffix = '', className, style, group = true }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const final = format(value, decimals, group) + suffix;
    if (prefersReducedMotion()) {
      el.textContent = final;
      return;
    }

    el.textContent = format(0, decimals, group) + suffix;
    const state = { n: 0 };
    let tween: gsap.core.Tween | null = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        tween = gsap.to(state, {
          n: value,
          duration,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = format(state.n, decimals, group) + suffix;
          },
          onComplete: () => {
            el.textContent = final;
          },
        });
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      tween?.kill();
    };
  }, [value, duration, decimals, suffix, group]);

  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      <span ref={ref} aria-hidden="true" />
      <span className="sr-only">{format(value, decimals, group) + suffix}</span>
    </span>
  );
};

export default CountUp;
