import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowDownRight, Download } from 'lucide-react';
import { prefersReducedMotion, scrollToTarget } from '../lib/motion';

gsap.registerPlugin(ScrollTrigger);

const HeroScene = React.lazy(() => import('./HeroScene'));

class SceneBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function Hero({ revealed = true }: { revealed?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const cosmos = useRef<HTMLDivElement>(null);
  const transition = useRef({ progress: 0 });
  const [active, setActive] = useState(true);
  const [showScene, setShowScene] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setShowScene(!mq.matches);
    update();
    mq.addEventListener('change', update);
    // Keep the fixed scene alive during the handover to About, then stop its render loop.
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting && !document.hidden), { rootMargin: '80% 0px 0px' });
    if (root.current) observer.observe(root.current);
    const onVisibility = () => { if (document.hidden) setActive(false); else setActive((root.current?.getBoundingClientRect().bottom ?? 0) > -window.innerHeight * .8); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { observer.disconnect(); mq.removeEventListener('change', update); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);
  useLayoutEffect(() => {
    if (!revealed || prefersReducedMotion()) return;
    const update = (progress: number) => {
      transition.current.progress = progress;
    };
    const trigger = ScrollTrigger.create({
      trigger: root.current, start: 'top top', end: 'bottom top-=35%',
      onUpdate: (self) => update(self.progress),
      onRefresh: (self) => update(self.progress),
    });
    update(trigger.progress);
    return () => trigger.kill();
  }, [revealed]);
  useLayoutEffect(() => {
    if (!revealed || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-name-line > span', { yPercent: 105, duration: 1.15, stagger: .12, ease: 'power4.out' });
      gsap.from('.hero-intro, .hero-actions', { opacity: 0, y: 16, duration: .8, delay: .45, stagger: .1 });
    }, root);
    return () => ctx.revert();
  }, [revealed]);
  return (
    <section id="home" ref={root} className="hero-stage" aria-labelledby="hero-title">
      <div ref={cosmos} className="hero-cosmos hero-cosmos--transition" style={{ visibility: active ? 'visible' : 'hidden', opacity: .75 }} aria-hidden="true">
        {showScene && <SceneBoundary><Suspense fallback={null}><HeroScene active={active} transition={transition} onReady={() => {}} /></Suspense></SceneBoundary>}
      </div>
      <div className="hero-halo" aria-hidden="true" />
      <div className="hero-content section-inner">
        <h1 id="hero-title" className="hero-name" aria-label="Vedansh Agarwal">
          <span className="hero-name-line" aria-hidden="true"><span>VEDANSH</span></span>
          <span className="hero-name-line hero-name-outline" aria-hidden="true"><span>AGARWAL<span className="hero-period">.</span></span></span>
        </h1>
        <div className="hero-bottom">
          <p className="hero-intro">Working at the intersection of artificial intelligence,<br /><span>software engineering and data science.</span></p>
          <div className="hero-actions"><button type="button" onClick={() => scrollToTarget('#projects')} className="hero-work-link">Explore my work<ArrowDownRight size={22} aria-hidden="true" /></button><a href="/Vedansh_Agarwal_Resume.pdf" download className="hero-resume"><Download size={15} aria-hidden="true" />Resume</a></div>
        </div>
      </div>
      <button type="button" onClick={() => scrollToTarget('#about')} className="hero-scroll" aria-label="Scroll to about"><ArrowDown size={16} />Scroll to discover</button>
    </section>
  );
}
