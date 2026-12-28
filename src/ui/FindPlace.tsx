import { lazy, Suspense, useEffect, useState } from 'react';
import { search, type Hit } from '../geo/search';
import { PRESETS } from '../geo/places';
import { STR } from '../strings';

const IndexSheet = lazy(() => import('./IndexSheet'));

export type Target = { name: string; lat: number; lon: number; plateM: number } | { preset: string };

export function FindPlace({ onPick, onCancel, error, second }: { onPick: (t: Target) => void; onCancel?: () => void; error: string | null; second: boolean }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [coords, setCoords] = useState('');
  const [showCoords, setShowCoords] = useState(false);
  const [bad, setBad] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits(null);
      setState('idle');
      return;
    }
    const ctrl = new AbortController();
    const id = setTimeout(() => {
      setState('busy');
      search(q.trim(), ctrl.signal)
        .then((h) => {
          setHits(h);
          setState('idle');
        })
        .catch(() => !ctrl.signal.aborted && setState('failed'));
    }, 300);
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [q]);

  return (
    <div className="find">
      <div className="find-ask">
        <h1>{second ? 'Which ground goes beside it?' : STR.whichGround}</h1>
        {!second && <p>{STR.intro}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={STR.searchPh} aria-label={STR.searchPh} autoComplete="off" />
        <div aria-live="polite">
          {state === 'busy' && <p className="soft">{STR.searching}</p>}
          {state === 'failed' && <p className="soft">{STR.searchFailed}</p>}
          {hits && !hits.length && state === 'idle' && <p className="soft">{STR.noHits}</p>}
        </div>
        {hits && hits.length > 0 ? (
          <ul className="places">
            {hits.map((h, i) => (
              <li key={i}>
                <button onClick={() => onPick({ name: h.name, lat: h.lat, lon: h.lon, plateM: 6000 })}>
                  <b>{h.name}</b>
                  <i>{h.detail}</i>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="places">
            {PRESETS.map((p) => (
              <li key={p.id}>
                <button onClick={() => onPick({ preset: p.id })}>
                  <b>{p.name}</b>
                  <i>{p.note}</i>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className="link" aria-expanded={showCoords} onClick={() => setShowCoords((v) => !v)}>
          {STR.orCoords}
        </button>
        {showCoords && (
          <form
            className="coords"
            onSubmit={(e) => {
              e.preventDefault();
              const m = coords.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/);
              if (!m || Math.abs(+m[1]) > 84 || Math.abs(+m[2]) > 180) return setBad(true);
              setBad(false);
              onPick({ name: STR.unnamed, lat: +m[1], lon: +m[2], plateM: 6000 });
            }}
          >
            <input value={coords} onChange={(e) => setCoords(e.target.value)} placeholder={STR.coordsPh} aria-label={STR.coords} autoFocus />
            <button className="slip">{STR.go}</button>
            {bad && <p className="error" role="alert">{STR.coordsBad}</p>}
          </form>
        )}
        {onCancel && (
          <button className="link" onClick={onCancel}>
            {STR.close}
          </button>
        )}
      </div>
      <Suspense fallback={<div className="index-sheet empty" />}>
        <IndexSheet focus={null} onPick={(f) => onPick({ name: STR.unnamed, ...f })} />
      </Suspense>
    </div>
  );
}
