import { tooth, type Ctx } from './paper';
import type { PrintModel, Rect } from '../render/model';

/** Paper-white lines on an unevenly brushed Prussian blue coating. No plate mark. */
export const cyanotype = {
  line: '#E9EDE8',
  caption: '#14283F',
  tonality: 'light' as const,
  paper(ctx: Ctx, model: PrintModel, s: number) {
    const { w, h } = model.layout;
    ctx.fillStyle = '#EDEEE8';
    ctx.fillRect(0, 0, w * s, h * s);
    let seed = (model.seed % 2147483646) + 1;
    const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    ctx.save();
    ctx.scale(s, s);
    for (const r of model.layout.plates) coat(ctx, r, rand);
    ctx.restore();
    tooth(ctx, w, h, s);
  },
};

function coat(ctx: Ctx, r: Rect, rand: () => number) {
  // the coating: overlapping horizontal brush strokes with ragged, bristled ends
  const strokeH = 13;
  ctx.fillStyle = '#14406B';
  ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  for (let y = r.y - 4; y < r.y + r.h - 6; y += strokeH * 0.62) {
    const hh = Math.min(strokeH, r.y + r.h + 4 - y);
    const x0 = r.x - 2 - rand() * 7;
    const x1 = r.x + r.w + 2 + rand() * 7;
    ctx.fillRect(r.x + 1, y + 1, r.w - 2, hh - 2);
    for (let b = 0; b < hh; b += 0.45) {
      ctx.globalAlpha = 0.35 + rand() * 0.6;
      const a = x0 + rand() * rand() * 9;
      const z = x1 - rand() * rand() * 9;
      ctx.fillRect(a, y + b, z - a, 0.3 + rand() * 0.4);
    }
    ctx.globalAlpha = 1;
  }
  // bristles running past the top and bottom edges
  for (let i = 0; i < 260; i++) {
    const top = rand() < 0.5;
    ctx.globalAlpha = 0.25 + rand() * 0.5;
    ctx.fillRect(r.x + rand() * (r.w - 20), (top ? r.y - rand() * 3.4 : r.y + r.h + rand() * 3.4) - 0.2, 4 + rand() * 26, 0.35);
  }
  ctx.globalAlpha = 1;
  // uneven exposure
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.w, r.h);
  ctx.clip();
  for (let i = 0; i < 46; i++) {
    const x = r.x + rand() * r.w, y = r.y + rand() * r.h, rr = 20 + rand() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const dark = rand() < 0.55;
    g.addColorStop(0, dark ? 'rgba(6,30,58,0.28)' : 'rgba(58,112,160,0.20)');
    g.addColorStop(1, dark ? 'rgba(6,30,58,0)' : 'rgba(58,112,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  ctx.restore();
}
