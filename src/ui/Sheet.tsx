import { useEffect, useRef } from 'react';
import type { PrintModel } from '../render/model';
import { drawPrint, type Part } from '../render/canvasPrint';
import type { Technique } from '../techniques';

export function PrintCanvas(props: {
  model: PrintModel;
  technique: Technique;
  width: number;
  parts: Part[];
  inkAlpha?: number;
  className?: string;
  style?: React.CSSProperties;
  maxDpr?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { model, technique, width, inkAlpha } = props;
  const parts = props.parts.join(',');
  useEffect(() => {
    const cv = ref.current!;
    const dpr = Math.min(props.maxDpr ?? 2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(width * dpr));
    const scale = W / model.layout.w;
    cv.width = W;
    cv.height = Math.round(model.layout.h * scale);
    const ctx = cv.getContext('2d')!;
    drawPrint(ctx, model, { technique, scale, parts: parts.split(',') as Part[], inkAlpha });
  }, [model, technique, width, parts, inkAlpha, props.maxDpr]);
  return <canvas ref={ref} className={props.className} style={props.style} />;
}

/** A slightly irregular deckle edge, the same every time. */
export const DECKLE = (() => {
  let s = 5;
  const rand = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const pts: string[] = [];
  const N = 46;
  const j = () => (rand() * 0.34).toFixed(3);
  for (let i = 0; i <= N; i++) pts.push(`${((i / N) * 100).toFixed(2)}% ${j()}%`);
  for (let i = 1; i <= N; i++) pts.push(`calc(100% - ${j()}%) ${((i / N) * 100).toFixed(2)}%`);
  for (let i = N - 1; i >= 0; i--) pts.push(`${((i / N) * 100).toFixed(2)}% calc(100% - ${j()}%)`);
  for (let i = N - 1; i > 0; i--) pts.push(`${j()}% ${((i / N) * 100).toFixed(2)}%`);
  return `polygon(${pts.join(',')})`;
})();
