import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface SectionHeaderProps {
  index: string;
  eyebrow: string;
  title: string;
  accent?: string;
  description?: React.ReactNode;
  id?: string;
  align?: 'left' | 'center';
  /** Optional ghost word drifting behind the header instead of the outlined section number. */
  ghost?: string;
}

const words = (text: string) => text.split(/\s+/).filter(Boolean);

const SectionHeader: React.FC<SectionHeaderProps> = ({ index, eyebrow, title, accent, description, id, align = 'left', ghost }) => {
  const centered = align === 'center';
  const headerRef = useRef<HTMLElement>(null);
  const numeralRef = useRef<HTMLSpanElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // The outlined numeral / ghost word travels slower than the copy: a layer of depth between text and background.
      gsap.fromTo(
        numeralRef.current,
        { yPercent: 16 },
        {
          yPercent: -16,
          ease: 'none',
          scrollTrigger: { trigger: headerRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      );

      // Heading flips in word by word (rotateX + rise). The h2 carries an aria-label with the full text.
      const inner = headingRef.current?.querySelectorAll<HTMLElement>('.split-word__inner');
      if (inner?.length) {
        gsap.fromTo(
          inner,
          { yPercent: 35, rotationX: -12, opacity: 0, transformPerspective: 1100, transformOrigin: '50% 100%' },
          {
            yPercent: 0,
            rotationX: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'power3.out',
            stagger: 0.055,
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: headingRef.current, start: 'top 98%', once: true },
          },
        );
      }
    });
    return () => mm.revert();
  }, []);

  const renderWords = (text: string, accentWords = false) =>
    words(text).map((w, i) => (
      <span key={`${w}-${i}`} className="split-word" aria-hidden="true">
        <span className={`split-word__inner${accentWords ? ' text-gradient' : ''}`}>{w}</span>
      </span>
    ));

  return (
    <header ref={headerRef} className={`section-header relative isolate mb-12 md:mb-16 flex flex-col ${centered ? 'items-center text-center' : 'items-start text-left'}`}>
      <span ref={numeralRef} aria-hidden="true" className={`section-numeral${ghost ? ' section-numeral--word' : ''}`}>
        {ghost ?? index}
      </span>
      <p data-reveal className="eyebrow mb-5 flex items-center gap-3">
        <span className="text-white/45">{index}</span>
        <span aria-hidden="true" className="h-px w-8 bg-gradient-to-r from-cyan/80 to-transparent" />
        {eyebrow}
      </p>
      <h2
        ref={headingRef}
        id={id}
        aria-label={[title, accent].filter(Boolean).join(' ')}
        className={`split-heading font-syncopate text-[clamp(2rem,6vw,4.25rem)] font-bold uppercase leading-[1.02] tracking-tighter text-white ${centered ? 'justify-center' : ''}`}
      >
        {renderWords(title)}
        {accent && renderWords(accent, true)}
      </h2>
      {description && (
        <p data-reveal className={`mt-6 max-w-2xl text-base md:text-lg font-light leading-relaxed text-white/68 ${centered ? 'mx-auto' : ''}`}>
          {description}
        </p>
      )}
    </header>
  );
};

export default SectionHeader;
