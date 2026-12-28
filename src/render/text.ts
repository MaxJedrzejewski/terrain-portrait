import { parse, type Font } from 'opentype.js';

export interface FontSet {
  pencil: Font;
  caption: Font;
  stampFace: Font;
}

let cached: Promise<FontSet> | null = null;

const load = async (name: string) => parse(await (await fetch(`/fonts/${name}.ttf`)).arrayBuffer());

/** Print lettering is converted to paths, so screen, PNG and SVG never depend on installed fonts. */
export function loadFonts(): Promise<FontSet> {
  cached ??= Promise.all([load('rainbow'), load('besley-400'), load('besley-800')]).then(([pencil, caption, stampFace]) => ({
    pencil,
    caption,
    stampFace,
  }));
  return cached;
}

export function textPath(font: Font, text: string, x: number, y: number, size: number, anchor: 'start' | 'middle' | 'end' = 'start') {
  const width = font.getAdvanceWidth(text, size);
  const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  const d = font.getPath(text, left, y, size).toPathData(3);
  return { d, width };
}
