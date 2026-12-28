import type { PrintModel } from './model';
import { modelStrokes } from './canvasPrint';

const f = (n: number) => n.toFixed(2);

/** Stroke-only SVG in millimetres, one pen width, for plotters. Hidden lines are already removed. */
export function toSvg(model: PrintModel): string {
  const { w, h } = model.layout;
  const list = modelStrokes(model, 'engraving').filter((s) => {
    let len = 0;
    for (let i = 1; i < s.w.length && len < 0.3; i++) len += Math.hypot(s.pts[i * 2] - s.pts[i * 2 - 2], s.pts[i * 2 + 1] - s.pts[i * 2 - 1]);
    return len >= 0.3;
  });
  const paths: string[] = [];
  list.forEach((s, idx) => {
    const line = (from: number, to: number, dy: number) => {
      let d = `M${f(s.pts[from * 2])} ${f(s.pts[from * 2 + 1] + dy)}`;
      let lx = s.pts[from * 2], ly = s.pts[from * 2 + 1];
      for (let i = from + 1; i <= to; i++) {
        const x = s.pts[i * 2], y = s.pts[i * 2 + 1];
        if (i < to && Math.hypot(x - lx, y - ly) < 0.6) continue;
        d += `L${f(x)} ${f(y + dy)}`;
        lx = x;
        ly = y;
      }
      return d;
    };
    let d = line(0, s.w.length - 1, 0);
    // every other line runs right to left, which shortens pen travel
    if (idx % 2) d = reverse(d);
    paths.push(d);
    // shadow tone: an extra pass beside the line wherever the ribbon is heavy
    let from = -1;
    for (let i = 0; i <= s.w.length; i++) {
      const heavy = i < s.w.length && s.w[i] > 0.62;
      if (heavy && from < 0) from = i;
      if (!heavy && from >= 0) {
        if (i - 1 - from > 4) paths.push(line(from, i - 1, 0.36));
        from = -1;
      }
    }
  });
  const plates = model.layout.plates
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="3"/>`)
    .join('');
  const texts = model.texts.filter((t) => t.part !== 'stamp').map((t) => `<path d="${t.d}"/>`).join('\n');
  let ruler = '';
  if (model.ruler) {
    const { x, y0, y1 } = model.ruler;
    ruler = `<path d="M${x} ${f(y0)}V${f(y1)}M${x - 2.6} ${f(y0)}h5.2M${x - 2.6} ${f(y1)}h5.2"/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" fill="none" stroke="#14283F" stroke-linecap="round" stroke-linejoin="round">
<title>${escape(model.title)}</title>
<desc>${escape(model.caption.join(' '))}</desc>
<g inkscape:groupmode="layer" inkscape:label="1 terrain" stroke-width="0.35">
${paths.map((d) => `<path d="${d}"/>`).join('\n')}
</g>
<g inkscape:groupmode="layer" inkscape:label="2 plate and lettering" stroke-width="0.12">
${plates}
${ruler}
${texts}
</g>
</svg>
`;
}

function reverse(d: string): string {
  const pts = d.slice(1).split('L');
  return 'M' + pts.reverse().join('L');
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
