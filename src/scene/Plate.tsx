import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sample, plateStats, type Place } from '../geo/grid';
import { rad } from '../render/model';

/** Where the plate sits on screen: the plate centre at base height lands on (ox, oy). */
export interface ScreenView {
  pxPerM: number;
  ox: number;
  oy: number;
}

export interface PlateProps {
  place: Place;
  azimuth: number;
  elevation: number;
  exag: number;
  W: number;
  D: number;
  profiles: number;
  sunAzimuth: number;
  sunAltitude: number;
  /** 0..1, how far the light has come up */
  strength: number;
  shadows: Float32Array | null;
  view: ScreenView;
  size: { w: number; h: number };
  mobile: boolean;
}

function buildTerrain(M: number, S: number) {
  const count = M * M;
  const skirt = M * 4 * 2;
  const pos = new Float32Array((count + skirt) * 3);
  const uv = new Float32Array((count + skirt) * 2);
  const lit = new Float32Array(count + skirt).fill(1);
  const index: number[] = [];
  const half = S / 2;
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const q = j * M + i;
      pos[q * 3] = (i / (M - 1)) * S - half;
      pos[q * 3 + 2] = (j / (M - 1)) * S - half; // z grows southwards
      uv[q * 2] = i / (M - 1);
      uv[q * 2 + 1] = j / (M - 1);
      if (i < M - 1 && j < M - 1) index.push(q, q + M, q + 1, q + 1, q + M, q + M + 1);
    }
  // walls from the four edges of the relief down to the plate
  const edges: number[][] = [[], [], [], []];
  for (let i = 0; i < M; i++) {
    edges[0].push(M - 1 - i); // north, east to west
    edges[1].push(i * M); // west
    edges[2].push((M - 1) * M + i); // south
    edges[3].push((M - 1 - i) * M + M - 1); // east
  }
  const walls: Array<{ top: number; wall: number }> = [];
  let v = count;
  for (const edge of edges) {
    const start = v;
    for (const q of edge) {
      for (const level of [0, 1]) {
        pos[v * 3] = pos[q * 3];
        pos[v * 3 + 2] = pos[q * 3 + 2];
        uv[v * 2] = uv[q * 2];
        uv[v * 2 + 1] = level * 0.1;
        if (level === 0) walls.push({ top: q, wall: v });
        v++;
      }
    }
    for (let i = 0; i < M - 1; i++) {
      const a = start + i * 2;
      index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aLit', new THREE.BufferAttribute(lit, 1));
  geo.setIndex(index);
  return { geo, walls };
}

/** The flat margin of the copper plate and its 45 degree bevel. */
function buildSlab(S: number) {
  const inner = S / 2;
  const outer = inner * 1.05;
  const t = S * 0.016;
  const ring = (h: number, y: number) => [[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]];
  const rings = [ring(inner, 0), ring(outer, 0), ring(outer + t, -t), ring(outer + t, -t * 1.7)];
  const pos: number[] = [];
  const uv: number[] = [];
  const push = (p: number[]) => {
    pos.push(...p);
    uv.push(p[0] / S + 0.5, p[2] / S + 0.5);
  };
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < 4; i++) {
      const a = rings[r][i], b = rings[r][(i + 1) % 4], c = rings[r + 1][i], d = rings[r + 1][(i + 1) % 4];
      [a, b, c, b, d, c].forEach(push);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aLit', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(1), 1));
  geo.computeVertexNormals();
  return { geo, t, outer };
}

/** Brushed streaks, used as a roughness map. */
function brushTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a8a8a8';
  ctx.fillRect(0, 0, 512, 512);
  let s = 11;
  const rand = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 5200; i++) {
    const g = 90 + rand() * 165;
    ctx.fillStyle = `rgba(${g},${g},${g},0.34)`;
    ctx.fillRect(rand() * 512 - 60, rand() * 512, 30 + rand() * 240, 0.6 + rand() * 1.1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1.5, 1.5);
  t.anisotropy = 8;
  return t;
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 512;
  ctx.fillRect(34 - 512, 34, 188, 188);
  return new THREE.CanvasTexture(c);
}

/** A tiny procedural studio: a dim room with two soft boxes, so the copper has something to reflect. */
function Studio() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const room = new THREE.Scene();
    room.background = new THREE.Color('#39403f');
    const box = (w: number, h: number, colour: string, power: number, p: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(...p);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    box(9, 3, '#dfe8e6', 2.4, [-2, 7, -6]);
    box(3, 6, '#fff1df', 1.5, [8, 3, 1]);
    box(12, 2, '#8d9a98', 1.0, [0, 1, 9]);
    box(14, 14, '#aab4b1', 0.6, [0, 10, 0]);
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(room, 0.06);
    scene.environment = env.texture;
    pmrem.dispose();
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

function Rig({ azimuth, elevation, view, size, S }: Pick<PlateProps, 'azimuth' | 'elevation' | 'view' | 'size'> & { S: number }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera & { manual?: boolean };
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const az = rad(azimuth), el = rad(elevation), dist = S * 8;
    camera.manual = true;
    camera.position.set(-Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.left = -view.ox / view.pxPerM;
    camera.right = (size.w - view.ox) / view.pxPerM;
    camera.top = view.oy / view.pxPerM;
    camera.bottom = -(size.h - view.oy) / view.pxPerM;
    camera.near = 1;
    camera.far = S * 20;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    invalidate();
  });
  return null;
}

function Copper(p: PlateProps) {
  const S = p.place.plateM;
  const M = p.mobile ? 180 : 300;
  const invalidate = useThree((s) => s.invalidate);
  const terrain = useMemo(() => buildTerrain(M, S), [M, S]);
  const slab = useMemo(() => buildSlab(S), [S]);
  const under = useMemo(shadowTexture, []);
  const uniforms = useRef({
    uRight: { value: new THREE.Vector2(1, 0) },
    uFwd: { value: new THREE.Vector2(0, -1) },
    uHalf: { value: new THREE.Vector2(1, 1) },
    uSpacing: { value: 1 },
    uMarks: { value: 1 },
  });
  const material = useMemo(() => {
    const brush = brushTexture();
    const m = new THREE.MeshStandardMaterial({ color: '#c98a5e', metalness: 0.85, roughness: 0.56, roughnessMap: brush, side: THREE.DoubleSide });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms.current);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLit;\nvarying float vLit;\nvarying vec3 vAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;\nvAt = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLit;\nvarying vec3 vAt;\nuniform vec2 uRight, uFwd, uHalf;\nuniform float uSpacing, uMarks;')
        .replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= mix(0.04, 1.0, vLit);\nreflectedLight.directSpecular *= mix(0.04, 1.0, vLit);\nreflectedLight.indirectDiffuse *= mix(0.62, 1.0, vLit);\nreflectedLight.indirectSpecular *= mix(0.55, 1.0, vLit);',
        )
        .replace(
          '#include <opaque_fragment>',
          `float u = dot(vAt.xz, uRight);
           float v = dot(vAt.xz, uFwd);
           float pu = fwidth(u), pv = fwidth(v);
           float inside = step(abs(u), uHalf.x) * step(abs(v), uHalf.y) * step(0.01, vAt.y + 0.02);
           float gap = abs(fract((v + uHalf.y) / uSpacing + 0.5) - 0.5) * uSpacing;
           float cut = (1.0 - smoothstep(pv * 0.35, pv * 1.25, gap)) * smoothstep(1.6, 4.0, uSpacing / max(pv, 0.0001));
           outgoingLight *= 1.0 - uMarks * inside * cut * 0.42;
           float within = step(abs(u), uHalf.x) * step(abs(v), uHalf.y);
           outgoingLight *= mix(1.0, mix(0.58, 1.0, within), uMarks);
           float edgeU = (1.0 - smoothstep(pu * 0.6, pu * 1.6, abs(abs(u) - uHalf.x))) * step(abs(v), uHalf.y + pv);
           float edgeV = (1.0 - smoothstep(pv * 0.6, pv * 1.6, abs(abs(v) - uHalf.y))) * step(abs(u), uHalf.x + pu);
           outgoingLight = mix(outgoingLight, vec3(1.0, 0.86, 0.66), uMarks * max(edgeU, edgeV) * 0.85);
           #include <opaque_fragment>`,
        );
    };
    return m;
  }, []);

  // heights
  const base = useMemo(() => plateStats(p.place.grid, S).min, [p.place.grid, S]);
  useLayoutEffect(() => {
    const { geo, walls } = terrain;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let q = 0; q < M * M; q++) pos.setY(q, Math.max(0, sample(p.place.grid, pos.getX(q), -pos.getZ(q)) - base) * p.exag);
    for (const { top, wall } of walls) {
      pos.setY(wall, pos.getY(top));
      pos.setY(wall + 1, 0);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    invalidate();
  }, [terrain, p.place.grid, p.exag, base, M, invalidate]);

  // cast shadows, shared with the print
  useLayoutEffect(() => {
    const { geo, walls } = terrain;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const lit = geo.getAttribute('aLit') as THREE.BufferAttribute;
    const g = p.shadows ? { ...p.place.grid, h: p.shadows } : null;
    for (let q = 0; q < M * M; q++) lit.setX(q, g && g.h.length === g.n * g.n ? sample(g, pos.getX(q), -pos.getZ(q)) : 1);
    for (const { top, wall } of walls) {
      lit.setX(wall, lit.getX(top));
      lit.setX(wall + 1, lit.getX(top));
    }
    lit.needsUpdate = true;
    invalidate();
  }, [terrain, p.shadows, p.place.grid, M, invalidate]);

  const az = rad(p.azimuth);
  uniforms.current.uRight.value.set(Math.cos(az), Math.sin(az));
  uniforms.current.uFwd.value.set(Math.sin(az), -Math.cos(az));
  uniforms.current.uHalf.value.set(p.W / 2, p.D / 2);
  uniforms.current.uSpacing.value = p.D / (p.profiles - 1);
  uniforms.current.uMarks.value = p.strength > 0.5 ? 1 : p.strength * 2;

  const sa = rad(p.sunAzimuth);
  const alt = rad(2 + (p.sunAltitude - 2) * p.strength);
  const sun: [number, number, number] = [Math.sin(sa) * Math.cos(alt) * S, Math.sin(alt) * S, -Math.cos(sa) * Math.cos(alt) * S];
  const warm = Math.min(1, Math.max(0, (p.sunAltitude - 4) / 40));
  const colour = new THREE.Color('#ffb878').lerp(new THREE.Color('#f6f5f0'), warm);
  useLayoutEffect(() => invalidate());

  return (
    <>
      <directionalLight position={sun} color={colour} intensity={0.25 + 4.3 * p.strength} />
      <hemisphereLight args={['#cfdcda', '#1d2423', 0.28]} />
      <mesh geometry={terrain.geo} material={material} frustumCulled={false} />
      <mesh geometry={slab.geo} material={material} />
      <mesh rotation-x={-Math.PI / 2} position={[-Math.sin(sa) * S * 0.035, -slab.t * 1.75, Math.cos(sa) * S * 0.035]}>
        <planeGeometry args={[slab.outer * 2.5, slab.outer * 2.5]} />
        <meshBasicMaterial map={under} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

export function Plate(p: PlateProps) {
  return (
    <Canvas
      className="plate-canvas"
      orthographic
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
      }}
      aria-hidden="true"
    >
      <Studio />
      <Rig azimuth={p.azimuth} elevation={p.elevation} view={p.view} size={p.size} S={p.place.plateM} />
      <Copper {...p} />
    </Canvas>
  );
}
