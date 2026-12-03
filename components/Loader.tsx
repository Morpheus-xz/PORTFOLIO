import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

interface LoaderProps {
  onRevealApp: () => void;
  onComplete: () => void;
}

/**
 * Animates the static #boot-splash markup from index.html in place instead of rendering a copy.
 * Keeping one element for the whole intro means its first paint (before JS) stays the page's LCP.
 */
const Loader: React.FC<LoaderProps> = ({ onRevealApp, onComplete }) => {
  const completionTriggeredRef = useRef(false);

  useEffect(() => {
    const splash = document.getElementById('boot-splash');
    const counter = splash?.querySelector<HTMLElement>('.count');
    if (!splash || !counter) {
      onRevealApp();
      onComplete();
      return;
    }

    const ctx = gsap.context(() => {
      const obj = { value: 0 };
      gsap.to(obj, {
        value: 100,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1.2,
        ease: 'power1.inOut',
        onUpdate: () => {
          counter.textContent = `${Math.floor(obj.value)}%`;
        },
        onComplete: () => {
          if (completionTriggeredRef.current) return;
          completionTriggeredRef.current = true;

          // Start app reveal exactly when loader exit starts.
          onRevealApp();

          const tl = gsap.timeline();
          tl.to(counter, { scale: 0.82, opacity: 0, filter: 'blur(6px)', duration: 0.55, ease: 'power3.inOut' }, 0);
          tl.to(splash, { opacity: 0, duration: 0.55, ease: 'power3.inOut' }, 0.04);
          tl.call(() => {
            splash.remove();
            onComplete();
          });
        },
      });
    });
    return () => ctx.revert();
  }, [onComplete, onRevealApp]);

  return null;
};

export default Loader;
