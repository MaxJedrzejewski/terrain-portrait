import type { HeightGrid } from '../geo/grid';

/**
 * Cast shadows on the true heightfield, in one sweep away from the sun.
 * Returns 1 for lit ground and 0 for shadow, on the same grid as the heights.
 * Only loaded relief (plate plus margin) can cast a shadow.
 */
export function castShadows(g: HeightGrid, azimuth: number, altitude: number): Float32Array {
  const n = g.n;
  const cell = g.regionM / (n - 1);
  const sx = Math.sin((azimuth * Math.PI) / 180);
  const sy = -Math.cos((azimuth * Math.PI) / 180); // rows grow southwards
  const alongX = Math.abs(sx) >= Math.abs(sy);
  const major = alongX ? sx : sy;
  const minor = (alongX ? sy : sx) / Math.abs(major);
  const towardSun = major > 0 ? 1 : -1;
  const drop = (cell / Math.abs(major)) * Math.tan((altitude * Math.PI) / 180);
  const soft = Math.max(1.5, drop * 0.9);
  const lit = new Float32Array(n * n).fill(1);
  const top = new Float32Array(n * n); // height of the shadow volume (or the ground, if higher)
  const idx = alongX ? (a: number, b: number) => b * n + a : (a: number, b: number) => a * n + b;
  for (let k = 0; k < n; k++) {
    const a = towardSun > 0 ? n - 1 - k : k;
    for (let b = 0; b < n; b++) {
      const i = idx(a, b);
      const h = g.h[i];
      let shade = -Infinity;
      const ua = a + towardSun;
      const ub = b + minor;
      if (ua >= 0 && ua < n && ub >= 0 && ub <= n - 1) {
        const b0 = Math.floor(ub);
        const f = ub - b0;
        const p = top[idx(ua, b0)];
        const q = b0 + 1 < n ? top[idx(ua, b0 + 1)] : p;
        shade = p + (q - p) * f - drop;
      }
      if (shade > h) lit[i] = Math.max(0, 1 - (shade - h) / soft);
      top[i] = shade > h ? shade : h;
    }
  }
  return lit;
}
