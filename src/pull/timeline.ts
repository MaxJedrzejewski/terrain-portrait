/** "The pull" as a pure function of time, so the wheel can scrub it both ways. */
export const END = 5.7;

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (at(x1, x2, m) < x) lo = m;
      else hi = m;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

export const steel = bezier(0.65, 0, 0.35, 1);
export const paperEase = bezier(0.2, 0.8, 0.2, 1);

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

export function frame(t: number) {
  return {
    sun: steel(span(t, 0, 1.2)),
    camera: steel(span(t, 1.2, 2.0)),
    drop: paperEase(span(t, 1.35, 2.0)),
    roller: steel(span(t, 2.0, 3.6)),
    peel: steel(span(t, 3.6, 4.6)),
    pencil: span(t, 4.65, 5.55),
    stamp: span(t, 5.35, 5.65),
  };
}
