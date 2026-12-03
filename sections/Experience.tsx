import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { gsap } from 'gsap';
import { Briefcase, CalendarDays, MapPin, ArrowUpRight, ScrollText, X, ImageOff } from 'lucide-react';
import SectionHeader from '../components/ui/SectionHeader';
import { prefersReducedMotion } from '../lib/motion';

type Segment = { t: string; b?: boolean };

interface ExperienceItem {
  role: string;
  company: string;
  type: string;
  location: string;
  date: string;
  summary: string;
  highlights: Segment[][];
  tech: string[];
  certificate: string;
  link: string;
}

const experiences: ExperienceItem[] = [
  {
    role: 'AI Intern',
    company: 'We Intern',
    type: 'Internship',
    location: '',
    date: 'Feb 2026 — Apr 2026',
    summary:
      'Built and optimized ML preprocessing pipelines, designed data transformation workflows, and collaborated with engineers to test and improve AI system components in production-facing environments.',
    highlights: [
      [
        { t: 'Built and optimized ' },
        { t: 'machine learning preprocessing pipelines', b: true },
        { t: ' on structured datasets, applying feature engineering, EDA, and data cleaning to improve model readiness and data quality insights.' },
      ],
      [
        { t: 'Designed and evaluated ' },
        { t: 'data transformation workflows', b: true },
        { t: ' that directly influenced downstream model performance and training decisions.' },
      ],
      [
        { t: 'Collaborated with engineers to ' },
        { t: 'test and iterate AI system components', b: true },
        { t: ', translating analytical findings into actionable technical improvements.' },
      ],
      [
        { t: 'Improved ' },
        { t: 'model reliability in production-facing systems', b: true },
        { t: ' by identifying data inconsistencies and refining preprocessing strategies.' },
      ],
    ],
    tech: ['Python', 'Pandas', 'NumPy', 'Scikit-learn', 'Feature Engineering', 'EDA'],
    certificate: '/intern-certificate.jpg',
    link: '',
  },
];

const Highlight: React.FC<{ segments: Segment[] }> = ({ segments }) => (
  <>
    {segments.map((s, i) =>
      s.b ? (
        <strong key={i} className="font-medium text-white">
          {s.t}
        </strong>
      ) : (
        <React.Fragment key={i}>{s.t}</React.Fragment>
      ),
    )}
  </>
);

const CertificateModal: React.FC<{ item: ExperienceItem; onClose: () => void }> = ({ item, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const lenis = (window as any).lenis;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[400] flex items-center justify-center p-4 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exp-modal-title"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" aria-hidden="true" />
      <div
        data-lenis-prevent
        className="relative z-10 w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-2xl border border-white/12 bg-[#0a0a0f] shadow-[0_0_60px_rgba(177,158,239,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 p-6 md:p-8 pb-4">
          <div>
            <p className="eyebrow mb-2 !tracking-[0.2em]">
              {item.company} · {item.date}
            </p>
            <h3 id="exp-modal-title" className="font-syncopate text-xl md:text-2xl font-bold uppercase tracking-tight text-white">
              {item.role} certificate
            </h3>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close certificate"
          >
            <X size={22} strokeWidth={1.6} />
          </button>
        </div>
        <div className="px-6 md:px-8 pb-8">
          <div className="flex min-h-[16rem] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#12121a]">
            {failed ? (
              <div className="flex flex-col items-center gap-3 py-16 text-white/40">
                <ImageOff size={44} strokeWidth={1} aria-hidden="true" />
                <span className="text-xs uppercase tracking-widest">Certificate coming soon</span>
              </div>
            ) : (
              <img
                src={item.certificate}
                alt={`${item.role} internship certificate from ${item.company}`}
                className="h-auto w-full object-contain"
                onError={() => setFailed(true)}
              />
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

const Experience: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const [certificateFor, setCertificateFor] = useState<number | null>(null);
  const closeModal = React.useCallback(() => setCertificateFor(null), []);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.exp-rail-fill',
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.exp-list', start: 'top 75%', end: 'bottom 60%', scrub: 0.6 },
        },
      );
    }, sectionRef);
    return () => ctx.revert();
  }, []);

  return (
    <section id="experience" ref={sectionRef} aria-labelledby="experience-title" className="section">
      <div className="section-inner">
        <SectionHeader
          id="experience-title"
          index="03"
          eyebrow="Experience"
          title="Where I've"
          accent="Worked"
          description="My professional experience across artificial intelligence, machine learning and software development."
        />

        <ol className="exp-list relative">
          <span aria-hidden="true" className="absolute left-[11px] top-3 bottom-3 w-px bg-white/10" />
          <span
            aria-hidden="true"
            className="exp-rail-fill absolute left-[11px] top-3 bottom-3 w-px origin-top bg-gradient-to-b from-violet via-cyan to-violet/0"
          />

          {experiences.map((exp, i) => (
            <li key={`${exp.company}-${exp.role}`} className="relative pl-12 md:pl-16 pb-4">
              <span aria-hidden="true" className="absolute left-0 top-7 flex h-[23px] w-[23px] items-center justify-center rounded-full border border-violet/50 bg-black">
                <span className="h-2 w-2 rounded-full bg-gradient-to-br from-violet to-cyan" />
              </span>

              <article data-reveal={i % 2 === 0 ? "left" : "right"} data-spotlight className="card overflow-hidden p-6 md:p-9">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.24em] text-cyan/80">
                      <Briefcase size={14} strokeWidth={1.6} aria-hidden="true" />
                      {exp.type}
                    </p>
                    <h3 className="text-2xl md:text-3xl font-medium leading-snug text-white">{exp.role}</h3>
                    <p className="mt-1 font-syncopate text-sm md:text-base uppercase tracking-tight text-violet">{exp.company}</p>
                  </div>
                  <div className="flex flex-col items-start gap-2 text-sm text-white/60 md:items-end">
                    {exp.date && (
                      <span className="flex items-center gap-2">
                        <CalendarDays size={15} strokeWidth={1.5} className="text-cyan/70" aria-hidden="true" />
                        {exp.date}
                      </span>
                    )}
                    {exp.location && (
                      <span className="flex items-center gap-2">
                        <MapPin size={15} strokeWidth={1.5} className="text-cyan/70" aria-hidden="true" />
                        {exp.location}
                      </span>
                    )}
                  </div>
                </div>

                <p className="mt-6 max-w-3xl text-base font-light leading-relaxed text-white/72">{exp.summary}</p>

                <ul className="mt-6 grid gap-3.5 md:grid-cols-2 md:gap-x-8">
                  {exp.highlights.map((h, hi) => (
                    <li key={hi} className="flex items-start gap-3 text-sm md:text-[0.95rem] font-light leading-relaxed text-white/68">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-violet to-cyan" />
                      <span>
                        <Highlight segments={h} />
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-7 flex flex-wrap items-center justify-between gap-5 border-t border-white/[0.06] pt-6">
                  <ul className="flex flex-wrap gap-2" aria-label="Technologies used">
                    {exp.tech.map((t) => (
                      <li key={t} className="chip">
                        {t}
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-3">
                    {exp.certificate && (
                      <button type="button" onClick={() => setCertificateFor(i)} className="btn-ghost !px-4 !py-2 !text-[11px]">
                        <ScrollText size={15} aria-hidden="true" /> Certificate
                      </button>
                    )}
                    {exp.link && (
                      <a href={exp.link} target="_blank" rel="noopener noreferrer" className="btn-ghost !px-4 !py-2 !text-[11px]">
                        Visit <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>

      {certificateFor !== null && <CertificateModal item={experiences[certificateFor]} onClose={closeModal} />}
    </section>
  );
};

export default Experience;
