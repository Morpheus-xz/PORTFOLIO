import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { BackgroundSceneHandle, QualityStep, SceneMode } from './BackgroundScene';

gsap.registerPlugin(ScrollTrigger);

type Tier = SceneMode | 'css' | 'static';

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
  getBattery?: () => Promise<{ charging: boolean; level: number }>;
};

/**
 * full      desktop / laptop: Lightfall + Particles
 * light     phones / touch tablets: low-resolution Lightfall plus fewer snow particles
 * css       very low memory or cores, data / battery saver, no WebGL: themed CSS gradient
 * static    prefers-reduced-motion: the same gradient, nothing animates
 */
async function pickTier(): Promise<Tier> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static';
  const nav = navigator as NavigatorWithHints;
  if (nav.connection?.saveData) return 'css';
  const memory = nav.deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (memory <= 2 || cores <= 2) return 'css';
  const modest = memory <= 4 || cores <= 4 || window.innerWidth < 768;
  try {
    const battery = await nav.getBattery?.();
    if (battery && !battery.charging && battery.level <= 0.2) return 'css'; // battery-saver territory
  } catch {
    /* Battery API unavailable (Safari / Firefox) */
  }
  try {
    const probe = document.createElement('canvas');
    const ctx = probe.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!ctx) return 'css';
    ctx.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return 'css';
  }
  const touchOnly = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  return touchOnly || modest ? 'light' : 'full';
}

const SECTION_IDS = ['home', 'about', 'skills', 'experience', 'projects', 'problem-solving', 'github', 'achievements', 'certifications', 'contact'];

/**
 * Fixed, page-wide background (z-index -1). Paints a themed CSS gradient immediately; the single WebGL
 * canvas (components/BackgroundScene) is lazy-loaded after the app is visible and the browser is idle.
 */
const Background: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef(false);
  const reducedRef = useRef(false);
  const sceneRef = useRef<BackgroundSceneHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [mounted, setMounted] = useState(true); // false once we settle on the CSS tier

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedRef.current = mq.matches;
      sceneRef.current?.setActive(shownRef.current && !mq.matches);
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Thin page progress bar, and the background fading in only once the hero scrolls away: the landing
  // page keeps its original look (its own snow scene on black).
  useLayoutEffect(() => {
    if (!enabled) return;
    const hero = document.getElementById('home');
    const progress = gsap.to(progressRef.current, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
    });
    const fade = gsap.fromTo(
      fadeRef.current,
      { opacity: 0 },
      {
        opacity: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: 'bottom 40%',
          scrub: true,
          onUpdate: (self) => {
            shownRef.current = self.progress > 0.01;
            sceneRef.current?.setActive(shownRef.current && !reducedRef.current);
          },
          onRefresh: (self) => {
            shownRef.current = self.progress > 0.01;
            sceneRef.current?.setActive(shownRef.current && !reducedRef.current);
          },
        },
      },
    );
    return () => {
      progress.scrollTrigger?.kill();
      progress.kill();
      fade.scrollTrigger?.kill();
      fade.kill();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let sectionTrigger: ScrollTrigger | null = null;

    // One scrubbed scroll value for the whole page → the section under the viewport's middle → its mood.
    const watchSections = () => {
      let tops: { id: string; top: number }[] = [];
      const measure = () => {
        tops = SECTION_IDS.map((id) => {
          const el = document.getElementById(id);
          return el ? { id, top: el.getBoundingClientRect().top + window.scrollY } : null;
        }).filter(Boolean) as { id: string; top: number }[];
        tops.sort((a, b) => a.top - b.top);
      };
      measure();
      let current = '';
      const update = (scroll: number) => {
        const line = scroll + window.innerHeight * 0.5;
        let id = 'home';
        for (const t of tops) if (t.top <= line) id = t.id;
        if (scroll + window.innerHeight >= document.documentElement.scrollHeight - 4) id = 'contact';
        if (id !== current) {
          current = id;
          sceneRef.current?.setSection(id);
        }
      };
      sectionTrigger = ScrollTrigger.create({
        start: 0,
        end: 'max',
        onRefresh: (self) => {
          measure();
          update(self.scroll());
        },
        onUpdate: (self) => update(self.scroll()),
      });
      update(window.scrollY);
    };

    const start = async () => {
      const tier = await pickTier();
      if (cancelled) return;
      document.documentElement.dataset.bgTier = tier;
      if (tier !== 'full' && tier !== 'light' && tier !== 'particles') {
        setMounted(false);
        return;
      }
      const { createBackgroundScene } = await import('./BackgroundScene');
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      try {
        const handle = createBackgroundScene(canvas, tier, {
          onReady: () => !cancelled && setReady(true),
          onFallback: () => {
            sceneRef.current?.dispose();
            sceneRef.current = null;
            document.documentElement.dataset.bgTier = 'css';
            if (!cancelled) {
              setReady(false);
              setMounted(false);
            }
          },
          onQuality: (q: QualityStep) => {
            document.documentElement.dataset.bgQuality = q;
          },
        });
        sceneRef.current = handle;
        handle.setActive(!reducedRef.current && (shownRef.current || window.scrollY > window.innerHeight * 0.3));
        document.documentElement.dataset.bgQuality = handle.quality();
        watchSections();
      } catch {
        setMounted(false); // WebGL failed: the CSS gradient stays.
      }
    };

    // Never on the critical path: wait for idle after the app is visible.
    if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(() => void start(), { timeout: 2000 });
    else timeoutId = setTimeout(() => void start(), 900);

    return () => {
      cancelled = true;
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      sectionTrigger?.kill();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [enabled]);

  return (
    <>
      <div className="bg-layer" aria-hidden="true">
        <div ref={fadeRef} className="absolute inset-0" style={{ opacity: 0 }}>
          <div className="bg-layer__gradient" />
          {mounted && <canvas ref={canvasRef} className={`bg-layer__canvas ${ready ? 'is-ready' : ''}`} />}
          <div className="bg-layer__shade" />
        </div>
      </div>
      <div ref={progressRef} className="scroll-progress" aria-hidden="true" />
    </>
  );
};

export default Background;
