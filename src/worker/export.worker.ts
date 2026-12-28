import { expose } from 'comlink';
import { drawPrint } from '../render/canvasPrint';
import { withDpi } from '../render/png';
import type { PrintModel } from '../render/model';
import type { Technique } from '../techniques';

const api = {
  async png(model: PrintModel, technique: Technique, dpi: number): Promise<Blob> {
    const scale = dpi / 25.4;
    const canvas = new OffscreenCanvas(Math.round(model.layout.w * scale), Math.round(model.layout.h * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    drawPrint(ctx, model, { technique, scale, parts: ['paper', 'ink', 'pencil', 'stamp'] });
    // a blank canvas means the device silently refused this size
    if (ctx.getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data[3] === 0) throw new Error('blank canvas');
    return withDpi(await canvas.convertToBlob({ type: 'image/png' }), dpi);
  },
};

export type ExportApi = typeof api;
expose(api);
