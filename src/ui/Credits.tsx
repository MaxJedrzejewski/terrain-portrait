import { useEffect, useRef } from 'react';
import { STR } from '../strings';

export function Credits({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const a = (href: string, text: string) => (
    <a href={href} target="_blank" rel="noreferrer">
      {text}
    </a>
  );
  return (
    <dialog ref={ref} className="credits" onClose={onClose}>
      <h2>{STR.credits}</h2>
      <p>
        Terrain: {a('https://mapterhorn.com/attribution', '© Mapterhorn')}. Starting places use GUGiK (Poland), DMR 5.0 (Slovakia), swissALTI3D
        (swisstopo), Regione Valle d’Aosta and Copernicus GLO-30. When a tile comes from {a('https://github.com/tilezen/joerd/blob/master/docs/attribution.md', 'AWS Terrain Tiles')}: Europe
        terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers.
      </p>
      <p>
        Search: {a('https://photon.komoot.io', 'Photon')} (fallback {a('https://open-meteo.com', 'Open-Meteo')}). Index sheet: {a('https://openfreemap.org', 'OpenFreeMap')},{' '}
        {a('https://openmaptiles.org', 'OpenMapTiles')}, © {a('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')}.
      </p>
      <p>Type: Besley, Schibsted Grotesk and Over the Rainbow, under the SIL Open Font License.</p>
      <p>
        Stacked profiles became famous through Harold Craft’s 1970 plot of pulsar CP 1919. Drawing terrain that way on the web owes a lot to{' '}
        {a('https://github.com/anvaka/peak-map', 'anvaka’s peak-map')}. Here the lines are cut across your line of sight and weighted by the sun of one moment.
      </p>
      <p>{a('https://github.com/MaxJedrzejewski/terrain-portrait', 'Source on GitHub')}</p>
      <button className="slip" onClick={() => ref.current?.close()}>
        {STR.close}
      </button>
    </dialog>
  );
}
