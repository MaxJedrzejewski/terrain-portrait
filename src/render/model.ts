import { sample, plateStats, type HeightGrid, type Place, type PlateStats } from '../geo/grid';
import { castShadows } from '../sun/shadows';
import { hhmm, lightFor, type Light, type Moment } from '../sun/sun';
import { hiddenLines, type LineSet } from './hiddenLine';
import { textPath, type FontSet } from './text';

export interface View {
  /** camera heading, degrees clockwise from north (180 = looking south) */
  azimuth: number;
  /** degrees above the horizontal, clamped so the view is never top-down */
  elevation: number;
  zoom: number;
  /** vertical exaggeration */
  exag: number;
}

export const ELEVATION: [number, number] = [25, 65];
export const rad = (d: number) => (d * Math.PI) / 180;

export interface Rect { x: number; y: number; w: number; h: number }

export interface SheetLayout {
  w: number;
  h: number;
  images: Rect[];
  plates: Rect[];
  /** pencil line baseline, mm */
  pencilY: number;
  captionY: number;
  stamp: { x: number; y: number; r: number };
  ruler?: { x: number; y0: number; y1: number; horizontal: boolean };
}

export const LAYOUTS = {
  single: {
    w: 297, h: 420,
    images: [{ x: 29, y: 34, w: 239, h: 290 }],
    plates: [{ x: 19, y: 22, w: 259, h: 314 }],
    pencilY: 357, captionY: 372,
    stamp: { x: 262, y: 388, r: 12 },
  },
  diptych: {
    w: 420, h: 297,
    images: [{ x: 23, y: 27, w: 170, h: 174 }, { x: 227, y: 27, w: 170, h: 174 }],
    plates: [{ x: 16, y: 18, w: 184, h: 192 }, { x: 220, y: 18, w: 184, h: 192 }],
    pencilY: 232, captionY: 247,
    stamp: { x: 389, y: 266, r: 11 },
    ruler: { x: 210, y0: 60, y1: 190, horizontal: false },
  },
  stacked: {
    w: 297, h: 420,
    images: [{ x: 29, y: 26, w: 239, h: 145 }, { x: 29, y: 193, w: 239, h: 145 }],
    plates: [{ x: 19, y: 17, w: 259, h: 163 }, { x: 19, y: 184, w: 259, h: 163 }],
    pencilY: 366, captionY: 379,
    stamp: { x: 266, y: 398, r: 11 },
    ruler: { x: 287, y0: 60, y1: 300, horizontal: false },
  },
} satisfies Record<string, SheetLayout>;

export type LayoutName = keyof typeof LAYOUTS;

/** The ground rectangle that prints: `W` across the line of sight, `D` away from the viewer. */
export function frameFor(plateM: number, elevation: number, zoom: number, aspect: number) {
  const k = Math.min(1.85, Math.max(0.8, (aspect * 0.72) / Math.sin(rad(elevation))));
  const W = (plateM * 0.99) / Math.hypot(1, k) / zoom;
  return { W, D: W * k };
}

/** Lines per plate. The print and the engraved preview on the copper use the same number. */
export const profileCount = (layout: LayoutName, relief: number) => (layout === 'stacked' ? 68 : layout === 'diptych' || relief < 120 ? 96 : 128);

export function autoExag(place: Place, W: number, cap = 6): number {
  const { relief } = plateStats(place.grid, place.plateM);
  const e = (0.3 * W) / Math.max(1, relief);
  return Math.round(Math.min(cap, Math.max(1, e)) * 10) / 10;
}

export interface TextItem { d: string; part: 'base' | 'pencil' | 'stamp' }

export interface PanelModel {
  place: Place;
  view: View;
  light: Light;
  moment: Moment;
  stats: PlateStats;
  W: number;
  D: number;
  exag: number;
  lines: LineSet;
  /** millimetres per metre */
  k: number;
  /** sheet position (mm) of the world origin: the plate centre at base height */
  ox: number;
  oy: number;
  /** content bounds on the sheet, mm */
  top: number;
  bottom: number;
}

export interface PrintModel {
  layoutName: LayoutName;
  layout: SheetLayout;
  panels: PanelModel[];
  texts: TextItem[];
  title: string;
  caption: string[];
  /** screen-space direction towards the sun, for the plate mark */
  lightDir: [number, number];
  ruler?: { x: number; y0: number; y1: number };
  seed: number;
}

export interface PanelInput {
  place: Place;
  view: View;
  moment: Moment;
  shadows?: Float32Array;
}

export interface BuildOptions {
  layout: LayoutName;
  scaleMode?: 'same' | 'own';
  title?: string;
  fonts: FontSet;
  columns?: number;
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const pencilDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
};

const coord = (lat: number, lon: number) =>
  `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;

export function lightSentence(light: Light): string {
  const sun = `Sun ${Math.round(light.altitude)}° up, azimuth ${Math.round(light.azimuth)}°`;
  if (light.status === 'ok') return `${hhmm(light.lit)} local time. ${sun}.`;
  if (light.status === 'night') return `${hhmm(light.requested)}, sun below the horizon. Lit as at ${hhmm(light.lit)}.`;
  if (light.status === 'low') return `${hhmm(light.requested)}, sun barely up. Lit as at ${hhmm(light.lit)}.`;
  return `${hhmm(light.requested)}, no usable sun that day. Lit from the north-west.`;
}

const HEADINGS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const heading = (az: number) => HEADINGS[Math.round((((az % 360) + 360) % 360) / 45) % 8];

export function buildPrint(inputs: PanelInput[], opts: BuildOptions): PrintModel {
  const layout: SheetLayout = LAYOUTS[opts.layout];
  const columns = opts.columns ?? 900;
  const diptych = inputs.length > 1;
  const same = (opts.scaleMode ?? 'same') === 'same';

  // one ground width for both places of a diptych
  const first = inputs[0];
  const image = layout.images[0];
  const aspect = image.h / image.w;
  const { W, D } = frameFor(first.place.plateM, first.view.elevation, first.view.zoom, aspect);
  const exags = inputs.map((p) => {
    if (!diptych) return p.view.exag;
    if (same) return Math.min(...inputs.map((q) => autoExag(q.place, W)));
    return autoExag(p.place, W, 25);
  });

  const raw = inputs.map((input, i) => {
    const { place, view, moment } = input;
    const stats = plateStats(place.grid, place.plateM);
    const light = lightFor(place.lat, place.lon, place.tz, moment);
    const shadows = input.shadows ?? castShadows(place.grid, light.azimuth, light.altitude);
    const lines = hiddenLines({
      grid: place.grid, shadows, base: stats.min, exag: exags[i], azimuth: view.azimuth, elevation: view.elevation,
      W, D, columns, profiles: profileCount(opts.layout, stats.relief), light, relief: stats.relief,
    });
    return { place, view, moment, stats, light, lines, exag: exags[i] };
  });

  // same horizontal and vertical millimetres per metre for every panel
  let k = image.w / W;
  for (const r of raw) k = Math.min(k, image.h / (r.lines.yMax - r.lines.yMin));

  const panels: PanelModel[] = raw.map((r, i) => {
    const box = layout.images[i];
    const contentH = (r.lines.yMax - r.lines.yMin) * k;
    const ox = box.x + box.w / 2;
    // sit the landscape a little below the optical centre
    const top = box.y + (box.h - contentH) * 0.56;
    const oy = top + r.lines.yMax * k;
    return { ...r, W, D, k, ox, oy, top, bottom: top + contentH };
  });

  const p0 = panels[0];
  const title = opts.title ?? (diptych ? `${p0.place.name} and ${panels[1].place.name}` : p0.place.name);
  const seed = hashSeed(panels.map((p) => `${p.place.id}|${p.view.azimuth.toFixed(1)}|${p.view.elevation.toFixed(1)}|${p.view.zoom}|${p.moment.date}|${p.moment.minutes}`).join(';'));

  const captionLines: string[] = [];
  if (!diptych) {
    captionLines.push(`${p0.place.name}. ${coord(p0.place.lat, p0.place.lon)}. ${fmtDate(p0.moment.date)}.`);
    captionLines.push(lightSentence(p0.light));
    captionLines.push(`${(W / 1000).toFixed(1)} km of ground, seen looking ${heading(p0.view.azimuth)}. Height exaggerated ${p0.exag.toFixed(1)}×.`);
  } else {
    for (const p of panels)
      captionLines.push(`${p.place.name}, ${coord(p.place.lat, p.place.lon)}, ${Math.round(p.stats.min)} to ${Math.round(p.stats.max)} m, ${p.exag.toFixed(1)}×. ${lightSentence(p.light)}`);
    captionLines.push(`${fmtDate(p0.moment.date)}. ${(W / 1000).toFixed(1)} km of ground each. ${same ? 'Same scale.' : 'Each its own scale.'}`);
  }
  const credits = [...new Set(panels.map((p) => p.place.credit))];
  const caption = [...captionLines, ...credits];

  const f = opts.fonts;
  const texts: TextItem[] = [];
  const left = layout.images[0].x - 10;
  const right = layout.images[layout.images.length - 1].x + layout.images[layout.images.length - 1].w + 10;
  const mid = layout.w / 2;

  texts.push({ part: 'pencil', d: textPath(f.pencil, '1/1', left, layout.pencilY, 8).d });
  let size = 13;
  const maxTitle = (right - left) * 0.56;
  const tw = textPath(f.pencil, title, 0, 0, size).width;
  if (tw > maxTitle) size *= maxTitle / tw;
  texts.push({ part: 'pencil', d: textPath(f.pencil, title, mid, layout.pencilY, size, 'middle').d });
  texts.push({ part: 'pencil', d: textPath(f.pencil, pencilDate(p0.moment.date), right, layout.pencilY, 8, 'end').d });

  const maxW = layout.stamp.x - layout.stamp.r - 6 - left;
  let y = layout.captionY;
  caption.forEach((line, i) => {
    const isCredit = i >= captionLines.length;
    const s = isCredit ? 3.3 : diptych ? 3.7 : 4.3;
    for (const part of wrap(f.caption, line, s, maxW)) {
      texts.push({ part: 'base', d: textPath(f.caption, part, left, y, s).d });
      y += s * 1.38;
    }
    if (i === captionLines.length - 1) y += 0.8;
  });

  const { x: sx, y: sy, r } = layout.stamp;
  texts.push({ part: 'stamp', d: textPath(f.stampFace, 'Terrain', sx, sy - r * 0.34, r * 0.3, 'middle').d });
  texts.push({ part: 'stamp', d: textPath(f.stampFace, 'Portrait', sx, sy + r * 0.56, r * 0.3, 'middle').d });

  const rel = rad(p0.light.azimuth - p0.view.azimuth);
  let ruler: PrintModel['ruler'];
  if (diptych && same && layout.ruler) {
    // a height ruler: the tallest round number of metres that fits
    const mm = (m: number) => m * p0.exag * Math.cos(rad(p0.view.elevation)) * k;
    const tallest = Math.max(...panels.map((p) => p.stats.relief));
    let metres = 100;
    for (const c of [50, 100, 250, 500, 1000, 2000, 2500]) if (c <= Math.max(50, tallest) && mm(c) < 110) metres = c;
    const { x, y0, y1 } = layout.ruler;
    const c = (y0 + y1) / 2;
    ruler = { x, y0: c - mm(metres) / 2, y1: c + mm(metres) / 2 };
    const label = `${metres} m`;
    texts.push({ part: 'base', d: textPath(f.caption, label, x, ruler.y0 - 3, 3.2, 'middle').d });
  }

  return {
    layoutName: opts.layout, layout, panels, texts, title, caption,
    lightDir: [Math.sin(rel), Math.cos(rel)], ruler, seed,
  };
}

function wrap(font: FontSet['caption'], text: string, size: number, maxW: number): string[] {
  const words = text.split(' ');
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && textPath(font, next, 0, 0, size).width > maxW) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export { sample, type HeightGrid };
