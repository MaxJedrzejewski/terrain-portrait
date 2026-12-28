// Downloads Mapterhorn Terrarium tiles for the starting places and writes compact height grids.
// Run: npm run presets
import sharp from 'sharp';
import { writeFile, mkdir } from 'node:fs/promises';
import tzlookup from '@photostructure/tz-lookup';

const N = 512;
const T = 512;
const MARGIN = 1.25;
const out = new URL('../public/presets/', import.meta.url);

const PRESETS = [
  { id: 'giewont', name: 'Giewont', lat: 49.2620, lon: 19.9340, plateM: 5600,
    credit: 'Terrain © Mapterhorn: GUGiK (Poland), DMR 5.0 (Slovakia), Copernicus GLO-30',
    moment: { date: '2021-06-12', minutes: 18 * 60 + 30 }, view: { azimuth: 180, elevation: 30, zoom: 1, exag: 1.7 } },
  { id: 'hel', name: 'Hel Peninsula', lat: 54.6205, lon: 18.7860, plateM: 7000,
    credit: 'Terrain © Mapterhorn: GUGiK (Poland), Copernicus GLO-30',
    moment: { date: '2022-08-03', minutes: 19 * 60 + 10 }, view: { azimuth: 45, elevation: 45, zoom: 1 } },
  { id: 'kampinos', name: 'Kampinos', lat: 52.3170, lon: 20.5650, plateM: 4600,
    credit: 'Terrain © Mapterhorn: GUGiK (Poland), Copernicus GLO-30',
    moment: { date: '2023-10-14', minutes: 16 * 60 + 40 }, view: { azimuth: 0, elevation: 42, zoom: 1 } },
  { id: 'matterhorn', name: 'Matterhorn', lat: 45.9763, lon: 7.6586, plateM: 7600,
    credit: 'Terrain © Mapterhorn: swissALTI3D (swisstopo), Regione Valle d’Aosta, Copernicus GLO-30',
    moment: { date: '2022-07-20', minutes: 7 * 60 + 15 }, view: { azimuth: 225, elevation: 42, zoom: 1 } },
];

const merc = (lat, lon) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};

async function tile(z, x, y) {
  const res = await fetch(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`);
  if (!res.ok) throw new Error(`tile ${z}/${x}/${y}: ${res.status}`);
  const { data, info } = await sharp(Buffer.from(await res.arrayBuffer())).raw().toBuffer({ resolveWithObject: true });
  const h = new Float32Array(info.width * info.height);
  for (let i = 0; i < h.length; i++) {
    const p = i * info.channels;
    h[i] = data[p] * 256 + data[p + 1] + data[p + 2] / 256 - 32768;
  }
  return h;
}

await mkdir(out, { recursive: true });
for (const p of PRESETS) {
  const regionM = p.plateM * MARGIN;
  const coslat = Math.cos((p.lat * Math.PI) / 180);
  const z = Math.max(7, Math.min(14, Math.round(Math.log2((40075016 * coslat) / (T * (regionM / N))))));
  const world = T * 2 ** z;
  const toPx = (e, n) => {
    const [x, y] = merc(p.lat + n / 111320, p.lon + e / (111320 * coslat));
    return [x * world - 0.5, y * world - 0.5];
  };
  const cache = new Map();
  const at = async (px, py) => {
    const tx = Math.floor(px / T), ty = Math.floor(py / T), k = `${tx},${ty}`;
    if (!cache.has(k)) cache.set(k, await tile(z, tx, ty));
    return cache.get(k)[(py - ty * T) * T + (px - tx * T)];
  };
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const [px, py] = toPx((i / (N - 1) - 0.5) * regionM, (0.5 - j / (N - 1)) * regionM);
      const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      const a = await at(ix, iy), b = await at(ix + 1, iy), c = await at(ix, iy + 1), d = await at(ix + 1, iy + 1);
      const top = a + (b - a) * fx;
      h[j * N + i] = Math.max(0, top + (c + (d - c) * fx - top) * fy);
    }
  }
  let min = Infinity, max = -Infinity;
  for (const v of h) { if (v < min) min = v; if (v > max) max = v; }
  const scale = (max - min) / 65535 || 1;
  const q = new Uint16Array(N * N);
  for (let i = 0; i < q.length; i++) q[i] = Math.round((h[i] - min) / scale);
  await writeFile(new URL(`${p.id}.bin`, out), Buffer.from(q.buffer));
  await writeFile(new URL(`${p.id}.json`, out), JSON.stringify({
    name: p.name, lat: p.lat, lon: p.lon, tz: tzlookup(p.lat, p.lon), n: N, plateM: p.plateM, regionM,
    offset: min, scale, moment: p.moment, view: p.view, credit: p.credit,
  }, null, 2) + '\n');
  console.log(p.id, `z${z}`, cache.size, 'tiles', `${min.toFixed(0)}..${max.toFixed(0)} m`);
}
