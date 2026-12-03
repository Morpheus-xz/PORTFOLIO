import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ArrowRight, Download } from 'lucide-react';
import SectionHeader from '../components/ui/SectionHeader';
import { prefersReducedMotion, scrollToTarget } from '../lib/motion';

const About: React.FC = () => {
  const containerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      // Photo drifts slightly slower than the page for a hint of depth.
      gsap.fromTo(
        '.about-photo',
        { yPercent: 3 },
        {
          yPercent: -3,
          ease: 'none',
          scrollTrigger: { trigger: containerRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      );
    }, containerRef);
    return () => ctx.revert();
  }, []);

  return (
    <section id="about" ref={containerRef} aria-labelledby="about-title" className="section">
      <div className="section-inner grid grid-cols-1 items-center gap-12 md:grid-cols-12 md:gap-16">
        <div className="md:col-span-5 flex justify-center md:justify-start" data-reveal="fade">
          <div className="about-photo relative w-full max-w-[320px] md:max-w-[360px]">
            <div
              aria-hidden="true"
              className="absolute -inset-6 rounded-[2.4rem] opacity-80 bg-[radial-gradient(circle_at_30%_20%,rgba(177,158,239,0.26),transparent_65%),radial-gradient(circle_at_75%_80%,rgba(3,179,195,0.18),transparent_70%)]"
            />
            <div className="relative rounded-[1.8rem] border border-white/12 bg-gradient-to-b from-[#141024]/90 to-[#05050a]/95 p-2.5 shadow-[0_24px_72px_rgba(0,0,0,0.62)]">
              <div className="overflow-hidden rounded-[1.45rem] border border-white/10 bg-black aspect-[4/5]">
                <img
                  src="/profile.webp"
                  alt="Portrait of Vedansh Agarwal"
                  width={700}
                  height={1196}
                  className="h-full w-full object-cover object-top transition-transform duration-700 ease-out hover:scale-[1.03]"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-7">
          <SectionHeader id="about-title" index="01" eyebrow="About" title="About" accent="Me" />

          <div className="space-y-5 text-base md:text-lg font-light leading-relaxed text-white/78">
            <p data-reveal>
              I’m Vedansh Agarwal, an AI-focused Computer Science undergraduate passionate about building intelligent
              systems that solve real-world problems. From machine learning pipelines and LLM-powered applications to
              backend APIs and deep learning models, I love creating projects that are both technically strong and
              practically useful.
            </p>
            <p data-reveal>
              I work mainly with Java, Python, FastAPI, React, PyTorch, Scikit-learn, Supabase, and AWS, and I’m
              especially interested in applied AI, data-driven systems, and product-oriented engineering. I’m constantly
              learning, building, and pushing myself to become a better engineer every day.
            </p>
          </div>

          <div data-reveal className="mt-10 flex flex-wrap items-center gap-4">
            <button type="button" data-magnetic onClick={() => scrollToTarget('#contact')} className="btn-primary">
              Get in touch <ArrowRight size={16} aria-hidden="true" />
            </button>
            <a href="/Vedansh_Agarwal_Resume.pdf" download data-magnetic className="btn-ghost">
              Resume <Download size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
