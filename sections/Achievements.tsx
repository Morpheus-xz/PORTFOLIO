import React, { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import SectionHeader from '../components/ui/SectionHeader';
import { achievements } from '../data/achievements';
import { depthScale, getMotionTier } from '../lib/device';
import './Achievements.css';

gsap.registerPlugin(ScrollTrigger);

interface Point {
  x: number;
  y: number;
}

const MOBILE_RAIL = { a: 14, b: 34 };

/** Smooth serpentine through the nodes: each segment leaves and arrives vertically, so it swings in an S. */
function buildPath(points: Point[]) {
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const n = points[i];
    const dy = n.y - p.y;
    d += ` C${p.x},${p.y + dy * 0.55} ${n.x},${n.y - dy * 0.55} ${n.x},${n.y}`;
  }
  return d;
}

const Achievements: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const [geometry, setGeometry] = useState<{ w: number; h: number; nodes: Point[]; d: string } | null>(null);

  // 1. Measure where each block sits and route the path through a node beside it.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const measure = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const desktop = w >= 720;
      const items = Array.from(wrap.querySelectorAll<HTMLElement>('.serpent-item'));
      const nodes = items.map((item, i) => {
        const card = item.querySelector<HTMLElement>('.serpent-card')!;
        const top = item.offsetTop + card.offsetTop;
        if (desktop) {
          // The path swings into the empty half of each row, opposite its block.
          return { x: i % 2 === 0 ? w * 0.76 : w * 0.24, y: top + card.offsetHeight * 0.5 };
        }
        return { x: i % 2 === 0 ? MOBILE_RAIL.b : MOBILE_RAIL.a, y: top + 36 };
      });
      const start = { x: desktop ? w * 0.5 : MOBILE_RAIL.a, y: 0 };
      const end = { x: desktop ? w * 0.5 : MOBILE_RAIL.a, y: h };
      setGeometry((prev) => {
        const d = buildPath([start, ...nodes, end]);
        return prev && prev.d === d && prev.w === w && prev.h === h ? prev : { w, h, nodes, d };
      });
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // 2. Draw the path with scroll; light nodes and bring blocks in as the path reaches them.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const path = pathRef.current;
    const marker = markerRef.current;
    if (!geometry || !wrap || !path || !marker) return;

    const items = Array.from(wrap.querySelectorAll<HTMLElement>('.serpent-item'));
    const nodeEls = Array.from(wrap.querySelectorAll<HTMLElement>('.serpent-node'));
    const cards = items.map((item) => item.querySelector<HTMLElement>('.serpent-card')!);
    const total = path.getTotalLength();

    // Arc length at each node, measured on a scratch path built from the same segments.
    const scratch = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const origin = path.getPointAtLength(0);
    const nodeLengths = geometry.nodes.map((_, i) => {
      scratch.setAttribute('d', buildPath([{ x: origin.x, y: origin.y }, ...geometry.nodes.slice(0, i + 1)]));
      return scratch.getTotalLength();
    });

    path.style.strokeDasharray = `${total}`;

    if (getMotionTier() === 'reduced') {
      path.style.strokeDashoffset = '0';
      items.forEach((item) => item.classList.add('is-active'));
      nodeEls.forEach((node) => node.classList.add('is-active'));
      marker.style.opacity = '0';
      return;
    }

    const k = depthScale();
    const revealed = new Set<number>(cards.map((c, i) => (c.dataset.shown ? i : -1)).filter((i) => i >= 0));
    const reveal = (i: number) => {
      if (i < 0 || revealed.has(i)) return;
      revealed.add(i);
      const card = cards[i];
      card.dataset.shown = '1';
      const side = i % 2 === 0 ? -1 : 1;
      card.setAttribute('data-entering', '');
      gsap.fromTo(
        card,
        { opacity: 0, x: side * 24 * k, z: -40 * k, rotationY: side * -5 * k, transformPerspective: 1100, transformOrigin: side < 0 ? '0% 50%' : '100% 50%' },
        {
          opacity: 1,
          x: 0,
          z: 0,
          rotationY: 0,
          duration: 0.8,
          ease: 'power3.out',
          onStart: () => {
            card.style.willChange = 'transform, opacity';
          },
          onComplete: () => {
            card.removeAttribute('data-entering');
            gsap.set(card, { clearProps: 'transform,transformPerspective,transformOrigin,willChange' });
          },
        },
      );
    };

    cards.forEach((card, i) => {
      if (!revealed.has(i)) gsap.set(card, { opacity: 0 });
    });

    const setX = gsap.quickSetter(marker, 'x', 'px');
    const setY = gsap.quickSetter(marker, 'y', 'px');

    const update = (progress: number) => {
      const length = progress * total;
      path.style.strokeDashoffset = `${total - length}`;
      const pt = path.getPointAtLength(length);
      setX(pt.x);
      setY(pt.y);
      marker.style.opacity = progress > 0.002 && progress < 0.998 ? '1' : '0';
      nodeLengths.forEach((nodeLength, i) => {
        const reached = length >= nodeLength - 4;
        items[i].classList.toggle('is-active', reached);
        nodeEls[i]?.classList.toggle('is-active', reached);
        if (reached) reveal(i);
      });
    };

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrap,
        start: 'top 62%',
        end: 'bottom 62%',
        scrub: 0.5,
        onUpdate: (self) => update(self.progress),
        onRefresh: (self) => update(self.progress),
      });
    }, sectionRef);

    // Safety net: a block that is clearly on screen is always shown, even if trigger positions drift.
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) reveal(cards.indexOf(entry.target as HTMLElement));
        }),
      { rootMargin: '-40% 0px -40% 0px' },
    );
    cards.forEach((card) => io.observe(card));

    return () => {
      io.disconnect();
      ctx.revert();
    };
  }, [geometry]);

  return (
    <section id="achievements" ref={sectionRef} aria-labelledby="achievements-title" className="section">
      <div className="section-inner">
        <SectionHeader
          id="achievements-title"
          index="07"
          eyebrow="Achievements"
          title="Key"
          accent="Milestones"
          ghost="Honours"
          description="A collection of achievements, recognitions and milestones throughout my academic and technical journey."
        />

        <div ref={wrapRef} className="serpent">
          {geometry && (
            <svg className="serpent-svg" width={geometry.w} height={geometry.h} viewBox={`0 0 ${geometry.w} ${geometry.h}`} aria-hidden="true">
              <defs>
                <linearGradient id="serpent-gradient" x1="0" y1="0" x2="0" y2={geometry.h} gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#b19eef" />
                  <stop offset="50%" stopColor="#03b3c3" />
                  <stop offset="100%" stopColor="#8400ff" />
                </linearGradient>
              </defs>
              <path d={geometry.d} className="serpent-track" />
              <path ref={pathRef} d={geometry.d} className="serpent-path" stroke="url(#serpent-gradient)" />
            </svg>
          )}
          {geometry?.nodes.map((n, i) => (
            <span key={i} className="serpent-node" style={{ left: n.x, top: n.y }} aria-hidden="true" />
          ))}
          <span ref={markerRef} className="serpent-marker" aria-hidden="true" />

          <ol className="serpent-list">
            {achievements.map((a, i) => (
              <li key={a.title} className={`serpent-item serpent-item--${i % 2 === 0 ? 'left' : 'right'}`}>
                <article className="card serpent-card" data-tilt="6" data-spotlight>
                  <div className="serpent-media">
                    <img src={a.image} alt={a.imageAlt} width={1200} height={800} loading="lazy" decoding="async" />
                  </div>
                  <div className="serpent-body">
                    <p className="serpent-meta">
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      {a.category}
                    </p>
                    <h3 className="serpent-title">
                      {a.link ? (
                        <a href={a.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 hover:text-violet transition-colors">
                          {a.title}
                          <ArrowUpRight size={18} className="mt-1 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        a.title
                      )}
                    </h3>
                    <p className="serpent-org">{a.org}</p>
                    <p className="serpent-desc">{a.description}</p>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
};

export default Achievements;
