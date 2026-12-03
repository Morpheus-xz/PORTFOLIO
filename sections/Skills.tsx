import React from 'react';
import MagicBento from '../components/MagicBento';
import SectionHeader from '../components/ui/SectionHeader';
import { BRANDS, type BrandName } from '../lib/brands';
import './Skills.css';

interface BentoCardDef {
  id: string;
  label: string;
  title: string;
  description: string;
  skills: BrandName[];
}

const CARDS: BentoCardDef[] = [
  { id: 'lang', label: 'Languages', title: 'Languages', description: 'Daily drivers for ML, backend services and problem solving.', skills: ['Python', 'Java', 'SQL', 'TypeScript'] },
  { id: 'ai', label: 'AI / ML', title: 'AI & Machine Learning', description: 'Classical models through deep learning, CNNs and transformer-based tooling.', skills: ['PyTorch', 'scikit-learn', 'Hugging Face'] },
  { id: 'data', label: 'Data', title: 'Data Science', description: 'Cleaning, exploring and shaping data into reliable features.', skills: ['pandas', 'NumPy', 'Jupyter'] },
  { id: 'back', label: 'Backend', title: 'Backend & APIs', description: 'Fast, typed services that put models into production.', skills: ['FastAPI', 'REST APIs', 'Streamlit'] },
  { id: 'front', label: 'Frontend', title: 'Frontend', description: 'Interfaces that make AI systems usable — including this site.', skills: ['React', 'JavaScript', 'Tailwind CSS', 'GSAP', 'Vite'] },
  { id: 'cloud', label: 'Cloud & Data stores', title: 'Cloud & Databases', description: 'AWS-certified (Data Engineer – Associate, Cloud Practitioner) with relational data on Postgres.', skills: ['AWS', 'PostgreSQL', 'Supabase', 'Git', 'GitHub'] },
];

const PLATFORMS: BrandName[] = ['LeetCode', 'Codeforces', 'CodeChef'];

const SkillRow: React.FC<{ skills: BrandName[]; large?: boolean; label: string }> = ({ skills, large, label }) => (
  <ul className={`bento-skills ${large ? 'bento-skills--large' : ''}`} aria-label={label}>
    {skills.map((name) => {
      const { icon: Icon, color } = BRANDS[name];
      return (
        <li key={name} style={{ '--brand': color } as React.CSSProperties}>
          <Icon aria-hidden="true" className="bento-logo" data-depth="" style={{ color }} />
          <span>{name}</span>
        </li>
      );
    })}
  </ul>
);

function card(c: BentoCardDef) {
  return {
    key: c.id,
    className: `bento-${c.id}`,
    content: (
      <div className="bento-body" data-depth-host="">
        <div className="magic-bento-card__header">
          <span className="bento-label">{c.label}</span>
        </div>
        <div className="magic-bento-card__content">
          <h3 className="magic-bento-card__title">{c.title}</h3>
          <p className="magic-bento-card__description">{c.description}</p>
          <SkillRow skills={c.skills} label={`${c.title} tools`} />
        </div>
      </div>
    ),
  };
}

const Skills: React.FC = () => {
  const cards = [
    ...CARDS.slice(0, 2).map(card),
    {
      key: 'dsacp',
      className: 'bento-dsacp bento-featured',
      content: (
        <div className="bento-body" data-depth-host="">
          <div className="magic-bento-card__header">
            <span className="bento-label">Core strength</span>
          </div>
          <div className="magic-bento-card__content">
            <h3 className="magic-bento-card__title">DSA &amp; Competitive Programming</h3>
            <dl className="bento-pillars">
              <div>
                <dt>Data Structures &amp; Algorithms</dt>
                <dd>Choosing the right structure and the right complexity for the problem — the foundation under everything else.</dd>
              </div>
              <div>
                <dt>Competitive Programming</dt>
                <dd>Timed contests that sharpen speed, accuracy and edge-case thinking under pressure.</dd>
              </div>
            </dl>
            <p className="bento-platforms-label">Competing on</p>
            <SkillRow skills={PLATFORMS} large label="Competitive programming platforms" />
          </div>
        </div>
      ),
    },
    ...CARDS.slice(2).map(card),
  ];

  return (
    <section id="skills" aria-labelledby="skills-title" className="section">
      <div className="section-inner">
        <SectionHeader
          id="skills-title"
          index="02"
          eyebrow="Skills"
          title="Tech"
          accent="Stack"
          ghost="Skills"
          description="Languages, frameworks and technologies I work with across artificial intelligence, software engineering and data science."
        />

        <div data-reveal>
          <MagicBento
            cards={cards}
            className="tech-bento"
            textAutoHide={true}
            enableStars={true}
            enableSpotlight={true}
            enableBorderGlow={true}
            enableTilt={true}
            enableMagnetism={true}
            clickEffect={true}
            spotlightRadius={300}
            particleCount={12}
            glowColor="132, 0, 255"
          />
        </div>
      </div>
    </section>
  );
};

export default Skills;
