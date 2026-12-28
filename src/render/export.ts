import { wrap, releaseProxy } from 'comlink';
import type { ExportApi } from '../worker/export.worker';
import type { PrintModel } from './model';
import type { Technique } from '../techniques';
import { toSvg } from './svg';

const slug = (s: string) =>
  s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'print';

async function deliver(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function downloadPng(model: PrintModel, technique: Technique): Promise<string> {
  const worker = new Worker(new URL('../worker/export.worker.ts', import.meta.url), { type: 'module' });
  const api = wrap<ExportApi>(worker);
  try {
    let paper = 'a3';
    let blob: Blob;
    try {
      blob = await api.png(model, technique, 300);
    } catch {
      paper = 'a4';
      blob = await api.png(model, technique, 212); // A4 worth of pixels
    }
    const name = `terrain-portrait-${slug(model.title)}-${technique}-${paper}.png`;
    await deliver(blob, name);
    return name;
  } finally {
    api[releaseProxy]();
    worker.terminate();
  }
}

export async function downloadSvg(model: PrintModel): Promise<string> {
  const name = `terrain-portrait-${slug(model.title)}-plotter.svg`;
  await deliver(new Blob([toSvg(model)], { type: 'image/svg+xml' }), name);
  return name;
}
