// MapLibre's worker must be served exactly as published: re-bundling it breaks it in production.
import { copyFile, mkdir } from 'node:fs/promises';

const from = new URL('../node_modules/maplibre-gl/dist/', import.meta.url);
const to = new URL('../public/maplibre/', import.meta.url);
await mkdir(to, { recursive: true });
for (const f of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) await copyFile(new URL(f, from), new URL(f, to));
