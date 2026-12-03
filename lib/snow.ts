/** Scroll-driven phases are deterministic, so scrolling backwards reverses the transition. */
export interface SnowTransition { progress: number }

export function smoothRange(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function heroSnowPhase(progress: number) {
  return {
    gather: smoothRange(.02, .4, progress),
    flow: smoothRange(.25, .95, progress),
    opacity: 1 - smoothRange(.68, 1, progress),
  };
}
