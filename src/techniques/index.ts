import { engraving } from './engraving';
import { cyanotype } from './cyanotype';

export const TECHNIQUES = { engraving, cyanotype };
export type Technique = keyof typeof TECHNIQUES;
