import React from 'react';
import type { IconType } from 'react-icons';
import {
  SiCodechef,
  SiCodeforces,
  SiFastapi,
  SiGit,
  SiGithub,
  SiGreensock,
  SiHuggingface,
  SiJavascript,
  SiJupyter,
  SiLeetcode,
  SiNumpy,
  SiPandas,
  SiPostgresql,
  SiPython,
  SiPytorch,
  SiReact,
  SiScikitlearn,
  SiStreamlit,
  SiSupabase,
  SiTailwindcss,
  SiTypescript,
  SiVite,
} from 'react-icons/si';
import { FaAws, FaJava } from 'react-icons/fa';
import { TbApi, TbBinaryTree, TbSql } from 'react-icons/tb';

/**
 * Official brand colours (Simple Icons / brand guidelines). Where the primary brand colour is
 * near-black and would vanish on this background, the brand's own secondary logo colour is used
 * (`onDark`), noted per entry.
 */
export interface Brand {
  icon: IconType;
  color: string;
}

export const BRANDS = {
  Python: { icon: SiPython, color: '#3776AB' },
  Java: { icon: FaJava, color: '#ED8B00' },
  SQL: { icon: TbSql, color: '#4FC3F7' },
  TypeScript: { icon: SiTypescript, color: '#3178C6' },
  JavaScript: { icon: SiJavascript, color: '#F7DF1E' },
  PyTorch: { icon: SiPytorch, color: '#EE4C2C' },
  'scikit-learn': { icon: SiScikitlearn, color: '#F7931E' },
  'Hugging Face': { icon: SiHuggingface, color: '#FFD21E' },
  CodeBERT: { icon: SiHuggingface, color: '#FFD21E' },
  // pandas primary is #150458 (navy); its logo's magenta accent reads on black
  pandas: { icon: SiPandas, color: '#E70488' },
  // NumPy primary is #013243; the logo's light blue is used on dark
  NumPy: { icon: SiNumpy, color: '#4DABCF' },
  Jupyter: { icon: SiJupyter, color: '#F37626' },
  Streamlit: { icon: SiStreamlit, color: '#FF4B4B' },
  FastAPI: { icon: SiFastapi, color: '#009688' },
  'REST APIs': { icon: TbApi, color: '#03B3C3' },
  React: { icon: SiReact, color: '#61DAFB' },
  'Tailwind CSS': { icon: SiTailwindcss, color: '#06B6D4' },
  GSAP: { icon: SiGreensock, color: '#88CE02' },
  Vite: { icon: SiVite, color: '#646CFF' },
  AWS: { icon: FaAws, color: '#FF9900' },
  PostgreSQL: { icon: SiPostgresql, color: '#4169E1' },
  Supabase: { icon: SiSupabase, color: '#3FCF8E' },
  Git: { icon: SiGit, color: '#F05032' },
  // GitHub's mark is black (#181717); its official dark-mode mark is white
  GitHub: { icon: SiGithub, color: '#FFFFFF' },
  LeetCode: { icon: SiLeetcode, color: '#FFA116' },
  Codeforces: { icon: SiCodeforces, color: '#1F8ACB' },
  // CodeChef's brown (#5B4638) is lifted toward its logo's light tan for contrast on black
  CodeChef: { icon: SiCodechef, color: '#B98A62' },
  AST: { icon: TbBinaryTree, color: '#B19EEF' },
} satisfies Record<string, Brand>;

export type BrandName = keyof typeof BRANDS;

/** Logo + plain label. `depth` lets the logo float above the card plane when its host tracks the pointer. */
export const BrandLabel: React.FC<{ name: BrandName; depth?: boolean; className?: string }> = ({ name, depth, className }) => {
  const { icon: Icon, color } = BRANDS[name];
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ''}`}>
      <Icon aria-hidden="true" style={{ color }} className="brand-logo" {...(depth ? { 'data-depth': '' } : {})} />
      <span>{name}</span>
    </span>
  );
};
