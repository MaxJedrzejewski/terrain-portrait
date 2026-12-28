export interface Hit {
  name: string;
  detail: string;
  lat: number;
  lon: number;
}

/** Photon (OpenStreetMap), with Open-Meteo geocoding as the fallback. Never Nominatim. */
export async function search(q: string, signal: AbortSignal): Promise<Hit[]> {
  try {
    // no `lang` parameter: Polish places come back with Polish names
    const res = await fetch(`https://photon.komoot.io/api/?limit=6&q=${encodeURIComponent(q)}`, { signal });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();
    return (data.features as any[]).map((f) => ({
      name: f.properties.name ?? q,
      detail: [f.properties.city, f.properties.state, f.properties.country].filter(Boolean).join(', '),
      lon: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
    }));
  } catch (e) {
    if (signal.aborted) throw e;
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&name=${encodeURIComponent(q)}`, { signal });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json();
    return ((data.results ?? []) as any[]).map((r) => ({
      name: r.name,
      detail: [r.admin1, r.country].filter(Boolean).join(', '),
      lat: r.latitude,
      lon: r.longitude,
    }));
  }
}
