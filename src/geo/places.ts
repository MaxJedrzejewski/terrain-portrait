import { prepare, type Place } from './grid';
import { loadTerrain } from './tiles';
import { STR } from '../strings';
import type { Moment } from '../sun/sun';
import type { View } from '../render/model';

export interface Preset {
  id: string;
  name: string;
  note: string;
}

export const PRESETS: Preset[] = [
  { id: 'giewont', name: 'Giewont', note: 'Tatra Mountains, the sleeping knight' },
  { id: 'hel', name: 'Hel Peninsula', note: 'a spit of sand in the Baltic' },
  { id: 'kampinos', name: 'Kampinos dunes', note: 'flat forest, inland dunes' },
  { id: 'matterhorn', name: 'Matterhorn', note: 'Pennine Alps' },
];

export interface PresetData {
  place: Place;
  moment: Moment;
  view: Pick<View, 'azimuth' | 'elevation' | 'zoom'> & { exag?: number };
}

const cache = new Map<string, Promise<PresetData>>();

export function loadPreset(id: string): Promise<PresetData> {
  let p = cache.get(id);
  if (!p) {
    p = (async () => {
      const [meta, bin] = await Promise.all([
        fetch(`/presets/${id}.json`).then((r) => r.json()),
        fetch(`/presets/${id}.bin`).then((r) => r.arrayBuffer()),
      ]);
      const q = new Uint16Array(bin);
      const h = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) h[i] = meta.offset + q[i] * meta.scale;
      const grid = prepare({ n: meta.n, regionM: meta.regionM, h }, meta.plateM);
      const place: Place = { id, name: meta.name, lat: meta.lat, lon: meta.lon, tz: meta.tz, plateM: meta.plateM, grid, credit: meta.credit };
      return { place, moment: meta.moment, view: meta.view };
    })();
    cache.set(id, p);
    p.catch(() => cache.delete(id));
  }
  return p;
}

export async function loadPlace(
  target: { name: string; lat: number; lon: number; plateM: number },
  signal: AbortSignal,
  onProgress: (partial: Place, done: number, total: number) => void,
): Promise<Place> {
  const { default: tzlookup } = await import('@photostructure/tz-lookup');
  const base = {
    id: `${target.lat.toFixed(5)},${target.lon.toFixed(5)},${Math.round(target.plateM)}`,
    name: target.name,
    lat: target.lat,
    lon: target.lon,
    plateM: target.plateM,
    tz: tzlookup(target.lat, target.lon),
    credit: STR.creditTerrain,
  };
  const { grid, usedAws } = await loadTerrain(target.lat, target.lon, target.plateM, signal, (g, d, t) =>
    onProgress({ ...base, grid: g }, d, t),
  );
  return { ...base, grid: prepare(grid, target.plateM), credit: usedAws ? STR.creditTerrainAws : STR.creditTerrain };
}
