import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import { STR } from '../strings';

/** Our own one-ink map: hillshade in Prussian ink on rag, water and a few place names. */
const STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    dem: {
      type: 'raster-dem',
      tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
      tileSize: 512,
      encoding: 'terrarium',
      maxzoom: 12,
      attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>',
    },
    ofm: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://openmaptiles.org">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    },
  },
  layers: [
    { id: 'rag', type: 'background', paint: { 'background-color': '#EDEEE8' } },
    {
      id: 'shade',
      type: 'hillshade',
      source: 'dem',
      paint: {
        'hillshade-shadow-color': '#14283F',
        'hillshade-highlight-color': '#ffffff',
        'hillshade-accent-color': '#14283F',
        'hillshade-exaggeration': 0.75,
        'hillshade-illumination-direction': 315,
      },
    },
    { id: 'water', type: 'fill', source: 'ofm', 'source-layer': 'water', paint: { 'fill-color': '#D6D9D2', 'fill-outline-color': '#14283F' } },
    {
      id: 'peaks',
      type: 'symbol',
      source: 'ofm',
      'source-layer': 'mountain_peak',
      minzoom: 10,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Italic'], 'text-size': 13 },
      paint: { 'text-color': '#14283F', 'text-halo-color': '#EDEEE8', 'text-halo-width': 1.6 },
    },
    {
      id: 'places',
      type: 'symbol',
      source: 'ofm',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['country', 'city', 'town', 'village']]],
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13 },
      paint: { 'text-color': '#14283F', 'text-halo-color': '#EDEEE8', 'text-halo-width': 1.6 },
    },
  ],
};

export interface Framed {
  lat: number;
  lon: number;
  plateM: number;
}

export default function IndexSheet({ focus, onPick }: { focus: { lat: number; lon: number } | null; onPick: (f: Framed) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [km, setKm] = useState(6);
  const [framePx, setFramePx] = useState(160);
  const [center, setCenter] = useState({ lat: 49.2522, lon: 19.934 });
  const kmRef = useRef(km);
  kmRef.current = km;

  const measure = () => {
    const m = map.current;
    if (!m) return;
    const c = m.getCenter();
    setCenter({ lat: c.lat, lon: c.lng });
    const mPerPx = (40075016 * Math.cos((c.lat * Math.PI) / 180)) / (512 * 2 ** m.getZoom());
    setFramePx((kmRef.current * 1000) / mPerPx);
  };

  useEffect(() => {
    let dead = false;
    import('maplibre-gl').then((maplibregl) => {
      if (dead || !box.current) return;
      maplibregl.setWorkerUrl(workerUrl);
      const m = new maplibregl.Map({
        container: box.current,
        style: STYLE,
        center: [19.934, 49.2522],
        zoom: 10.6,
        maxZoom: 13.5,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: { compact: true },
      });
      m.touchZoomRotate.disableRotation();
      m.on('move', measure);
      m.on('load', measure);
      map.current = m;
      measure();
    });
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (focus) map.current?.jumpTo({ center: [focus.lon, focus.lat], zoom: 11 });
  }, [focus]);
  useEffect(measure, [km]);

  return (
    <div className="index-sheet">
      <div className="index-map">
        <div ref={box} className="index-gl" />
        <div className="crop" style={{ width: framePx, height: framePx }} aria-hidden="true" />
      </div>
      <div className="index-foot">
        <label>
          <span>
            {STR.frameSide} <b>{km} km</b>
          </span>
          <input type="range" min={3} max={25} step={1} value={km} onChange={(e) => setKm(+e.target.value)} />
        </label>
        <button className="link ink" onClick={() => onPick({ ...center, plateM: km * 1000 })}>
          {STR.takeFrame}
        </button>
      </div>
      <p className="hint">{STR.sheetHint}</p>
    </div>
  );
}
