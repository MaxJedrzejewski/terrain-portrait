import type { PrintModel } from '../render/model';

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const makeCanvas = (w: number, h: number): HTMLCanvasElement | OffscreenCanvas => {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

let grain: HTMLCanvasElement | OffscreenCanvas | null = null;

/** A tile of paper tooth and fibres, 64 mm square. */
export function grainTile() {
  if (grain) return grain;
  const size = 768;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d') as Ctx;
  let seed = 7;
  const rand = () => ((seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = rand();
    const dark = v < 0.5;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = dark ? 40 : 255;
    img.data[i * 4 + 3] = Math.floor(Math.abs(v - 0.5) * (dark ? 34 : 70));
  }
  ctx.putImageData(img, 0, 0);
  ctx.lineCap = 'round';
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size, y = rand() * size, a = rand() * Math.PI, l = 5 + rand() * 18;
    ctx.strokeStyle = rand() < 0.6 ? 'rgba(255,255,255,0.35)' : 'rgba(60,70,80,0.10)';
    ctx.lineWidth = 0.7 + rand();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rand() - 0.5) * 6, y + Math.sin(a) * l * 0.5 + (rand() - 0.5) * 6, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  grain = c;
  return c;
}

export function tooth(ctx: Ctx, w: number, h: number, scale: number) {
  const tile = grainTile();
  const pattern = ctx.createPattern(tile, 'repeat')!;
  const k = (64 * scale) / tile.width;
  pattern.setTransform({ a: k, d: k });
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w * scale, h * scale);
}

/** The dent the copper plate leaves in damp paper, lit from the side the sun is on. */
export function plateMark(ctx: Ctx, model: PrintModel, scale: number) {
  const [lx, ly] = model.lightDir;
  ctx.save();
  ctx.scale(scale, scale);
  for (const r of model.layout.plates) {
    const path = new Path2D();
    path.roundRect(r.x, r.y, r.w, r.h, 3);
    ctx.fillStyle = 'rgba(92,108,104,0.055)';
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    // inner wall towards the sun is in shade, the far wall catches light
    ctx.lineWidth = 1.1;
    ctx.translate(-lx * 0.45, ly * 0.45);
    ctx.strokeStyle = 'rgba(30,45,55,0.30)';
    ctx.stroke(path);
    ctx.translate(lx * 0.9, -ly * 0.9);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke(path);
    ctx.restore();
    ctx.strokeStyle = 'rgba(60,75,80,0.16)';
    ctx.lineWidth = 0.25;
    ctx.stroke(path);
  }
  ctx.restore();
}
