# Build brief: Terrain Portrait (Portret terenu)

**One-liner:** Pick a place and a moment, turn its relief on a copper plate, and pull a one-of-one print of thin ridge lines shaped by the real sun of that moment.
**Slug / repo:** terrain-portrait   **Deploy:** Vercel

## Key decisions
1. The press is the main reveal: it turns the 3D relief into paper in one gesture.
2. Two techniques in the first release: engraving and cyanotype.
3. English interface, Polish place names kept, all copy in one file.
4. Night moments use the nearest usable light of the same day, and the caption says so.
5. Positioned as "a personal print of a moment", not as another ridgeline generator.

## Differentiators (never cut)
1. Compose in 3D. Profiles are cut across your line of sight, so every angle is a different portrait.
2. Line weight is shaped by the real sun of a real moment.
3. The pull: the roller presses the relief flat into the print.
4. A print object: plate mark, pencil title, caption, blind stamp, two unmistakable techniques.
5. Two places on one sheet in one scale.

## Scope

### Must have
- Signature moment "The pull" on first load with a bundled Giewont preset, skippable and replayable, and hand-scrubbable with the wheel.
- 3D copper plate: turn, tilt (clamped), zoom, relief height slider, print frame on the plate.
- Sun: date and hour local to the place, draggable sun arc, live shadows, night handling.
- Hidden-line ridge renderer with sun-driven line weight. One geometry feeds screen, PNG and SVG.
- Place finding: 4 bundled presets (Giewont, Hel Peninsula, Kampinos dunes, Matterhorn), Photon search, index-sheet map with draggable crop frame, coordinate entry.
- Proof screen: plate mark, editable pencil title, caption, blind stamp, "1/1".
- Engraving (default) and cyanotype.
- PNG export at A3, 300 dpi (A4 fallback on limited devices). Plain SVG export for plotters.
- Diptych: second place, shared scale, "Same scale" / "Each its own" switch, landscape PNG and SVG.
- Mobile layout, reduced motion, keyboard access, credits, README.

### Nice to have (only if time, in this order)
1. Extra in-between shadow passes in the plotter SVG.
2. Ink pooling, edge bleed, pointer-following light on the print.
3. Animated 700 ms transition for the diptych switch.
4. Two-colour riso.
5. Shareable link (place, view, moment in the URL hash).
6. "Watch the pen draw it" replay.
7. Sound (synthesised, muted by default).
8. PL/EN toggle.

### Out of scope
Audio profiles (idea 5), moonlight or night edition, vector water bodies, hachure or contour modes, other paper sizes, accounts, backend, galleries, video export.

### Cut order if behind (first cut first)
1. Everything in "Nice to have".
2. 3D sheet peel: replace with a flat lift and turn.
3. Draggable sun arc: keep date and time fields plus one plain restyled hour slider.
4. Index-sheet map: keep presets, search and coordinates, and frame the place on the 3D plate.
5. Diptych SVG.
6. Diptych "Each its own" switch.
7. Whole diptych, last resort, and only as a clean removal (no dead button).

## Build order (with gates)
1. **Renderer prototype.** DEM decode, hidden-line, sun tone, Canvas output. **Gate:** render Giewont, a flat lowland and a coast. Look at each at full size and as a 300 px thumbnail. Morning and evening must differ visibly, and the flat one must look composed. Do not start choreography until this passes.
2. 3D plate with identical camera, then the pull. **Deploy this early.**
3. Proof sheet, engraving finish, PNG and SVG export.
4. Sun controls, place finding.
5. Cyanotype.
6. Mobile and reduced-motion pass.
7. Diptych.
8. Nice-to-haves.

## Experience walkthrough

**First 5 seconds** (no network geocoder or tile server involved; static preset only)
1. Press bed fills the viewport. Copper plate with Giewont in relief, seen from the north at about 50 degrees. Flat, dim light.
2. 0.0-1.2 s: the sun rises to the preset moment (start with 12 June, 18:30 local, side light from the west; tune by eye). Shadows fall into the valleys.
3. 1.2-2.0 s: camera eases to print framing, damp paper drops and settles with a faint ghost of the relief.
4. 2.0-3.6 s: the wheel turns, the roller crosses left to right. Ahead of it the paper bulges; behind it the paper is flat.
5. 3.6-4.6 s: the sheet peels from the lower corner and turns to face the visitor.
6. 4.6-5.6 s: pencil writes "Giewont", then date and hour; blind stamp presses; one button: **Make yours**.

Any click or key skips to the finished print. Plays once per session (`sessionStorage`); "Pull again" replays it.

**Main interaction**
1. **Find a place.** "Which ground is yours?" with search, preset names, "Or use coordinates", and the index sheet with a square crop frame (side about 3-25 km).
2. **Loading.** Bed and empty plate first, then the relief rises north to south in bands as tiles arrive: "Engraving the plate: 9 of 16 tiles". No spinner.
3. **Compose.** Drag to turn and tilt, scroll to zoom. The frame on the plate (A-series portrait) shows exactly what prints. Set the date and hour, drag the sun along its arc, adjust relief height. The label reads "17:40 at Giewont".
4. **Pull the print.** Same choreography from 2.0 s on the visitor's view. The wheel can be dragged to scrub forwards and back.
5. **Proof.** Sheet at about 86% of viewport height, leaning 0.6 degrees until hovered. Click the pencil line to rename. Three actions beside it: technique swatches (live miniatures of this view), "Download for print" (PNG), "Download for plotter" (SVG; the dialog says ink effects are PNG only). Then "Add a second place" and "Turn the plate again".

**Secondary**
- **Diptych.** A second smaller plate slides on. Choosing the second place reuses the find and load steps, with the same camera heading and tilt. The result is one landscape sheet with two plate marks and a height ruler between them. The switch "Same scale" / "Each its own" changes the flat panel, and the caption records the mode.
- **Credits.** A small "Credits" link opens the data and lineage notes.

**Errors** appear as text in the sheet margin, for example "No elevation data here. Try a place nearer land." Search failure still leaves presets and coordinates usable.

## Tech stack
Versions are from initial research (checked 2026-12-28) unless marked "latest".

| Choice | Version | Why |
|---|---|---|
| Vite + TypeScript + React 19 (latest patch, not checked in research) | vite 8.4.6 | Static site; the controls are stateful enough for React; R3F 9 pairs with React 19 |
| three + @react-three/fiber | 0.188.0, 9.8.2 | Copper relief only. The print is Canvas 2D |
| gsap | 3.15.1 | One scrubbable timeline for the pull; the wheel sets its progress |
| comlink | 4.4.2 | Worker calls for DEM and geometry |
| maplibre-gl (lazy-loaded, `import * as maplibregl`) | 6.23.1 | Index sheet only |
| suncalc | 2.1.4 | Returns **degrees**, azimuth **clockwise from north**. v1 tutorials are wrong for this |
| @photostructure/tz-lookup + luxon | 11.8.0, 3.7.2 | Time is local to the place |
| opentype.js | 2.0.2 (new major, check API) | Text as paths in PNG and SVG |

- **Styling:** plain CSS with the tokens below (CSS modules). No shadcn or other component library; use native inputs, restyled, so keyboard support comes free.
- No backend, no keys.

### Technical decisions that resolve research/design tensions
- **Index sheet vs. MapLibre:** use MapLibre, but with our own style: rag background, ink `hillshade` layer from the same Terrarium tiles (`raster-dem`), and only water and a few place labels from OpenFreeMap. Never a street basemap.
- **One camera.** The WebGL relief and the 2D print use the same camera matrix (long lens, small field of view), so the roller is a clipped wipe at one x position. No vertex morph, no page-curl shader; the peel is a CSS 3D rotation with a moving gradient shadow.
- **Inverted relief** (a southern sun can make ridges read as valleys): never allow a top-down view (clamp elevation to about 25-65 degrees), rely on hidden-line occlusion as the main depth cue and cast shadows as the second. Include a south-sun case in the prototype gate.
- **Night and very low sun:** define "usable light" as sun altitude of at least 4 degrees. If the chosen moment is below it, use the nearest usable time of the same day. Print both facts, for example "22:30, sun below the horizon. Lit as at 19:02". If the day has no usable light (polar night), use the default north-west light and say so. Never produce an empty or all-black print.
- **Shadows:** computed once on the heightfield in the worker (march toward the sun) and shared by copper and print; do not use a separate three.js shadow map. Cast shadows use true heights; surface shading uses the displayed (exaggerated) normals so copper and lines agree. Load a margin of terrain around the frame; only loaded relief casts shadows (state this in the README).
- **Sun slider speed:** coarse grid while dragging, full resolution on release.
- **Hidden lines:** write it, no library. Resample the DEM on a grid rotated to the camera heading, project 90-180 profiles, clip front to back with a floating horizon, output visible polylines.
- **Line weight:** filled variable-width ribbons. `tone = hillshade x cast shadow`; about 1.6x base width in shadow, tapering to short dashes then nothing in full light. Skyline and major occluding edges never below 0.5x. Seeded noise plus or minus 12%. All widths defined in millimetres.
- **Water:** DEM only. Clamp negative values to 0; sea is bare paper with two or three thin lines. Inland lakes appear as calm lines.
- **Relief height:** automatic default from the frame's relief range, slider with a cap of about 6x; lightly smooth flat areas so DEM noise, buildings and forest do not take over.
- **Diptych:** resample each frame on a local metric grid with the same ground width (not Web Mercator pixels). Same horizontal scale and exaggeration, each panel based on its own lowest point, both absolute height ranges printed. Same local date and wall-clock time, each with its own sun. "Each its own" normalises each panel and prints its factor.
- **PNG:** render on `OffscreenCanvas` in the worker; A3 portrait 3508x4961 (diptych 4961x3508); insert a `pHYs` chunk for 300 dpi; bake paper grain in. Detect a failed or blank canvas, fall back to A4 and offer SVG.
- **SVG:** written directly from the polylines; size in mm, one layer per ink, ordered paths, segments under 0.3 mm dropped. Single line weight, no grain.

## Data pipeline
**Runtime sources**
| Use | Primary | Fallback |
|---|---|---|
| Elevation | Mapterhorn tiles (512 px WebP, Terrarium, no key, CORS open) | AWS Terrain Tiles (256 px PNG, Terrarium) on error or 404 |
| Search | Photon (no `lang` parameter: `lang=pl` returns HTTP 400; debounce 300 ms, abort stale) | Open-Meteo geocoding |
| Basemap extras | OpenFreeMap | none needed |

Never use Nominatim for the search box.

- Decode: `h = R*256 + G + B/256 - 32768`, using `createImageBitmap(blob, {colorSpaceConversion:'none', premultiplyAlpha:'none'})`. Decode first, then interpolate heights.
- Pick zoom so DEM pixel size is about the sample spacing (usually 4-16 tiles). Missing-tile behaviour of Mapterhorn is unverified, so test the fallback.

**Preprocessing:** `scripts/fetch-presets.mjs` (Node, `sharp` latest for WebP decode) downloads tiles for the 4 presets, resamples to a metric grid of 512x512, and writes:
- `public/presets/<id>.bin`: Uint16 heights with offset and scale, about 512 KB raw each (avoid whole-metre rounding, which terraces flat ground).
- `public/presets/<id>.json`: name, bounds, offset, scale, timezone, default moment, default camera, data credits.

Only Giewont loads on first visit; the others load on demand. Commit the outputs.

**Credits** (in the Credits panel, the README, and small type on every export)
- `© Mapterhorn` linking to https://mapterhorn.com/attribution; bundle the specific source lines for presets from https://download.mapterhorn.com/attribution.json.
- When AWS is used: the region's line from the joerd `attribution.md`; for Europe: "Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers". The `x-amz-meta-x-imagery-sources` header can select it (nice to have).
- Search and map: "© OpenStreetMap contributors", OpenFreeMap, OpenMapTiles.
- Lineage in README: Harold Craft's CP 1919 plot and anvaka's peak-map.

## Design spec
Full detail in [design-direction.md](design-direction.md).

**Concept:** the land is the printing plate. If an object could not exist in a print workshop, leave it out. The only objects are bed, plate, roller, wheel, paper, pencil and light. No wooden desk or prop clutter. No navbar, hero or card grid. Controls sit on one rail and in the object's margin; text is left-aligned.

**Fonts** (self-hosted; all three confirmed to serve Latin Extended on 2026-12-28)
- Besley: 800 app headings, 400 poster captions, italic 400 place descriptions.
- Schibsted Grotesk: 400 and 600 for UI, tabular figures for time, date, coordinates.
- Over the Rainbow: only the handwritten title, edition mark and date on the print.
- Scale: 13, 16, 20, 25, 31, 49. First-screen headline 49 desktop, 31 mobile. Sentence case; no all-caps, monospace or letter-spaced labels.
- opentype.js cannot read WOFF2: ship TTF or WOFF files for export.

**Color tokens**
```css
:root {
  --bed:#3F4A49; --bed-deep:#2C3535; --steel-hi:#9AA6A3;
  --chalk:#EEF0EA; --chalk-soft:#C3CCC8;
  --rag:#EDEEE8; --rag-shade:#D6D9D2;
  --ink:#14283F; --graphite:#55595C;
  --copper:#B5744A; --copper-hi:#E9B38A; /* lit, brushed material only, never a flat UI fill */
  --sun:#F0B45A; --error:#9E2B25;
  --cyano:#14406B; --riso-blue:#2F4FA8; --riso-pink:#E5517A; /* pink: artwork only */
}
```

**Materials and light**
- Copper: `MeshStandardMaterial`, metalness 0.85, roughness 0.38, brush streaks from a generated roughness map, small procedural studio environment, 45 degree bevelled edges, faint engraved preview lines.
- One directional light from the real sun; #FFB878 near the horizon, #F6F5F0 at noon; low ambient.
- Steel bed: horizontally stretched noise, soft falloff following the sun.
- Paper: generated fibre and tooth, slightly irregular deckle edge, one soft contact shadow.
- Plate mark: rounded-corner rectangle, 1 px light edge and 2 px dark edge lit from the sun side, smoother slightly darker paper inside.
- No bloom, depth of field or vignette.

**Techniques**
| Name | Look |
|---|---|
| Engraving (default) | Prussian ink on rag, tapered cut lines, strong plate mark |
| Cyanotype | Paper-white lines on uneven Prussian blue, brushed coating edges, no plate mark |
| Riso (optional) | Blue carries shadows, pink lit slopes, multiply, coarse grain, 1-2 px misregistration |

**Print layout:** A-series portrait; edition number lower left, pencil title centre, date right; Besley caption with coordinates, local date and time, sun altitude and azimuth, vertical exaggeration and data credit; round blind stamp. Title cap height about 1.8% of sheet height. Bottom margin larger than top.

**Controls:** primary button is a rag slip with ink text and 2 px corners that sinks 2 px on press. Selected state is a debossed inset with a small ink thumbprint. Focus ring 2 px `--sun` (use an ink ring on rag surfaces, where `--sun` is too faint).

**Motion**
- Roller and wheel `cubic-bezier(0.65,0,0.35,1)`; paper drop `cubic-bezier(0.2,0.8,0.2,1)`; camera damping 0.08; controls 140 ms ease-out.
- Camera to framing 800 ms, roller 1600 ms, peel 1000 ms, technique change 500 ms roller-like wipe, pencil reveal 900 ms soft-edged mask.
- Nothing bounces or fades up for decoration. No idle auto-rotate.
- `prefers-reduced-motion`: no roller, peel, camera flight or pencil reveal; 250 ms crossfade to the finished print. The sun control still works.

**Micro-interactions:** grab cursor on plate and wheel, pencil cursor on title; wheel rocks 4 degrees when hovering "Pull the print"; on download the sheet slides off and a fresh impression remains.

**Signature moment:** "The pull", timed as in the walkthrough. The relief and the print must be pixel-aligned at the roller line.

**Mobile (390 px):** the proof fills the width with 16 px margins, text at least 13 px; the roller travels top to bottom, scrubbed by a horizontal thumbwheel; one finger turns and tilts, pinch zooms; 44 px sun handle; bottom drawer with three tabs (place, light, print); diptych stacks vertically on a portrait sheet (PNG and SVG follow the on-screen layout). Device pixel ratio capped at 2, heightfield 160, 90 profile lines on screen; full detail only on export. Use the share sheet for export where available.

**Copy:** consistent verbs ("Pull the print" leads to "Print pulled").

## File/structure sketch
```
terrain-portrait/
  scripts/fetch-presets.mjs
  public/presets/*.bin, *.json
  public/fonts/
  src/
    main.tsx, App.tsx          stage: find | compose | proof | diptych
    strings.ts                 all UI copy
    styles/tokens.css
    geo/       tiles.ts, decode.ts, metricGrid.ts, search.ts
    sun/       sun.ts (suncalc, timezone, usable-light rule), shadows.ts
    render/    profiles.ts, hiddenLine.ts, ribbons.ts, canvasPrint.ts, svg.ts, png.ts
    techniques/ engraving.ts, cyanotype.ts
    worker/    geometry.worker.ts
    scene/     Bed.tsx, Plate.tsx, Roller.tsx, Wheel.tsx, SunArc.tsx, camera.ts
    pull/      timeline.ts, Paper.tsx, Peel.tsx
    ui/        FindPlace.tsx, IndexSheet.tsx, Compose.tsx, Proof.tsx, Diptych.tsx, Credits.tsx
  README.md
```

## Acceptance checklist
**Baseline**
- [ ] Loads in < 3s on desktop broadband; meaningful loading state (bed and plate, no spinner)
- [ ] Signature moment works as specified, from the bundled preset, with no third-party request needed
- [ ] Works and looks intentional at 1440x900 and 390x844
- [ ] No console errors; no visitor API keys needed
- [ ] prefers-reduced-motion respected; keyboard: arrows turn and tilt, +/- zoom, Enter pulls, visible focus
- [ ] README: hero image/GIF, live link, pitch, stack, how it was built (agent pipeline), data credits, lineage
- [ ] Public GitHub repo + live Vercel URL

**Signature and composition**
- [ ] The pull can be skipped, replayed and scrubbed both ways with the wheel
- [ ] No jump between relief and print at the roller line
- [ ] Turning the plate 90 degrees gives a visibly different portrait
- [ ] Hidden lines are truly removed (no covered strokes in the SVG)

**Light**
- [ ] Morning and evening at the same place give visibly different prints, also at thumbnail size
- [ ] A 22:30 moment and a polar-night case give a legible print with a truthful caption
- [ ] With a southern sun, ridges do not read as valleys
- [ ] Time is local to the place, checked with one place outside Poland

**Print**
- [ ] A screenshot of the print alone could not be mistaken for Peak Map or a Joy Division poster
- [ ] A flat place (Kampinos, Hel) looks composed
- [ ] Engraving and cyanotype are unmistakably different
- [ ] PNG is 3508x4961 at 300 dpi, matches the on-screen proof, fonts and Polish characters correct
- [ ] SVG opens at the right size in mm and contains only strokes
- [ ] Every export carries the data credit

**Places and diptych**
- [ ] Search, coordinates and crop frame each load a place; a tile failure falls back to AWS
- [ ] Diptych: same ground width and exaggeration in "Same scale"; "Each its own" visibly changes the flat panel; caption records the mode; landscape export works

**Design guard**
- [ ] No default map tiles, pins or default controls
- [ ] Copper reads as lit metal
- [ ] No near-black UI, glass panels or rounded card stacks
- [ ] Pencil font only on the print's handwritten line
- [ ] At 390 px the pull plays and can be scrubbed
