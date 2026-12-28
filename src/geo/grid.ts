/** Heights on a local metric grid. Row 0 is the north edge, column 0 the west edge. */
export interface HeightGrid {
  n: number;
  /** side of the square region in metres (the plate plus a shadow margin) */
  regionM: number;
  h: Float32Array;
}

export interface Place {
  id: string;
  name: string;
  lat: number;
  lon: number;
  tz: string;
  /** side of the copper plate in metres */
  plateM: number;
  grid: HeightGrid;
  /** terrain credit line, printed on every export */
  credit: string;
}

export const MARGIN = 1.25;

/** Bilinear height at metres east / north of the region centre. */
export function sample(g: HeightGrid, east: number, north: number): number {
  const m = g.n - 1;
  let x = (east / g.regionM + 0.5) * m;
  let y = (0.5 - north / g.regionM) * m;
  x = x < 0 ? 0 : x > m ? m : x;
  y = y < 0 ? 0 : y > m ? m : y;
  const x0 = x >= m ? m - 1 : x | 0;
  const y0 = y >= m ? m - 1 : y | 0;
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * g.n + x0;
  const h = g.h;
  const a = h[i] + (h[i + 1] - h[i]) * fx;
  const b = h[i + g.n] + (h[i + g.n + 1] - h[i + g.n]) * fx;
  return a + (b - a) * fy;
}

export interface PlateStats {
  min: number;
  max: number;
  relief: number;
}

/** Lowest and highest ground on the plate itself (not the margin). */
export function plateStats(g: HeightGrid, plateM: number): PlateStats {
  let min = Infinity;
  let max = -Infinity;
  const steps = 160;
  for (let j = 0; j <= steps; j++) {
    for (let i = 0; i <= steps; i++) {
      const v = sample(g, (i / steps - 0.5) * plateM, (j / steps - 0.5) * plateM);
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  return { min, max, relief: max - min };
}

/** Light box blur, used so that DEM noise, buildings and forest do not take over flat ground. */
export function smooth(g: HeightGrid, passes: number): HeightGrid {
  const n = g.n;
  let src = g.h;
  for (let p = 0; p < passes; p++) {
    const tmp = new Float32Array(n * n);
    const out = new Float32Array(n * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        tmp[i] = (src[x > 0 ? i - 1 : i] + src[i] * 2 + src[x < n - 1 ? i + 1 : i]) / 4;
      }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x;
        out[i] = (tmp[y > 0 ? i - n : i] + tmp[i] * 2 + tmp[y < n - 1 ? i + n : i]) / 4;
      }
    src = out;
  }
  return { ...g, h: src };
}

export function prepare(g: HeightGrid, plateM: number): HeightGrid {
  const { relief } = plateStats(g, plateM);
  if (relief < 60) return smooth(g, 5);
  if (relief < 200) return smooth(g, 2);
  return g;
}
