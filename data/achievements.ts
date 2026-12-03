export interface Achievement {
  title: string;
  org: string;
  category: string;
  description: string;
  /**
   * Photo for the block. Replace the file in public/achievements/ (keep the name), ideally a
   * 1200×800 (3:2) WebP under ~150 KB. The shipped files are neutral placeholders.
   */
  image: string;
  imageAlt: string;
  /** Leave empty to render as plain text; add a URL later to make the title a link. */
  link?: string;
}

// Rendered along the path in this order: oldest first, newest last.
export const achievements: Achievement[] = [
  {
    title: 'Best Coder — Outstanding Performance in Data Structures & Algorithms',
    org: 'KIET Group of Institutions · Dept. of CSE-AI / AI&ML',
    category: 'Recognition',
    description: 'Recognised by the department as Best Coder for outstanding performance in data structures and algorithms.',
    image: '/achievements/best-coder.webp',
    imageAlt: 'Best Coder award for data structures and algorithms at KIET',
    link: '',
  },
  {
    title: 'Runner-Up — Build with Framework',
    org: 'Harcourt Butler Technical University (HBTU), Kanpur',
    category: 'Hackathon',
    description: 'Finished runner-up at Build with Framework, designing, building and pitching a working product under hackathon time pressure.',
    image: '/achievements/build-with-framework.webp',
    imageAlt: 'Runner-up at the Build with Framework hackathon, HBTU Kanpur',
    link: '',
  },
  {
    title: 'McKinsey.org Forward Learning Program',
    org: 'McKinsey.org',
    category: 'Program',
    description: 'Selected for and completed the Forward Learning Program, building structured problem-solving, communication and digital skills.',
    image: '/achievements/mckinsey-forward.webp',
    imageAlt: 'McKinsey.org Forward Learning Program completion',
    link: '',
  },
  {
    title: 'Google PromptWars — Rank 60 Nationally',
    org: 'Google · 35,000+ developers across India',
    category: 'Competition',
    description: 'Ranked 60th out of 35,000+ developers across the nation in Google PromptWars, building with generative AI and prompt engineering.',
    image: '/achievements/promptwars-60.webp',
    imageAlt: 'Google PromptWars national rank 60',
    link: '',
  },
  {
    title: 'Google PromptWars — Rank 25 Nationally',
    org: 'Google · 40,000+ developers across India',
    category: 'Competition',
    description: 'Ranked 25th out of 40,000+ developers across the nation in Google PromptWars.',
    image: '/achievements/promptwars-25.webp',
    imageAlt: 'Google PromptWars national rank 25',
    link: '',
  },
];
