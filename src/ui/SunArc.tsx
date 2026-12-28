import { useMemo, useRef } from 'react';
import { dayPath, hhmm, MIN_ALT } from '../sun/sun';
import { STR } from '../strings';

/** The day's real altitude curve. Drag the sun along it. */
export function SunArc(props: {
  lat: number;
  lon: number;
  tz: string;
  date: string;
  minutes: number;
  width: number;
  height: number;
  place: string;
  onChange: (m: number) => void;
  onRelease: () => void;
}) {
  const { width: w, height: h } = props;
  const path = useMemo(() => dayPath(props.lat, props.lon, props.tz, props.date, 5), [props.lat, props.lon, props.tz, props.date]);
  const up = path.filter((p) => p.altitude >= 0);
  const first = up.length ? up[0].m : 0;
  const last = up.length ? up[up.length - 1].m : 1435;
  const top = Math.max(12, ...path.map((p) => p.altitude));
  const pad = 26;
  const x = (m: number) => pad + ((m - first) / Math.max(1, last - first)) * (w - pad * 2);
  const y = (alt: number) => h - 14 - (Math.max(0, alt) / top) * (h - 40);
  const d = up.map((p, i) => `${i ? 'L' : 'M'}${x(p.m).toFixed(1)} ${y(p.altitude).toFixed(1)}`).join('');
  const shown = Math.min(last, Math.max(first, props.minutes));
  const now = path[Math.min(path.length - 1, Math.round(shown / 5))];
  const dragging = useRef(false);

  const set = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - box.x - pad) / (box.width - pad * 2);
    props.onChange(Math.round((first + Math.min(1, Math.max(0, f)) * (last - first)) / 5) * 5);
  };

  return (
    <svg
      className="sun-arc"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => dragging.current && set(e)}
      onPointerUp={() => {
        dragging.current = false;
        props.onRelease();
      }}
    >
      <path d={d} fill="none" stroke="var(--chalk-soft)" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />
      <line x1={x(first) - 10} x2={x(first) + 10} y1={y(0)} y2={y(0)} stroke="var(--chalk-soft)" />
      <line x1={x(last) - 10} x2={x(last) + 10} y1={y(0)} y2={y(0)} stroke="var(--chalk-soft)" />
      <g
        className="sun-handle"
        role="slider"
        tabIndex={0}
        aria-label={STR.sunHandle}
        aria-valuemin={first}
        aria-valuemax={last}
        aria-valuenow={shown}
        aria-valuetext={STR.sunAt(hhmm(props.minutes), props.place)}
        transform={`translate(${x(shown)} ${y(now.altitude)})`}
        onKeyDown={(e) => {
          const step = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 }[e.key];
          if (!step) return;
          e.preventDefault();
          e.stopPropagation();
          props.onChange(Math.min(1435, Math.max(0, props.minutes + step)));
        }}
      >
        <circle r="22" fill="transparent" />
        <circle className="ring" r="16" fill="none" />
        <circle r="9" fill={now.altitude >= MIN_ALT ? 'var(--sun)' : 'var(--bed-deep)'} stroke="var(--sun)" strokeWidth="2" />
      </g>
    </svg>
  );
}
