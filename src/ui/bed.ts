/** Fine directional grain for the steel press bed, drawn once. */
export function steelGrain(): string {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  let s = 3;
  const rand = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const light = rand() < 0.5;
    ctx.fillStyle = light ? `rgba(210,225,220,${0.02 + rand() * 0.055})` : `rgba(5,15,15,${0.03 + rand() * 0.08})`;
    const x = rand() * 640, y = Math.floor(rand() * 320), w = 30 + rand() * 260;
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x - 640, y, w, 1);
  }
  return c.toDataURL('image/png');
}
