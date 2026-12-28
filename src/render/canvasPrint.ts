import type { PrintModel } from './model';
import { strokes, traceRibbon, type Stroke } from './ribbons';
import { TECHNIQUES, type Technique } from '../techniques';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Part = 'paper' | 'ink' | 'pencil' | 'stamp';

export interface DrawOptions {
  technique: Technique;
  /** device pixels per millimetre */
  scale: number;
  parts: Part[];
  /** ink strength, used for the faint impression behind the roller */
  inkAlpha?: number;
}

const strokeCache = new WeakMap<PrintModel, Map<string, Stroke[]>>();

export function modelStrokes(model: PrintModel, technique: Technique): Stroke[] {
  const tone = TECHNIQUES[technique].tonality;
  let by = strokeCache.get(model);
  if (!by) strokeCache.set(model, (by = new Map()));
  let s = by.get(tone);
  if (!s) by.set(tone, (s = model.panels.flatMap((p, i) => strokes(p, model.seed + i, tone))));
  return s;
}

export function drawPrint(ctx: Ctx, model: PrintModel, o: DrawOptions) {
  const t = TECHNIQUES[o.technique];
  const s = o.scale;
  if (o.parts.includes('paper')) t.paper(ctx, model, s);
  if (o.parts.includes('ink')) {
    ctx.save();
    ctx.globalAlpha = o.inkAlpha ?? 1;
    ctx.fillStyle = t.line;
    const list = modelStrokes(model, o.technique);
    // many small paths are much faster to fill than one enormous one
    for (let i = 0; i < list.length; i += 40) {
      ctx.beginPath();
      for (let j = i; j < Math.min(i + 40, list.length); j++) traceRibbon(ctx as CanvasRenderingContext2D, list[j], s);
      ctx.fill();
    }
    // ink pools a little where the burin stopped in shadow
    ctx.beginPath();
    for (const st of list) {
      const n = st.w.length - 1;
      const r = Math.max(st.w[0], st.w[n]) * 0.62;
      if (r < 0.12) continue;
      ctx.moveTo((st.pts[n * 2] + r) * s, st.pts[n * 2 + 1] * s);
      ctx.arc(st.pts[n * 2] * s, st.pts[n * 2 + 1] * s, r * s, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.scale(s, s);
    ctx.fillStyle = t.caption;
    for (const item of model.texts) if (item.part === 'base') ctx.fill(new Path2D(item.d));
    if (model.ruler) {
      const { x, y0, y1 } = model.ruler;
      ctx.strokeStyle = t.caption;
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      for (let i = 0; i <= 4; i++) {
        const y = y0 + ((y1 - y0) * i) / 4;
        const w = i % 4 === 0 ? 2.6 : 1.3;
        ctx.moveTo(x - w, y);
        ctx.lineTo(x + w, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (o.parts.includes('pencil')) {
    ctx.save();
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(85,89,92,0.92)';
    ctx.strokeStyle = 'rgba(85,89,92,0.55)';
    ctx.lineWidth = 0.09;
    for (const item of model.texts)
      if (item.part === 'pencil') {
        const p = new Path2D(item.d);
        ctx.fill(p);
        ctx.stroke(p);
      }
    ctx.restore();
  }
  if (o.parts.includes('stamp')) drawStamp(ctx, model, s);
}

/** Blind stamp: no ink, only the dent in the paper and the light catching it. */
function drawStamp(ctx: Ctx, model: PrintModel, s: number) {
  const { x, y, r } = model.layout.stamp;
  const [lx, ly] = model.lightDir;
  const mark = () => {
    const p = new Path2D();
    p.moveTo(x + r, y);
    p.arc(x, y, r, 0, Math.PI * 2);
    p.moveTo(x + r * 0.84, y);
    p.arc(x, y, r * 0.84, 0, Math.PI * 2);
    p.moveTo(x - r * 0.62, y + r * 0.1);
    p.lineTo(x - r * 0.2, y - r * 0.16);
    p.lineTo(x + r * 0.02, y + r * 0.02);
    p.lineTo(x + r * 0.22, y - r * 0.12);
    p.lineTo(x + r * 0.62, y + r * 0.1);
    return p;
  };
  ctx.save();
  ctx.scale(s, s);
  const pass = (dx: number, dy: number, colour: string) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 0.55;
    ctx.stroke(mark());
    for (const item of model.texts) if (item.part === 'stamp') ctx.fill(new Path2D(item.d));
    ctx.restore();
  };
  pass(lx * 0.34, -ly * 0.34, 'rgba(255,255,255,0.95)');
  pass(-lx * 0.34, ly * 0.34, 'rgba(70,82,86,0.5)');
  pass(0, 0, 'rgba(214,217,210,0.85)');
  ctx.restore();
}
