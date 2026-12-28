import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Plate, type ScreenView } from './scene/Plate';
import { loadPlace, loadPreset } from './geo/places';
import { plateStats, type Place } from './geo/grid';
import { buildPrint, profileCount, autoExag, frameFor, lightSentence, LAYOUTS, ELEVATION, type LayoutName, type PrintModel, type View } from './render/model';
import { loadFonts, type FontSet } from './render/text';
import { downloadPng, downloadSvg } from './render/export';
import { lightFor, hhmm, MIN_ALT, dayPath, type Light, type Moment } from './sun/sun';
import { castShadows } from './sun/shadows';
import { TECHNIQUES, type Technique } from './techniques';
import { frame, END } from './pull/timeline';
import { PrintCanvas, DECKLE } from './ui/Sheet';
import { Wheel } from './ui/Wheel';
import { SunArc } from './ui/SunArc';
import { FindPlace, type Target } from './ui/FindPlace';
import { Credits } from './ui/Credits';
import { useViewport } from './ui/useViewport';
import { steelGrain } from './ui/bed';
import { STR } from './strings';

interface Panel {
  place: Place;
  view: View;
  moment: Moment;
}

const emptyPlace: Place = {
  id: 'empty', name: '', lat: 49.25, lon: 19.93, tz: 'Europe/Warsaw', plateM: 5600, credit: '',
  grid: { n: 2, regionM: 7000, h: new Float32Array(4) },
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const seen = () => {
  try {
    return sessionStorage.getItem('tp-pulled') === '1';
  } catch {
    return false;
  }
};

export default function App() {
  const vp = useViewport();
  const [screen, setScreen] = useState<'sheet' | 'find' | 'compose'>('sheet');
  const [panels, setPanels] = useState<Panel[]>([]);
  const [fonts, setFonts] = useState<FontSet | null>(null);
  const [technique, setTechnique] = useState<Technique>('engraving');
  const [previous, setPrevious] = useState<{ model: PrintModel; technique: Technique } | null>(null);
  const [scaleMode, setScaleMode] = useState<'same' | 'own'>('same');
  const [title, setTitle] = useState<string | null>(null);
  const [t, setT] = useState(0);
  const [intro, setIntro] = useState(true);
  const [findSecond, setFindSecond] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [credits, setCredits] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [slid, setSlid] = useState(0);
  const [rock, setRock] = useState(false);
  const [tab, setTab] = useState<'place' | 'light' | 'print'>('light');
  const [interacting, setInteracting] = useState(false);

  const tween = useRef<gsap.core.Tween | null>(null);
  const loadCtrl = useRef<AbortController | null>(null);

  const ready = panels.length > 0 && !!fonts;

  const stop = useCallback(() => {
    tween.current?.kill();
    tween.current = null;
  }, []);

  const play = useCallback(
    (from: number) => {
      stop();
      window.scrollTo(0, 0);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setT(END);
      const o = { t: from };
      setT(from);
      tween.current = gsap.to(o, { t: END, duration: END - from, ease: 'none', onUpdate: () => setT(o.t) });
    },
    [stop],
  );

  // first load: the bundled Giewont preset, no third party needed
  useEffect(() => {
    let dead = false;
    Promise.all([loadPreset('giewont'), loadFonts()])
      .then(([preset, f]) => {
        if (dead) return;
        const { W } = frameFor(preset.place.plateM, preset.view.elevation, 1, LAYOUTS.single.images[0].h / LAYOUTS.single.images[0].w);
        setFonts(f);
        setPanels([{ place: preset.place, moment: preset.moment, view: { ...preset.view, exag: preset.view.exag ?? autoExag(preset.place, W) } }]);
        if (seen()) setT(END);
        else play(0);
      })
      .catch(() => setError(STR.errNoData));
    document.documentElement.style.setProperty('--grain', `url(${steelGrain()})`);
    return () => {
      dead = true;
      stop();
    };
  }, [play, stop]);

  const done = t >= END;
  useEffect(() => {
    if (done && ready) {
      try {
        sessionStorage.setItem('tp-pulled', '1');
      } catch {
        /* private mode */
      }
    }
  }, [done, ready]);

  // any click or key skips the first pull
  useEffect(() => {
    if (!(screen === 'sheet' && intro && ready && !done)) return;
    const skip = (e: Event) => {
      e.preventDefault();
      stop();
      setT(END);
    };
    window.addEventListener('pointerdown', skip, true);
    window.addEventListener('keydown', skip, true);
    return () => {
      // the same click must not also press whatever appears under the pointer
      setTimeout(() => {
        window.removeEventListener('pointerdown', skip, true);
        window.removeEventListener('keydown', skip, true);
      }, 0);
    };
  }, [screen, intro, ready, done, stop]);

  const two = panels.length > 1;
  const layoutName: LayoutName = !two ? 'single' : vp.mobile ? 'stacked' : 'diptych';
  const layout = LAYOUTS[layoutName];
  const aspect = layout.images[0].h / layout.images[0].w;

  // light and cast shadows, computed once and shared by copper and print
  const a = panels[0];
  const b = panels[1];
  const lightA = useMemo(() => (a ? lightFor(a.place.lat, a.place.lon, a.place.tz, a.moment) : null), [a?.place.lat, a?.place.lon, a?.place.tz, a?.moment]);
  const lightB = useMemo(() => (b ? lightFor(b.place.lat, b.place.lon, b.place.tz, b.moment) : null), [b?.place.lat, b?.place.lon, b?.place.tz, b?.moment]);
  const shadowA = useMemo(() => (a && lightA ? castShadows(a.place.grid, lightA.azimuth, lightA.altitude) : null), [a?.place.grid, lightA]);
  const shadowB = useMemo(() => (b && lightB ? castShadows(b.place.grid, lightB.azimuth, lightB.altitude) : null), [b?.place.grid, lightB]);
  const lights = [lightA, lightB];
  const shadows = [shadowA, shadowB];

  const model = useMemo(() => {
    if (!ready || screen === 'compose') return null;
    return buildPrint(
      panels.map((p, i) => ({ ...p, shadows: shadows[i] ?? undefined })),
      { layout: layoutName, scaleMode, title: title ?? undefined, fonts: fonts!, columns: 900 },
    );
  }, [ready, screen, panels, layoutName, scaleMode, title, fonts, shadowA, shadowB]);

  // sheet and plate placement
  const sheet = useMemo(() => {
    if (vp.mobile) {
      const w = vp.w - 32;
      return { x: 16, y: 58, w, h: (w * layout.h) / layout.w };
    }
    const rail = 320;
    const s = Math.min((vp.w - rail - 90) / layout.w, (vp.h * 0.86) / layout.h);
    const w = layout.w * s;
    return { x: Math.max(32, (vp.w - rail - w) / 2 + 24), y: (vp.h - layout.h * s) / 2, w, h: layout.h * s };
  }, [vp.w, vp.h, vp.mobile, layout]);

  const geometry = panels.map((p) => {
    const f = frameFor(panels[0].place.plateM, p.view.elevation, p.view.zoom, aspect);
    return { ...f };
  });

  const composeView = (i: number): ScreenView => {
    const N = panels.length || 1;
    const { W } = geometry[i] ?? { W: 3000 };
    const p = panels[i] ?? panels[0];
    const stack = vp.mobile && N > 1;
    const top = vp.mobile ? 150 : 176;
    const bottom = vp.mobile ? 268 : 124;
    const availH = (vp.h - top - bottom) / (stack ? N : 1);
    const slotW = vp.mobile ? vp.w : (vp.w - 130) / N;
    // fit the whole plate at no zoom, then magnify
    const zoom = p?.view.zoom ?? 1;
    const S = panels[0]?.place.plateM ?? 5600;
    const sinE = Math.sin(((p?.view.elevation ?? 40) * Math.PI) / 180);
    const tall = p ? plateStats(p.place.grid, S).relief * p.view.exag * 0.6 : 0;
    const fit = Math.min(availH / (S * sinE * 1.08 + tall), (slotW * (vp.mobile ? 1.25 : 0.8)) / (S * 1.12));
    const pxPerM = Math.min(fit * zoom, availH / (1.3 * W), (slotW * (vp.mobile ? 0.86 : 0.6)) / W);
    const ox = vp.mobile ? vp.w / 2 : slotW * (i + 0.5) + (N > 1 ? 20 : 40);
    const oy = top + availH * (stack ? i + 0.5 : 0.5) + (tall * pxPerM) / 2;
    return { pxPerM, ox, oy };
  };

  const printView = (i: number): ScreenView | null => {
    if (!model) return null;
    const s = sheet.w / model.layout.w;
    const p = model.panels[i];
    return { pxPerM: p.k * s, ox: sheet.x + p.ox * s, oy: sheet.y + p.oy * s };
  };

  const fr = frame(t);

  // ---------- actions ----------

  const pull = (from = 1.2) => {
    setScreen('sheet');
    setIntro(false);
    play(from);
  };

  const scrub = (v: number) => {
    stop();
    if (screen === 'compose') {
      setScreen('sheet');
      setIntro(false);
    }
    setT(v);
  };

  const goFind = (second: boolean) => {
    stop();
    loadCtrl.current?.abort();
    setFindSecond(second);
    setError(null);
    setStatus(null);
    setIntro(false);
    setScreen('find');
    window.scrollTo(0, 0);
  };

  const pick = async (target: Target) => {
    loadCtrl.current?.abort();
    goalRef.current = null;
    const ctrl = (loadCtrl.current = new AbortController());
    const before = panels;
    const lead = panels[0];
    const second = findSecond && !!lead;
    setError(null);
    setTitle(null);
    setIntro(false);
    setScreen('compose');
    setTab('light');

    const commit = (place: Place, moment?: Moment, view?: Pick<View, 'azimuth' | 'elevation' | 'zoom'>) => {
      if (second) {
        // same ground width, heading, tilt and wall-clock moment as the first place
        const p = { ...place, plateM: lead.place.plateM };
        setPanels([lead, { place: p, moment: lead.moment, view: { ...lead.view, exag: lead.view.exag } }]);
      } else {
        const v = view ?? { azimuth: 180, elevation: 48, zoom: 1 };
        const { W } = frameFor(place.plateM, v.elevation, v.zoom, LAYOUTS.single.images[0].h / LAYOUTS.single.images[0].w);
        setPanels([{ place, moment: moment ?? lead?.moment ?? { date: '2021-06-12', minutes: 1110 }, view: { ...v, exag: (view as { exag?: number } | undefined)?.exag ?? autoExag(place, W) } }]);
      }
    };

    try {
      setProgress({ done: 0, total: 0 });
      let preset = null;
      if ('preset' in target) {
        preset = await loadPreset(target.preset);
        // the second place needs as much ground as the first one has
        if (second && preset.place.grid.regionM < lead.place.plateM * 1.02) {
          target = { name: preset.place.name, lat: preset.place.lat, lon: preset.place.lon, plateM: lead.place.plateM };
          preset = null;
        }
      }
      if (preset) {
        if (ctrl.signal.aborted) return;
        commit(preset.place, preset.moment, preset.view);
      } else {
        const goal = target as { name: string; lat: number; lon: number; plateM: number };
        const plateM = second ? lead.place.plateM : goal.plateM;
        if (!second) setPanels([{ place: { ...emptyPlace, name: goal.name, lat: goal.lat, lon: goal.lon, plateM }, moment: lead?.moment ?? { date: '2021-06-12', minutes: 1110 }, view: { azimuth: 180, elevation: 48, zoom: 1, exag: 1.4 } }]);
        const place = await loadPlace({ ...goal, plateM }, ctrl.signal, (partial, d, total) => {
          if (ctrl.signal.aborted) return;
          setProgress({ done: d, total });
          if (second || d === total) return;
          // ground that has not arrived yet lies flat at the lowest height seen so far
          let min = Infinity;
          for (const v of partial.grid.h) if (v > 0 && v < min) min = v;
          if (Number.isFinite(min)) {
            const h = partial.grid.h.map((v) => (v > 0 ? v : min));
            setPanels((cur) => [{ ...cur[0], place: { ...partial, grid: { ...partial.grid, h } } }]);
          }
        });
        if (ctrl.signal.aborted) return;
        if (plateStats(place.grid, place.plateM).max <= 0.5) throw new Error(STR.errNoData);
        commit(place);
      }
      setProgress(null);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setProgress(null);
      setPanels(before);
      setError(e instanceof Error && e.message === STR.errNoData ? e.message : STR.errNoData);
      setScreen('find');
    }
  };

  // ---------- compose: turning the plate ----------

  const goalRef = useRef<View | null>(null);
  const viewRef = useRef<View | null>(null);
  const raf = useRef(0);
  viewRef.current = panels[0]?.view ?? null;
  const steer = useCallback((change: (v: View) => Partial<View>) => {
    const from = goalRef.current ?? viewRef.current;
    if (!from) return;
    const next = { ...from, ...change(from) };
    next.elevation = clamp(next.elevation, ...ELEVATION);
    next.zoom = clamp(next.zoom, 1, 2.4);
    goalRef.current = next;
    if (raf.current) return;
    const tick = () => {
      const goal = goalRef.current;
      const v = viewRef.current;
      raf.current = 0;
      if (!goal || !v) return;
      const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0.28;
      let view: View = { azimuth: lerp(v.azimuth, goal.azimuth, k), elevation: lerp(v.elevation, goal.elevation, k), zoom: lerp(v.zoom, goal.zoom, k), exag: v.exag };
      const settled = Math.abs(view.azimuth - goal.azimuth) < 0.05 && Math.abs(view.elevation - goal.elevation) < 0.05 && Math.abs(view.zoom - goal.zoom) < 0.002;
      if (settled) view = { ...goal, exag: v.exag };
      viewRef.current = view;
      setPanels((cur) => cur.map((p) => ({ ...p, view: { ...view, exag: p.view.exag } })));
      if (settled) goalRef.current = null;
      else raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, []);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setInteracting(true);
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const all = [...pointers.current.values()];
    if (all.length === 2) {
      const other = all.find((p) => p !== prev)!;
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 10) steer((v) => ({ zoom: v.zoom * (after / before) }));
    } else {
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      steer((v) => ({ azimuth: v.azimuth - dx * 0.35, elevation: v.elevation + dy * 0.2 }));
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setInteracting(false);
  };

  useEffect(() => {
    if (screen !== 'compose') return;
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, [role=slider], dialog')) return;
      const step: Record<string, (v: View) => Partial<View>> = {
        ArrowLeft: (v) => ({ azimuth: v.azimuth + 6 }),
        ArrowRight: (v) => ({ azimuth: v.azimuth - 6 }),
        ArrowUp: (v) => ({ elevation: v.elevation + 3 }),
        ArrowDown: (v) => ({ elevation: v.elevation - 3 }),
        '+': (v) => ({ zoom: v.zoom * 1.1 }),
        '=': (v) => ({ zoom: v.zoom * 1.1 }),
        '-': (v) => ({ zoom: v.zoom / 1.1 }),
      };
      if (step[e.key]) {
        e.preventDefault();
        steer(step[e.key]);
      } else if (e.key === 'Enter' && !el.closest('button, a') && !progress) {
        e.preventDefault();
        pull();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const setMoment = (patch: Partial<Moment>) =>
    setPanels((cur) => {
      const moment = { ...cur[0].moment, ...patch };
      return cur.map((p) => ({ ...p, moment }));
    });

  const changeTechnique = (next: Technique) => {
    if (!model || next === technique) return;
    setPrevious({ model, technique });
    setTechnique(next);
  };
  const changeScale = (next: 'same' | 'own') => {
    if (!model || next === scaleMode) return;
    setPrevious({ model, technique });
    setScaleMode(next);
  };

  const savePng = async () => {
    if (!model) return;
    setExporting(true);
    setStatus(STR.inking);
    try {
      const name = await downloadPng(model, technique);
      setStatus(STR.saved(name));
      setSlid((n) => n + 1);
    } catch {
      setStatus(STR.exportFailed);
    } finally {
      setExporting(false);
    }
  };
  const saveSvg = async () => {
    if (!model) return;
    const name = await downloadSvg(model);
    setStatus(STR.saved(name));
    setSlid((n) => n + 1);
  };

  // ---------- render ----------

  const plateOpacity = screen === 'find' ? 0 : screen === 'compose' ? 1 : 1 - clamp(fr.peel * 1.8, 0, 1);
  const introSun = screen === 'sheet' && intro ? 0.12 + 0.88 * fr.sun : 1;
  const sunOnBed = lightA && a ? ((lightA.azimuth - a.view.azimuth) * Math.PI) / 180 : -0.8;
  const size = { w: vp.w, h: vp.h };
  const shownPanels: Panel[] = panels.length ? panels : [{ place: emptyPlace, view: { azimuth: 180, elevation: 48, zoom: 1, exag: 1 }, moment: { date: '2021-06-12', minutes: 1110 } }];
  const introDone = intro && done;
  const sheetOn = screen === 'sheet' && model;

  return (
    <div
      className={`app screen-${screen} ${two ? 'two' : ''}`}
      style={{ '--lx': `${50 + Math.sin(sunOnBed) * 34}%`, '--ly': `${45 - Math.cos(sunOnBed) * 34}%` } as React.CSSProperties}
    >
      <div className="bed" aria-hidden="true" />

      <div className="plates" style={{ opacity: plateOpacity, visibility: plateOpacity === 0 ? 'hidden' : 'visible' }}>
        {shownPanels.map((p, i) => {
          const g = geometry[i] ?? frameFor(p.place.plateM, p.view.elevation, p.view.zoom, aspect);
          let view = panels.length ? composeView(i) : { pxPerM: Math.min(vp.w * 0.5, vp.h * 0.6) / 4000, ox: vp.w / 2, oy: vp.h / 2 };
          if (screen === 'sheet' && panels.length) {
            const scale = intro ? 0.82 : 1;
            const from = { ...view, pxPerM: view.pxPerM * scale, ox: intro && !two ? vp.w / 2 : view.ox };
            const to = printView(i);
            if (to) view = { pxPerM: lerp(from.pxPerM, to.pxPerM, fr.camera), ox: lerp(from.ox, to.ox, fr.camera), oy: lerp(from.oy, to.oy, fr.camera) };
          }
          const light: Light | null = lights[i];
          const exag = model?.panels[i]?.exag ?? (two ? null : p.view.exag) ?? (scaleMode === 'own' ? autoExag(p.place, g.W, 25) : Math.min(...panels.map((q) => autoExag(q.place, g.W))));
          return (
            <Plate
              key={i}
              place={p.place}
              azimuth={p.view.azimuth}
              elevation={p.view.elevation}
              exag={exag}
              W={g.W}
              D={g.D}
              profiles={profileCount(layoutName, plateStats(p.place.grid, p.place.plateM).relief)}
              sunAzimuth={light?.azimuth ?? 290}
              sunAltitude={light?.altitude ?? 18}
              strength={panels.length ? introSun : 0.35}
              shadows={shadows[i] ?? null}
              view={view}
              size={size}
              mobile={vp.mobile}
            />
          );
        })}
      </div>

      {screen === 'compose' && (
        <div
          className={`grab ${interacting ? 'grabbing' : ''}`}
          tabIndex={0}
          role="application"
          aria-label={STR.plateAlt}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={(e) => steer((v) => ({ zoom: v.zoom * Math.exp(-e.deltaY * 0.0012) }))}
        />
      )}

      {sheetOn && (
        <SheetStage
          model={model}
          technique={technique}
          previous={previous}
          onWiped={() => setPrevious(null)}
          rect={sheet}
          t={t}
          mobile={vp.mobile}
          reduced={vp.reduced}
          slid={slid}
          onTitle={done && !intro ? setTitle : undefined}
        />
      )}

      <header className="mast">
        <button className="brand" onClick={() => goFind(false)}>
          {STR.app}
        </button>
      </header>

      {!ready && (
        <p className="plate-note" role="status">
          {error ?? STR.loading}
        </p>
      )}

      {screen === 'sheet' && ready && intro && !done && <p className="skip-note">{STR.skip}</p>}

      {/* one wheel for the whole pull: it must not move or remount while a hand is on it */}
      {sheetOn && !intro && (
        <div className="crank" style={vp.mobile ? { top: sheet.y + sheet.h + 14 } : undefined}>
          <Wheel t={t} onScrub={scrub} horizontal={vp.mobile} />
          {!done && !tween.current?.isActive() && (
            <div className="crank-actions">
              <button className="slip" onClick={() => play(t)}>
                {STR.pull}
              </button>
              <button className="link" onClick={() => { stop(); setScreen('compose'); }}>
                {STR.turnAgain}
              </button>
            </div>
          )}
        </div>
      )}

      {sheetOn && done && (
        <aside className="actions" style={vp.mobile ? { marginTop: sheet.y + sheet.h + (intro ? 20 : 76) } : { left: sheet.x + sheet.w + 48 }}>
          {introDone ? (
            <>
              <h1>{STR.app}</h1>
              <p>{STR.intro}</p>
              <button className="slip primary" onClick={() => goFind(false)}>
                {STR.makeYours}
              </button>
              <button className="link" onClick={() => { setIntro(true); play(0); }}>
                {STR.pullAgain}
              </button>
              <button className="link" onClick={() => { setIntro(false); setScreen('compose'); }}>
                {STR.turnAgain}
              </button>
            </>
          ) : (
            <>
              <h2>{STR.printed}</h2>
              <p className="soft">{lightSentence(model.panels[0].light)}</p>
              <fieldset className="swatches">
                <legend>{STR.technique}</legend>
                {(Object.keys(TECHNIQUES) as Technique[]).map((k) => (
                  <label key={k} className={technique === k ? 'on' : ''}>
                    <input type="radio" name="technique" checked={technique === k} onChange={() => changeTechnique(k)} />
                    <PrintCanvas model={model} technique={k} width={model.layout.w > model.layout.h ? 92 : 66} parts={['paper', 'ink']} />
                    <span>{k === 'engraving' ? STR.engravingName : STR.cyanotypeName}</span>
                  </label>
                ))}
              </fieldset>
              {two && (
                <div className="lever" role="radiogroup" aria-label={STR.scaleMode}>
                  {(['same', 'own'] as const).map((m) => (
                    <button key={m} role="radio" aria-checked={scaleMode === m} onClick={() => changeScale(m)}>
                      {m === 'same' ? STR.sameScale : STR.ownScale}
                    </button>
                  ))}
                </div>
              )}
              <button className="slip primary" onClick={savePng} disabled={exporting}>
                {STR.dlPrint}
              </button>
              <p className="soft small">{STR.dlPrintNote(model.layout.w > model.layout.h ? 'A3 landscape' : 'A3')}</p>
              <button className="slip" onClick={saveSvg}>
                {STR.dlPlot}
              </button>
              <p className="soft small">{STR.dlPlotNote}</p>
              <p className="status" role="status">{status}</p>
              <div className="more">
                {two ? (
                  <button className="link" onClick={() => { setPanels(panels.slice(0, 1)); setTitle(null); setScaleMode('same'); }}>
                    {STR.removeSecond}
                  </button>
                ) : (
                  <button className="link" onClick={() => goFind(true)}>
                    {STR.addSecond}
                  </button>
                )}
                <button className="link" onClick={() => { stop(); setStatus(null); setScreen('compose'); }}>
                  {STR.turnAgain}
                </button>
                <button className="link" onClick={() => pull(1.2)}>
                  {STR.pullAgain}
                </button>
                <button className="link" onClick={() => goFind(false)}>
                  {STR.changePlace}
                </button>
              </div>
            </>
          )}
        </aside>
      )}

      {screen === 'compose' && a && lightA && (
        <Compose
          panels={panels}
          light={lightA}
          vp={vp}
          progress={progress}
          tab={tab}
          setTab={setTab}
          rock={rock}
          setRock={setRock}
          onMoment={setMoment}
          onExag={(exag) => setPanels((cur) => cur.map((p, i) => (i ? p : { ...p, view: { ...p.view, exag } })))}
          onChangePlace={() => goFind(false)}
          onPull={() => pull()}
          onScrub={scrub}
          t={t}
        />
      )}

      {screen === 'find' && <FindPlace onPick={pick} second={findSecond} error={error} onCancel={panels.length ? () => { setScreen('sheet'); setT(END); } : undefined} />}

      <button className="credits-link link" onClick={() => setCredits(true)}>
        {STR.credits}
      </button>
      {credits && <Credits onClose={() => setCredits(false)} />}
    </div>
  );
}

// ---------- the sheet of paper, the roller and the peel ----------

function SheetStage(props: {
  model: PrintModel;
  technique: Technique;
  previous: { model: PrintModel; technique: Technique } | null;
  onWiped: () => void;
  rect: { x: number; y: number; w: number; h: number };
  t: number;
  mobile: boolean;
  reduced: boolean;
  slid: number;
  onTitle?: (s: string) => void;
}) {
  const { model, technique, rect, mobile } = props;
  const f = frame(props.t);
  const done = props.t >= END;
  const along = mobile ? rect.h : rect.w;
  const r = mobile ? 26 : 34;
  const roll = -r + f.roller * (along + r * 2);
  const behind = mobile ? `inset(0 0 ${Math.max(0, rect.h - roll)}px 0)` : `inset(0 ${Math.max(0, rect.w - roll)}px 0 0)`;
  const ahead = mobile ? `inset(${clamp(roll, 0, rect.h)}px 0 0 0)` : `inset(0 0 0 ${clamp(roll, 0, rect.w)}px)`;
  const pulling = !done && f.peel < 1;
  const turn = f.peel * 180;
  const lift = Math.sin(f.peel * Math.PI);
  const axis = mobile ? '1,0.16,0' : '0.16,1,0';
  const stamp = model.layout.stamp;
  const hover = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const s = rect.w / model.layout.w;

  if (props.t < 1.3) return null;

  return (
    <div
      className={`sheet ${done ? 'at-rest' : ''} ${props.reduced ? 'fade' : ''}`}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, '--lean': props.t >= END ? '-0.6deg' : '0deg' } as React.CSSProperties}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        hover.current?.style.setProperty('--px', `${e.clientX - box.x}px`);
        hover.current?.style.setProperty('--py', `${e.clientY - box.y}px`);
      }}
    >
      {props.slid > 0 && done && (
        <div key={props.slid} className="slide-off" aria-hidden="true">
          <PrintCanvas model={model} technique={technique} width={rect.w} parts={['paper', 'ink', 'pencil', 'stamp']} maxDpr={1} />
        </div>
      )}
      <div
        className="flip"
        style={pulling && f.peel > 0 ? { transform: `perspective(1800px) scale(${1 + lift * 0.05}) rotate3d(${axis},0,${turn}deg)` } : undefined}
      >
        {pulling && (
          <div className="face impression" style={{ clipPath: DECKLE }}>
            <div style={{ clipPath: behind }} className="fill">
              <PrintCanvas model={model} technique={technique} width={rect.w} parts={['paper', 'ink']} inkAlpha={0.5} />
            </div>
          </div>
        )}
        {(done || f.peel > 0) && (
          <div
            className="face print"
            style={{ transform: pulling ? `rotate3d(${axis},0,-180deg)` : undefined }}
            role="img"
            aria-label={STR.printAlt(model.title, model.caption.join(' '))}
          >
            <div className="fill" style={{ clipPath: DECKLE }}>
              {props.previous && (
                <PrintCanvas model={props.previous.model} technique={props.previous.technique} width={rect.w} parts={['paper', 'ink', 'pencil', 'stamp']} className="under" />
              )}
              <div key={`${technique}-${props.previous ? 'w' : 'r'}`} className={`fill ${props.previous ? 'wipe' : ''}`} onAnimationEnd={props.onWiped}>
                <PrintCanvas model={model} technique={technique} width={rect.w} parts={['paper', 'ink']} />
                <PrintCanvas
                  model={model}
                  technique={technique}
                  width={rect.w}
                  parts={['pencil']}
                  style={f.pencil < 1 ? { maskImage: `linear-gradient(90deg,#000 ${f.pencil * 108 - 8}%,transparent ${f.pencil * 108}%)` } : undefined}
                />
                <PrintCanvas
                  model={model}
                  technique={technique}
                  width={rect.w}
                  parts={['stamp']}
                  style={{ opacity: f.stamp, transform: `scale(${1 + (1 - f.stamp) * 0.06})`, transformOrigin: `${(stamp.x / model.layout.w) * 100}% ${(stamp.y / model.layout.h) * 100}%` }}
                />
              </div>
            </div>
            {done && <div ref={hover} className="window-light" />}
          </div>
        )}
        {props.onTitle && (
          <input
            ref={titleRef}
            className="title-input"
            aria-label={STR.titleLabel}
            title={STR.titleLabel}
            defaultValue={model.title}
            key={model.panels.map((p) => p.place.id).join()}
            maxLength={40}
            style={{ top: (model.layout.pencilY - 13) * s, height: 17 * s, fontSize: Math.max(16, 13 * s) }}
            onChange={(e) => props.onTitle!(e.target.value)}
          />
        )}
      </div>
      {pulling && f.peel === 0 && (
        <div className="damp" style={{ clipPath: DECKLE, opacity: Math.min(1, f.drop * 1.3), transform: `translateY(${(1 - f.drop) * -46}px) scale(${1 + (1 - f.drop) * 0.05})` }}>
          <div className="fill damp-fill" style={{ clipPath: ahead }} />
          {f.roller > 0 && f.roller < 1 && (
            <div className="bulge" style={mobile ? { top: roll + r, height: 70 } : { left: roll + r, width: 70 }} />
          )}
        </div>
      )}
      {!done && f.peel === 0 && f.drop > 0.4 && f.roller < 1 && (
        <div
          className={`roller ${mobile ? 'across' : ''}`}
          style={mobile ? { top: roll - r, height: r * 2, opacity: (f.drop - 0.4) / 0.6 } : { left: roll - r, width: r * 2, opacity: (f.drop - 0.4) / 0.6 }}
        />
      )}
    </div>
  );
}

// ---------- compose ----------

function Compose(props: {
  panels: Panel[];
  light: Light;
  vp: ReturnType<typeof useViewport>;
  progress: { done: number; total: number } | null;
  tab: 'place' | 'light' | 'print';
  setTab: (t: 'place' | 'light' | 'print') => void;
  rock: boolean;
  setRock: (v: boolean) => void;
  onMoment: (m: Partial<Moment>) => void;
  onExag: (v: number) => void;
  onChangePlace: () => void;
  onPull: () => void;
  onScrub: (t: number) => void;
  t: number;
}) {
  const { panels, light, vp, progress, tab } = props;
  const { place, moment, view } = panels[0];
  const two = panels.length > 1;
  const busy = !!progress;
  const lit = hhmm(light.lit);
  const note = light.status === 'night' ? STR.night(lit) : light.status === 'low' ? STR.low(lit) : light.status === 'polar' ? STR.polar : null;

  const sunrise = () => {
    const first = dayPath(place.lat, place.lon, place.tz, moment.date, 5).find((p) => p.altitude >= MIN_ALT);
    if (first) props.onMoment({ minutes: first.m });
  };

  const name = (
    <div className="place-name">
      <h2>{two ? `${place.name} and ${panels[1].place.name}` : place.name}</h2>
      <button className="link" onClick={props.onChangePlace}>
        {STR.changePlace}
      </button>
    </div>
  );
  const when = (
    <>
      <label className="field">
        <span>{STR.date}</span>
        <input type="date" value={moment.date} onChange={(e) => e.target.value && props.onMoment({ date: e.target.value })} />
      </label>
      <label className="field">
        <span>{STR.hour}</span>
        <input
          type="time"
          value={hhmm(moment.minutes)}
          onChange={(e) => {
            const [h, m] = e.target.value.split(':').map(Number);
            if (Number.isFinite(h) && Number.isFinite(m)) props.onMoment({ minutes: h * 60 + m });
          }}
        />
      </label>
    </>
  );
  const relief = !two && (
    <label className="field relief">
      <span>
        {STR.relief} <b>{view.exag.toFixed(1)}×</b>
      </span>
      <input type="range" min={1} max={6} step={0.1} value={view.exag} onChange={(e) => props.onExag(+e.target.value)} />
    </label>
  );
  const button = (
    <button
      className="slip primary"
      disabled={busy}
      onClick={props.onPull}
      onPointerEnter={() => props.setRock(true)}
      onPointerLeave={() => props.setRock(false)}
    >
      {STR.pull}
    </button>
  );
  const arc = (
    <SunArc
      lat={place.lat}
      lon={place.lon}
      tz={place.tz}
      date={moment.date}
      minutes={moment.minutes}
      width={Math.min(vp.w - 24, 640)}
      height={vp.mobile ? 72 : 108}
      place={place.name}
      onChange={(minutes) => props.onMoment({ minutes })}
      onRelease={() => {}}
    />
  );

  return (
    <>
      {!vp.mobile && name}
      <div className="sky">
        {arc}
        <p className="clock" aria-live="polite">
          {STR.sunAt(hhmm(moment.minutes), place.name)}
        </p>
        {note && (
          <p className="night">
            {note}{' '}
            {light.status !== 'polar' && (
              <button className="link" onClick={sunrise}>
                {STR.sunrise}
              </button>
            )}
          </p>
        )}
      </div>
      {progress && (
        <p className="plate-note" role="status">
          {progress.total ? STR.engraving(progress.done, progress.total) : STR.loading}
        </p>
      )}
      {vp.mobile ? (
        <div className="drawer">
          <div className="tabs" role="tablist">
            {(['place', 'light', 'print'] as const).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => props.setTab(k)}>
                {k === 'place' ? 'Place' : k === 'light' ? 'Light' : 'Print'}
              </button>
            ))}
          </div>
          <div className="tab-body">
            {tab === 'place' && name}
            {tab === 'light' && <div className="row">{when}</div>}
            {tab === 'print' && (
              <>
                {relief}
                <Wheel t={1.2} onScrub={props.onScrub} horizontal />
              </>
            )}
          </div>
          {button}
        </div>
      ) : (
        <>
          <p className="turn-hint">{STR.turnHint}</p>
          <div className="rail">
            {when}
            {relief}
            {button}
          </div>
          <div className="side-wheel">
            <Wheel t={1.2} onScrub={props.onScrub} horizontal={false} rock={props.rock} />
          </div>
        </>
      )}
    </>
  );
}
