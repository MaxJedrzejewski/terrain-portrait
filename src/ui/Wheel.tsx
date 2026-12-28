import { useRef } from 'react';
import { STR } from '../strings';
import { END } from '../pull/timeline';

/** The press wheel (a star wheel on desktop, a knurled thumbwheel on phones). */
export function Wheel({ t, onScrub, horizontal, rock }: { t: number; onScrub: (t: number) => void; horizontal: boolean; rock?: boolean }) {
  const drag = useRef<{ last: number; t: number; box: DOMRect } | null>(null);
  const angle = t * 105;

  const pos = (e: React.PointerEvent, box: DOMRect) =>
    horizontal ? e.clientX : (Math.atan2(e.clientY - box.y - box.height / 2, e.clientX - box.x - box.width / 2) * 180) / Math.PI;

  return (
    <div
      className={`${horizontal ? 'thumbwheel' : 'wheel'} ${rock ? 'rock' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label={STR.wheel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((t / END) * 100)}
      onPointerDown={(e) => {
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { last: pos(e, box), t, box };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const now = pos(e, d.box);
        let delta = now - d.last;
        if (!horizontal) delta = ((delta + 540) % 360) - 180;
        d.last = now;
        d.t = Math.min(END, Math.max(1.2, d.t + delta / (horizontal ? 70 : 105)));
        onScrub(d.t);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        const step = { ArrowRight: 0.2, ArrowUp: 0.2, ArrowLeft: -0.2, ArrowDown: -0.2 }[e.key];
        if (step) {
          e.preventDefault();
          e.stopPropagation();
          onScrub(Math.min(END, Math.max(1.2, t + step)));
        }
      }}
    >
      {horizontal ? (
        <div className="knurl" style={{ backgroundPositionX: `${t * 70}px` }} />
      ) : (
        <svg viewBox="-60 -60 120 120" aria-hidden="true">
          <g style={{ transform: `rotate(${angle}deg)` }}>
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <rect x="-3.2" y="-52" width="6.4" height="52" rx="2" fill="url(#steelSpoke)" />
                <circle cx="0" cy="-52" r="6.2" fill="url(#steelKnob)" />
              </g>
            ))}
            <circle r="17" fill="url(#steelKnob)" />
            <circle r="6" fill="#2C3535" />
          </g>
          <defs>
            <linearGradient id="steelSpoke" x1="0" x2="1">
              <stop offset="0" stopColor="#4d5756" />
              <stop offset="0.4" stopColor="#c6d0cd" />
              <stop offset="1" stopColor="#5b6664" />
            </linearGradient>
            <radialGradient id="steelKnob" cx="0.35" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#dbe3e1" />
              <stop offset="0.55" stopColor="#8f9b99" />
              <stop offset="1" stopColor="#414b4a" />
            </radialGradient>
          </defs>
        </svg>
      )}
    </div>
  );
}
