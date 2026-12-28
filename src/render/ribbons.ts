import type { PanelModel } from './model';

export type Tonality = 'ink' | 'light';

export interface Stroke {
  /** x, y pairs in mm */
  pts: number[];
  /** width per point, mm */
  w: number[];
}

function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Turns visible profiles into strokes with a width per point, shaped by the sun.
 * `ink`: dark ink on paper, wide in shadow. `light`: paper-white on blue, wide where lit,
 * so relief never reads inside out.
 */
export function strokes(panel: PanelModel, seed: number, tonality: Tonality): Stroke[] {
  const { lines, k, ox, oy } = panel;
  const spacing = lines.spacing * k; // mm
  // flat country prints finer, a calm horizon rhythm rather than a block of tone
  const base = Math.min(0.78, spacing * 0.34) * (panel.stats.relief < 120 ? 0.78 : 1);
  const out: Stroke[] = [];
  const rand = mulberry(seed);

  for (const run of lines.runs) {
    const n = run.x.length;
    const phase = rand();
    const n1 = rand() * 6.28, n2 = rand() * 6.28;
    const depth = run.profile / (lines.profiles - 1);
    const air = 1 - depth * 0.16; // farther lines a touch finer
    if (run.water) {
      // water is bare paper with a few thin lines
      if (run.profile % 14 !== 5) continue;
    }
    const factor = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = run.tone[i];
      let f = tonality === 'ink'
        ? Math.min(1.7, Math.max(0, 1.78 - 1.5 * t))
        : Math.min(1.6, Math.max(0.14, 1.75 * t - 0.12));
      if (run.edge[i]) f = Math.max(f, tonality === 'ink' ? 0.55 : 0.7);
      factor[i] = run.water ? 0.36 : f;
    }
    // ease the tone along the line so the width swells instead of jumping
    for (let pass = 0; pass < 3; pass++)
      for (let i = 1; i < n - 1; i++) factor[i] = (factor[i - 1] + factor[i] * 2 + factor[i + 1]) / 4;

    let cur: Stroke = { pts: [], w: [] };
    let len = 0;
    const flush = () => {
      if (cur.w.length > 1) taper(cur);
      if (cur.w.length > 1) out.push(cur);
      cur = { pts: [], w: [] };
    };
    let px = 0, py = 0;
    for (let i = 0; i < n; i++) {
      const x = ox + run.x[i] * k;
      const y = oy - run.y[i] * k;
      if (i) len += Math.hypot(x - px, y - py);
      px = x;
      py = y;
      const f = factor[i];
      let on = true;
      let w = f;
      if (f < 0.42) {
        // in full light the line breaks into short tapered dashes, then vanishes
        const duty = (f - 0.04) / 0.38;
        const dash = 2.3;
        on = ((len / dash + phase) % 1) < duty;
        w = 0.42;
      }
      const noise = 1 + 0.07 * Math.sin(len * 1.9 + n1) + 0.05 * Math.sin(len * 5.3 + n2);
      if (on) {
        cur.pts.push(x, y);
        cur.w.push(w * base * air * noise);
      } else flush();
    }
    flush();
  }
  return out;
}

function taper(s: Stroke) {
  const n = s.w.length;
  const L = new Float32Array(n);
  for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(s.pts[i * 2] - s.pts[i * 2 - 2], s.pts[i * 2 + 1] - s.pts[i * 2 - 1]);
  const total = L[n - 1];
  if (total < 0.35) {
    s.w.length = 0;
    return;
  }
  const ramp = Math.min(1.4, total / 2);
  for (let i = 0; i < n; i++) s.w[i] *= 0.22 + 0.78 * Math.min(1, L[i] / ramp, (total - L[i]) / ramp);
}

/** Filled ribbon outline for one stroke, scaled from mm to device pixels. */
export function traceRibbon(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, s: Stroke, scale: number) {
  const n = s.w.length;
  const off = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = i > 0 ? i - 1 : 0;
    const b = i < n - 1 ? i + 1 : n - 1;
    let dx = s.pts[b * 2] - s.pts[a * 2];
    let dy = s.pts[b * 2 + 1] - s.pts[a * 2 + 1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    off[i * 2] = (-dy * s.w[i]) / 2;
    off[i * 2 + 1] = (dx * s.w[i]) / 2;
  }
  ctx.moveTo((s.pts[0] + off[0]) * scale, (s.pts[1] + off[1]) * scale);
  for (let i = 1; i < n; i++) ctx.lineTo((s.pts[i * 2] + off[i * 2]) * scale, (s.pts[i * 2 + 1] + off[i * 2 + 1]) * scale);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo((s.pts[i * 2] - off[i * 2]) * scale, (s.pts[i * 2 + 1] - off[i * 2 + 1]) * scale);
  ctx.closePath();
}
