import { sample, type HeightGrid } from '../geo/grid';
import type { Light } from '../sun/sun';

export interface Run {
  /** metres across the frame */
  x: Float32Array;
  /** projected height on screen, metres (up is positive) */
  y: Float32Array;
  /** 0 = turned away or in cast shadow, about 1 = square to the sun */
  tone: Float32Array;
  /** 1 where the line must never disappear (skyline and major occluding edges) */
  edge: Uint8Array;
  water: boolean;
  profile: number;
}

export interface LineSet {
  runs: Run[];
  profiles: number;
  yMin: number;
  yMax: number;
  /** projected spacing between neighbouring profiles on flat ground, metres */
  spacing: number;
}

interface Input {
  grid: HeightGrid;
  shadows: Float32Array;
  base: number;
  exag: number;
  azimuth: number;
  elevation: number;
  W: number;
  D: number;
  columns: number;
  profiles: number;
  light: Light;
  /** height range of the plate, metres */
  relief: number;
}

/** Occlusion-only profiles between two drawn ones, so the gaps in the surface still hide what is behind. */
const SUB = 3;

/**
 * Cuts the terrain across the line of sight and removes hidden parts, front to back,
 * with a floating horizon. The camera is orthographic, so screen columns line up exactly.
 */
export function hiddenLines(o: Input): LineSet {
  const { grid, W, D, columns: NX, profiles: NP } = o;
  const az = (o.azimuth * Math.PI) / 180;
  const el = (o.elevation * Math.PI) / 180;
  const ca = Math.cos(az), sa = Math.sin(az);
  const sinE = Math.sin(el), cosE = Math.cos(el);
  const sunAz = (o.light.azimuth * Math.PI) / 180;
  const sunAlt = (o.light.altitude * Math.PI) / 180;
  const sx = Math.cos(sunAlt) * Math.sin(sunAz), sy = Math.cos(sunAlt) * Math.cos(sunAz), sz = Math.sin(sunAlt);
  const full = Math.max(0.56, sz + 0.34);
  // tone is read against flat ground, so plains stay a light even rhythm and every slope departs from it
  const FLAT = 0.66;
  const gain = o.relief < 120 ? 2.6 : o.relief < 300 ? 1.5 : 1;
  const shadowGrid: HeightGrid = { n: grid.n, regionM: grid.regionM, h: o.shadows };
  const step = (grid.regionM / (grid.n - 1)) * 1.6;

  const horizon = new Float32Array(NX).fill(-Infinity);
  const Y = new Float32Array(NP * NX);
  const vis = new Uint8Array(NP * NX);
  const tone = new Float32Array(NP * NX);
  const water = new Uint8Array(NP * NX);
  const hz = new Float32Array(NP * NX); // horizon before this profile, for crossing points
  const row = new Float32Array(NX);
  const uOf = (i: number) => -W / 2 + (i * W) / (NX - 1);
  const total = (NP - 1) * SUB + 1;

  for (let s = 0; s < total; s++) {
    const v = -D / 2 + (s * D) / (total - 1);
    const drawn = s % SUB === 0;
    const j = s / SUB;
    for (let i = 0; i < NX; i++) {
      const u = uOf(i);
      const east = u * ca + v * sa;
      const north = -u * sa + v * ca;
      const h = sample(grid, east, north);
      const y = v * sinE + (h - o.base) * o.exag * cosE;
      row[i] = y;
      if (!drawn) continue;
      const q = j * NX + i;
      Y[q] = y;
      hz[q] = horizon[i];
      vis[q] = y > horizon[i] + 0.01 ? 1 : 0;
      const dx = ((sample(grid, east + step, north) - sample(grid, east - step, north)) / (2 * step)) * o.exag;
      const dy = ((sample(grid, east, north + step) - sample(grid, east, north - step)) / (2 * step)) * o.exag;
      const nl = 1 / Math.hypot(dx, dy, 1);
      const lambert = Math.max(0, (-dx * sx - dy * sy + sz) * nl);
      const lit = Math.min(1, Math.max(0, sample(shadowGrid, east, north)));
      const light = lambert * lit;
      const away = (light - sz) * gain;
      const t = away < 0 ? FLAT * Math.max(0, 1 + away / sz) : FLAT + (away / (full - sz)) * (1.2 - FLAT);
      tone[q] = Math.min(1.25, t + 0.07 * nl);
      water[q] = h <= 0.35 ? 1 : 0;
    }
    for (let i = 0; i < NX; i++) if (row[i] > horizon[i]) horizon[i] = row[i];
  }

  // edges: the topmost visible point of a column, and any point that hides several profiles behind it
  const edge = new Uint8Array(NP * NX);
  for (let i = 0; i < NX; i++) {
    let top = -1;
    for (let j = 0; j < NP; j++) {
      const q = j * NX + i;
      if (!vis[q]) continue;
      top = q;
      if (j + 3 < NP && !vis[q + NX] && !vis[q + 2 * NX] && !vis[q + 3 * NX]) edge[q] = 1;
    }
    if (top >= 0) edge[top] = 1;
  }

  const runs: Run[] = [];
  let yMin = Infinity, yMax = -Infinity;
  const bx: number[] = [], by: number[] = [], bt: number[] = [], be: number[] = [];
  for (let j = 0; j < NP; j++) {
    let wet = false;
    const flush = () => {
      if (bx.length > 1)
        runs.push({ x: Float32Array.from(bx), y: Float32Array.from(by), tone: Float32Array.from(bt), edge: Uint8Array.from(be), water: wet, profile: j });
      bx.length = by.length = bt.length = be.length = 0;
    };
    const push = (x: number, y: number, q: number) => {
      bx.push(x); by.push(y); bt.push(tone[q]); be.push(edge[q]);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    };
    const crossing = (a: number, b: number, i: number) => {
      // where the profile passes behind (or out from behind) the horizon between columns i-1 and i
      const d0 = Y[a] - hz[a], d1 = Y[b] - hz[b];
      const t = Number.isFinite(d0 - d1) && d0 !== d1 ? Math.min(1, Math.max(0, d0 / (d0 - d1))) : 0.5;
      push(uOf(i - 1) + (uOf(i) - uOf(i - 1)) * t, Y[a] + (Y[b] - Y[a]) * t, vis[a] ? a : b);
    };
    for (let i = 0; i < NX; i++) {
      const q = j * NX + i;
      const on = vis[q] === 1;
      const was = i > 0 && vis[q - 1] === 1;
      if (bx.length && on && water[q] !== (wet ? 1 : 0)) {
        push(uOf(i), Y[q], q);
        flush();
      }
      if (on) {
        if (!bx.length) {
          wet = water[q] === 1;
          if (i > 0 && !was) crossing(q - 1, q, i);
        }
        push(uOf(i), Y[q], q);
      } else if (was) {
        crossing(q - 1, q, i);
        flush();
      }
    }
    flush();
  }
  if (!runs.length) { yMin = 0; yMax = 1; }
  return { runs, profiles: NP, yMin, yMax, spacing: (D / (NP - 1)) * sinE };
}
