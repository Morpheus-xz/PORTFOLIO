import React, { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { gsap } from 'gsap';
import { prefersReducedMotion, scrollToTarget } from '../lib/motion';

const NAV_ITEMS = [
  { label: 'Home', id: 'home' },
  { label: 'About', id: 'about' },
  { label: 'Skills', id: 'skills' },
  { label: 'Experience', id: 'experience' },
  { label: 'Projects', id: 'projects' },
  { label: 'Coding', id: 'problem-solving', alsoActiveFor: ['github'] },
  { label: 'Achievements', id: 'achievements' },
  { label: 'Certifications', id: 'certifications' },
  { label: 'Contact', id: 'contact' },
] as const;

const Navbar: React.FC = () => {
  const [active, setActive] = useState('home');
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLUListElement>(null);
  const indicatorRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const list = desktopRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const update = () => {
      const button = list.querySelector<HTMLButtonElement>('[aria-current="true"]');
      if (!button || !list.offsetWidth) return;
      gsap.to(indicator, {
        x: button.offsetLeft, y: button.offsetTop, width: button.offsetWidth, height: button.offsetHeight,
        opacity: 1, duration: prefersReducedMotion() ? 0 : 0.45, ease: 'power3.out', overwrite: true,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => { observer.disconnect(); gsap.killTweensOf(indicator); };
  }, [active]);

  // Scrollspy: the section crossing the middle band of the viewport is "active".
  useEffect(() => {
    const ids = NAV_ITEMS.flatMap((i) => [i.id, ...('alsoActiveFor' in i ? i.alsoActiveFor : [])]);
    const resolve = (id: string) => NAV_ITEMS.find((i) => i.id === id || ('alsoActiveFor' in i && (i.alsoActiveFor as readonly string[]).includes(id)))?.id ?? id;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(resolve(e.target.id));
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    const observed = new Set<Element>();
    const observeAll = () => {
      observed.forEach((el) => { if (!el.isConnected) { io.unobserve(el); observed.delete(el); } });
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el && !observed.has(el)) { io.observe(el); observed.add(el); }
      });
    };
    observeAll();
    // The last section is shorter than the viewport and never reaches the middle band.
    const onScroll = () => {
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 8) setActive(NAV_ITEMS[NAV_ITEMS.length - 1].id);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Observe lazy sections when they actually mount, including replacements for skeletons.
    const observer = new MutationObserver((mutations) => {
      if (mutations.some((m) => [...m.addedNodes, ...m.removedNodes].some((node) => node.nodeType === 1))) observeAll();
    });
    observer.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const lenis = (window as any).lenis;
    lenis?.stop();
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    firstLinkRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'Tab') {
        const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button');
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      menuButtonRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1280px)');
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  const go = (id: string) => {
    if (open) {
      (window as any).lenis?.start();
      setOpen(false);
    }
    if (id === 'home') return scrollToTarget(0);
    const item = NAV_ITEMS.find((i) => i.id === id);
    const fallbacks = item && 'alsoActiveFor' in item ? item.alsoActiveFor : [];
    const target = [id, ...fallbacks].find((candidate) => document.getElementById(candidate));
    if (target) scrollToTarget(`#${target}`);
  };

  return (
    <>
      <nav aria-label="Primary" className="fixed inset-x-0 top-4 md:top-6 z-[100] flex justify-center px-4 pointer-events-none">
        {/* Desktop */}
        <ul ref={desktopRef} className="nav-shell glass relative pointer-events-auto hidden xl:flex items-center gap-1 rounded-full px-2 py-1.5">
          <li ref={indicatorRef} aria-hidden="true" className="nav-indicator" />
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => go(item.id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`relative rounded-full px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors duration-300 cursor-pointer ${
                    isActive ? 'text-white' : 'text-white/55 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Compact (tablet + mobile) */}
        <div className="glass pointer-events-auto flex xl:hidden w-full max-w-md items-center justify-between rounded-full pl-5 pr-1.5 py-1.5">
          <button
            type="button"
            onClick={() => go('home')}
            className="font-syncopate text-xs font-bold tracking-[0.2em] text-white cursor-pointer"
          >
            VEDANSH
          </button>
          <span className="text-[11px] uppercase tracking-[0.2em] text-white/55" aria-live="polite">
            {NAV_ITEMS.find((i) => i.id === active)?.label}
          </span>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label="Open navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Menu size={20} />
          </button>
        </div>
      </nav>

      {open && (
        <div
          ref={dialogRef}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          className="fixed inset-0 z-[250] flex flex-col bg-black/92 backdrop-blur-xl xl:hidden"
          style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <div className="flex justify-end px-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X size={22} />
            </button>
          </div>
          <ul data-lenis-prevent className="mobile-nav-links flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-8 py-4">
            {NAV_ITEMS.map((item, i) => (
              <li key={item.id}>
                <button
                  ref={i === 0 ? firstLinkRef : undefined}
                  type="button"
                  onClick={() => go(item.id)}
                  className={`flex w-full items-baseline gap-4 py-2.5 text-left font-syncopate text-2xl sm:text-3xl font-bold uppercase tracking-tight cursor-pointer transition-colors ${
                    active === item.id ? 'text-white' : 'text-white/45 hover:text-white'
                  }`}
                >
                  <span className="font-mono text-xs text-cyan/80">{String(i + 1).padStart(2, '0')}</span>
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
};

export default Navbar;
