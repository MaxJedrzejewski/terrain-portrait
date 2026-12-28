import { getPosition } from 'suncalc';
import { DateTime } from 'luxon';

export interface Moment {
  /** local calendar date at the place, YYYY-MM-DD */
  date: string;
  /** local wall-clock minutes after midnight at the place */
  minutes: number;
}

export interface Light {
  /** degrees clockwise from north */
  azimuth: number;
  /** degrees above the horizon */
  altitude: number;
  requested: number;
  lit: number;
  status: 'ok' | 'night' | 'low' | 'polar';
}

export const MIN_ALT = 4;

export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

export function sunAt(lat: number, lon: number, tz: string, date: string, minutes: number) {
  const d = DateTime.fromISO(date, { zone: tz }).set({ hour: Math.floor(minutes / 60), minute: Math.floor(minutes % 60) });
  return getPosition(d.toJSDate(), lat, lon);
}

/** Sun altitude over the whole local day, every `step` minutes. */
export function dayPath(lat: number, lon: number, tz: string, date: string, step = 10) {
  const out: Array<{ m: number; altitude: number; azimuth: number }> = [];
  for (let m = 0; m < 1440; m += step) out.push({ m, ...sunAt(lat, lon, tz, date, m) });
  return out;
}

/** The "usable light" rule: below 4 degrees, take the nearest usable time of the same day. */
export function lightFor(lat: number, lon: number, tz: string, moment: Moment): Light {
  const at = sunAt(lat, lon, tz, moment.date, moment.minutes);
  if (at.altitude >= MIN_ALT)
    return { azimuth: at.azimuth, altitude: at.altitude, requested: moment.minutes, lit: moment.minutes, status: 'ok' };
  for (let d = 1; d < 1440; d++) {
    for (const m of [moment.minutes - d, moment.minutes + d]) {
      if (m < 0 || m >= 1440) continue;
      const p = sunAt(lat, lon, tz, moment.date, m);
      if (p.altitude >= MIN_ALT)
        return { azimuth: p.azimuth, altitude: p.altitude, requested: moment.minutes, lit: m, status: at.altitude < 0 ? 'night' : 'low' };
    }
  }
  return { azimuth: 315, altitude: 35, requested: moment.minutes, lit: moment.minutes, status: 'polar' };
}
