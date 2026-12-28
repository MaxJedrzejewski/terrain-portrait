import { plateMark, tooth, type Ctx } from './paper';
import type { PrintModel } from '../render/model';

export const engraving = {
  line: '#14283F',
  caption: '#14283F',
  tonality: 'ink' as const,
  paper(ctx: Ctx, model: PrintModel, s: number) {
    const { w, h } = model.layout;
    ctx.fillStyle = '#EDEEE8';
    ctx.fillRect(0, 0, w * s, h * s);
    plateMark(ctx, model, s);
    tooth(ctx, w, h, s);
  },
};
