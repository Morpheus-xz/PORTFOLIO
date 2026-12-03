import { gsap } from 'gsap';
import { depthScale, getMotionTier } from './device';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const hasFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const EASE_IN_OUT = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function scrollToTarget(target: string | number) {
  const element = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : null;
  if (typeof target === 'string' && !element) return;
  const top = element ? element.getBoundingClientRect().top + window.scrollY - 96 : target as number;
  const lenis = (window as any).lenis;
  if (lenis && !prefersReducedMotion()) {
    // A new click simply retargets the glide, so rapid clicks never feel stuck.
    const distance = Math.abs(top - window.scrollY);
    lenis.scrollTo(top, { duration: Math.min(1.8, Math.max(0.65, distance / 4200)), easing: EASE_IN_OUT, force: true });
    return;
  }
  const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
  window.scrollTo({ top, behavior });
}

/**
 * Scroll entrances for every [data-reveal] element: content rises out of depth (rotateX + translateZ)
 * and settles flat. IntersectionObserver-driven so lazily mounted content never stays hidden.
 * Transforms are cleared afterwards so text renders crisp and hover effects own the transform again.
 *  - data-reveal="fade"         → opacity only
 *  - data-reveal="left"/"right" → slides in from that side, turning toward the reader
 * Elements entering together are batched into one staggered wave.
 */
export function initReveals(root: HTMLElement) {
  if (getMotionTier() === 'reduced') return () => {};
  const k = depthScale();

  const prime = (el: HTMLElement) => {
    const kind = el.dataset.reveal;
    if (kind === 'fade') return;
    if (kind === 'left' || kind === 'right') {
      const side = kind === 'left' ? -1 : 1;
      gsap.set(el, {
        transformPerspective: 1100,
        transformOrigin: side < 0 ? '0% 50%' : '100% 50%',
        x: side * 24 * k,
        z: -32 * k,
        rotationY: side * -4 * k,
      });
      return;
    }
    gsap.set(el, { transformPerspective: 1100, transformOrigin: '50% 100%', rotationX: 3 * k, y: 22 * k, z: -20 * k });
  };

  const io = new IntersectionObserver(
    (entries) => {
      const entering = entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target as HTMLElement)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

      entering.forEach((el, i) => {
        io.unobserve(el);
        gsap.to(el, {
          opacity: 1,
          x: 0,
          y: 0,
          z: 0,
          rotationX: 0,
          rotationY: 0,
          duration: 0.72,
          delay: Math.min(i * 0.045, 0.18),
          ease: 'power3.out',
          onStart: () => {
            el.style.willChange = 'transform, opacity';
          },
          onComplete: () => {
            el.removeAttribute('data-reveal');
            gsap.set(el, { clearProps: 'opacity,transform,transformPerspective,transformOrigin,willChange' });
          },
        });
      });
    },
    { rootMargin: '0px 0px 5% 0px', threshold: 0 },
  );

  const observed = new WeakSet<Element>();
  const observe = (el: Element) => {
    if (observed.has(el)) return;
    observed.add(el);
    prime(el as HTMLElement);
    io.observe(el);
  };
  const observeWithin = (node: ParentNode) => {
    if (node instanceof HTMLElement && node.hasAttribute('data-reveal')) observe(node);
    node.querySelectorAll?.('[data-reveal]').forEach(observe);
  };

  observeWithin(root);
  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) m.addedNodes.forEach((n) => n.nodeType === 1 && observeWithin(n as HTMLElement));
  });
  mo.observe(root, { childList: true, subtree: true });

  return () => {
    io.disconnect();
    mo.disconnect();
  };
}

/**
 * One delegated pointer system for the whole page, processed on gsap.ticker (no extra rAF loops):
 *  - [data-spotlight]     --mx/--my for the CSS glare/highlight
 *  - [data-magnetic]      element drifts toward the cursor (value = strength)
 *  - [data-tilt]          card tilts toward the cursor (value = max degrees, capped at 6); only the hovered card moves
 *  - cursor               desktop dot + soft ring that trails it and grows over interactive elements
 *  - [data-depth-host]    exposes --px/--py (-1..1) so [data-depth] children can parallax without tweens
 * Tilt/depth hosts also get --px/--py. Desktop (full tier) only; touch devices get scroll-based depth instead.
 * Elements still waiting for their reveal are skipped so the two never fight over `transform`.
 */
export function initPointerEffects() {
  const tier = getMotionTier();
  if (tier === 'reduced' || !hasFinePointer()) return () => {};
  const motion = tier === 'full';

  let dirty = false;
  let lastEvent: PointerEvent | null = null;
  let magnet: HTMLElement | null = null;
  let tiltHost: HTMLElement | null = null;
  let depthHost: HTMLElement | null = null;

  const magnetMovers = new WeakMap<HTMLElement, { x: gsap.QuickToFunc; y: gsap.QuickToFunc }>();
  const tilters = new WeakMap<HTMLElement, { rx: gsap.QuickToFunc; ry: gsap.QuickToFunc }>();

  const setVars = (el: HTMLElement, px: number, py: number) => {
    el.style.setProperty('--px', px.toFixed(3));
    el.style.setProperty('--py', py.toFixed(3));
  };

  const releaseMagnet = () => {
    if (!magnet) return;
    const m = magnetMovers.get(magnet);
    m?.x(0);
    m?.y(0);
    magnet = null;
  };

  const releaseTilt = () => {
    if (!tiltHost) return;
    const host = tiltHost;
    const t = tilters.get(host);
    t?.rx(0);
    t?.ry(0);
    setVars(host, 0, 0);
    host.classList.remove('is-tilting');
    gsap.delayedCall(0.6, () => {
      if (tiltHost !== host) host.style.willChange = '';
    });
    tiltHost = null;
  };

  const releaseDepth = () => {
    if (!depthHost) return;
    setVars(depthHost, 0, 0);
    depthHost = null;
  };

  // Elements mid-entrance (reveal or custom [data-entering]) own their transform until they settle.
  const settled = (el: HTMLElement) => !el.closest('[data-reveal],[data-entering]');

  const process = () => {
    if (!dirty || !lastEvent) return;
    dirty = false;
    const e = lastEvent;
    // Hit-test instead of e.target so scrolling under a still cursor updates hover state too.
    const target = document.elementFromPoint(e.clientX, e.clientY);

    const spot = target?.closest?.('[data-spotlight]') as HTMLElement | null;
    if (spot) {
      const r = spot.getBoundingClientRect();
      spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
      spot.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
    if (!motion) return;

    // Magnetic buttons
    const mag = target?.closest?.('[data-magnetic]') as HTMLElement | null;
    if (mag !== magnet) releaseMagnet();
    if (mag && settled(mag)) {
      magnet = mag;
      let m = magnetMovers.get(mag);
      if (!m) {
        m = { x: gsap.quickTo(mag, 'x', { duration: 0.45, ease: 'power3.out' }), y: gsap.quickTo(mag, 'y', { duration: 0.45, ease: 'power3.out' }) };
        magnetMovers.set(mag, m);
      }
      const r = mag.getBoundingClientRect();
      const strength = Number(mag.dataset.magnetic) || 0.22;
      m.x((e.clientX - (r.left + r.width / 2)) * strength);
      m.y((e.clientY - (r.top + r.height / 2)) * strength);
    }

    // Tilt cards
    const tilt = target?.closest?.('[data-tilt]') as HTMLElement | null;
    if (tilt !== tiltHost) releaseTilt();
    if (tilt && settled(tilt)) {
      if (tiltHost !== tilt) {
        tiltHost = tilt;
        tilt.style.willChange = 'transform';
        tilt.classList.add('is-tilting');
        gsap.set(tilt, { transformPerspective: 1000 });
      }
      let t = tilters.get(tilt);
      if (!t) {
        t = { rx: gsap.quickTo(tilt, 'rotationX', { duration: 0.5, ease: 'power3.out' }), ry: gsap.quickTo(tilt, 'rotationY', { duration: 0.5, ease: 'power3.out' }) };
        tilters.set(tilt, t);
      }
      const r = tilt.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * 2 - 1;
      const py = ((e.clientY - r.top) / r.height) * 2 - 1;
      const max = Math.min(3, Number(tilt.dataset.tilt) || 3);
      t.rx(-py * max);
      t.ry(px * max);
      setVars(tilt, px, py);
    }

    // Depth-only hosts (cards that tilt themselves, e.g. MagicBento)
    const host = target?.closest?.('[data-depth-host]') as HTMLElement | null;
    if (host !== depthHost) releaseDepth();
    if (host) {
      depthHost = host;
      const r = host.getBoundingClientRect();
      setVars(host, ((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    }
  };

  // Decorative cursor (full tier only). The real cursor is never hidden, so text fields and links behave normally.
  let cursor: { dot: HTMLElement; ring: HTMLElement; dx: gsap.QuickToFunc; dy: gsap.QuickToFunc; rx: gsap.QuickToFunc; ry: gsap.QuickToFunc } | null = null;
  if (motion) {
    const dot = document.createElement('div');
    const ring = document.createElement('div');
    dot.className = 'cursor-dot';
    ring.className = 'cursor-ring';
    dot.setAttribute('aria-hidden', 'true');
    ring.setAttribute('aria-hidden', 'true');
    document.body.append(ring, dot);
    cursor = {
      dot,
      ring,
      dx: gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3.out' }),
      dy: gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3.out' }),
      rx: gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3.out' }),
      ry: gsap.quickTo(ring, 'y', { duration: 0.4, ease: 'power3.out' }),
    };
  }
  const INTERACTIVE = 'a, button, [role="button"], [role="tab"], summary, label';

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') {
      document.documentElement.classList.remove('has-cursor');
      return;
    }
    lastEvent = e;
    dirty = true;
    if (cursor) {
      cursor.dx(e.clientX);
      cursor.dy(e.clientY);
      cursor.rx(e.clientX);
      cursor.ry(e.clientY);
      cursor.ring.classList.toggle('is-active', !!(e.target as Element | null)?.closest?.(INTERACTIVE));
      document.documentElement.classList.add('has-cursor');
    }
  };
  const onDown = () => cursor?.ring.classList.add('is-pressed');
  const onUp = () => cursor?.ring.classList.remove('is-pressed');
  const onLeaveWindow = () => {
    releaseMagnet();
    releaseTilt();
    releaseDepth();
    document.documentElement.classList.remove('has-cursor');
  };

  const onScroll = () => {
    // A stationary cursor should not keep tilting new cards as the page glides underneath it.
    // Release once, then wait for intentional pointer movement before doing another hit test.
    if (!lastEvent) return;
    lastEvent = null;
    dirty = false;
    releaseMagnet();
    releaseTilt();
    releaseDepth();
    cursor?.ring.classList.remove('is-active');
  };

  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeaveWindow);
  gsap.ticker.add(process);
  return () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointerup', onUp);
    window.removeEventListener('scroll', onScroll);
    cursor?.dot.remove();
    cursor?.ring.remove();
    document.documentElement.classList.remove('has-cursor');
    document.documentElement.removeEventListener('pointerleave', onLeaveWindow);
    gsap.ticker.remove(process);
  };
}
