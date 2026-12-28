import { MARGIN, type HeightGrid } from './grid';
import { STR } from '../strings';

/** Terrarium tiles: Mapterhorn first, AWS Terrain Tiles when a tile fails. */
const PRIMARY = (z: number, x: number, y: number) => `https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`;
const FALLBACK = (z: number, x: number, y: number) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const T = 512;
const GRID_N = 512;

async function decodeTile(url: string, signal: AbortSignal): Promise<Float32Array> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const size = bmp.width;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  const px = ctx.getImageData(0, 0, size, size).data;
  bmp.close();
  // decode first, then resample heights (never resample the RGB image)
  const raw = new Float32Array(size * size);
  for (let i = 0; i < raw.length; i++) raw[i] = px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768;
  if (size === T) return raw;
  const out = new Float32Array(T * T);
  const s = size / T;
  for (let y = 0; y < T; y++) {
    const fy = Math.min(size - 1.001, Math.max(0, (y + 0.5) * s - 0.5));
    for (let x = 0; x < T; x++) {
      const fx = Math.min(size - 1.001, Math.max(0, (x + 0.5) * s - 0.5));
      const x0 = fx | 0, y0 = fy | 0, i = y0 * size + x0;
      const a = raw[i] + (raw[i + 1] - raw[i]) * (fx - x0);
      const b = raw[i + size] + (raw[i + size + 1] - raw[i + size]) * (fx - x0);
      out[y * T + x] = a + (b - a) * (fy - y0);
    }
  }
  return out;
}

const merc = (lat: number, lon: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};

export interface LoadResult {
  grid: HeightGrid;
  usedAws: boolean;
}

export async function loadTerrain(
  lat: number,
  lon: number,
  plateM: number,
  signal: AbortSignal,
  onProgress?: (grid: HeightGrid, done: number, total: number) => void,
): Promise<LoadResult> {
  const regionM = plateM * MARGIN;
  const coslat = Math.cos((lat * Math.PI) / 180);
  if (Math.abs(lat) > 84) throw new Error(STR.errNoData);
  const z = Math.max(7, Math.min(14, Math.round(Math.log2((40075016 * coslat) / (T * (regionM / GRID_N))))));
  const world = T * 2 ** z;
  const toPx = (east: number, north: number) => {
    const [x, y] = merc(lat + north / 111320, lon + east / (111320 * coslat));
    return [x * world - 0.5, y * world - 0.5];
  };
  const half = regionM / 2;
  const [x0, y0] = toPx(-half, half);
  const [x1, y1] = toPx(half, -half);
  const wanted: Array<[number, number]> = [];
  for (let ty = Math.floor(y0 / T); ty <= Math.floor((y1 + 1) / T); ty++)
    for (let tx = Math.floor(x0 / T); tx <= Math.floor((x1 + 1) / T); tx++) wanted.push([tx, ty]);

  const tiles = new Map<string, Float32Array>();
  const grid: HeightGrid = { n: GRID_N, regionM, h: new Float32Array(GRID_N * GRID_N) };
  let usedAws = false;
  let done = 0;

  const resample = () => {
    const at = (px: number, py: number): number => {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      const t = tiles.get(`${tx},${ty}`);
      return t ? t[(py - ty * T) * T + (px - tx * T)] : NaN;
    };
    for (let j = 0; j < GRID_N; j++) {
      const north = half - (j / (GRID_N - 1)) * regionM;
      for (let i = 0; i < GRID_N; i++) {
        const [px, py] = toPx((i / (GRID_N - 1)) * regionM - half, north);
        const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
        const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
        const top = a + (b - a) * fx;
        const v = top + (c + (d - c) * fx - top) * fy;
        grid.h[j * GRID_N + i] = v > 0 ? v : 0; // NaN (not loaded yet) and sea bed both sit at zero
      }
    }
  };

  // north to south, two at a time, so the relief visibly rises in bands
  let next = 0;
  const count = 2 ** z;
  const worker = async () => {
    while (next < wanted.length) {
      const [tx, ty] = wanted[next++];
      const wx = ((tx % count) + count) % count;
      let data: Float32Array;
      try {
        data = await decodeTile(PRIMARY(z, wx, ty), signal);
      } catch (e) {
        if (signal.aborted) throw e;
        try {
          data = await decodeTile(FALLBACK(z, wx, ty), signal);
          usedAws = true;
        } catch (e2) {
          if (signal.aborted) throw e2;
          throw new Error(STR.errNoData);
        }
      }
      tiles.set(`${tx},${ty}`, data);
      done++;
      if (onProgress) {
        resample();
        onProgress({ ...grid, h: grid.h.slice() }, done, wanted.length);
      }
    }
  };
  await Promise.all([worker(), worker()]);
  resample();
  return { grid, usedAws };
}
