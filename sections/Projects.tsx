import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import SectionHeader from '../components/ui/SectionHeader';
import { BRANDS, type BrandName } from '../lib/brands';
import './Projects.css';

const projects = [
  {
    title: 'SENTINEL.AI',
    description:
      'Privacy-first code security analysis that runs locally — AST taint tracking plus CodeBERT flag command injection, unsafe execution and hardcoded secrets without your code leaving the machine.',
    techStack: ['Python', 'FastAPI', 'React', 'AST', 'CodeBERT'],
    link: 'https://sentinelai-peach.vercel.app/',
    image: '/sentinel.webp',
  },
  {
    title: 'ONTRACK',
    description:
      'AI career intelligence platform that maps your skills to suitable career paths and generates structured learning roadmaps with LLM-driven reasoning.',
    techStack: ['Python', 'FastAPI', 'React', 'Supabase', 'PostgreSQL'],
    link: 'https://ontrack-mu-ten.vercel.app',
    image: '/ontrack.webp',
  },
  {
    title: 'AEROSTORM',
    description:
      'Deep learning on infrared satellite imagery to assess cyclone intensity and danger level, using a multi-task CNN with pseudo-labelling for scarce data.',
    techStack: ['Python', 'PyTorch', 'NumPy', 'Scikit-learn', 'Streamlit'],
    link: 'https://aerostorm.streamlit.app',
    image: '/aerostorm.webp',
  },
];

const brandFor = (name: string) => {
  const key = (Object.keys(BRANDS) as BrandName[]).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? BRANDS[key] : null;
};

const Projects: React.FC = () => (
  <section id="projects" aria-labelledby="projects-title" className="section">
    <div className="section-inner">
      <SectionHeader
        id="projects-title"
        index="04"
        eyebrow="Selected Work"
        title="My"
        accent="Projects"
        ghost="Work"
        description="Production-minded systems shaped around applied AI, strong backend foundations, and real-world usability."
      />

      {/* Static grid: every project visible at once, no carousel. */}
      <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((project, i) => (
          <li key={project.title} data-reveal className="h-full">
            <article data-tilt="5" data-spotlight className="card project-card group">
              <div className="project-media">
                <img
                  src={project.image}
                  alt={`${project.title} interface preview`}
                  width={1200}
                  height={649}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              </div>
              <div className="flex flex-1 flex-col p-6 md:p-7">
                <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-cyan/85">Project {String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-3 font-syncopate text-xl md:text-2xl font-bold uppercase tracking-tight text-white">{project.title}</h3>
                <p className="mt-4 flex-1 text-sm md:text-[0.95rem] font-light leading-relaxed text-white/72">{project.description}</p>
                <ul className="tag-list mt-6" aria-label="Tech stack">
                  {project.techStack.map((tech) => {
                    const brand = brandFor(tech);
                    const Icon = brand?.icon;
                    return (
                      <li key={tech}>
                        {Icon && <Icon aria-hidden="true" style={{ color: brand.color }} />}
                        {tech}
                      </li>
                    );
                  })}
                </ul>
                <a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-magnetic="0.2"
                  className="btn-ghost mt-7 w-fit !px-5 !py-2.5 group-hover:border-violet/60 group-hover:text-white"
                >
                  View project <span className="sr-only">{project.title} (opens in a new tab)</span>
                  <ArrowUpRight size={15} strokeWidth={2.5} aria-hidden="true" />
                </a>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default Projects;
