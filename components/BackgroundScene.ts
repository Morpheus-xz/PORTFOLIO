/**
 * Site-wide WebGL background: React Bits "Lightfall" + "Particles" merged into ONE ogl renderer / ONE canvas.
 *
 * Per frame (driven by gsap.ticker, never its own rAF):
 *   1. Lightfall renders into a low-resolution render target (0.22–0.55× CSS size) at ~30 fps.
 *   2. A blit pass draws that target to the canvas, soft-capped so it never outshines the card surfaces.
 *   3. Particles draw on top in the same frame (clear: false) at DPR 1.
 *
 * Every uniform is written imperatively from a scroll-derived "mood"; nothing here is React state,
 * so no prop change can ever tear the renderer down.
 */
import { Camera, Geometry, Mesh, Program, Renderer, RenderTarget, Triangle } from 'ogl';
import { gsap } from 'gsap';

export type SceneMode = 'full' | 'light' | 'particles';
export type QualityStep = 'high' | 'medium' | 'low' | 'minimal' | 'particles-only';

export interface BackgroundSceneHandle {
  dispose: () => void;
  /** Section id whose mood should be shown (resolved by the caller from the scroll position). */
  setSection: (id: string) => void;
  /** false while the layer is fully faded out (over the hero): skip rendering entirely. */
  setActive: (active: boolean) => void;
  quality: () => QualityStep;
}

// Theme tokens (index.css): --glow #8400ff, --violet #b19eef, --foreground #f5f5f5, --background #000.
const LIGHTFALL_COLORS = ['#3b1580', '#6a3fc9', '#b19eef']; // --glow darkened → --violet
const PARTICLE_COLORS = ['#b19eef', '#d6cbf6', '#f5f5f5']; // --violet → lavender → --foreground
const BACKGROUND = '#000000';

interface Mood {
  lf: number; // Lightfall opacity
  speed: number; // Lightfall uSpeed
  zoom: number; // Lightfall uZoom
  streaks: number; // 1–2
  pAlpha: number; // particle opacity
  pCount: number; // fraction of the particle pool drawn
  pSpeed: number; // particle drift speed
  camZ: number; // camera distance
  rotY: number; // particle group rotation offset
  offY: number; // particle group vertical offset
  wind: number; // gentle lateral drift, different for each section
  swirl: number; // curved snowfall paths
}

const HERO: Mood = { lf: .8, speed: .28, zoom: 2.5, streaks: 2, pAlpha: .65, pCount: .8, pSpeed: .045, camZ: 20, rotY: 0, offY: 0, wind: .12, swirl: .04 };
const MOODS: Record<string, Mood> = {
  home: HERO,
  about: { ...HERO, lf: .85, wind: .12, swirl: .04, rotY: .15 },
  skills: { ...HERO, lf: .8, wind: .4, swirl: .16, pSpeed: .04, rotY: .3 },
  experience: { ...HERO, lf: .75, wind: -.18, swirl: .07, pAlpha: .5, pSpeed: .035, rotY: .45 },
  projects: { ...HERO, lf: .85, wind: -.4, swirl: .2, pSpeed: .04, rotY: .6 },
  'problem-solving': { ...HERO, lf: .9, wind: .06, swirl: .03, pAlpha: .5, pCount: .65, pSpeed: .03, rotY: .75 },
  github: { ...HERO, lf: .9, wind: -.22, swirl: .16, pAlpha: .55, pCount: .7, pSpeed: .033, rotY: .85 },
  achievements: { ...HERO, lf: .95, wind: .18, swirl: .55, pAlpha: .6, pSpeed: .038, rotY: 1 },
  certifications: { ...HERO, lf: .85, wind: .3, swirl: .1, pSpeed: .04, rotY: 1.15 },
  contact: { ...HERO, lf: .8, wind: -.12, swirl: .22, pSpeed: .03, rotY: 1.3 },
};

// Keep sparse Lightfall visible in every section; opaque foreground surfaces block it.
const CAP = 0.28;
// Brightness is independent of streak density, so low density does not disappear.
const LF_OPACITY = 0.58;

const QUALITY: Record<QualityStep, { lfScale: number; maxStreaks: number; particles: number; lf: boolean }> = {
  high: { lfScale: 0.55, maxStreaks: 2, particles: 1, lf: true },
  medium: { lfScale: 0.45, maxStreaks: 2, particles: 1, lf: true },
  low: { lfScale: 0.35, maxStreaks: 1, particles: 0.7, lf: true },
  minimal: { lfScale: 0.22, maxStreaks: 1, particles: 0.5, lf: true },
  'particles-only': { lfScale: 0, maxStreaks: 0, particles: 0.6, lf: false },
};
const STEPS: QualityStep[] = ['high', 'medium', 'low', 'minimal', 'particles-only'];

// ------------------------------------------------------------------ Lightfall (React Bits), adapted

const fullscreenVertex = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

// Same ray-march as React Bits Lightfall, minus mouse / light mode (3 colours, ≤2 streaks).
const lightfallFragment = /* glsl */ `
precision highp float;
uniform vec3  iResolution;
uniform float iTime;
uniform vec3  uColor0;
uniform vec3  uColor1;
uniform vec3  uColor2;
uniform vec3  uBgColor;
uniform float uSpeed;
uniform int   uStreakCount;
uniform float uStreakWidth;
uniform float uStreakLength;
uniform float uGlow;
uniform float uDensity;
uniform float uTwinkle;
uniform float uZoom;
uniform float uBgGlow;
varying vec2 vUv;

vec3 palette(float h) {
  int idx = int(floor(clamp(h, 0.0, 0.999999) * 3.0));
  if (idx <= 0) return uColor0;
  if (idx == 1) return uColor1;
  return uColor2;
}

vec3 tanhv(vec3 x) {
  vec3 e = exp(-2.0 * x);
  return (1.0 - e) / (1.0 + e);
}

vec2 sceneC(vec2 frag, vec2 r) {
  vec2 P = (frag + frag - r) / r.x;
  float z = 0.0;
  float d = 1e3;
  vec4 O = vec4(0.0);
  for (int k = 0; k < 39; k++) {
    if (d <= 1e-4) break;
    O = z * normalize(vec4(P, uZoom, 0.0)) - vec4(0.0, 4.0, 1.0, 0.0) / 4.5;
    d = 1.0 - sqrt(length(O * O));
    z += d;
  }
  return vec2(O.x, atan(O.z, O.y));
}

void main() {
  vec2 C = vUv * iResolution.xy;
  vec2 r = iResolution.xy;
  vec2 uv0 = (C + C - r) / r.x;
  float T = 0.1 * iTime * uSpeed + 9.0;
  float angRings = max(1.0, floor(6.28318530718 * max(uDensity, 0.05) + 0.5));
  vec2 Y = vec2(5e-3, 6.28318530718 / angRings);

  vec2 c0 = sceneC(C, r);
  vec2 cdx = sceneC(C + vec2(1.0, 0.0), r);
  vec2 cdy = sceneC(C + vec2(0.0, 1.0), r);
  vec2 dCx = cdx - c0;
  vec2 dCy = cdy - c0;
  dCx.y -= 6.28318530718 * floor(dCx.y / 6.28318530718 + 0.5);
  dCy.y -= 6.28318530718 * floor(dCy.y / 6.28318530718 + 0.5);
  vec2 fw = abs(dCx) + abs(dCy);
  C = c0;

  vec2 P = vec2(2.0, 1.0) * uv0 - (r / r.x) * vec2(0.0, 1.0);
  vec4 O = vec4(uBgColor * 90.0 * uBgGlow / (1e3 * dot(P, P) + 6.0), 0.0);

  float zr = 5e-4 * uStreakWidth;
  vec2 rr = vec2(max(length(fw), 1e-5));
  float tail = 19.0 / max(uStreakLength, 0.05);

  for (int m = 0; m < 3; m++) {
    if (m >= uStreakCount) break;
    float jf = float(m) + 1.0;
    float ic = fract(sin(dot(vec2(jf, floor(C.x / Y.x + 0.5)), vec2(7.0, 11.0)) * 73.0));
    vec2 Pp = C - (T + T * ic) * vec2(0.0, 1.0);
    Pp -= floor(Pp / Y + 0.5) * Y;
    float h = fract(8663.0 * ic);
    vec3 col = palette(h);
    float weight = mix(1.5, 1.0 + sin(T + 7.0 * h + 4.0), uTwinkle);
    vec2 inner = vec2(length(max(Pp, vec2(-1.0, 0.0))), length(Pp) - zr) - zr;
    vec2 sm = vec2(1.0) - smoothstep(-rr, rr, inner);
    O.rgb += dot(sm, vec2(exp(tail * Pp.y), 3.0)) * col * weight;
    C.x += Y.x / 8.0;
  }

  vec3 colr = sqrt(tanhv(max(O.rgb * uGlow - vec3(0.04, 0.08, 0.02), 0.0)));
  gl_FragColor = vec4(colr, 1.0);
}
`;

// Hue preserved; the brightest channel is soft-capped at the card tone, then scaled by the mood opacity.
const blitFragment = /* glsl */ `
precision mediump float;
uniform sampler2D tLf;
uniform float uIntensity;
uniform float uCap;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tLf, vUv).rgb;
  float m = max(c.r, max(c.g, c.b));
  float capped = uCap * (1.0 - exp(-m / uCap));
  c *= (capped / max(m, 1e-4)) * uIntensity;
  gl_FragColor = vec4(c, 1.0);
}
`;

// ------------------------------------------------------------------ Particles (React Bits), adapted

const particleVertex = /* glsl */ `
attribute vec3 position;
attribute vec4 random;
attribute vec3 color;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform vec2 uBounds;
uniform float uWind;
uniform float uSwirl;
uniform float uFall;
uniform float uBaseSize;
uniform float uSizeRandomness;
varying vec4 vRandom;
varying vec3 vColor;
void main() {
  vRandom = random;
  vColor = color;
  float t = uTime;
  vec3 pos = position;
  pos.x *= uBounds.x * .65;
  pos.y = (fract((position.y + 1.0) * .5 - t * uFall * mix(.025, .045, random.y)) * 2.0 - 1.0) * uBounds.y * .65;
  pos.z *= 2.0;
  pos.x += sin(t * .2 + random.w * 6.283) * uBounds.x * .025;
  pos.x += sin(t * .12 + random.x * 6.283) * uWind * uBounds.x * .12;
  float angle = sin(t * .13 + random.z * 6.283) * uSwirl;
  pos.xy = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * pos.xy;
  vec4 mvPos = viewMatrix * modelMatrix * vec4(pos, 1.0);
  gl_PointSize = clamp((uBaseSize * (1.0 + uSizeRandomness * (random.x - .5))) / max(length(mvPos.xyz), 1.0), 1.0, 4.0);
  gl_Position = projectionMatrix * mvPos;
}
`;

// Patched colour wobble: the original adds 0.2 * sin(uv.yxx + …), a different offset per channel that
// pushes dots toward other hues. Here it is one small scalar, so every dot stays inside the palette.
// highp: uTime is shared with the vertex stage and precisions must match for the program to link.
const particleFragment = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uAlpha;
varying vec4 vRandom;
varying vec3 vColor;
void main() {
  vec2 uv = gl_PointCoord.xy;
  float d = length(uv - vec2(0.5));
  float circle = (1.0 - smoothstep(0.35, 0.5, d)) * 0.8;
  float wobble = 0.05 * sin(uv.y + uTime + vRandom.y * 6.28);
  gl_FragColor = vec4(clamp(vColor * (1.0 + wobble), 0.0, 1.0), circle * uAlpha);
}
`;

const hex = (h: string) => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const damp = (cur: number, target: number, lambda: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

export function createBackgroundScene(
  canvas: HTMLCanvasElement,
  mode: SceneMode,
  { onReady, onFallback, onQuality }: { onReady: () => void; onFallback: () => void; onQuality?: (q: QualityStep) => void },
): BackgroundSceneHandle {
  const pool = mode === 'full' ? 160 : 85;
  const renderer = new Renderer({
    canvas,
    dpr: 1, // Particles at DPR 1; Lightfall uses its own lower-resolution target
    alpha: false,
    depth: false,
    antialias: false,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  });
  const gl = renderer.gl;
  renderer.autoClear = false;
  const [br, bg, bb] = hex(BACKGROUND);
  gl.clearColor(br, bg, bb, 1);

  // Start with headroom for the foreground; the atmospheric layer is deliberately soft.
  let quality: QualityStep = mode === 'particles' ? 'particles-only' : mode === 'light' ? 'minimal' : 'medium';
  let disposed = false;
  let active = true;
  let lost = false;
  let built = false;

  // GL objects (rebuilt after a context restore)
  let triangle: Triangle;
  let lfProgram: Program;
  let lfMesh: Mesh;
  let target: RenderTarget | null = null;
  let blitProgram: Program;
  let blitMesh: Mesh;
  let camera: Camera;
  let pGeometry: Geometry;
  let pProgram: Program;
  let particles: Mesh;

  const mood: Mood = { ...HERO };
  let goal: Mood = HERO;
  let lfTime = 0;
  let pTime = 0;
  let lfAccum = 1;
  let width = 1;
  let height = 1;

  function build() {
    triangle = new Triangle(gl);
    const [c0, c1, c2] = LIGHTFALL_COLORS.map(hex);
    lfProgram = new Program(gl, {
      vertex: fullscreenVertex,
      fragment: lightfallFragment,
      uniforms: {
        iResolution: { value: [1, 1, 1] },
        iTime: { value: 0 },
        uColor0: { value: c0 },
        uColor1: { value: c1 },
        uColor2: { value: c2 },
        uBgColor: { value: hex(BACKGROUND) },
        uSpeed: { value: HERO.speed },
        uStreakCount: { value: 2 },
        uStreakWidth: { value: 0.6 },
        uStreakLength: { value: 1 },
        uGlow: { value: 0.55 },
        uDensity: { value: 0.3 },
        uTwinkle: { value: 0.12 },
        uZoom: { value: HERO.zoom },
        uBgGlow: { value: 0.15 },
      },
      depthTest: false,
      depthWrite: false,
    });
    lfMesh = new Mesh(gl, { geometry: triangle, program: lfProgram });

    blitProgram = new Program(gl, {
      vertex: fullscreenVertex,
      fragment: blitFragment,
      uniforms: {
        tLf: { value: null },
        uIntensity: { value: LF_OPACITY },
        uCap: { value: CAP },
      },
      depthTest: false,
      depthWrite: false,
    });
    blitMesh = new Mesh(gl, { geometry: triangle, program: blitProgram });

    camera = new Camera(gl, { fov: 15 });
    camera.position.set(0, 0, HERO.camZ);

    const positions = new Float32Array(pool * 3);
    const randoms = new Float32Array(pool * 4);
    const colors = new Float32Array(pool * 3);
    const palette = PARTICLE_COLORS.map(hex);
    for (let i = 0; i < pool; i++) {
      positions.set([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1], i * 3);
      randoms.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      colors.set(palette[i % palette.length], i * 3);
    }
    pGeometry = new Geometry(gl, {
      position: { size: 3, data: positions },
      random: { size: 4, data: randoms },
      color: { size: 3, data: colors },
    });
    pProgram = new Program(gl, {
      vertex: particleVertex,
      fragment: particleFragment,
      uniforms: {
        uTime: { value: 0 },
        uBounds: { value: [1, 1] },
        uWind: { value: HERO.wind },
        uSwirl: { value: HERO.swirl },
        uFall: { value: HERO.pSpeed * 16 },
        uBaseSize: { value: 46 },
        uSizeRandomness: { value: 1 },
        uAlpha: { value: HERO.pAlpha },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    particles = new Mesh(gl, { mode: gl.POINTS, geometry: pGeometry, program: pProgram });
    built = true;
    resize();
  }

  function freeTarget() {
    if (!target) return;
    gl.deleteFramebuffer(target.buffer);
    gl.deleteTexture(target.texture.texture);
    target = null;
  }

  function makeTarget() {
    freeTarget();
    const q = QUALITY[quality];
    if (!q.lf) return;
    const w = Math.max(64, Math.round(width * q.lfScale));
    const h = Math.max(64, Math.round(height * q.lfScale));
    target = new RenderTarget(gl, { width: w, height: h, depth: false });
    lfProgram.uniforms.iResolution.value = [w, h, 1];
    blitProgram.uniforms.tLf.value = target.texture;
    lfAccum = 1; // render on the next tick
  }

  function resize() {
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    renderer.setSize(width, height);
    camera.perspective({ aspect: width / height });
    makeTarget();
  }

  // ------------------------------------------------------------------ adaptive quality
  let sampleSum = 0;
  let sampleCount = 0;
  let warmup = 1.5; // seconds ignored after start / resume / quality change
  let renderAccum = 0;
  const moodKeys = Object.keys(mood) as (keyof Mood)[];
  const stepDown = () => {
    const i = STEPS.indexOf(quality);
    if (i >= STEPS.length - 1) {
      onFallback(); // even particles alone are too slow: hand over to the CSS gradient
      return;
    }
    quality = STEPS[i + 1];
    onQuality?.(quality);
    makeTarget();
    warmup = 2;
  };

  // ------------------------------------------------------------------ loop (shared gsap.ticker)
  const tick = (_time: number, deltaMs: number) => {
    if (disposed || lost || !built || !active || document.hidden) return;
    const frameDt = Math.min(deltaMs, 100) / 1000;

    // Average frame time over ~1.5 s windows; sustained slow frames reduce quality; keep the 20fps minimal tier on capable devices.
    if (warmup > 0) warmup -= frameDt;
    else if (deltaMs < 250) {
      sampleSum += deltaMs;
      if (++sampleCount >= 90) {
        if (sampleSum / sampleCount > 21) stepDown();
        sampleSum = 0;
        sampleCount = 0;
      }
    }

    if (disposed) return; // A performance fallback may have disposed the renderer above.

    // A high-refresh display must not multiply full-screen GPU work. Keep foreground scrolling
    // at the display's refresh rate while the slow atmospheric layer renders at at most 60 fps.
    renderAccum += frameDt;
    if (renderAccum < 1 / 60 - 0.001) return;
    const dt = renderAccum;
    renderAccum = 0;

    // Ease every mood parameter toward the current section's target (~0.7 s time constant). Never snaps.
    const k = 1.4;
    moodKeys.forEach((key) => {
      mood[key] = damp(mood[key], goal[key], k, dt);
    });


    const q = QUALITY[quality];
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (q.lf && target) {
      lfTime += dt;
      lfAccum += dt;
      // Lightfall at ~30 fps; in between, the last frame is re-blitted (cheap).
      if (lfAccum >= 1 / (quality === 'minimal' ? 20 : 30)) {
        lfAccum = 0;
        lfProgram.uniforms.iTime.value = lfTime;
        lfProgram.uniforms.uSpeed.value = mood.speed;
        lfProgram.uniforms.uZoom.value = mood.zoom;
        lfProgram.uniforms.uStreakCount.value = Math.max(1, Math.min(q.maxStreaks, Math.round(mood.streaks)));
        renderer.render({ scene: lfMesh, target, clear: true });
      }
      blitProgram.uniforms.uIntensity.value = mood.lf * LF_OPACITY;
      renderer.render({ scene: blitMesh, clear: false });
    }

    // Particles on top of the Lightfall frame — same canvas, no clear in between.
    pTime += dt;
    const viewHeight = 2 * Math.tan((15 * Math.PI) / 360) * mood.camZ;
    pProgram.uniforms.uTime.value = pTime;
    pProgram.uniforms.uBounds.value[0] = viewHeight * (width / height);
    pProgram.uniforms.uBounds.value[1] = viewHeight;
    pProgram.uniforms.uWind.value = mood.wind;
    pProgram.uniforms.uSwirl.value = mood.swirl;
    pProgram.uniforms.uFall.value = mood.pSpeed * 16;
    pProgram.uniforms.uAlpha.value = mood.pAlpha;
    particles.rotation.x = Math.sin(pTime * .05) * .02;
    particles.rotation.y = mood.rotY * .04;
    particles.rotation.z = Math.sin(pTime * .03) * .02;
    particles.position.y = 0;
    camera.position.z = mood.camZ;
    pGeometry.setDrawRange(0, Math.round(pool * Math.min(1, mood.pCount) * q.particles));
    renderer.render({ scene: particles, camera, clear: false });
  };

  // ------------------------------------------------------------------ events
  let resizeFrame = 0;
  const onResize = () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      if (built && !lost) resize();
    });
  };
  const onVisibility = () => {
    if (!document.hidden) warmup = 1; // ignore the long frame after resuming
  };
  const onLost = (e: Event) => {
    e.preventDefault(); // allow the browser to restore the context
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    target = null; // old GL objects died with the context
    build();
  };

  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  build();
  gsap.ticker.add(tick);
  gsap.delayedCall(0.05, onReady); // fade the canvas in once the first frame exists

  return {
    setSection(id) {
      goal = MOODS[id] ?? goal;
    },
    setActive(next) {
      if (next && !active) { warmup = 1; renderAccum = 0; }
      active = next;
    },
    quality: () => quality,
    dispose() {
      if (disposed) return;
      disposed = true;
      gsap.ticker.remove(tick);
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (built && !lost) {
        freeTarget();
        lfProgram.remove();
        blitProgram.remove();
        pProgram.remove();
        triangle.remove();
        pGeometry.remove();
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
