/**
 * Motion tiers shared by every effect:
 *  - reduced: prefers-reduced-motion → flat, static layout
 *  - basic:   touch / small screens / low-end / data saver → scroll-based 3D at reduced depth, no pointer tilt, no WebGL
 *  - full:    desktop with a fine pointer → everything
 */
export type MotionTier = 'reduced' | 'basic' | 'full';

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
  getBattery?: () => Promise<{ charging: boolean; level: number }>;
};

let cached: MotionTier | null = null;

export function getMotionTier(): MotionTier {
  if (cached) return cached;
  if (typeof window === 'undefined') return 'reduced';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return (cached = 'reduced');

  const nav = navigator as NavigatorWithHints;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const lowEnd = (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4;
  const small = window.innerWidth < 768;
  cached = !finePointer || small || lowEnd || nav.connection?.saveData ? 'basic' : 'full';
  return cached;
}

/** 1 on desktop, 0.5 on basic devices, 0 when motion is reduced. Multiply angles/offsets by this. */
export const depthScale = () => ({ full: 1, basic: 0.5, reduced: 0 })[getMotionTier()];

/** WebGL background only on full-tier devices that aren't running low on battery. */
export async function allowsWebGLScene(): Promise<boolean> {
  if (getMotionTier() !== 'full') return false;
  try {
    const battery = await (navigator as NavigatorWithHints).getBattery?.();
    if (battery && !battery.charging && battery.level < 0.2) return false;
  } catch {
    /* Battery API unavailable (Safari/Firefox) */
  }
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
}
