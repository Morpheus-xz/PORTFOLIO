// React Bits — MagicBento (JS-CSS), https://reactbits.dev/components/magic-bento
// Local changes: `cards`/`className` props, effects disabled on touch + reduced motion,
// spotlight listener only active near the grid and throttled to one update per frame.
import { useRef, useEffect, useCallback, useState } from 'react';
import { gsap } from 'gsap';
import { getMotionTier } from '../lib/device';
import './MagicBento.css';

const DEFAULT_PARTICLE_COUNT = 12;
const DEFAULT_SPOTLIGHT_RADIUS = 300;
const DEFAULT_GLOW_COLOR = '132, 0, 255';
const MOBILE_BREAKPOINT = 768;

const cardData = [
  { color: '#120F17', title: 'Analytics', description: 'Track user behavior', label: 'Insights' },
  { color: '#120F17', title: 'Dashboard', description: 'Centralized data view', label: 'Overview' },
  { color: '#120F17', title: 'Collaboration', description: 'Work together seamlessly', label: 'Teamwork' },
  { color: '#120F17', title: 'Automation', description: 'Streamline workflows', label: 'Efficiency' },
  { color: '#120F17', title: 'Integration', description: 'Connect favorite tools', label: 'Connectivity' },
  { color: '#120F17', title: 'Security', description: 'Enterprise-grade protection', label: 'Protection' }
];

const createParticleElement = (x, y, color = DEFAULT_GLOW_COLOR) => {
  const el = document.createElement('div');
  el.className = 'particle';
  el.style.cssText = `
    position: absolute;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: rgba(${color}, 1);
    box-shadow: 0 0 6px rgba(${color}, 0.6);
    pointer-events: none;
    z-index: 100;
    left: ${x}px;
    top: ${y}px;
  `;
  return el;
};

const calculateSpotlightValues = radius => ({
  proximity: radius * 0.5,
  fadeDistance: radius * 0.75
});

const updateCardGlowProperties = (card, mouseX, mouseY, glow, radius, rect = card.getBoundingClientRect()) => {
  const relativeX = ((mouseX - rect.left) / rect.width) * 100;
  const relativeY = ((mouseY - rect.top) / rect.height) * 100;

  card.style.setProperty('--glow-x', `${relativeX}%`);
  card.style.setProperty('--glow-y', `${relativeY}%`);
  card.style.setProperty('--glow-intensity', glow.toString());
  card.style.setProperty('--glow-radius', `${radius}px`);
};

const ParticleCard = ({
  children,
  className = '',
  disableAnimations = false,
  style,
  particleCount = DEFAULT_PARTICLE_COUNT,
  glowColor = DEFAULT_GLOW_COLOR,
  enableTilt = true,
  clickEffect = false,
  enableMagnetism = false
}) => {
  const cardRef = useRef(null);
  const particlesRef = useRef([]);
  const timeoutsRef = useRef([]);
  const isHoveredRef = useRef(false);
  const memoizedParticles = useRef([]);
  const particlesInitialized = useRef(false);
  const magnetismAnimationRef = useRef(null);

  const initializeParticles = useCallback(() => {
    if (particlesInitialized.current || !cardRef.current) return;

    const { width, height } = cardRef.current.getBoundingClientRect();
    memoizedParticles.current = Array.from({ length: particleCount }, () =>
      createParticleElement(Math.random() * width, Math.random() * height, glowColor)
    );
    particlesInitialized.current = true;
  }, [particleCount, glowColor]);

  const clearAllParticles = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];
    magnetismAnimationRef.current?.kill();

    particlesRef.current.forEach(particle => {
      gsap.killTweensOf(particle);
      gsap.to(particle, {
        scale: 0,
        opacity: 0,
        duration: 0.3,
        ease: 'back.in(1.7)',
        onComplete: () => {
          particle.parentNode?.removeChild(particle);
        }
      });
    });
    particlesRef.current = [];
  }, []);

  const animateParticles = useCallback(() => {
    if (!cardRef.current || !isHoveredRef.current) return;

    if (!particlesInitialized.current) {
      initializeParticles();
    }

    memoizedParticles.current.forEach((particle, index) => {
      const timeoutId = setTimeout(() => {
        if (!isHoveredRef.current || !cardRef.current) return;

        const clone = particle.cloneNode(true);
        cardRef.current.appendChild(clone);
        particlesRef.current.push(clone);

        gsap.fromTo(clone, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.7)' });

        gsap.to(clone, {
          x: (Math.random() - 0.5) * 100,
          y: (Math.random() - 0.5) * 100,
          rotation: Math.random() * 360,
          duration: 2 + Math.random() * 2,
          ease: 'none',
          repeat: -1,
          yoyo: true
        });

        gsap.to(clone, {
          opacity: 0.3,
          duration: 1.5,
          ease: 'power2.inOut',
          repeat: -1,
          yoyo: true
        });
      }, index * 100);

      timeoutsRef.current.push(timeoutId);
    });
  }, [initializeParticles]);

  useEffect(() => {
    if (disableAnimations || !cardRef.current) return;

    const element = cardRef.current;
    const moveX = gsap.quickTo(element, 'x', { duration: 0.45, ease: 'power3.out' });
    const moveY = gsap.quickTo(element, 'y', { duration: 0.45, ease: 'power3.out' });
    const tiltX = gsap.quickTo(element, 'rotationX', { duration: 0.45, ease: 'power3.out' });
    const tiltY = gsap.quickTo(element, 'rotationY', { duration: 0.45, ease: 'power3.out' });
    gsap.set(element, { transformPerspective: 1100 });
    let pointerFrame = 0;
    let pointer = null;

    const handleMouseEnter = () => {
      isHoveredRef.current = true;
      animateParticles();

      element.style.willChange = 'transform';
    };

    const handleMouseLeave = () => {
      isHoveredRef.current = false;
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      clearAllParticles();

      if (enableTilt) {
        tiltX(0);
        tiltY(0);
      }

      if (enableMagnetism) {
        moveX(0);
        moveY(0);
      }
      element.style.willChange = '';
    };

    const updatePointer = () => {
      pointerFrame = 0;
      const e = pointer;
      if (!e) return;
      if (!enableTilt && !enableMagnetism) return;

      const rect = element.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      if (enableTilt) {
        // Large tiles tilt less so they don't feel wobbly.
        const strength = rect.width > 480 ? 2 : 3;
        const rotateX = ((y - centerY) / centerY) * -strength;
        const rotateY = ((x - centerX) / centerX) * strength;

        tiltX(rotateX);
        tiltY(rotateY);
      }

      if (enableMagnetism) {
        moveX((x - centerX) * 0.018);
        moveY((y - centerY) * 0.018);
      }
    };
    const handleMouseMove = e => {
      pointer = e;
      if (!pointerFrame) pointerFrame = requestAnimationFrame(updatePointer);
    };

    const handleClick = e => {
      if (!clickEffect) return;

      const rect = element.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const maxDistance = Math.max(
        Math.hypot(x, y),
        Math.hypot(x - rect.width, y),
        Math.hypot(x, y - rect.height),
        Math.hypot(x - rect.width, y - rect.height)
      );

      const ripple = document.createElement('div');
      ripple.style.cssText = `
        position: absolute;
        width: ${maxDistance * 2}px;
        height: ${maxDistance * 2}px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(${glowColor}, 0.4) 0%, rgba(${glowColor}, 0.2) 30%, transparent 70%);
        left: ${x - maxDistance}px;
        top: ${y - maxDistance}px;
        pointer-events: none;
        z-index: 1000;
      `;

      element.appendChild(ripple);

      gsap.fromTo(
        ripple,
        { scale: 0, opacity: 1 },
        {
          scale: 1,
          opacity: 0,
          duration: 0.8,
          ease: 'power2.out',
          onComplete: () => ripple.remove()
        }
      );
    };

    element.addEventListener('mouseenter', handleMouseEnter);
    element.addEventListener('mouseleave', handleMouseLeave);
    element.addEventListener('mousemove', handleMouseMove);
    element.addEventListener('click', handleClick);

    return () => {
      isHoveredRef.current = false;
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      [moveX, moveY, tiltX, tiltY].forEach(move => move.tween.kill());
      element.removeEventListener('mouseenter', handleMouseEnter);
      element.removeEventListener('mouseleave', handleMouseLeave);
      element.removeEventListener('mousemove', handleMouseMove);
      element.removeEventListener('click', handleClick);
      clearAllParticles();
      gsap.set(element, { clearProps: 'transform,willChange' });
    };
  }, [animateParticles, clearAllParticles, disableAnimations, enableTilt, enableMagnetism, clickEffect, glowColor]);

  return (
    <div ref={cardRef} className={`${className} particle-container`} style={{ ...style, position: 'relative', overflow: 'hidden' }}>
      {children}
    </div>
  );
};

const GlobalSpotlight = ({
  gridRef,
  disableAnimations = false,
  enabled = true,
  spotlightRadius = DEFAULT_SPOTLIGHT_RADIUS,
  glowColor = DEFAULT_GLOW_COLOR
}) => {
  const spotlightRef = useRef(null);

  useEffect(() => {
    if (disableAnimations || !gridRef?.current || !enabled) return;

    const grid = gridRef.current;
    const spotlight = document.createElement('div');
    spotlight.className = 'global-spotlight';
    spotlight.style.cssText = `
      position: fixed;
      width: 800px;
      height: 800px;
      border-radius: 50%;
      pointer-events: none;
      background: radial-gradient(circle,
        rgba(${glowColor}, 0.15) 0%,
        rgba(${glowColor}, 0.08) 15%,
        rgba(${glowColor}, 0.04) 25%,
        rgba(${glowColor}, 0.02) 40%,
        rgba(${glowColor}, 0.01) 65%,
        transparent 70%
      );
      z-index: 200;
      opacity: 0;
      transform: translate(-50%, -50%);
      mix-blend-mode: screen;
    `;
    document.body.appendChild(spotlight);
    spotlightRef.current = spotlight;
    gsap.set(spotlight, { xPercent: -50, yPercent: -50 });
    const moveX = gsap.quickTo(spotlight, 'x', { duration: 0.18, ease: 'power3.out' });
    const moveY = gsap.quickTo(spotlight, 'y', { duration: 0.18, ease: 'power3.out' });
    const fade = gsap.quickTo(spotlight, 'opacity', { duration: 0.3, ease: 'power2.out' });

    let frame = 0;
    let lastEvent = null;

    const update = () => {
      frame = 0;
      const e = lastEvent;
      if (!e || !spotlightRef.current) return;

      const rect = grid.getBoundingClientRect();
      const mouseInside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      const cards = grid.querySelectorAll('.magic-bento-card');

      if (!mouseInside) {
        fade(0);
        cards.forEach(card => card.style.setProperty('--glow-intensity', '0'));
        return;
      }

      const { proximity, fadeDistance } = calculateSpotlightValues(spotlightRadius);
      let minDistance = Infinity;

      // Read every card before writing CSS variables, avoiding repeated style/layout flushes.
      const measured = Array.from(cards, card => ({ card, cardRect: card.getBoundingClientRect() }));
      measured.forEach(({ card, cardRect }) => {
        const centerX = cardRect.left + cardRect.width / 2;
        const centerY = cardRect.top + cardRect.height / 2;
        const distance = Math.hypot(e.clientX - centerX, e.clientY - centerY) - Math.max(cardRect.width, cardRect.height) / 2;
        const effectiveDistance = Math.max(0, distance);

        minDistance = Math.min(minDistance, effectiveDistance);

        let glowIntensity = 0;
        if (effectiveDistance <= proximity) {
          glowIntensity = 1;
        } else if (effectiveDistance <= fadeDistance) {
          glowIntensity = (fadeDistance - effectiveDistance) / (fadeDistance - proximity);
        }

        updateCardGlowProperties(card, e.clientX, e.clientY, glowIntensity, spotlightRadius, cardRect);
      });

      moveX(e.clientX);
      moveY(e.clientY);

      const targetOpacity =
        minDistance <= proximity ? 0.8 : minDistance <= fadeDistance ? ((fadeDistance - minDistance) / (fadeDistance - proximity)) * 0.8 : 0;

      fade(targetOpacity);
    };

    const handleMouseMove = e => {
      lastEvent = e;
      if (!frame) frame = requestAnimationFrame(update);
    };

    const handleMouseLeave = () => {
      grid.querySelectorAll('.magic-bento-card').forEach(card => card.style.setProperty('--glow-intensity', '0'));
      fade(0);
    };

    // Only listen while the grid is on (or near) screen.
    let listening = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !listening) {
          document.addEventListener('mousemove', handleMouseMove, { passive: true });
          listening = true;
        } else if (!entry.isIntersecting && listening) {
          document.removeEventListener('mousemove', handleMouseMove);
          listening = false;
          handleMouseLeave();
        }
      },
      { rootMargin: '200px 0px' }
    );
    io.observe(grid);
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      io.disconnect();
      if (frame) cancelAnimationFrame(frame);
      [moveX, moveY, fade].forEach(move => move.tween.kill());
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      spotlightRef.current?.parentNode?.removeChild(spotlightRef.current);
    };
  }, [gridRef, disableAnimations, enabled, spotlightRadius, glowColor]);

  return null;
};

const BentoCardGrid = ({ children, gridRef, className = '' }) => (
  <div className={`card-grid bento-section ${className}`} ref={gridRef}>
    {children}
  </div>
);

// Effects need a real mouse and a capable device: off for touch, small screens, low-end devices and reduced motion.
const useEffectsDisabled = () => {
  const [disabled, setDisabled] = useState(true);

  useEffect(() => {
    const queries = [
      window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`),
      window.matchMedia('(hover: none), (pointer: coarse)'),
      window.matchMedia('(prefers-reduced-motion: reduce)')
    ];
    const check = () => setDisabled(getMotionTier() !== 'full' || queries.some(q => q.matches));
    check();
    queries.forEach(q => q.addEventListener('change', check));
    return () => queries.forEach(q => q.removeEventListener('change', check));
  }, []);

  return disabled;
};

const MagicBento = ({
  cards,
  className = '',
  textAutoHide = true,
  enableStars = true,
  enableSpotlight = true,
  enableBorderGlow = true,
  disableAnimations = false,
  spotlightRadius = DEFAULT_SPOTLIGHT_RADIUS,
  particleCount = DEFAULT_PARTICLE_COUNT,
  enableTilt = false,
  glowColor = DEFAULT_GLOW_COLOR,
  clickEffect = true,
  enableMagnetism = true
}) => {
  const gridRef = useRef(null);
  const effectsDisabled = useEffectsDisabled();
  const shouldDisableAnimations = disableAnimations || effectsDisabled;

  const items =
    cards ??
    cardData.map((card, index) => ({
      key: index,
      style: { backgroundColor: card.color },
      content: (
        <>
          <div className="magic-bento-card__header">
            <div className="magic-bento-card__label">{card.label}</div>
          </div>
          <div className="magic-bento-card__content">
            <h3 className="magic-bento-card__title">{card.title}</h3>
            <p className="magic-bento-card__description">{card.description}</p>
          </div>
        </>
      )
    }));

  return (
    <>
      {enableSpotlight && (
        <GlobalSpotlight
          gridRef={gridRef}
          disableAnimations={shouldDisableAnimations}
          enabled={enableSpotlight}
          spotlightRadius={spotlightRadius}
          glowColor={glowColor}
        />
      )}

      <BentoCardGrid gridRef={gridRef} className={className}>
        {items.map(card => {
          const baseClassName = `magic-bento-card ${textAutoHide ? 'magic-bento-card--text-autohide' : ''} ${
            enableBorderGlow ? 'magic-bento-card--border-glow' : ''
          } ${card.className ?? ''}`;
          const style = { ...card.style, '--glow-color': glowColor };

          if (enableStars) {
            return (
              <ParticleCard
                key={card.key}
                className={baseClassName}
                style={style}
                disableAnimations={shouldDisableAnimations}
                particleCount={particleCount}
                glowColor={glowColor}
                enableTilt={enableTilt}
                clickEffect={clickEffect}
                enableMagnetism={enableMagnetism}
              >
                {card.content}
              </ParticleCard>
            );
          }

          return (
            <div key={card.key} className={baseClassName} style={style}>
              {card.content}
            </div>
          );
        })}
      </BentoCardGrid>
    </>
  );
};

export default MagicBento;
