import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from '@studio-freight/lenis';
import Loader from './components/Loader';
import Navbar from './components/Navbar';
import Background from './components/Background';
import Hero from './sections/Hero';
import About from './sections/About';
import Skills from './sections/Skills';
import Experience from './sections/Experience';
import Projects from './sections/Projects';
import Achievements from './sections/Achievements';
import Certifications from './sections/Certifications';
import Contact from './sections/Contact';
import StatsSkeleton from './sections/stats/StatsSkeleton';
import './sections/Editorial.css';
import './sections/Polish.css';
import { initPointerEffects, initReveals, prefersReducedMotion } from './lib/motion';
import { preloadStats } from './sections/stats/data';

const ProblemSolving = React.lazy(() => import('./sections/ProblemSolving'));
const GitHubStats = React.lazy(() => import('./sections/GitHubStats'));

gsap.registerPlugin(ScrollTrigger);

const App: React.FC = () => {
  const [showLoader, setShowLoader] = useState(true);
  const [appVisible, setAppVisible] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const handleRevealApp = useCallback(() => setAppVisible(true), []);
  const handleLoaderComplete = useCallback(() => setShowLoader(false), []);

  useEffect(() => { void preloadStats().catch(() => {}); }, []);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

    ScrollTrigger.config({ ignoreMobileResize: true });
    // Prevent catch-up jumps after a dropped frame.
    gsap.ticker.lagSmoothing(0);

    // Reduced motion: keep native scrolling (no inertia).
    if (prefersReducedMotion()) return;

    // Damped (lerp) scrolling: each new wheel/trackpad input retargets smoothly instead of queueing a
    // fixed-duration tween, so mouse wheels and trackpads both feel even. Touch keeps native scrolling.
    const lenis = new Lenis({
      lerp: 0.14,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });
    (window as any).lenis = lenis;

    // Drive Lenis from GSAP's ticker so scroll position and scrubbed animations update in the same frame.
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      (window as any).lenis = null;
    };
  }, []);

  useEffect(() => {
    if (!appVisible) return;
    const root = contentRef.current;
    if (!root) return;
    const stopReveals = initReveals(root);
    const stopPointer = initPointerEffects();
    return () => {
      stopReveals();
      stopPointer();
    };
  }, [appVisible]);

  useEffect(() => {
    if (!appVisible) return;
    // One debounced refresh for everything that can move trigger positions after load.
    let pending = 0;
    const refresh = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => ScrollTrigger.refresh(), 200);
    };
    refresh();
    // Late font swaps change text heights.
    document.fonts?.ready.then(refresh);
    // Lazy images finishing after layout.
    const onLoad = (e: Event) => {
      if ((e.target as HTMLElement).tagName === 'IMG') refresh();
    };
    document.addEventListener('load', onLoad, true);
    // Content height changes (lazy sections, the projects accordion, mobile browser bars).
    const main = contentRef.current;
    let lastHeight = main?.offsetHeight ?? 0;
    const ro = new ResizeObserver(() => {
      const h = main?.offsetHeight ?? 0;
      if (Math.abs(h - lastHeight) > 2) {
        lastHeight = h;
        refresh();
      }
    });
    if (main) ro.observe(main);

    // Pre-decode project, certificate and achievement images while idle so nothing pops in mid-transition.
    const decode = () => {
      const urls = new Set<string>();
      main?.querySelectorAll<HTMLImageElement>('#projects img, #certifications img, #achievements img').forEach((img) => {
        if (img.currentSrc || img.src) urls.add(img.currentSrc || img.src);
      });
      urls.forEach((src) => {
        const img = new Image();
        img.src = src;
        img.decode?.().catch(() => {});
      });
    };
    const idle = 'requestIdleCallback' in window ? window.requestIdleCallback(decode, { timeout: 4000 }) : setTimeout(decode, 2500);

    return () => {
      window.clearTimeout(pending);
      if ('cancelIdleCallback' in window) window.cancelIdleCallback(idle as number);
      else clearTimeout(idle as ReturnType<typeof setTimeout>);
      document.removeEventListener('load', onLoad, true);
      ro.disconnect();
    };
  }, [appVisible]);

  return (
    <div className="relative min-h-svh text-[#F5F5F5] antialiased">
      <a
        href="#about"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[300] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>

      {showLoader && <Loader onRevealApp={handleRevealApp} onComplete={handleLoaderComplete} />}

      <Background enabled={appVisible} />

      <div
        className={`transition-opacity duration-700 ${appVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden={!appVisible}
      >
        <Navbar />
      </div>

      {/* Opacity alone avoids rasterizing and scaling the entire long page during the intro. */}
      <main
        ref={contentRef}
        className={`relative z-10 w-full transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          appVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!appVisible}
      >
        <Hero revealed={appVisible} />
        <About />
        <Skills />
        <Experience />
        <Projects />
        <Suspense fallback={<StatsSkeleton id="problem-solving" />}>
          <ProblemSolving />
        </Suspense>
        <Suspense fallback={<StatsSkeleton id="github" compact />}>
          <GitHubStats />
        </Suspense>
        <Achievements />
        <Certifications />
        <Contact />
      </main>
    </div>
  );
};

export default App;
