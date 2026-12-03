import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { heroSnowPhase, type SnowTransition } from '../lib/snow';

const vertexShader = `
uniform float uTime;
uniform float uGather;
uniform float uFlow;
uniform vec2 uBounds;
attribute float seed;
varying float vSeed;
varying float vAlpha;
varying float vFlow;
void main() {
  vSeed = seed;
  vec3 snow = position;
  snow.x *= uBounds.x * .65;
  snow.y = (mod(position.y + 1.0 - uTime * (.025 + seed * .025), 2.0) - 1.0) * uBounds.y * .65;
  snow.x += sin(uTime * .22 + seed * 6.283) * .15;
  snow.z *= 2.0;
  // A broad, layered spiral carries the field through the viewport instead of collapsing it
  // to one point. Individual depth and phase offsets make the passage feel spatial.
  float angle = atan(position.y, position.x) + uGather * 1.7 + uFlow * (2.4 + seed * .8);
  float lane = fract(seed * 13.37);
  float radius = .3 + lane * .35;
  float stretch = 1.0 + uFlow * 1.5;
  vec3 spiral = vec3(
    cos(angle) * uBounds.x * radius * stretch,
    sin(angle) * uBounds.y * radius * .85 * stretch,
    position.z * 1.4 - .8
  );
  spiral.y += sin(angle * 2.0 + seed * 6.283) * .16 * uGather;
  spiral.x += uFlow * uBounds.x * .12;
  spiral.z += uFlow * (5.8 + seed * 1.5);
  vec3 p = mix(snow, spiral, uGather);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vAlpha = smoothstep(.15, 1.2, -mv.z);
  vFlow = uFlow;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((1.2 + seed * 1.8) * (5.0 + uFlow * 3.0) / max(-mv.z, .3), 1.0, 11.0);
}
`;
const fragmentShader = `
uniform float uOpacity;
uniform float uGather;
varying float vSeed;
varying float vAlpha;
varying float vFlow;
void main() {
  float r = length(gl_PointCoord - .5);
  if (r > .5) discard;
  float halo = exp(-r * r * 22.0);
  float core = 1.0 - smoothstep(.02, .16, r);
  vec3 tint = mix(vec3(.83, .8, 1.0), vec3(.46, .8, .94), vSeed * vFlow * .6);
  tint = mix(tint, vec3(1.0), core * .55);
  gl_FragColor = vec4(tint, (halo * .65 + core * .35) * uOpacity * vAlpha * (.4 + vSeed * .5));
}
`;

function Snow({ transition }: { transition: React.RefObject<SnowTransition> }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const { viewport, size } = useThree();
  const [positions, seeds] = useMemo(() => {
    const count = size.width < 768 ? 800 : 1800;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions.set([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1], i * 3);
      seeds[i] = Math.random();
    }
    return [positions, seeds];
  }, []);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uGather: { value: 0 }, uFlow: { value: 0 },
    uOpacity: { value: .8 }, uBounds: { value: new THREE.Vector2() },
  }), []);

  useFrame((_state, delta) => {
    if (!material.current) return;
    const phase = heroSnowPhase(transition.current.progress);
    uniforms.uTime.value += Math.min(delta, .05);
    uniforms.uBounds.value.set(viewport.width, viewport.height);
    uniforms.uGather.value = phase.gather;
    uniforms.uFlow.value = phase.flow;
    uniforms.uOpacity.value = phase.opacity * (.65 + .2 * phase.gather);
  });
  return <points frustumCulled={false}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      <bufferAttribute attach="attributes-seed" args={[seeds, 1]} />
    </bufferGeometry>
    <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
  </points>;
}

export default function HeroScene({ active, onReady, transition }: { active: boolean; onReady: () => void; transition: React.RefObject<SnowTransition> }) {
  return <Canvas camera={{ position: [0, 0, 5] }} dpr={1} gl={{ antialias: false, powerPreference: 'low-power' }} frameloop={active ? 'always' : 'never'} onCreated={onReady}>
    <Snow transition={transition} />
  </Canvas>;
}
